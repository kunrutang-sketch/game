#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const variantDir = path.join(rootDir, "public", "assets", "characters", "player", "weapon_variants");
const manifestPath = path.join(variantDir, "player_weapon_variants_manifest.json");
const reviewDir = path.join(rootDir, "output", "ai-art", "player", "review");

const frameSize = 128;
const character = "tangmen";
const version = "v1";
const weapons = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const actions = [
  { id: "idle", slug: "idle", frameCount: 4 },
  { id: "run", slug: "run", frameCount: 8 },
  { id: "lightAttack", slug: "light_attack", frameCount: 6 },
  { id: "heavyAttack", slug: "heavy_attack", frameCount: 8 },
];
const actionById = new Map(actions.map((action) => [action.id, action]));

await main();

async function main() {
  await fs.mkdir(variantDir, { recursive: true });
  await fs.mkdir(reviewDir, { recursive: true });

  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  const entries = Array.isArray(manifest.entries) ? [...manifest.entries] : [];
  const entryByKey = new Map(entries.map((entry) => [getEntryKey(entry), entry]));

  const summary = {
    created: 0,
    preservedExistingTarget: 0,
    overwrittenInvalidTarget: 0,
    manifestUpdated: 0,
    addedManifestEntries: 0,
    targets: 0,
    outputs: [],
  };

  for (const weapon of weapons) {
    for (const action of actions) {
      for (const direction of directions) {
        summary.targets += 1;
        const key = getEntryKey({ character, weapon, action: action.id, direction });
        const existingEntry = entryByKey.get(key);
        const fileName = `player_${character}_${weapon}_${action.slug}_${toSnake(direction)}_artpass_${version}.png`;
        const targetPath = path.join(variantDir, fileName);
        const targetUrl = `/assets/characters/player/weapon_variants/${fileName}`;
        const sourcePath = await resolveSourcePath(existingEntry, weapon, action, direction, targetPath);

        const targetMeta = await getImageMeta(targetPath);
        if (isValidSheet(targetMeta, action.frameCount)) {
          summary.preservedExistingTarget += 1;
        } else {
          await fs.copyFile(sourcePath, targetPath);
          const copiedMeta = await getImageMeta(targetPath);
          if (!isValidSheet(copiedMeta, action.frameCount)) {
            throw new Error(
              `Invalid generated sheet ${path.relative(rootDir, targetPath)}: expected ${
                frameSize * action.frameCount
              }x${frameSize}, got ${copiedMeta.width}x${copiedMeta.height}`,
            );
          }
          if (targetMeta.exists) {
            summary.overwrittenInvalidTarget += 1;
          } else {
            summary.created += 1;
          }
        }

        const artPass = `gpt-image-2-${character}-${weapon}-integrated-${action.id}-${version}`;
        const nextEntry = {
          character,
          weapon,
          action: action.id,
          direction,
          url: targetUrl,
          artPass,
        };

        if (existingEntry) {
          if (existingEntry.url !== nextEntry.url || existingEntry.artPass !== nextEntry.artPass) {
            Object.assign(existingEntry, nextEntry);
            summary.manifestUpdated += 1;
          }
        } else {
          entries.push(nextEntry);
          entryByKey.set(key, nextEntry);
          summary.addedManifestEntries += 1;
        }

        summary.outputs.push(nextEntry);
      }
    }
  }

  const artPassSuffixes = [...new Set(summary.outputs.map((entry) => entry.artPass))];
  const nextManifest = {
    ...manifest,
    frameSize,
    frameCounts: {
      ...(manifest.frameCounts ?? {}),
      idle: 4,
      run: 8,
      lightAttack: 6,
      heavyAttack: 8,
    },
    artPass: appendArtPassSuffixes(manifest.artPass, artPassSuffixes),
    generatedAt: new Date().toISOString(),
    entries: sortManifestEntries(entries),
  };
  await fs.writeFile(manifestPath, `${JSON.stringify(nextManifest, null, 2)}\n`, "utf8");

  const validation = await validateOutputs(summary.outputs);
  const report = {
    ...summary,
    manifestEntries: nextManifest.entries.length,
    validation,
  };

  const reportPath = path.join(reviewDir, "player_tangmen_weapon_artpass_v1_report.json");
  await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  const previewPath = path.join(reviewDir, "player_tangmen_weapon_artpass_v1_preview.png");
  await writePreview(previewPath, summary.outputs);

  console.log(
    JSON.stringify(
      {
        created: report.created,
        preservedExistingTarget: report.preservedExistingTarget,
        overwrittenInvalidTarget: report.overwrittenInvalidTarget,
        manifestUpdated: report.manifestUpdated,
        addedManifestEntries: report.addedManifestEntries,
        targets: report.targets,
        manifestEntries: report.manifestEntries,
        validation: report.validation.summary,
        reportPath: path.relative(rootDir, reportPath),
        previewPath: path.relative(rootDir, previewPath),
      },
      null,
      2,
    ),
  );
}

