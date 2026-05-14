#!/usr/bin/env node

import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const generatedDir = path.join(
  "C:",
  "Users",
  "Administrator",
  ".codex",
  "generated_images",
  "019dcc55-8a77-7391-8943-bf42fb1f1008",
);
const assetDir = path.join(rootDir, "public", "assets", "characters", "player");
const variantDir = path.join(assetDir, "weapon_variants");
const sourceDir = path.join(rootDir, "output", "ai-art", "player", "source");
const reviewDir = path.join(rootDir, "output", "ai-art", "player", "review");

const frameSize = 128;
const runFrameCount = 8;
const actions = {
  idle: 4,
  run: 8,
  lightAttack: 6,
  heavyAttack: 8,
  hurt: 3,
  death: 8,
};
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const sourceDirections = ["right", "down", "downRight", "upRight", "up"];
const mirroredDirections = [
  ["right", "left"],
  ["downRight", "downLeft"],
  ["upRight", "upLeft"],
];
const directionAngles = {
  right: 0,
  downRight: Math.PI / 4,
  down: Math.PI / 2,
  downLeft: (Math.PI * 3) / 4,
  left: Math.PI,
  upLeft: (-Math.PI * 3) / 4,
  up: -Math.PI / 2,
  upRight: -Math.PI / 4,
};
const characters = [
  {
    id: "monk",
    manifest: "player_monk_manifest.json",
    artPass: "gpt-image-2-shaolin-monk-v1-all-actions-derived",
    fit: 116,
  },
  {
    id: "nun",
    manifest: "player_nun_manifest.json",
    artPass: "gpt-image-2-buddhist-nun-v1-all-actions-derived",
    fit: 114,
  },
];
const weaponKinds = ["saber", "unarmed", "staff", "spear"];

const generatedFiles = [
  ["monk", "run", "right"],
  ["monk", "run", "down"],
  ["monk", "run", "downRight"],
  ["monk", "run", "upRight"],
  ["monk", "run", "up"],
  ["nun", "run", "right"],
  ["nun", "run", "down"],
  ["nun", "run", "downRight"],
  ["nun", "run", "upRight"],
  ["nun", "run", "up"],
  ["monk", "saber", "right"],
  ["monk", "staff", "right"],
  ["monk", "spear", "right"],
  ["nun", "saber", "right"],
  ["nun", "staff", "right"],
  ["nun", "spear", "right"],
];

await main();

async function main() {
  await mkdir(assetDir, { recursive: true });
  await mkdir(variantDir, { recursive: true });
  await mkdir(sourceDir, { recursive: true });
  await mkdir(reviewDir, { recursive: true });

  const files = (await sharpListGeneratedFiles()).slice(0, generatedFiles.length);
  if (files.length < generatedFiles.length) {
    throw new Error(`Expected ${generatedFiles.length} generated source images, found ${files.length}.`);
  }

  const sourceMap = new Map();
  for (let index = 0; index < generatedFiles.length; index++) {
    const [character, kind, direction] = generatedFiles[index];
    const basename =
      kind === "run"
        ? `player_${character}_run_${toSnake(direction)}_artpass_v1_source.png`
        : `player_${character}_${kind}_run_${toSnake(direction)}_artpass_v1_source.png`;
    const sourcePath = path.join(sourceDir, basename);
    await copyFile(files[index], sourcePath);
    sourceMap.set(`${character}:${kind}:${direction}`, sourcePath);
  }

  for (const character of characters) {
    const runFrames = await buildRunFrames(character, sourceMap);
    await writeCharacterSheets(character, runFrames);
    await writeCharacterReviews(character, runFrames);
  }

  await writeWeaponVariants(sourceMap);
}

async function sharpListGeneratedFiles() {
  const fs = await import("node:fs/promises");
  const entries = await fs.readdir(generatedDir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".png")) continue;
    const fullPath = path.join(generatedDir, entry.name);
    const stat = await fs.stat(fullPath);
    files.push({ fullPath, mtimeMs: stat.mtimeMs });
  }
  return files.sort((a, b) => a.mtimeMs - b.mtimeMs).map((file) => file.fullPath);
}

