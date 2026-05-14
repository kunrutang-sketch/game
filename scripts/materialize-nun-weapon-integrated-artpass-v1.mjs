#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const playerDir = path.join(rootDir, "public", "assets", "characters", "player");
const variantDir = path.join(playerDir, "weapon_variants");
const manifestPath = path.join(variantDir, "player_weapon_variants_manifest.json");
const reviewDir = path.join(rootDir, "output", "ai-art", "player", "review");

const frameSize = 128;
const character = "nun";
const artVersion = "v1";
const frameCounts = {
  idle: 4,
  run: 8,
  lightAttack: 6,
  heavyAttack: 8,
};
const actions = Object.keys(frameCounts);
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const weapons = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];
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
  await fs.mkdir(variantDir, { recursive: true });
  await fs.mkdir(reviewDir, { recursive: true });

  const manifest = await readManifest();
  const existingEntries = Array.isArray(manifest.entries) ? manifest.entries : [];
  const entriesByKey = new Map(existingEntries.map((entry) => [entryKey(entry), { ...entry }]));
  const generated = [];
  const baseFrameCache = new Map();

  for (const weapon of weapons) {
    for (const action of actions) {
      for (const direction of directions) {
        const frames = await getBaseFrames(baseFrameCache, action, direction);
        const integratedFrames = [];
        for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
          integratedFrames.push(await integrateFrame(frames[frameIndex], weapon, action, direction, frameIndex));
        }

        const fileName = `player_${character}_${weapon}_${toSnake(action)}_${toSnake(direction)}_artpass_${artVersion}.png`;
        const outPath = path.join(variantDir, fileName);
        await writeSpritesheet(outPath, integratedFrames);

        const entry = {
          character,
          weapon,
          action,
          direction,
          url: `/assets/characters/player/weapon_variants/${fileName}`,
          artPass: `gpt-image-2-nun-${weapon}-integrated-${action}-v1`,
        };
        entriesByKey.set(entryKey(entry), entry);
        generated.push(entry);
      }
    }
  }

  const entries = sortEntries([...entriesByKey.values()]);
  await fs.writeFile(
    manifestPath,
    `${JSON.stringify(
      {
        ...manifest,
        frameSize,
        frameCounts: {
          ...(manifest.frameCounts ?? {}),
          ...frameCounts,
        },
        artPass: appendArtPasses(manifest.artPass),
        generatedAt: new Date().toISOString(),
        entries,
      },
      null,
      2,
    )}\n`,
  );

  const audit = await auditGenerated(generated);
  const previewPath = path.join(reviewDir, "player_nun_weapon_integrated_artpass_v1_preview.png");
  await writePreviewSheet(previewPath, generated);
  console.log(
    JSON.stringify(
      {
        generated: generated.length,
        manifestEntries: entries.length,
        validGeneratedSheets: audit.valid,
        invalidGeneratedSheets: audit.invalid,
        previewPath,
        manifestPath,
      },
      null,
      2,
    ),
  );
}

