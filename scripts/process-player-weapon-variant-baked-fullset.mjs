#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const playerDir = path.join(rootDir, "public", "assets", "characters", "player");
const weaponVariantDir = path.join(playerDir, "weapon_variants");
const manifestPath = path.join(weaponVariantDir, "player_weapon_variants_manifest.json");
const reviewDir = path.join(rootDir, "output", "ai-art", "player", "review");

const frameSize = 128;
const artPass = "local-frame-baked-weapon-fullset-v2-clean-spear";
const forceRegenerate = process.argv.includes("--force");
const frameCounts = {
  idle: 4,
  run: 8,
  lightAttack: 6,
  heavyAttack: 8,
  hurt: 3,
  death: 8,
};
const actions = Object.keys(frameCounts);
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const weapons = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];
const characters = [
  { id: "default", legacyId: "male", manifest: "player_manifest.json" },
  { id: "female", legacyId: "female", manifest: "player_female_manifest.json" },
  { id: "monk", legacyId: "monk", manifest: "player_monk_manifest.json" },
  { id: "nun", legacyId: "nun", manifest: "player_nun_manifest.json" },
  { id: "tangmen", legacyId: "tangmen", manifest: "player_tangmen_manifest.json" },
  { id: "wudu", legacyId: "wudu", manifest: "player_wudu_manifest.json" },
];
const angleByDirection = {
  right: 0,
  downRight: Math.PI / 4,
  down: Math.PI / 2,
  downLeft: (Math.PI * 3) / 4,
  left: Math.PI,
  upLeft: (-Math.PI * 3) / 4,
  up: -Math.PI / 2,
  upRight: -Math.PI / 4,
};

await main();

async function main() {
  await fs.mkdir(weaponVariantDir, { recursive: true });
  await fs.mkdir(reviewDir, { recursive: true });

  const existingManifest = await readJsonIfExists(manifestPath);
  const existingEntries = Array.isArray(existingManifest?.entries) ? existingManifest.entries : [];
  const entriesByKey = new Map();
  const outputEntries = [];

  for (const entry of existingEntries) {
    if (!isManifestEntry(entry) || forceRegenerate) continue;
    const key = getEntryKey(entry.character, entry.weapon, entry.action, entry.direction);
    if (entriesByKey.has(key)) continue;
    entriesByKey.set(key, { ...entry });
    outputEntries.push(entriesByKey.get(key));
  }

  const baseFrames = new Map();
  let generated = 0;
  let preserved = 0;

  for (const character of characters) {
    const baseManifest = await readCharacterManifest(character.manifest);
    for (const weapon of weapons) {
      for (const action of actions) {
        for (const direction of directions) {
          const key = getEntryKey(character.legacyId, weapon, action, direction);
          if (entriesByKey.has(key)) {
            preserved += 1;
            continue;
          }

          const frames = await getBaseFrames(baseFrames, baseManifest, character, action, direction);
          const bakedFrames = await Promise.all(
            frames.map((frame, frameIndex) => bakeWeaponIntoFrame(frame, weapon, action, direction, frameIndex)),
          );
          const fileName = `player_${character.legacyId}_${weapon}_${toSnake(action)}_${toSnake(
            direction,
          )}_baked_v1.png`;
          const url = `/assets/characters/player/weapon_variants/${fileName}`;
          await writeSpritesheet(path.join(weaponVariantDir, fileName), bakedFrames);

          const entry = {
            character: character.legacyId,
            weapon,
            action,
            direction,
            url,
            artPass,
          };
          entriesByKey.set(key, entry);
          outputEntries.push(entry);
          generated += 1;
        }
      }
    }
  }

  const orderedEntries = sortManifestEntries(outputEntries);
  await fs.writeFile(
    manifestPath,
    `${JSON.stringify(
      {
        frameSize,
        frameCounts,
        artPass,
        generatedAt: new Date().toISOString(),
        entries: orderedEntries,
      },
      null,
      2,
    )}\n`,
  );

  const coverage = await auditManifest(orderedEntries);
  const coveragePath = path.join(reviewDir, "player_weapon_variants_baked_v1_coverage.json");
  await fs.writeFile(coveragePath, `${JSON.stringify(coverage, null, 2)}\n`);
  const previewPath = path.join(reviewDir, "player_weapon_variants_baked_v1_preview.png");
  await writePreviewSheet(previewPath, orderedEntries);

  console.log(
    JSON.stringify(
      {
        generated,
        preserved,
        manifestEntries: orderedEntries.length,
        completePairs: coverage.summary.completePairs,
        expectedPairs: coverage.summary.expectedPairs,
        previewPath,
        coveragePath,
      },
      null,
      2,
    ),
  );
}