async function buildRunFrames(character, sourceMap) {
  const framesByDirection = new Map();
  for (const direction of sourceDirections) {
    const sourcePath = sourceMap.get(`${character.id}:run:${direction}`);
    const frames = await extractSheetFrames(sourcePath, character.fit);
    framesByDirection.set(direction, frames);
  }

  for (const [sourceDirection, targetDirection] of mirroredDirections) {
    const mirrored = await Promise.all(
      framesByDirection.get(sourceDirection).map((frame) => sharp(frame).flop().png().toBuffer()),
    );
    framesByDirection.set(targetDirection, mirrored);
  }

  return framesByDirection;
}

async function writeCharacterSheets(character, runFrames) {
  const entries = [];
  for (const action of Object.keys(actions)) {
    for (const direction of directions) {
      const frames =
        action === "run" ? runFrames.get(direction) : await deriveActionFrames(action, direction, runFrames.get(direction));
      const fileName = `player_${character.id}_${toSnake(action)}_${toSnake(direction)}_artpass_v1.png`;
      const outPath = path.join(assetDir, fileName);
      await writeSpritesheet(outPath, frames);
      entries.push({
        action,
        direction,
        url: `/assets/characters/player/${fileName}`,
        ...(action === "run" ? { artPass: "ai-painted-run-v1" } : {}),
      });
    }
  }

  const manifest = {
    frameSize,
    variant: character.id,
    artPass: character.artPass,
    paintedRunDirections: directions,
    entries,
  };
  await writeFile(path.join(assetDir, character.manifest), `${JSON.stringify(manifest, null, 2)}\n`);
}

async function writeCharacterReviews(character, runFrames) {
  await writeDirectionContact(
    path.join(reviewDir, `player_${character.id}_run_v1_contact.png`),
    directions.map((direction) => ({
      label: direction,
      frames: runFrames.get(direction),
    })),
  );

  const allActionRows = [];
  for (const action of Object.keys(actions)) {
    const frames = action === "run" ? runFrames.get("right") : await deriveActionFrames(action, "right", runFrames.get("right"));
    allActionRows.push({ label: action, frames });
  }
  await writeDirectionContact(path.join(reviewDir, `player_${character.id}_all_actions_v1_contact.png`), allActionRows);
}

