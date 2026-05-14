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
const sourceDir = path.join(rootDir, "output", "ai-art", "player", "source");
const reviewDir = path.join(rootDir, "output", "ai-art", "player", "review");
const manifestPath = path.join(assetDir, "player_tangmen_manifest.json");

const frameSize = 128;
const frameCount = 8;
const fitSize = 122;
const artPass = "ai-painted-tangmen-side-run-v2";

await main();

async function main() {
  await mkdir(assetDir, { recursive: true });
  await mkdir(sourceDir, { recursive: true });
  await mkdir(reviewDir, { recursive: true });

  const latest = (await listGeneratedFiles()).at(-1);
  if (!latest) throw new Error("No generated image found for Tangmen side run.");

  const sourcePath = path.join(sourceDir, "player_tangmen_run_right_artpass_v2_source.png");
  await copyFile(latest, sourcePath);

  const rightFrames = await extractFrames(sourcePath);
  const leftFrames = await Promise.all(rightFrames.map((frame) => sharp(frame).flop().png().toBuffer()));

  const rightName = "player_tangmen_run_right_artpass_v2.png";
  const leftName = "player_tangmen_run_left_artpass_v2.png";
  await writeSpritesheet(path.join(assetDir, rightName), rightFrames);
  await writeSpritesheet(path.join(assetDir, leftName), leftFrames);
  await updateManifest(rightName, leftName);
  await writeContactSheet(path.join(reviewDir, "player_tangmen_side_run_v2_contact.png"), [
    { label: "run right v2", frames: rightFrames },
    { label: "run left v2", frames: leftFrames },
  ]);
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

async function extractFrames(sourcePath) {
  const alpha = await removeGreenToAlpha(sourcePath);
  const componentFrames = await extractFramesByComponents(alpha);
  if (componentFrames) return componentFrames;

  const meta = await sharp(alpha).metadata();
  const sourceWidth = meta.width ?? frameSize * frameCount;
  const sourceHeight = meta.height ?? frameSize;
  const columnWidth = Math.floor(sourceWidth / frameCount);
  const frames = [];

  for (let index = 0; index < frameCount; index++) {
    const left = index * columnWidth;
    const width = index === frameCount - 1 ? sourceWidth - left : columnWidth;
    const column = await sharp(alpha).extract({ left, top: 0, width, height: sourceHeight }).png().toBuffer();
    frames.push(await fitFrame(column));
  }

  return frames;
}

async function extractFramesByComponents(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 12)
    .filter((component) => component.area >= info.width * info.height * 0.003)
    .toSorted((a, b) => b.area - a.area)
    .slice(0, frameCount)
    .toSorted((a, b) => getComponentCenterX(a) - getComponentCenterX(b));

  if (components.length !== frameCount) return undefined;

  const frames = [];
  for (const component of components) {
    frames.push(await fitFrame(await cropComponent(data, info, component, 16)));
  }
  return frames;
}

async function removeGreenToAlpha(sourcePath) {
  const { data, info } = await sharp(sourcePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let offset = 0; offset < data.length; offset += info.channels) {
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    const greenDominance = green - Math.max(red, blue);
    if (green <= 90 || greenDominance <= 18) continue;

    const removal = clamp01((greenDominance - 18) / 120);
    data[offset + 3] = Math.round(data[offset + 3] * (1 - removal));
    data[offset + 1] = Math.min(green, Math.round((red + blue) / 2));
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

async function fitFrame(input) {
  const trimmed = await trimTransparent(input);
  const cleaned = await removeSmallAlphaComponents(trimmed, 60);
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

async function updateManifest(rightName, leftName) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const entries = manifest.entries.map((entry) => {
    if (entry.action === "run" && entry.direction === "right") {
      return {
        action: entry.action,
        direction: entry.direction,
        url: `/assets/characters/player/${rightName}`,
        artPass,
      };
    }
    if (entry.action === "run" && entry.direction === "left") {
      return {
        action: entry.action,
        direction: entry.direction,
        url: `/assets/characters/player/${leftName}`,
        artPass,
      };
    }
    return entry;
  });

  await writeFile(
    manifestPath,
    `${JSON.stringify(
      {
        ...manifest,
        artPass: "gpt-image-2-tangmen-mechanist-v1-side-run-v2",
        entries,
      },
      null,
      2,
    )}\n`,
  );
}

async function writeContactSheet(outPath, rows) {
  const labelWidth = 180;
  const gap = 8;
  const width = labelWidth + frameCount * frameSize + gap * 2;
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
    for (let index = 0; index < row.frames.length; index++) {
      composites.push({ input: row.frames[index], left: labelWidth + index * frameSize, top: y });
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

function getComponentCenterX(component) {
  return (component.minX + component.maxX) / 2;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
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