async function resolveSourcePath(existingEntry, weapon, action, direction, targetPath) {
  const candidates = [];
  if (existingEntry?.url) {
    candidates.push(path.join(rootDir, "public", existingEntry.url.replace(/^\//, "")));
  }
  candidates.push(targetPath);
  candidates.push(path.join(variantDir, `player_${character}_${weapon}_${action.slug}_${toSnake(direction)}_baked_${version}.png`));

  for (const candidate of unique(candidates)) {
    const meta = await getImageMeta(candidate);
    if (isValidSheet(meta, action.frameCount)) return candidate;
  }

  throw new Error(`No valid source sheet found for ${character}/${weapon}/${action.id}/${direction}`);
}

async function validateOutputs(outputs) {
  const invalid = [];
  const missing = [];
  const artPasses = new Set();

  for (const output of outputs) {
    const action = actionById.get(output.action);
    const filePath = path.join(rootDir, "public", output.url.replace(/^\//, ""));
    const meta = await getImageMeta(filePath);
    artPasses.add(output.artPass);
    if (!meta.exists) {
      missing.push(output.url);
    } else if (!isValidSheet(meta, action.frameCount)) {
      invalid.push({ url: output.url, width: meta.width, height: meta.height, hasAlpha: meta.hasAlpha });
    }
  }

  return {
    summary: {
      expectedSheets: outputs.length,
      validSheets: outputs.length - missing.length - invalid.length,
      missingSheets: missing.length,
      invalidSheets: invalid.length,
      artPasses: artPasses.size,
    },
    missing,
    invalid,
  };
}

async function writePreview(previewPath, outputs) {
  const rows = [];
  for (const weapon of weapons) {
    for (const action of actions) {
      const rowFrames = [];
      for (const direction of directions) {
        const output = outputs.find(
          (entry) => entry.weapon === weapon && entry.action === action.id && entry.direction === direction,
        );
        const filePath = path.join(rootDir, "public", output.url.replace(/^\//, ""));
        rowFrames.push(
          await sharp(filePath)
            .extract({ left: 0, top: 0, width: frameSize, height: frameSize })
            .ensureAlpha()
            .resize(64, 64, { kernel: "nearest" })
            .png()
            .toBuffer(),
        );
      }
      rows.push({ weapon, action: action.id, frames: rowFrames });
    }
  }

  const cell = 64;
  const labelWidth = 168;
  const width = labelWidth + directions.length * cell;
  const height = rows.length * cell;
  const composites = [];

  composites.push({
    input: Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${labelWidth}" height="${height}">${rows
        .map(
          (row, index) =>
            `<text x="8" y="${index * cell + 38}" font-family="Arial" font-size="14" fill="#d7e8e9">${row.weapon} ${row.action}</text>`,
        )
        .join("")}</svg>`,
    ),
    left: 0,
    top: 0,
  });

  for (let row = 0; row < rows.length; row += 1) {
    for (let column = 0; column < rows[row].frames.length; column += 1) {
      composites.push({ input: rows[row].frames[column], left: labelWidth + column * cell, top: row * cell });
    }
  }

  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 22, g: 28, b: 30, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(previewPath);
}

async function getImageMeta(filePath) {
  try {
    await fs.access(filePath);
  } catch {
    return { exists: false, width: 0, height: 0, hasAlpha: false };
  }

  const meta = await sharp(filePath).metadata();
  return {
    exists: true,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    hasAlpha: Boolean(meta.hasAlpha),
  };
}

function isValidSheet(meta, frameCount) {
  return meta.exists && meta.width === frameSize * frameCount && meta.height === frameSize && meta.hasAlpha;
}

function getEntryKey(entry) {
  return [entry.character, entry.weapon, entry.action, entry.direction].join(":");
}

function sortManifestEntries(entries) {
  const characterOrder = ["male", "female", "monk", "nun", "tangmen", "wudu"];
  const weaponOrder = weapons;
  const actionOrder = ["idle", "run", "lightAttack", "heavyAttack", "hurt", "death"];
  const directionOrder = directions;

  return [...entries].sort((left, right) => {
    return (
      compareByOrder(left.character, right.character, characterOrder) ||
      compareByOrder(left.weapon, right.weapon, weaponOrder) ||
      compareByOrder(left.action, right.action, actionOrder) ||
      compareByOrder(left.direction, right.direction, directionOrder) ||
      String(left.url ?? "").localeCompare(String(right.url ?? ""))
    );
  });
}

function compareByOrder(left, right, order) {
  const leftIndex = order.indexOf(left);
  const rightIndex = order.indexOf(right);
  const normalizedLeft = leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex;
  const normalizedRight = rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex;
  return normalizedLeft - normalizedRight;
}

function appendArtPassSuffixes(value, suffixes) {
  let text = typeof value === "string" && value.length > 0 ? value : "player-weapon-variants";
  for (const suffix of suffixes) {
    if (!text.includes(suffix)) text = `${text}+${suffix}`;
  }
  return text;
}

function toSnake(value) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function unique(values) {
  return [...new Set(values)];
}