async function writeWeaponVariants(sourceMap) {
  const existingManifestPath = path.join(variantDir, "player_weapon_variants_manifest.json");
  const existing = await readJson(existingManifestPath, {
    frameSize,
    frameCount: runFrameCount,
    artPass: "gpt-image-2-weapon-variant-side-run-v2",
    entries: [],
  });
  const entries = Array.isArray(existing.entries) ? existing.entries : [];

  const newEntries = [];
  for (const character of characters) {
    for (const weapon of weaponKinds) {
      const sourcePath =
        weapon === "unarmed"
          ? sourceMap.get(`${character.id}:run:right`)
          : sourceMap.get(`${character.id}:${weapon}:right`);
      const frames = await extractSheetFramesFromComponents(sourcePath, character.fit);
      const rightName = `player_${character.id}_${weapon}_run_right_artpass_v1.png`;
      const leftName = `player_${character.id}_${weapon}_run_left_artpass_v1.png`;
      const rightPath = path.join(variantDir, rightName);
      const leftPath = path.join(variantDir, leftName);
      await writeSpritesheet(rightPath, frames);
      const leftFrames = await Promise.all(frames.map((frame) => sharp(frame).flop().png().toBuffer()));
      await writeSpritesheet(leftPath, leftFrames);

      newEntries.push({
        character: character.id,
        weapon,
        action: "run",
        direction: "right",
        url: `/assets/characters/player/weapon_variants/${rightName}`,
      });
      newEntries.push({
        character: character.id,
        weapon,
        action: "run",
        direction: "left",
        url: `/assets/characters/player/weapon_variants/${leftName}`,
      });
    }
  }

  const entryKeys = new Set(newEntries.map((entry) => getWeaponEntryKey(entry)));
  const merged = entries.filter((entry) => !entryKeys.has(getWeaponEntryKey(entry))).concat(newEntries);
  const manifest = {
    frameSize,
    frameCount: runFrameCount,
    artPass: "gpt-image-2-weapon-variant-side-run-v3-monastic",
    entries: merged,
  };
  await writeFile(existingManifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const reviewRows = [];
  for (const character of characters) {
    for (const weapon of weaponKinds) {
      const sheetPath = path.join(variantDir, `player_${character.id}_${weapon}_run_right_artpass_v1.png`);
      reviewRows.push({ label: `${character.id} ${weapon}`, frames: await readSpritesheetFrames(sheetPath, runFrameCount) });
    }
  }
  await writeDirectionContact(path.join(reviewDir, "player_monastic_weapon_variants_side_run_v1_contact.png"), reviewRows);
}

async function deriveActionFrames(action, direction, runFrames) {
  const baseFrame = runFrames[0];
  const frameCount = actions[action];
  const frames = [];
  for (let frame = 0; frame < frameCount; frame++) {
    const progress = frameCount <= 1 ? 0 : frame / (frameCount - 1);
    const sourceFrame =
      action === "idle" || action === "lightAttack" || action === "heavyAttack" || action === "hurt" || action === "death"
        ? baseFrame
        : runFrames[Math.min(runFrames.length - 1, Math.round(progress * (runFrames.length - 1)))];
    frames.push(await transformActionFrame(action, direction, action === "idle" ? baseFrame : sourceFrame, progress));
  }
  return frames;
}

async function transformActionFrame(action, direction, input, progress) {
  const angle = directionAngles[direction];
  const forward = { x: Math.cos(angle), y: Math.sin(angle) };
  const side = { x: -forward.y, y: forward.x };
  let scale = 1;
  let rotate = 0;
  let forwardOffset = 0;
  let sideOffset = 0;
  let yOffset = 0;
  let opacity = 1;

  if (action === "idle") {
    const breath = Math.sin(progress * Math.PI * 2);
    scale = 0.98 + breath * 0.012;
    yOffset = Math.round(breath * 1.2);
  } else if (action === "lightAttack") {
    const strike = easeInOut(clamp01((progress - 0.15) / 0.55));
    scale = 1.01 + strike * 0.035;
    forwardOffset = -4 * (1 - clamp01(progress / 0.18)) + strike * 9 - progress * 2;
    sideOffset = Math.sin(progress * Math.PI * 2) * 2;
    rotate = (Math.sin(progress * Math.PI * 2) * 4 + strike * 5) * (Math.PI / 180);
  } else if (action === "heavyAttack") {
    const strike = easeInOut(clamp01((progress - 0.25) / 0.52));
    scale = 1.02 + strike * 0.055;
    forwardOffset = -7 * (1 - clamp01(progress / 0.24)) + strike * 12 - progress * 3;
    sideOffset = Math.sin(progress * Math.PI * 1.5) * 3;
    rotate = (-6 + strike * 13) * (Math.PI / 180);
  } else if (action === "hurt") {
    const recoil = 1 - progress;
    forwardOffset = -9 * recoil;
    sideOffset = Math.sin(progress * Math.PI) * 2;
    rotate = -8 * recoil * (Math.PI / 180);
    opacity = 0.82 + progress * 0.18;
  } else if (action === "death") {
    scale = 1 - progress * 0.1;
    rotate = progress * 78 * (Math.PI / 180);
    forwardOffset = -4 * progress;
    yOffset = Math.round(progress * 6);
    opacity = 1 - progress * 0.08;
  }

  const subject = await trimTransparent(input);
  const resized = await sharp(subject)
    .resize(Math.round(116 * scale), Math.round(116 * scale), {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .rotate((rotate * 180) / Math.PI, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .resize(124, 124, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
  const meta = await sharp(resized).metadata();
  const left = Math.round((frameSize - (meta.width ?? frameSize)) / 2 + forward.x * forwardOffset + side.x * sideOffset);
  const top = Math.round((frameSize - (meta.height ?? frameSize)) / 2 + forward.y * forwardOffset + side.y * sideOffset + yOffset);
  const image = sharp({
    create: {
      width: frameSize,
      height: frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  }).composite([{ input: resized, left, top }]);
  return opacity < 1 ? image.ensureAlpha().modulate({ brightness: opacity }).png().toBuffer() : image.png().toBuffer();
}

async function extractSheetFrames(sourcePath, fit) {
  const alpha = await removeGreenToAlpha(sourcePath);
  const meta = await sharp(alpha).metadata();
  const sourceWidth = meta.width ?? 2048;
  const sourceHeight = meta.height ?? 1024;
  const columnWidth = Math.floor(sourceWidth / runFrameCount);
  const frames = [];

  for (let index = 0; index < runFrameCount; index++) {
    const left = index * columnWidth;
    const width = index === runFrameCount - 1 ? sourceWidth - left : columnWidth;
    const column = await sharp(alpha).extract({ left, top: 0, width, height: sourceHeight }).png().toBuffer();
    frames.push(await fitTransparentFrame(column, fit));
  }

  return frames;
}

async function extractSheetFramesFromComponents(sourcePath, fit) {
  const alpha = await removeGreenToAlpha(sourcePath);
  const { data, info } = await sharp(alpha).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 18)
    .filter((component) => component.area >= 1000)
    .toSorted((a, b) => b.area - a.area)
    .slice(0, runFrameCount)
    .toSorted((a, b) => (a.minX + a.maxX) / 2 - (b.minX + b.maxX) / 2);

  if (components.length !== runFrameCount) {
    return extractSheetFrames(sourcePath, fit);
  }

  const frames = [];
  for (const component of components) {
    const margin = 8;
    const left = Math.max(0, component.minX - margin);
    const top = Math.max(0, component.minY - margin);
    const width = Math.min(info.width, component.maxX + margin + 1) - left;
    const height = Math.min(info.height, component.maxY + margin + 1) - top;
    const cropData = Buffer.alloc(width * height * info.channels);
    for (const pixel of component.pixels) {
      const sourceX = pixel % info.width;
      const sourceY = Math.floor(pixel / info.width);
      const targetX = sourceX - left;
      const targetY = sourceY - top;
      const sourceOffset = pixel * info.channels;
      const targetOffset = (targetY * width + targetX) * info.channels;
      for (let channel = 0; channel < info.channels; channel++) {
        cropData[targetOffset + channel] = data[sourceOffset + channel];
      }
    }
    const crop = await sharp(cropData, {
      raw: {
        width,
        height,
        channels: info.channels,
      },
    })
      .png()
      .toBuffer();
    frames.push(await fitTransparentFrame(crop, fit));
  }
  return frames;
}

async function removeGreenToAlpha(sourcePath) {
  const { data, info } = await sharp(sourcePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let offset = 0; offset < data.length; offset += info.channels) {
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    const alphaOffset = offset + 3;
    const strongestNonGreen = Math.max(red, blue);
    const greenDominance = green - strongestNonGreen;

    if (green > 90 && greenDominance > 18) {
      const removal = clamp01((greenDominance - 18) / 120);
      data[alphaOffset] = Math.round(data[alphaOffset] * (1 - removal));
      data[offset + 1] = Math.min(green, Math.round((red + blue) / 2));
    }
  }

  return sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: info.channels,
    },
  })
    .png()
    .toBuffer();
}

async function fitTransparentFrame(input, fit) {
  const trimmed = await trimTransparent(input);
  const fitted = await sharp(trimmed)
    .resize(fit, fit, { fit: "inside", withoutEnlargement: false })
    .png()
    .toBuffer();
  const meta = await sharp(fitted).metadata();
  const framed = await sharp({
    create: {
      width: frameSize,
      height: frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: fitted,
        left: Math.round((frameSize - (meta.width ?? frameSize)) / 2),
        top: Math.round((frameSize - (meta.height ?? frameSize)) / 2) + 2,
      },
    ])
    .png()
    .toBuffer();
  const clustered = await keepComponentsNearLargest(framed, 8);
  return removeSmallAlphaComponents(clustered, 70);
}

async function trimTransparent(input) {
  try {
    return await sharp(input)
      .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 8 })
      .png()
      .toBuffer();
  } catch {
    return input;
  }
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

async function readSpritesheetFrames(sheetPath, frameCount) {
  const frames = [];
  for (let index = 0; index < frameCount; index++) {
    frames.push(
      await sharp(sheetPath)
        .extract({ left: index * frameSize, top: 0, width: frameSize, height: frameSize })
        .png()
        .toBuffer(),
    );
  }
  return frames;
}

async function writeDirectionContact(outPath, rows) {
  const labelWidth = 156;
  const gap = 8;
  const maxFrames = Math.max(...rows.map((row) => row.frames.length));
  const width = labelWidth + maxFrames * frameSize + gap * 2;
  const height = rows.length * (frameSize + gap) + gap;
  const composites = [];

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    const y = gap + rowIndex * (frameSize + gap);
    composites.push({
      input: Buffer.from(
        `<svg width="${labelWidth}" height="${frameSize}" xmlns="http://www.w3.org/2000/svg"><text x="8" y="72" font-family="Arial" font-size="20" fill="#222">${escapeXml(row.label)}</text></svg>`,
      ),
      left: 0,
      top: y,
    });
    for (let frameIndex = 0; frameIndex < row.frames.length; frameIndex++) {
      composites.push({ input: row.frames[frameIndex], left: labelWidth + frameIndex * frameSize, top: y });
    }
  }

  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 246, g: 245, b: 241, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath);
}

