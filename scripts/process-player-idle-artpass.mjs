#!/usr/bin/env node

import fs from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const assetDir = path.join(rootDir, "public", "assets", "characters", "player");
const weaponVariantDir = path.join(assetDir, "weapon_variants");
const sourceDir = path.join(rootDir, "output", "ai-art", "player", "source");
const reviewDir = path.join(rootDir, "output", "ai-art", "player", "review");
const generatedDir = path.resolve(rootDir, getArgValue("--generated-dir") ?? findLatestGeneratedImageDir());
const cliCharacter = getArgValue("--character");
const cliWeapon = getArgValue("--weapon");
const artVersion = getArgValue("--version") ?? "v1";

const frameSize = 128;
const idleFrameCount = 4;
const sourceDirections = ["down", "downRight", "right", "upRight", "up"];
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const mirroredDirections = [
  ["upRight", "upLeft"],
  ["right", "left"],
  ["downRight", "downLeft"],
];
const artPass = cliWeapon
  ? `gpt-image-2-${cliCharacter ?? "player"}-${cliWeapon}-integrated-idle-${artVersion}`
  : "ai-painted-idle-standing-v1";
const characters = cliWeapon
  ? [
      {
        id: cliCharacter ?? "monk",
        manifest: "player_weapon_variants_manifest.json",
        sourceVersion: artVersion,
        sheetVersion: artVersion,
        fit: 116,
        weapon: cliWeapon,
      },
    ]
  : [
      {
        id: "nun",
        manifest: "player_nun_manifest.json",
        sourceVersion: "v2",
        sheetVersion: "v2",
        fit: 114,
      },
      {
        id: "monk",
        manifest: "player_monk_manifest.json",
        sourceVersion: "v2",
        sheetVersion: "v2",
        fit: 116,
      },
      {
        id: "female",
        manifest: "player_female_manifest.json",
        sourceVersion: "v3",
        sheetVersion: "v3",
        fit: 116,
      },
    ];

await main();

async function main() {
  await mkdir(assetDir, { recursive: true });
  await mkdir(weaponVariantDir, { recursive: true });
  await mkdir(sourceDir, { recursive: true });
  await mkdir(reviewDir, { recursive: true });

  const generatedFiles = (await listGeneratedFiles()).slice(-characters.length);
  if (generatedFiles.length !== characters.length) {
    throw new Error(`Expected ${characters.length} generated idle source sheets.`);
  }

  const reviewRows = [];
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index];
    const sourcePath = path.join(
      sourceDir,
      `player_${character.id}${character.weapon ? `_${character.weapon}` : ""}_idle_standing_artpass_${
        character.sourceVersion
      }_source.png`,
    );
    await copyFile(generatedFiles[index], sourcePath);

    const framesByDirection = await extractIdleFrames(sourcePath, character.fit);
    for (const [sourceDirection, targetDirection] of mirroredDirections) {
      framesByDirection.set(
        targetDirection,
        await Promise.all(framesByDirection.get(sourceDirection).map((frame) => sharp(frame).flop().png().toBuffer())),
      );
    }

    for (const direction of directions) {
      const fileName = `player_${character.id}${character.weapon ? `_${character.weapon}` : ""}_idle_${toSnake(
        direction,
      )}_artpass_${character.sheetVersion}.png`;
      await writeSpritesheet(
        path.join(character.weapon ? weaponVariantDir : assetDir, fileName),
        framesByDirection.get(direction),
      );
    }

    await updateManifest(character);
    for (const direction of directions) {
      reviewRows.push({
        label: `${character.id} idle ${direction}`,
        frames: framesByDirection.get(direction),
      });
    }
  }

  await writeContactSheet(
    path.join(
      reviewDir,
      cliWeapon
        ? `player_${cliCharacter ?? "monk"}_${cliWeapon}_idle_${artVersion}_contact.png`
        : "player_idle_standing_v1_contact.png",
    ),
    reviewRows,
  );
}

async function listGeneratedFiles() {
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

async function extractIdleFrames(sourcePath, fit) {
  const alpha = await removeGreenToAlpha(sourcePath);
  const componentFrames = await extractIdleFramesFromComponents(alpha, fit);
  if (componentFrames) return componentFrames;

  const meta = await sharp(alpha).metadata();
  const sourceWidth = meta.width ?? 1024;
  const sourceHeight = meta.height ?? 1024;
  const cellWidth = Math.floor(sourceWidth / idleFrameCount);
  const cellHeight = Math.floor(sourceHeight / sourceDirections.length);
  const framesByDirection = new Map();

  for (let row = 0; row < sourceDirections.length; row++) {
    const frames = [];
    for (let column = 0; column < idleFrameCount; column++) {
      const left = column * cellWidth;
      const top = row * cellHeight;
      const width = column === idleFrameCount - 1 ? sourceWidth - left : cellWidth;
      const height = row === sourceDirections.length - 1 ? sourceHeight - top : cellHeight;
      const cell = await sharp(alpha).extract({ left, top, width, height }).png().toBuffer();
      frames.push(await fitTransparentFrame(cell, fit));
    }
    framesByDirection.set(sourceDirections[row], frames);
  }

  return framesByDirection;
}

async function extractIdleFramesFromComponents(input, fit) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 12)
    .filter((component) => component.area >= 1800)
    .toSorted((a, b) => b.area - a.area)
    .slice(0, sourceDirections.length * idleFrameCount);

  if (components.length !== sourceDirections.length * idleFrameCount) return undefined;

  const rows = components
    .toSorted((a, b) => getComponentCenterY(a) - getComponentCenterY(b))
    .reduce((result, component, index) => {
      const row = Math.floor(index / idleFrameCount);
      result[row] ??= [];
      result[row].push(component);
      return result;
    }, []);

  if (rows.length !== sourceDirections.length || rows.some((row) => row.length !== idleFrameCount)) return undefined;

  const framesByDirection = new Map();
  for (let rowIndex = 0; rowIndex < sourceDirections.length; rowIndex++) {
    const frames = [];
    for (const component of rows[rowIndex].toSorted((a, b) => getComponentCenterX(a) - getComponentCenterX(b))) {
      frames.push(await fitTransparentFrame(await cropComponent(data, info, component, 14), fit));
    }
    framesByDirection.set(sourceDirections[rowIndex], frames);
  }

  return framesByDirection;
}