async function readJsonIfExists(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

async function readCharacterManifest(manifestName) {
  const manifest = await readJsonIfExists(path.join(playerDir, manifestName));
  if (!manifest || !Array.isArray(manifest.entries)) {
    throw new Error(`Missing or invalid character manifest: ${manifestName}`);
  }
  return manifest;
}

async function getBaseFrames(cache, manifest, character, action, direction) {
  const cacheKey = `${character.legacyId}:${action}:${direction}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const entry = manifest.entries.find((item) => item.action === action && item.direction === direction);
  if (!entry?.url) {
    throw new Error(`Missing base art entry for ${character.legacyId}/${action}/${direction}`);
  }

  const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
  const expectedFrames = frameCounts[action];
  const meta = await sharp(filePath).metadata();
  if (meta.width !== frameSize * expectedFrames || meta.height !== frameSize) {
    throw new Error(
      `Invalid base spritesheet ${entry.url}: expected ${frameSize * expectedFrames}x${frameSize}, got ${
        meta.width
      }x${meta.height}`,
    );
  }

  const frames = [];
  for (let frameIndex = 0; frameIndex < expectedFrames; frameIndex += 1) {
    frames.push(
      await sharp(filePath)
        .extract({ left: frameIndex * frameSize, top: 0, width: frameSize, height: frameSize })
        .ensureAlpha()
        .png()
        .toBuffer(),
    );
  }
  cache.set(cacheKey, frames);
  return frames;
}

async function bakeWeaponIntoFrame(frame, weapon, action, direction, frameIndex) {
  const svg = createWeaponSvg(weapon, action, direction, frameIndex);
  return sharp(frame)
    .composite([{ input: Buffer.from(svg), left: 0, top: 0 }])
    .png()
    .toBuffer();
}

function createWeaponSvg(weapon, action, direction, frameIndex) {
  const frameCount = frameCounts[action];
  const progress = frameCount <= 1 ? 0 : frameIndex / (frameCount - 1);
  const angle = getWeaponAngle(action, direction, progress);
  const forward = { x: Math.cos(angle), y: Math.sin(angle) };
  const side = { x: -forward.y, y: forward.x };
  const runPhase = action === "run" ? Math.sin(progress * Math.PI * 2) : 0;
  const attackPush =
    action === "lightAttack" ? 10 * strikeCurve(progress) : action === "heavyAttack" ? 16 * strikeCurve(progress) : 0;
  const deathDrop = action === "death" ? progress * 8 : 0;
  const hurtPull = action === "hurt" ? -5 * (1 - progress) : 0;
  const origin = {
    x: 64 + forward.x * (5 + attackPush + hurtPull) + side.x * (4 + runPhase * 2),
    y: 67 + forward.y * (5 + attackPush + hurtPull) + side.y * (4 + runPhase * 2) + deathDrop,
  };

  const body = drawWeapon(weapon, origin, forward, side, action, progress);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${frameSize}" height="${frameSize}" viewBox="0 0 ${frameSize} ${frameSize}">${body}</svg>`;
}

function getWeaponAngle(action, direction, progress) {
  const base = angleByDirection[direction];
  if (action === "lightAttack") return base - 0.42 + strikeCurve(progress) * 0.88;
  if (action === "heavyAttack") return base - 0.68 + strikeCurve(progress) * 1.28;
  if (action === "hurt") return base + 0.35;
  if (action === "death") return base + Math.PI / 2;
  return base - 0.12;
}

function drawWeapon(weapon, origin, forward, side, action, progress) {
  switch (weapon) {
    case "sword":
      return drawSword(origin, forward, side, action);
    case "saber":
      return drawSaber(origin, forward, side, action, progress);
    case "spear":
      return drawSpear(origin, forward, side, action);
    case "crossbow":
      return drawCrossbow(origin, forward, side);
    case "bell":
      return drawBell(origin, forward, side, action, progress);
    case "whisk":
      return drawWhisk(origin, forward, side, action, progress);
    default:
      return "";
  }
}

function drawSword(origin, forward, side, action) {
  const reach = action === "heavyAttack" ? 44 : action === "lightAttack" ? 38 : 31;
  const guardA = point(origin, side, -5);
  const guardB = point(origin, side, 5);
  const tip = point(origin, forward, reach);
  const hilt = point(origin, forward, -7);
  return [
    line(hilt, tip, "#e7dfc9", action === "heavyAttack" ? 4.4 : 3.4, "round"),
    line(origin, tip, "#fbf7df", 1.2, "round"),
    line(guardA, guardB, "#806045", 3, "round"),
  ].join("");
}

function drawSaber(origin, forward, side, action, progress) {
  const reach = action === "heavyAttack" ? 48 : action === "lightAttack" ? 42 : 34;
  const width = action === "heavyAttack" ? 5.6 : 4.6;
  const tip = add(point(origin, forward, reach), scale(side, 4));
  const mid = add(point(origin, forward, reach * 0.52), scale(side, 7 + Math.sin(progress * Math.PI) * 2));
  const hilt = point(origin, forward, -7);
  const guardA = point(origin, side, -5);
  const guardB = point(origin, side, 5);
  return [
    `<path d="M ${origin.x.toFixed(1)} ${origin.y.toFixed(1)} Q ${mid.x.toFixed(1)} ${mid.y.toFixed(1)} ${tip.x.toFixed(
      1,
    )} ${tip.y.toFixed(1)}" fill="none" stroke="#d6b1a6" stroke-width="${width}" stroke-linecap="round"/>`,
    `<path d="M ${origin.x.toFixed(1)} ${origin.y.toFixed(1)} Q ${mid.x.toFixed(1)} ${mid.y.toFixed(1)} ${tip.x.toFixed(
      1,
    )} ${tip.y.toFixed(1)}" fill="none" stroke="#fff0de" stroke-width="1.4" stroke-linecap="round"/>`,
    line(hilt, origin, "#4a2a20", 3.2, "round"),
    line(guardA, guardB, "#7a4d34", 3, "round"),
  ].join("");
}

function drawSpear(origin, forward, side, action) {
  const back = point(origin, forward, action === "heavyAttack" ? -34 : -28);
  const tipBase = point(origin, forward, action === "heavyAttack" ? 56 : 48);
  const tip = point(origin, forward, action === "heavyAttack" ? 68 : 58);
  const bladeA = add(tipBase, scale(side, 5));
  const bladeB = add(tipBase, scale(side, -5));
  return [
    line(back, tipBase, "#6b4b2c", 3, "round"),
    line(add(tipBase, scale(side, -4.5)), add(tipBase, scale(side, 4.5)), "#8a6840", 2.2, "round"),
    `<polygon points="${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${bladeA.x.toFixed(1)},${bladeA.y.toFixed(
      1,
    )} ${bladeB.x.toFixed(1)},${bladeB.y.toFixed(1)}" fill="#dce9e7" stroke="#657b80" stroke-width="1"/>`,
  ].join("");
}

function drawCrossbow(origin, forward, side) {
  const nose = point(origin, forward, 30);
  const back = point(origin, forward, -11);
  const left = add(point(origin, forward, 6), scale(side, -18));
  const right = add(point(origin, forward, 6), scale(side, 18));
  const stockA = add(back, scale(side, -4));
  const stockB = add(back, scale(side, 4));
  const bodyA = add(point(origin, forward, 2), scale(side, -8));
  const bodyB = add(point(origin, forward, 15), scale(side, 0));
  const bodyC = add(point(origin, forward, 2), scale(side, 8));
  return [
    line(back, nose, "#6b4a2f", 5.2, "round"),
    line(left, right, "#40362e", 4.2, "round"),
    line(left, nose, "#d8c8a8", 1.1, "round"),
    line(right, nose, "#d8c8a8", 1.1, "round"),
    `<polygon points="${stockA.x.toFixed(1)},${stockA.y.toFixed(1)} ${bodyA.x.toFixed(1)},${bodyA.y.toFixed(
      1,
    )} ${bodyB.x.toFixed(1)},${bodyB.y.toFixed(1)} ${bodyC.x.toFixed(1)},${bodyC.y.toFixed(
      1,
    )} ${stockB.x.toFixed(1)},${stockB.y.toFixed(1)}" fill="#7b5131" stroke="#30271e" stroke-width="1"/>`,
    line(point(origin, forward, 10), point(origin, forward, 39), "#e9dcc0", 1.7, "round"),
  ].join("");
}

function drawBell(origin, forward, side, action, progress) {
  const swing = Math.sin(progress * Math.PI * 2) * (action === "run" ? 4 : 2);
  const handle = add(point(origin, forward, 12), scale(side, 8));
  const bellCenter = add(point(origin, forward, 20 + swing), scale(side, 11));
  const clapper = add(bellCenter, scale(forward, 5));
  return [
    line(origin, handle, "#72522b", 2.4, "round"),
    `<ellipse cx="${bellCenter.x.toFixed(1)}" cy="${bellCenter.y.toFixed(1)}" rx="7.5" ry="8.5" fill="#d0a647" stroke="#5d421d" stroke-width="1.2"/>`,
    `<path d="M ${(bellCenter.x - 6).toFixed(1)} ${(bellCenter.y + 3).toFixed(1)} Q ${bellCenter.x.toFixed(1)} ${(
      bellCenter.y + 8
    ).toFixed(1)} ${(bellCenter.x + 6).toFixed(1)} ${(bellCenter.y + 3).toFixed(
      1,
    )}" fill="none" stroke="#f3d575" stroke-width="1.3"/>`,
    `<circle cx="${clapper.x.toFixed(1)}" cy="${clapper.y.toFixed(1)}" r="2.2" fill="#f4db78"/>`,
  ].join("");
}

function drawWhisk(origin, forward, side, action, progress) {
  const handleEnd = point(origin, forward, 28);
  const handleBack = point(origin, forward, -8);
  const brushRoot = point(origin, forward, 30);
  const spread = action === "heavyAttack" ? 17 : 13;
  const flow = Math.sin(progress * Math.PI) * 5;
  const strands = [];
  for (let index = -3; index <= 3; index += 1) {
    const tip = add(point(brushRoot, forward, 23 + Math.abs(index) * 2 + flow), scale(side, index * (spread / 3)));
    const control = add(point(brushRoot, forward, 12 + flow), scale(side, index * 3.5));
    strands.push(
      `<path d="M ${brushRoot.x.toFixed(1)} ${brushRoot.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y.toFixed(
        1,
      )} ${tip.x.toFixed(1)} ${tip.y.toFixed(1)}" fill="none" stroke="#d8e8df" stroke-width="1.6" stroke-linecap="round"/>`,
    );
  }
  return [
    line(handleBack, handleEnd, "#6b4d35", 3.4, "round"),
    line(origin, handleEnd, "#d2c0a0", 1, "round"),
    ...strands,
  ].join("");
}

function strikeCurve(progress) {
  const start = 0.18;
  const end = 0.78;
  const value = Math.max(0, Math.min(1, (progress - start) / (end - start)));
  return value * value * (3 - 2 * value);
}

function point(origin, forward, distance) {
  return { x: origin.x + forward.x * distance, y: origin.y + forward.y * distance };
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

function scale(v, amount) {
  return { x: v.x * amount, y: v.y * amount };
}

function line(a, b, color, width, cap) {
  return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(
    1,
  )}" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}"/>`;
}

async function writeSpritesheet(outPath, frames) {
  await sharp({
    create: {
      width: frameSize * frames.length,
      height: frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(frames.map((input, index) => ({ input, left: index * frameSize, top: 0 })))
    .png()
    .toFile(outPath);
}

async function auditManifest(entries) {
  const expectedKeys = new Set();
  const validKeys = new Set();
  const missingFiles = [];
  const invalidSheets = [];

  for (const character of characters) {
    for (const weapon of weapons) {
      for (const action of actions) {
        for (const direction of directions) {
          expectedKeys.add(getEntryKey(character.legacyId, weapon, action, direction));
        }
      }
    }
  }

  for (const entry of entries) {
    if (!weapons.includes(entry.weapon)) continue;
    const key = getEntryKey(entry.character, entry.weapon, entry.action, entry.direction);
    if (!expectedKeys.has(key)) continue;
    const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
    try {
      const meta = await sharp(filePath).metadata();
      if (meta.width === frameSize * frameCounts[entry.action] && meta.height === frameSize) {
        validKeys.add(key);
      } else {
        invalidSheets.push({ key, url: entry.url, width: meta.width ?? 0, height: meta.height ?? 0 });
      }
    } catch {
      missingFiles.push({ key, url: entry.url });
    }
  }

  const missingKeys = [...expectedKeys].filter((key) => !validKeys.has(key));
  const completePairs = countCompletePairs(validKeys);
  return {
    summary: {
      expectedPairs: characters.length * weapons.length,
      completePairs,
      expectedSheets: expectedKeys.size,
      validSheets: validKeys.size,
      missingSheets: missingKeys.length,
      missingFiles: missingFiles.length,
      invalidSheets: invalidSheets.length,
    },
    missingKeys,
    missingFiles,
    invalidSheets,
  };
}

function countCompletePairs(validKeys) {
  let complete = 0;
  for (const character of characters) {
    for (const weapon of weapons) {
      const allPresent = actions.every((action) =>
        directions.every((direction) => validKeys.has(getEntryKey(character.legacyId, weapon, action, direction))),
      );
      if (allPresent) complete += 1;
    }
  }
  return complete;
}

async function writePreviewSheet(outPath, entries) {
  const cellWidth = 136;
  const cellHeight = 164;
  const labelHeight = 26;
  const width = weapons.length * cellWidth;
  const height = characters.length * cellHeight + labelHeight;
  const composites = [
    {
      input: Buffer.from(
        `<svg width="${width}" height="${labelHeight}" xmlns="http://www.w3.org/2000/svg">${weapons
          .map(
            (weapon, index) =>
              `<text x="${index * cellWidth + 8}" y="18" font-family="Arial" font-size="16" fill="#222">${weapon}</text>`,
          )
          .join("")}</svg>`,
      ),
      left: 0,
      top: 0,
    },
  ];

  for (let row = 0; row < characters.length; row += 1) {
    const character = characters[row];
    for (let col = 0; col < weapons.length; col += 1) {
      const weapon = weapons[col];
      const entry = findPreviewEntry(entries, character.legacyId, weapon);
      if (!entry) continue;
      const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
      const frameIndex = Math.min(3, frameCounts[entry.action] - 1);
      const frame = await sharp(filePath)
        .extract({ left: frameIndex * frameSize, top: 0, width: frameSize, height: frameSize })
        .png()
        .toBuffer();
      const x = col * cellWidth + 4;
      const y = labelHeight + row * cellHeight;
      composites.push({ input: frame, left: x + 2, top: y + 24 });
      composites.push({
        input: Buffer.from(
          `<svg width="${cellWidth}" height="${cellHeight}" xmlns="http://www.w3.org/2000/svg"><text x="6" y="17" font-family="Arial" font-size="14" fill="#222">${character.legacyId}</text></svg>`,
        ),
        left: x,
        top: y,
      });
    }
  }

  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 238, g: 232, b: 212, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath);
}

function findPreviewEntry(entries, character, weapon) {
  const preferred = ["run:right", "run:downRight", "lightAttack:right", "idle:right"];
  for (const token of preferred) {
    const [action, direction] = token.split(":");
    const match = entries.find(
      (entry) =>
        entry.character === character &&
        entry.weapon === weapon &&
        entry.action === action &&
        entry.direction === direction,
    );
    if (match) return match;
  }
  return null;
}

function sortManifestEntries(entries) {
  const characterOrder = new Map([
    ...characters.map((character, index) => [character.legacyId, index]),
    ["unarmed", 99],
  ]);
  const weaponOrder = new Map([...weapons.map((weapon, index) => [weapon, index]), ["unarmed", 90], ["staff", 91]]);
  const actionOrder = new Map(actions.map((action, index) => [action, index]));
  const directionOrder = new Map(directions.map((direction, index) => [direction, index]));
  return [...entries].sort((a, b) => {
    return (
      (characterOrder.get(a.character) ?? 100) - (characterOrder.get(b.character) ?? 100) ||
      (weaponOrder.get(a.weapon) ?? 100) - (weaponOrder.get(b.weapon) ?? 100) ||
      (actionOrder.get(a.action) ?? 100) - (actionOrder.get(b.action) ?? 100) ||
      (directionOrder.get(a.direction) ?? 100) - (directionOrder.get(b.direction) ?? 100)
    );
  });
}

function isManifestEntry(entry) {
  return (
    typeof entry?.character === "string" &&
    typeof entry.weapon === "string" &&
    actions.includes(entry.action) &&
    directions.includes(entry.direction) &&
    typeof entry.url === "string"
  );
}

function getEntryKey(character, weapon, action, direction) {
  return `${character}:${weapon}:${action}:${direction}`;
}

function toSnake(value) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}