async function readJson(filePath, fallback) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function getWeaponEntryKey(entry) {
  return `${entry.character}:${entry.weapon}:${entry.action}:${entry.direction}`;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function easeInOut(value) {
  return value * value * (3 - 2 * value);
}

function toSnake(value) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (char) => {
    switch (char) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case '"':
        return "&quot;";
      default:
        return "&apos;";
    }
  });
}

async function removeSmallAlphaComponents(input, minArea) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const visited = new Uint8Array(info.width * info.height);
  const components = [];
  const stack = [];

  for (let start = 0; start < visited.length; start++) {
    if (visited[start] || data[start * info.channels + 3] <= 12) continue;
    visited[start] = 1;
    stack.push(start);
    const pixels = [];

    while (stack.length) {
      const index = stack.pop();
      pixels.push(index);
      const x = index % info.width;
      const y = Math.floor(index / info.width);
      visit(index - 1, x > 0);
      visit(index + 1, x < info.width - 1);
      visit(index - info.width, y > 0);
      visit(index + info.width, y < info.height - 1);
    }
    components.push(pixels);
  }

  for (const pixels of components) {
    if (pixels.length >= minArea) continue;
    for (const pixel of pixels) {
      data[pixel * info.channels + 3] = 0;
    }
  }

  return sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: info.channels,
    },
  })
    .png()
    .toBuffer();

  function visit(index, inBounds) {
    if (!inBounds || visited[index] || data[index * info.channels + 3] <= 12) return;
    visited[index] = 1;
    stack.push(index);
  }
}