async function cropComponent(data, info, component, margin) {
  const left = Math.max(0, component.minX - margin);
  const top = Math.max(0, component.minY - margin);
  const right = Math.min(info.width - 1, component.maxX + margin);
  const bottom = Math.min(info.height - 1, component.maxY + margin);
  const width = right - left + 1;
  const height = bottom - top + 1;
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

  return sharp(cropData, {
    raw: {
      width,
      height,
      channels: info.channels,
    },
  })
    .png()
    .toBuffer();
}

async function removeGreenToAlpha(sourcePath) {
  const { data, info } = await sharp(sourcePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let offset = 0; offset < data.length; offset += info.channels) {
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    const alphaOffset = offset + 3;
    const greenDominance = green - Math.max(red, blue);

    if (green > 80 && greenDominance > 14) {
      const removal = clamp01((greenDominance - 14) / 126);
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
  const cleaned = await keepComponentsNearLargest(trimmed, 8);
  const fitted = await sharp(cleaned).resize(fit, fit, { fit: "inside", withoutEnlargement: false }).png().toBuffer();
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
  return removeSmallAlphaComponents(framed, 70);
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

async function updateManifest(character) {
  const manifestPath = path.join(character.weapon ? weaponVariantDir : assetDir, character.manifest);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const entries = manifest.entries.map((entry) => {
    if (entry.action !== "idle") return entry;
    if (character.weapon && (entry.character !== character.id || entry.weapon !== character.weapon)) return entry;
    return {
      ...entry,
      action: entry.action,
      direction: entry.direction,
      url: character.weapon
        ? `/assets/characters/player/weapon_variants/player_${character.id}_${character.weapon}_idle_${toSnake(
            entry.direction,
          )}_artpass_${character.sheetVersion}.png`
        : `/assets/characters/player/player_${character.id}_idle_${toSnake(entry.direction)}_artpass_${
            character.sheetVersion
          }.png`,
      artPass,
    };
  });

  await writeFile(
    manifestPath,
    `${JSON.stringify(
      {
        ...manifest,
        artPass: appendArtPassSuffix(manifest.artPass, artPass),
        entries,
      },
      null,
      2,
    )}\n`,
  );
}

async function writeContactSheet(outPath, rows) {
  const labelWidth = 220;
  const gap = 8;
  const width = labelWidth + idleFrameCount * frameSize + gap * 2;
  const height = rows.length * (frameSize + gap) + gap;
  const composites = [];

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    const y = gap + rowIndex * (frameSize + gap);
    composites.push({
      input: Buffer.from(
        `<svg width="${labelWidth}" height="${frameSize}" xmlns="http://www.w3.org/2000/svg"><text x="8" y="72" font-family="Arial" font-size="18" fill="#222">${escapeXml(row.label)}</text></svg>`,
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

async function removeSmallAlphaComponents(input, minArea) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 12);
  for (const component of components) {
    if (component.area >= minArea) continue;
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

function getComponentCenterX(component) {
  return (component.minX + component.maxX) / 2;
}

function getComponentCenterY(component) {
  return (component.minY + component.maxY) / 2;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function toSnake(value) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function getArgValue(name) {
  const index = process.argv.indexOf(name);
  if (index < 0) return undefined;
  return process.argv[index + 1];
}

function findLatestGeneratedImageDir() {
  const homeDir = process.env.USERPROFILE ?? process.env.HOME;
  if (!homeDir) {
    throw new Error("Pass --generated-dir because USERPROFILE/HOME is unavailable.");
  }
  const generatedRoot = path.join(homeDir, ".codex", "generated_images");
  const entries = fs
    .readdirSync(generatedRoot)
    .map((name) => {
      const fullPath = path.join(generatedRoot, name);
      const stat = fs.statSync(fullPath);
      return stat.isDirectory() ? { fullPath, mtimeMs: stat.mtimeMs } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  const latest = entries[0]?.fullPath;
  if (!latest) {
    throw new Error(`No generated image folders found under ${generatedRoot}.`);
  }
  return latest;
}

function appendArtPassSuffix(value, suffix) {
  const text = typeof value === "string" && value.length > 0 ? value : "player-art";
  return text.includes(suffix) ? text : `${text}+${suffix}`;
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