async function readManifest() {
  try {
    return JSON.parse(await fs.readFile(manifestPath, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") {
      return {
        frameSize,
        frameCounts,
        entries: [],
      };
    }
    throw error;
  }
}

async function getBaseFrames(cache, action, direction) {
  const cacheKey = `${action}:${direction}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const fileName = `player_nun_${toSnake(action)}_${toSnake(direction)}_artpass_v1.png`;
  const sourcePath = path.join(playerDir, fileName);
  const expectedFrames = frameCounts[action];
  const meta = await sharp(sourcePath).metadata();
  if (meta.width !== expectedFrames * frameSize || meta.height !== frameSize) {
    throw new Error(
      `Invalid base spritesheet ${fileName}: expected ${expectedFrames * frameSize}x${frameSize}, got ${
        meta.width
      }x${meta.height}`,
    );
  }

  const frames = [];
  for (let frameIndex = 0; frameIndex < expectedFrames; frameIndex += 1) {
    frames.push(
      await sharp(sourcePath)
        .extract({ left: frameIndex * frameSize, top: 0, width: frameSize, height: frameSize })
        .ensureAlpha()
        .png()
        .toBuffer(),
    );
  }
  cache.set(cacheKey, frames);
  return frames;
}

async function integrateFrame(baseFrame, weapon, action, direction, frameIndex) {
  const frameCount = frameCounts[action];
  const progress = frameCount <= 1 ? 0 : frameIndex / (frameCount - 1);
  const spec = createPoseSpec(weapon, action, direction, progress);
  const rearSvg = createLayerSvg(weapon, spec, "rear");
  const frontSvg = createLayerSvg(weapon, spec, "front");
  const shiftedBase = await shiftBaseFrame(baseFrame, spec.bodyOffset);

  return sharp({
    create: {
      width: frameSize,
      height: frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: Buffer.from(rearSvg), left: 0, top: 0 },
      { input: shiftedBase, left: 0, top: 0 },
      { input: Buffer.from(frontSvg), left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
}

async function shiftBaseFrame(baseFrame, offset) {
  if (!offset.x && !offset.y) return baseFrame;
  return sharp({
    create: {
      width: frameSize,
      height: frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: baseFrame, left: Math.round(offset.x), top: Math.round(offset.y) }])
    .png()
    .toBuffer();
}

function createPoseSpec(weapon, action, direction, progress) {
  const baseAngle = angleByDirection[direction];
  const angle = getWeaponAngle(weapon, action, baseAngle, progress);
  const forward = unit(angle);
  const side = { x: -forward.y, y: forward.x };
  const runPhase = action === "run" ? Math.sin(progress * Math.PI * 2) : 0;
  const attack = action === "lightAttack" ? strikeCurve(progress) : action === "heavyAttack" ? heavyCurve(progress) : 0;
  const charge = action === "heavyAttack" ? Math.sin(progress * Math.PI) : 0;
  const thrustBias = weapon === "spear" || weapon === "crossbow" ? 1.25 : 0.9;
  const attackPush = attack * (action === "heavyAttack" ? 18 : 11) * thrustBias;
  const weaponSide = weapon === "bell" || weapon === "whisk" ? 8 : weapon === "crossbow" ? 2 : 5;
  const stanceWeight = getStanceWeight(weapon);
  const bodyOffset = {
    x: Math.round(forward.x * charge * stanceWeight.x + side.x * runPhase * 1.1),
    y: Math.round(forward.y * charge * stanceWeight.y + Math.abs(runPhase) * 0.35),
  };
  const origin = {
    x: 64 + forward.x * (6 + attackPush) + side.x * (weaponSide + runPhase * 1.8) - bodyOffset.x,
    y: 67 + forward.y * (5 + attackPush) + side.y * (weaponSide + runPhase * 1.4) - bodyOffset.y,
  };
  const shoulder = {
    x: 64 + side.x * (weapon === "spear" ? -5 : -3) + forward.x * (direction.startsWith("up") ? -2 : 0) - bodyOffset.x,
    y: 58 + side.y * (weapon === "spear" ? -5 : -3) + forward.y * 1.5 - bodyOffset.y,
  };
  const secondHandDistance = weapon === "spear" ? -18 : weapon === "crossbow" ? -10 : -8;

  return {
    action,
    direction,
    progress,
    forward,
    side,
    origin,
    shoulder,
    gripA: origin,
    gripB: point(origin, forward, secondHandDistance),
    bodyOffset,
    rearDominant: direction === "up" || direction === "upLeft" || direction === "upRight",
  };
}

function getWeaponAngle(weapon, action, base, progress) {
  if (weapon === "crossbow") {
    if (action === "lightAttack" || action === "heavyAttack") return base;
    return base - 0.08;
  }
  if (weapon === "spear") {
    if (action === "lightAttack") return base - 0.08 + strikeCurve(progress) * 0.16;
    if (action === "heavyAttack") return base - 0.22 + heavyCurve(progress) * 0.42;
    return base - 0.05;
  }
  if (weapon === "bell") {
    const swing = Math.sin(progress * Math.PI * 2) * (action === "run" ? 0.24 : 0.14);
    if (action === "heavyAttack") return base - 0.45 + heavyCurve(progress) * 0.9 + swing;
    if (action === "lightAttack") return base - 0.22 + strikeCurve(progress) * 0.48 + swing;
    return base + 0.38 + swing;
  }
  if (weapon === "whisk") {
    if (action === "lightAttack") return base - 0.45 + strikeCurve(progress) * 0.95;
    if (action === "heavyAttack") return base - 0.82 + heavyCurve(progress) * 1.45;
    return base - 0.18;
  }
  if (action === "lightAttack") return base - 0.48 + strikeCurve(progress) * 0.95;
  if (action === "heavyAttack") return base - 0.78 + heavyCurve(progress) * 1.46;
  return base - 0.12;
}

function getStanceWeight(weapon) {
  if (weapon === "spear") return { x: 2.6, y: 1.8 };
  if (weapon === "saber") return { x: 1.8, y: 1.2 };
  if (weapon === "crossbow") return { x: 1.3, y: 0.9 };
  if (weapon === "whisk") return { x: 1.1, y: 0.8 };
  if (weapon === "bell") return { x: 0.8, y: 0.6 };
  return { x: 1.4, y: 1.0 };
}

function createLayerSvg(weapon, spec, layer) {
  const elements = [];
  const weaponOnRear = false;
  if (layer === "rear" && weaponOnRear) elements.push(drawWeapon(weapon, spec, 0.78));
  if (layer === "rear" && !weaponOnRear) elements.push(drawRearSleeve(spec));
  if (layer === "front") {
    elements.push(drawSleevesAndHands(weapon, spec));
    if (!weaponOnRear) elements.push(drawWeapon(weapon, spec, 1));
    if (weaponOnRear) elements.push(drawWeaponHighlights(weapon, spec));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${frameSize}" height="${frameSize}" viewBox="0 0 ${frameSize} ${frameSize}" shape-rendering="geometricPrecision">${elements.join(
    "",
  )}</svg>`;
}

function drawRearSleeve(spec) {
  const elbow = add(point(spec.shoulder, spec.forward, 10), scale(spec.side, -4));
  const wrist = point(spec.gripB, spec.forward, 1);
  return line(elbow, wrist, "#7c908a", 4.6, "round", 0.75);
}

function drawSleevesAndHands(weapon, spec) {
  const sleeveColor = "#8aa7a1";
  const sleeveShade = "#5f746f";
  const cuff = "#c7d3cc";
  const skin = "#d6b08e";
  const shoulderA = add(spec.shoulder, scale(spec.side, 5));
  const wristA = point(spec.gripA, spec.forward, -2);
  const elbowA = add(mid(shoulderA, wristA), scale(spec.side, 4));
  const armA = polyline([shoulderA, elbowA, wristA], sleeveColor, 5.4, "round", 0.96);
  const armAShade = polyline([shoulderA, elbowA, wristA], sleeveShade, 2.2, "round", 0.8);
  const handA = circle(spec.gripA, weapon === "crossbow" ? 3.2 : 2.8, skin, "#735848");
  const cuffA = circle(point(wristA, spec.forward, -2), 3.8, cuff, sleeveShade, 0.9);

  const pieces = [armA, armAShade, cuffA, handA];
  if (weapon === "spear" || weapon === "crossbow") {
    const shoulderB = add(spec.shoulder, scale(spec.side, -8));
    const wristB = spec.gripB;
    const elbowB = add(mid(shoulderB, wristB), scale(spec.side, -5));
    pieces.unshift(polyline([shoulderB, elbowB, wristB], "#718780", 4.8, "round", 0.9));
    pieces.push(circle(point(wristB, spec.forward, 1), 2.8, skin, "#735848"));
    pieces.push(circle(point(wristB, spec.forward, -2), 3.4, cuff, sleeveShade, 0.86));
  }
  if (weapon === "bell" || weapon === "whisk") {
    const charm = point(spec.gripA, spec.forward, -7);
    pieces.push(line(charm, add(charm, scale(spec.side, 6)), "#d6c2a3", 1.3, "round", 0.8));
  }
  return pieces.join("");
}

function drawWeapon(weapon, spec, opacity) {
  switch (weapon) {
    case "sword":
      return drawSword(spec, opacity);
    case "saber":
      return drawSaber(spec, opacity);
    case "spear":
      return drawSpear(spec, opacity);
    case "crossbow":
      return drawCrossbow(spec, opacity);
    case "bell":
      return drawBell(spec, opacity);
    case "whisk":
      return drawWhisk(spec, opacity);
    default:
      return "";
  }
}

function drawWeaponHighlights(weapon, spec) {
  if (weapon === "spear") {
    return [
      circle(spec.gripA, 2.5, "#d6b08e", "#735848", 0.9),
      circle(spec.gripB, 2.3, "#d6b08e", "#735848", 0.9),
    ].join("");
  }
  if (weapon === "crossbow") return circle(spec.gripA, 2.8, "#d6b08e", "#735848", 0.9);
  return "";
}

function drawSword(spec, opacity) {
  const reach = spec.action === "heavyAttack" ? 47 : spec.action === "lightAttack" ? 40 : 33;
  const tip = point(spec.origin, spec.forward, reach);
  const root = point(spec.origin, spec.forward, 1);
  const hilt = point(spec.origin, spec.forward, -9);
  const guardA = add(spec.origin, scale(spec.side, -6));
  const guardB = add(spec.origin, scale(spec.side, 6));
  const tasselRoot = point(hilt, spec.forward, -2);
  return [
    line(root, tip, "#f1f5f2", 3.1, "round", opacity),
    line(root, tip, "#aab8b8", 1.1, "round", opacity),
    line(guardA, guardB, "#d8b35d", 2.5, "round", opacity),
    line(hilt, spec.origin, "#594332", 4.2, "round", opacity),
    line(tasselRoot, add(tasselRoot, scale(spec.side, 7)), "#b74335", 1.7, "round", opacity),
    line(tasselRoot, add(point(tasselRoot, spec.forward, -4), scale(spec.side, 5)), "#cc5a42", 1.3, "round", opacity),
  ].join("");
}

function drawSaber(spec, opacity) {
  const reach = spec.action === "heavyAttack" ? 44 : spec.action === "lightAttack" ? 38 : 31;
  const root = point(spec.origin, spec.forward, 2);
  const tip = add(point(spec.origin, spec.forward, reach), scale(spec.side, 6));
  const control = add(point(spec.origin, spec.forward, reach * 0.58), scale(spec.side, 7));
  const back = add(point(spec.origin, spec.forward, reach * 0.76), scale(spec.side, -2));
  const hilt = point(spec.origin, spec.forward, -9);
  return [
    `<path d="M ${root.x.toFixed(1)} ${root.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y.toFixed(
      1,
    )} ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} Q ${back.x.toFixed(1)} ${back.y.toFixed(1)} ${root.x.toFixed(
      1,
    )} ${root.y.toFixed(1)}" fill="#8f9a9b" stroke="#384044" stroke-width="1.3" opacity="${opacity}"/>`,
    `<path d="M ${root.x.toFixed(1)} ${root.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y.toFixed(
      1,
    )} ${tip.x.toFixed(1)} ${tip.y.toFixed(1)}" fill="none" stroke="#d6dddd" stroke-width="1.4" opacity="${opacity}"/>`,
    line(hilt, spec.origin, "#543b29", 4.4, "round", opacity),
    line(
      add(spec.origin, scale(spec.side, -5)),
      add(spec.origin, scale(spec.side, 5)),
      "#b8944d",
      2.4,
      "round",
      opacity,
    ),
  ].join("");
}

function drawSpear(spec, opacity) {
  const back = point(spec.origin, spec.forward, -33);
  const headBase = point(spec.origin, spec.forward, 49);
  const tip = point(spec.origin, spec.forward, 61);
  const headLeft = add(headBase, scale(spec.side, -5));
  const headRight = add(headBase, scale(spec.side, 5));
  const tassel = point(spec.origin, spec.forward, 43);
  return [
    line(back, tip, "#7b5734", 3.2, "round", opacity),
    line(back, tip, "#bd9160", 1.1, "round", opacity),
    `<path d="M ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} L ${headLeft.x.toFixed(1)} ${headLeft.y.toFixed(
      1,
    )} L ${headRight.x.toFixed(1)} ${headRight.y.toFixed(1)} Z" fill="#e8eeee" stroke="#566268" stroke-width="1.1" opacity="${opacity}"/>`,
    line(tassel, add(point(tassel, spec.forward, 8), scale(spec.side, 8)), "#b8342f", 2.4, "round", opacity),
    line(tassel, add(point(tassel, spec.forward, 7), scale(spec.side, -8)), "#d24d3f", 2.0, "round", opacity),
    line(tassel, add(point(tassel, spec.forward, 3), scale(spec.side, 10)), "#8f2728", 1.4, "round", opacity),
  ].join("");
}

function drawCrossbow(spec, opacity) {
  const center = point(spec.origin, spec.forward, 13);
  const nose = point(center, spec.forward, 21);
  const stock = point(center, spec.forward, -17);
  const bowA = add(point(center, spec.forward, 6), scale(spec.side, -18));
  const bowB = add(point(center, spec.forward, 6), scale(spec.side, 18));
  const bodyA = add(point(center, spec.forward, -8), scale(spec.side, -5));
  const bodyB = add(point(center, spec.forward, 12), scale(spec.side, -6));
  const bodyC = add(point(center, spec.forward, 16), scale(spec.side, 5));
  const bodyD = add(point(center, spec.forward, -9), scale(spec.side, 5));
  const trigger = add(point(center, spec.forward, -2), scale(spec.side, 7));
  return [
    line(stock, center, "#62442c", 5.5, "round", opacity),
    `<polygon points="${bodyA.x.toFixed(1)},${bodyA.y.toFixed(1)} ${bodyB.x.toFixed(1)},${bodyB.y.toFixed(
      1,
    )} ${bodyC.x.toFixed(1)},${bodyC.y.toFixed(1)} ${bodyD.x.toFixed(1)},${bodyD.y.toFixed(
      1,
    )}" fill="#8a5b35" stroke="#2e241f" stroke-width="1.2" opacity="${opacity}"/>`,
    line(bowA, bowB, "#46352a", 3.8, "round", opacity),
    line(bowA, nose, "#d9cfbb", 1.2, "round", opacity),
    line(bowB, nose, "#d9cfbb", 1.2, "round", opacity),
    line(point(center, spec.forward, -9), nose, "#e7dec8", 1.6, "round", opacity),
    line(trigger, add(trigger, scale(spec.forward, -5)), "#c9aa68", 1.6, "round", opacity),
  ].join("");
}

function drawBell(spec, opacity) {
  const handleEnd = point(spec.origin, spec.forward, 14);
  const bellCenter = add(point(spec.origin, spec.forward, 23), scale(spec.side, 9));
  const mouthA = add(point(bellCenter, spec.forward, 8), scale(spec.side, -7));
  const mouthB = add(point(bellCenter, spec.forward, 8), scale(spec.side, 7));
  const crown = point(bellCenter, spec.forward, -8);
  const sideA = add(bellCenter, scale(spec.side, -6));
  const sideB = add(bellCenter, scale(spec.side, 6));
  const clapper = point(bellCenter, spec.forward, 9);
  return [
    line(spec.origin, handleEnd, "#695032", 3.6, "round", opacity),
    `<path d="M ${crown.x.toFixed(1)} ${crown.y.toFixed(1)} Q ${sideA.x.toFixed(1)} ${sideA.y.toFixed(
      1,
    )} ${mouthA.x.toFixed(1)} ${mouthA.y.toFixed(1)} L ${mouthB.x.toFixed(1)} ${mouthB.y.toFixed(
      1,
    )} Q ${sideB.x.toFixed(1)} ${sideB.y.toFixed(1)} ${crown.x.toFixed(1)} ${crown.y.toFixed(
      1,
    )} Z" fill="#d3a64b" stroke="#5f421f" stroke-width="1.2" opacity="${opacity}"/>`,
    line(mouthA, mouthB, "#f1d77b", 1.5, "round", opacity),
    circle(clapper, 2.1, "#f5dc80", "#6b4b24", opacity),
    circle(point(crown, spec.forward, -2), 2.2, "#b88435", "#5f421f", opacity),
  ].join("");
}

function drawWhisk(spec, opacity) {
  const handleBack = point(spec.origin, spec.forward, -10);
  const handleEnd = point(spec.origin, spec.forward, 28);
  const brushRoot = point(spec.origin, spec.forward, 31);
  const flow = (spec.action === "run" ? Math.sin(spec.progress * Math.PI * 2) : Math.sin(spec.progress * Math.PI)) * 4;
  const spread = spec.action === "heavyAttack" ? 18 : 13;
  const strands = [];
  for (let index = -4; index <= 4; index += 1) {
    const control = add(point(brushRoot, spec.forward, 12 + flow), scale(spec.side, index * 3));
    const tip = add(
      point(brushRoot, spec.forward, 22 + Math.abs(index) * 1.5 + flow),
      scale(spec.side, (index * spread) / 4),
    );
    strands.push(
      `<path d="M ${brushRoot.x.toFixed(1)} ${brushRoot.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y.toFixed(
        1,
      )} ${tip.x.toFixed(1)} ${tip.y.toFixed(1)}" fill="none" stroke="#dfe9e4" stroke-width="1.6" stroke-linecap="round" opacity="${opacity}"/>`,
    );
  }
  return [
    line(handleBack, handleEnd, "#624832", 3.8, "round", opacity),
    line(spec.origin, handleEnd, "#d1bd96", 1.2, "round", opacity),
    ...strands,
  ].join("");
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
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

async function auditGenerated(entries) {
  let valid = 0;
  const invalid = [];
  for (const entry of entries) {
    const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
    const meta = await sharp(filePath).metadata();
    const expectedWidth = frameSize * frameCounts[entry.action];
    if (meta.width === expectedWidth && meta.height === frameSize && meta.hasAlpha) {
      valid += 1;
    } else {
      invalid.push({ url: entry.url, width: meta.width, height: meta.height, hasAlpha: meta.hasAlpha });
    }
  }
  return { valid, invalid };
}

async function writePreviewSheet(outPath, entries) {
  const cellSize = 132;
  const labelHeight = 24;
  const width = weapons.length * cellSize;
  const height = actions.length * directions.length * cellSize + labelHeight;
  const composites = [
    {
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${labelHeight}">${weapons
          .map(
            (weapon, index) =>
              `<text x="${index * cellSize + 6}" y="17" font-family="Arial" font-size="13" fill="#222">${weapon}</text>`,
          )
          .join("")}</svg>`,
      ),
      left: 0,
      top: 0,
    },
  ];

  for (let row = 0; row < actions.length * directions.length; row += 1) {
    const action = actions[Math.floor(row / directions.length)];
    const direction = directions[row % directions.length];
    const label = `${action} ${direction}`;
    composites.push({
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${cellSize}"><text x="4" y="13" font-family="Arial" font-size="10" fill="#333">${label}</text></svg>`,
      ),
      left: 0,
      top: labelHeight + row * cellSize,
    });
    for (let col = 0; col < weapons.length; col += 1) {
      const weapon = weapons[col];
      const entry = entries.find(
        (item) => item.weapon === weapon && item.action === action && item.direction === direction,
      );
      if (!entry) continue;
      const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
      const sourceFrame = await sharp(filePath)
        .extract({
          left: Math.min(1, frameCounts[action] - 1) * frameSize,
          top: 0,
          width: frameSize,
          height: frameSize,
        })
        .png()
        .toBuffer();
      composites.push({ input: sourceFrame, left: col * cellSize + 2, top: labelHeight + row * cellSize + 4 });
    }
  }

  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 232, g: 226, b: 212, alpha: 1 },
    },
  })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

