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
const characterId = getArgValue("--character") ?? "monk";
const weaponId = getArgValue("--weapon");
const artVersion = getArgValue("--version") ?? "v2";
const outputDir = weaponId ? weaponVariantDir : assetDir;
const manifestPath = weaponId
  ? path.join(weaponVariantDir, "player_weapon_variants_manifest.json")
  : path.join(assetDir, `player_${characterId}_manifest.json`);

const frameSize = 128;
const fitSize = 120;
const artPass = weaponId
  ? `gpt-image-2-${characterId}-${weaponId}-integrated-attack-${artVersion}`
  : `ai-painted-${characterId}-combat-v1`;
const sourceDirections = ["down", "downRight", "right", "upRight", "up"];
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const mirroredDirections = [
  ["upRight", "upLeft"],
  ["right", "left"],
  ["downRight", "downLeft"],
];
const jobs = [
  { action: "lightAttack", frameCount: 6 },
  { action: "heavyAttack", frameCount: 8 },
];

await main();

async function main() {
  await mkdir(outputDir, { recursive: true });
  await mkdir(sourceDir, { recursive: true });
  await mkdir(reviewDir, { recursive: true });

  const generatedFiles = (await listGeneratedFiles()).slice(-jobs.length * sourceDirections.length);
  if (generatedFiles.length < jobs.length * sourceDirections.length) {
    throw new Error(`Expected ${jobs.length * sourceDirections.length} generated attack sheets.`);
  }

  const framesByActionDirection = new Map();
  let fileIndex = 0;
  for (const job of jobs) {
    for (const direction of sourceDirections) {
      const sourcePath = path.join(
        sourceDir,
        `player_${characterId}${weaponId ? `_${weaponId}` : ""}_${toSnake(job.action)}_${toSnake(
          direction,
        )}_artpass_${artVersion}_source.png`,
      );
      await copyFile(generatedFiles[fileIndex], sourcePath);
      framesByActionDirection.set(
        getActionDirectionKey(job.action, direction),
        await extractSheetFrames(sourcePath, job.frameCount),
      );
      fileIndex++;
    }

    for (const [sourceDirection, targetDirection] of mirroredDirections) {
      framesByActionDirection.set(
        getActionDirectionKey(job.action, targetDirection),
        await Promise.all(
          framesByActionDirection
            .get(getActionDirectionKey(job.action, sourceDirection))
            .map((frame) => sharp(frame).flop().png().toBuffer()),
        ),
      );
    }

    for (const direction of directions) {
      const fileName = `player_${characterId}${weaponId ? `_${weaponId}` : ""}_${toSnake(job.action)}_${toSnake(
        direction,
      )}_artpass_${artVersion}.png`;
      await writeSpritesheet(
        path.join(outputDir, fileName),
        framesByActionDirection.get(getActionDirectionKey(job.action, direction)),
      );
    }
  }

  await updateManifest();
  await writeActionContact(
    path.join(reviewDir, `player_${characterId}${weaponId ? `_${weaponId}` : ""}_attack_${artVersion}_contact.png`),
    jobs.flatMap((job) =>
      directions.map((direction) => ({
        label: `${job.action} ${direction}`,
        frames: framesByActionDirection.get(getActionDirectionKey(job.action, direction)),
      })),
    ),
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

async function updateManifest() {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const attackActions = new Set(jobs.map((job) => job.action));
  const entries = manifest.entries.map((entry) => {
    if (!attackActions.has(entry.action)) return entry;
    if (weaponId && (entry.character !== characterId || entry.weapon !== weaponId)) return entry;
    return {
      ...entry,
      action: entry.action,
      direction: entry.direction,
      url: weaponId
        ? `/assets/characters/player/weapon_variants/player_${characterId}_${weaponId}_${toSnake(
            entry.action,
          )}_${toSnake(entry.direction)}_artpass_${artVersion}.png`
        : `/assets/characters/player/player_${characterId}_${toSnake(entry.action)}_${toSnake(
            entry.direction,
          )}_artpass_${artVersion}.png`,
      artPass,
    };
  });

  await writeFile(
    manifestPath,
    `${JSON.stringify(
      {
        ...manifest,
        artPass: appendArtPassSuffix(manifest.artPass, artPass),
        ...(weaponId ? {} : { paintedAttackDirections: directions }),
        entries,
      },
      null,
      2,
    )}\n`,
  );
}

async function extractSheetFrames(sourcePath, frameCount) {
  const alpha = await removeGreenToAlpha(sourcePath);
  const detectedFrames = await extractDetectedFrames(alpha, frameCount);
  if (detectedFrames) return detectedFrames;

  const meta = await sharp(alpha).metadata();
  const sourceWidth = meta.width ?? frameSize * frameCount;
  const sourceHeight = meta.height ?? frameSize;
  const columnWidth = Math.floor(sourceWidth / frameCount);
  const frames = [];

  for (let index = 0; index < frameCount; index++) {
    const left = index * columnWidth;
    const width = index === frameCount - 1 ? sourceWidth - left : columnWidth;
    const column = await sharp(alpha).extract({ left, top: 0, width, height: sourceHeight }).png().toBuffer();
    frames.push(await fitTransparentFrame(await removeBorderTouchingComponents(column)));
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

async function extractDetectedFrames(input, frameCount) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 12)
    .map((component, sourceId) => ({ ...component, sourceId }))
    .filter((component) => component.area >= 12);
  const totalPixels = info.width * info.height;
  const majorThreshold = Math.max(1200, totalPixels * 0.0025);
  let regions = components.filter((component) => component.area >= majorThreshold).sort((a, b) => a.minX - b.minX);

  if (regions.length < Math.max(3, Math.floor(frameCount * 0.7))) return undefined;
  if (regions.length > frameCount) {
    regions = regions
      .toSorted((a, b) => b.area - a.area)
      .slice(0, frameCount)
      .sort((a, b) => a.minX - b.minX);
  }

  while (regions.length < frameCount) {
    const splitIndex = regions
      .map((region, index) => ({ region, index }))
      .toSorted((a, b) => getComponentWidth(b.region) - getComponentWidth(a.region))[0]?.index;
    if (splitIndex === undefined) return undefined;

    const split = splitRegionAtValley(regions[splitIndex], info.width);
    if (!split) return undefined;
    regions.splice(splitIndex, 1, ...split);
    regions.sort((a, b) => a.minX - b.minX);
  }

  if (regions.length !== frameCount) return undefined;

  const selectedSourceIds = new Set(regions.map((region) => region.sourceId));
  const pixelsByFrame = regions.map((region) => [...region.pixels]);
  for (const component of components) {
    if (selectedSourceIds.has(component.sourceId) || component.area < 20) continue;
    const nearestIndex = getNearestRegionIndex(component, regions);
    pixelsByFrame[nearestIndex].push(...component.pixels);
  }

  return Promise.all(
    pixelsByFrame.map(async (pixels) => {
      const frameData = Buffer.alloc(data.length);
      for (const pixel of pixels) {
        const offset = pixel * info.channels;
        for (let channel = 0; channel < info.channels; channel++) {
          frameData[offset + channel] = data[offset + channel];
        }
      }

      return fitTransparentFrame(
        await sharp(frameData, {
          raw: {
            width: info.width,
            height: info.height,
            channels: info.channels,
          },
        })
          .png()
          .toBuffer(),
      );
    }),
  );
}

async function fitTransparentFrame(input) {
  const trimmed = await trimTransparent(input);
  const cleaned = await keepComponentsNearLargest(trimmed, 8);
  const fitted = await sharp(cleaned)
    .resize(fitSize, fitSize, { fit: "inside", withoutEnlargement: false })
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

async function writeActionContact(outPath, rows) {
  const labelWidth = 212;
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

async function removeBorderTouchingComponents(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 12);
  for (const component of components) {
    const touchesSide = component.minX <= 2 || component.maxX >= info.width - 3;
    const smallEnoughToTreatAsSpill = component.area < info.width * info.height * 0.08;
    if (!touchesSide || !smallEnoughToTreatAsSpill) continue;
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

function splitRegionAtValley(region, imageWidth) {
  const width = getComponentWidth(region);
  if (width < frameSize * 1.45) return undefined;

  const leftLimit = region.minX + Math.floor(width * 0.32);
  const rightLimit = region.minX + Math.floor(width * 0.68);
  const columns = new Map();
  for (const pixel of region.pixels) {
    const x = pixel % imageWidth;
    columns.set(x, (columns.get(x) ?? 0) + 1);
  }

  let splitX = Math.round((region.minX + region.maxX) / 2);
  let bestScore = Number.POSITIVE_INFINITY;
  for (let x = leftLimit; x <= rightLimit; x++) {
    const centerBias = Math.abs(x - (region.minX + region.maxX) / 2) * 0.08;
    const score = (columns.get(x) ?? 0) + centerBias;
    if (score >= bestScore) continue;
    bestScore = score;
    splitX = x;
  }

  const leftPixels = [];
  const rightPixels = [];
  for (const pixel of region.pixels) {
    const x = pixel % imageWidth;
    if (x <= splitX) {
      leftPixels.push(pixel);
    } else {
      rightPixels.push(pixel);
    }
  }

  if (leftPixels.length < region.area * 0.18 || rightPixels.length < region.area * 0.18) return undefined;
  return [
    buildRegionFromPixels(leftPixels, region.sourceId, imageWidth),
    buildRegionFromPixels(rightPixels, region.sourceId, imageWidth),
  ];
}

function buildRegionFromPixels(pixels, sourceId, imageWidth) {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = 0;
  let maxY = 0;
  for (const pixel of pixels) {
    const x = pixel % imageWidth;
    const y = Math.floor(pixel / imageWidth);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  return { area: pixels.length, minX, minY, maxX, maxY, pixels, sourceId };
}

function getNearestRegionIndex(component, regions) {
  const center = getComponentCenterX(component);
  let nearestIndex = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < regions.length; index++) {
    const distance = Math.abs(center - getComponentCenterX(regions[index]));
    if (distance >= nearestDistance) continue;
    nearestDistance = distance;
    nearestIndex = index;
  }
  return nearestIndex;
}

function getComponentCenterX(component) {
  return (component.minX + component.maxX) / 2;
}

function getComponentWidth(component) {
  return component.maxX - component.minX + 1;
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

function getActionDirectionKey(action, direction) {
  return `${action}:${direction}`;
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