async function keepComponentsNearLargest(input, margin) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 12);
  if (components.length <= 1) return input;

  const largest = components.toSorted((a, b) => b.area - a.area)[0];
  const keepBounds = {
    minX: Math.max(0, largest.minX - margin),
    minY: Math.max(0, largest.minY - margin),
    maxX: Math.min(info.width - 1, largest.maxX + margin),
    maxY: Math.min(info.height - 1, largest.maxY + margin),
  };

  for (const component of components) {
    if (component === largest) continue;
    const close =
      component.maxX >= keepBounds.minX &&
      component.minX <= keepBounds.maxX &&
      component.maxY >= keepBounds.minY &&
      component.minY <= keepBounds.maxY;
    if (close) continue;
    for (const pixel of component.pixels) {
      data[pixel * info.channels + 3] = 0;
    }
  }

  return sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: info.channels,
    },
  })
    .png()
    .toBuffer();
}

function findAlphaComponents(data, width, height, channels, threshold) {
  const visited = new Uint8Array(width * height);
  const components = [];
  const stack = [];

  for (let start = 0; start < visited.length; start++) {
    if (visited[start] || data[start * channels + 3] <= threshold) continue;
    visited[start] = 1;
    stack.push(start);
    const pixels = [];
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;

    while (stack.length) {
      const index = stack.pop();
      pixels.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      visit(index - 1, x > 0);
      visit(index + 1, x < width - 1);
      visit(index - width, y > 0);
      visit(index + width, y < height - 1);
    }

    components.push({ area: pixels.length, minX, minY, maxX, maxY, pixels });
  }

  return components;

  function visit(index, inBounds) {
    if (!inBounds || visited[index] || data[index * channels + 3] <= threshold) return;
    visited[index] = 1;
    stack.push(index);
  }
}