function sortEntries(entries) {
  const characterOrder = new Map([
    ["male", 0],
    ["female", 1],
    ["monk", 2],
    ["nun", 3],
    ["tangmen", 4],
    ["wudu", 5],
  ]);
  const weaponOrder = new Map(weapons.map((weapon, index) => [weapon, index]));
  const actionOrder = new Map(
    ["idle", "run", "lightAttack", "heavyAttack", "hurt", "death"].map((action, index) => [action, index]),
  );
  const directionOrder = new Map(directions.map((direction, index) => [direction, index]));
  return [...entries].sort(
    (a, b) =>
      (characterOrder.get(a.character) ?? 99) - (characterOrder.get(b.character) ?? 99) ||
      (weaponOrder.get(a.weapon) ?? 99) - (weaponOrder.get(b.weapon) ?? 99) ||
      (actionOrder.get(a.action) ?? 99) - (actionOrder.get(b.action) ?? 99) ||
      (directionOrder.get(a.direction) ?? 99) - (directionOrder.get(b.direction) ?? 99),
  );
}

function appendArtPasses(existing) {
  const current = typeof existing === "string" && existing.length > 0 ? existing : "player-weapon-variants";
  const tags = [];
  for (const weapon of weapons) {
    for (const action of actions) {
      tags.push(`gpt-image-2-nun-${weapon}-integrated-${action}-v1`);
    }
  }
  const parts = new Set(current.split("+").filter(Boolean));
  for (const tag of tags) parts.add(tag);
  return [...parts].join("+");
}

function entryKey(entry) {
  return `${entry.character}:${entry.weapon}:${entry.action}:${entry.direction}`;
}

function toSnake(value) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function strikeCurve(progress) {
  const start = 0.14;
  const end = 0.72;
  const value = clamp01((progress - start) / (end - start));
  return value * value * (3 - 2 * value);
}

function heavyCurve(progress) {
  const windup = progress < 0.38 ? progress / 0.38 : 1;
  const release = progress < 0.38 ? 0 : clamp01((progress - 0.38) / 0.48);
  return Math.max(windup * 0.42, release * release * (3 - 2 * release));
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function unit(angle) {
  return { x: Math.cos(angle), y: Math.sin(angle) };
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

function mid(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function line(a, b, color, width, cap = "round", opacity = 1) {
  return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(
    1,
  )}" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}" opacity="${opacity}"/>`;
}

function polyline(points, color, width, cap = "round", opacity = 1) {
  return `<polyline points="${points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round" opacity="${opacity}"/>`;
}

function circle(center, radius, fill, stroke, opacity = 1) {
  return `<circle cx="${center.x.toFixed(1)}" cy="${center.y.toFixed(1)}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="0.8" opacity="${opacity}"/>`;
}
