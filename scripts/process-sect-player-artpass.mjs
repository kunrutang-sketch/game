#!/usr/bin/env node

import { copyFile, mkdir, writeFile } from "node:fs/promises";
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

const frameSize = 128;
const sourceDirections = ["down", "downRight", "right", "upRight", "up"];
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const mirroredDirections = [
  ["upRight", "upLeft"],
  ["right", "left"],
  ["downRight", "downLeft"],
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
const actionFrameCounts = {
  idle: 4,
  run: 8,
  lightAttack: 6,
  heavyAttack: 8,
  hurt: 3,
  death: 8,
};
const generatedJobs = [
  { character: "tangmen", kind: "run", rows: 5, cols: 8 },
  { character: "tangmen", kind: "idle", rows: 5, cols: 4 },
  { character: "tangmen", kind: "lightAttack", rows: 5, cols: 6 },
  { character: "tangmen", kind: "heavyAttack", rows: 5, cols: 8 },
  { character: "wudu", kind: "run", rows: 5, cols: 8 },
  { character: "wudu", kind: "idle", rows: 5, cols: 4 },
  { character: "wudu", kind: "lightAttack", rows: 5, cols: 6 },
  { character: "wudu", kind: "heavyAttack", rows: 5, cols: 8 },
  { character: "tangmen", kind: "hurtDeath", rows: 5, cols: 11 },
  { character: "wudu", kind: "hurtDeath", rows: 5, cols: 11 },
];
const characters = {
  tangmen: {
    id: "tangmen",
    manifest: "player_tangmen_manifest.json",
    artPass: "gpt-image-2-tangmen-mechanist-v1-all-actions-painted",
    key: "green",
    fit: 116,
    attackFit: 120,
  },
  wudu: {
    id: "wudu",
    manifest: "player_wudu_manifest.json",
    artPass: "gpt-image-2-wudu-gu-master-v1-all-actions-painted",
    key: "magenta",
    fit: 116,
    attackFit: 120,
  },
};

await main();

async function main() {
  await mkdir(assetDir, { recursive: true });
  await mkdir(sourceDir, { recursive: true });
  await mkdir(reviewDir, { recursive: true });

  const generatedFiles = (await listGeneratedFiles()).slice(-generatedJobs.length);
  if (generatedFiles.length !== generatedJobs.length) {
    throw new Error(`Expected ${generatedJobs.length} generated source images, found ${generatedFiles.length}.`);
  }

  const sources = new Map();
  for (let index = 0; index < generatedJobs.length; index++) {
    const job = generatedJobs[index];
    const sourcePath = path.join(sourceDir, `player_${job.character}_${toSnake(job.kind)}_artpass_v1_source.png`);
    await copyFile(generatedFiles[index], sourcePath);
    sources.set(getSourceKey(job.character, job.kind), sourcePath);
  }

  for (const character of Object.values(characters)) {
    const framesByActionDirection = new Map();
    await readGridAction(character, sources, framesByActionDirection, "idle", "idle", 4);
    await readGridAction(character, sources, framesByActionDirection, "run", "run", 8);
    await readGridAction(character, sources, framesByActionDirection, "lightAttack", "lightAttack", 6);
    await readGridAction(character, sources, framesByActionDirection, "heavyAttack", "heavyAttack", 8);
    await deriveHurtDeathFromIdle(framesByActionDirection);
    mirrorMissingDirections(framesByActionDirection);
    await writeRuntimeSheets(character, framesByActionDirection);
    await writeManifest(character);
    await writeReviewSheets(character, framesByActionDirection);
  }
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

async function readGridAction(character, sources, framesByActionDirection, sourceKind, action, frameCount) {
  const sourcePath = sources.get(getSourceKey(character.id, sourceKind));
  const extractionMode = character.id === "wudu" && action === "heavyAttack" ? "cellComponents" : "auto";
  const rows = await extractGridRows(
    sourcePath,
    character,
    sourceDirections.length,
    frameCount,
    getFit(character, action),
    extractionMode,
  );
  for (let rowIndex = 0; rowIndex < sourceDirections.length; rowIndex++) {
    framesByActionDirection.set(getActionDirectionKey(action, sourceDirections[rowIndex]), rows[rowIndex]);
  }
}

async function deriveHurtDeathFromIdle(framesByActionDirection) {
  for (const direction of sourceDirections) {
    const idleFrames = framesByActionDirection.get(getActionDirectionKey("idle", direction));
    const baseFrame = await idleFrames[0];
    framesByActionDirection.set(
      getActionDirectionKey("hurt", direction),
      await Promise.all(
        Array.from({ length: actionFrameCounts.hurt }, (_, frame) =>
          transformStatusFrame("hurt", direction, baseFrame, getFrameProgress(frame, actionFrameCounts.hurt)),
        ),
      ),
    );
    framesByActionDirection.set(
      getActionDirectionKey("death", direction),
      await Promise.all(
        Array.from({ length: actionFrameCounts.death }, (_, frame) =>
          transformStatusFrame("death", direction, baseFrame, getFrameProgress(frame, actionFrameCounts.death)),
        ),
      ),
    );
  }
}

async function extractGridRows(sourcePath, character, rowCount, columnCount, fit, mode = "auto") {
  const alpha = await removeChromaToAlpha(sourcePath, character.key);
  if (mode === "cellComponents") {
    const componentRows = await extractRowsByCellComponents(alpha, rowCount, columnCount, fit);
    if (componentRows) return componentRows;
  }
  if (mode === "auto") {
    const componentRows = await extractRowsByComponents(alpha, rowCount, columnCount, fit);
    if (componentRows) return componentRows;
  }

  const meta = await sharp(alpha).metadata();
  const sourceWidth = meta.width ?? frameSize * columnCount;
  const sourceHeight = meta.height ?? frameSize * rowCount;
  const cellWidth = Math.floor(sourceWidth / columnCount);
  const cellHeight = Math.floor(sourceHeight / rowCount);
  const rows = [];

  for (let row = 0; row < rowCount; row++) {
    const frames = [];
    for (let column = 0; column < columnCount; column++) {
      const left = column * cellWidth;
      const top = row * cellHeight;
      const width = column === columnCount - 1 ? sourceWidth - left : cellWidth;
      const height = row === rowCount - 1 ? sourceHeight - top : cellHeight;
      const cell = await sharp(alpha).extract({ left, top, width, height }).png().toBuffer();
      frames.push(await fitTransparentFrame(cell, fit));
    }
    rows.push(frames);
  }

  return rows;
}

async function extractRowsByCellComponents(input, rowCount, columnCount, fit) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const rowHeight = info.height / rowCount;
  const columnWidth = info.width / columnCount;
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 12)
    .filter((component) => component.area >= Math.max(900, info.width * info.height * 0.0008))
    .toSorted((a, b) => b.area - a.area);
  if (components.length < rowCount * Math.max(3, Math.floor(columnCount * 0.7))) return undefined;

  const rows = [];
  for (let row = 0; row < rowCount; row++) {
    const rowCenter = (row + 0.5) * rowHeight;
    const rowComponents = components.filter(
      (component) => Math.abs(getComponentCenterY(component) - rowCenter) <= rowHeight * 0.56,
    );
    if (rowComponents.length === 0) return undefined;

    const used = new Set();
    const frames = [];
    for (let column = 0; column < columnCount; column++) {
      const columnCenter = (column + 0.5) * columnWidth;
      const inColumn = rowComponents
        .filter(
          (component) =>
            !used.has(component) && Math.abs(getComponentCenterX(component) - columnCenter) <= columnWidth * 0.68,
        )
        .toSorted((a, b) => {
          const distanceA = Math.abs(getComponentCenterX(a) - columnCenter);
          const distanceB = Math.abs(getComponentCenterX(b) - columnCenter);
          return distanceA - distanceB || b.area - a.area;
        });
      const nearestUnused = rowComponents
        .filter((component) => !used.has(component))
        .toSorted(
          (a, b) =>
            Math.abs(getComponentCenterX(a) - columnCenter) - Math.abs(getComponentCenterX(b) - columnCenter) ||
            b.area - a.area,
        );
      const nearestAny = rowComponents.toSorted(
        (a, b) =>
          Math.abs(getComponentCenterX(a) - columnCenter) - Math.abs(getComponentCenterX(b) - columnCenter) ||
          b.area - a.area,
      );
      const component = inColumn[0] ?? nearestUnused[0] ?? nearestAny[0];
      if (!component) return undefined;
      used.add(component);
      frames.push(await fitTransparentFrame(await cropComponent(data, info, component, 14), fit));
    }
    rows.push(frames);
  }

  return rows;
}

async function extractRowsByComponents(input, rowCount, columnCount, fit) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const expected = rowCount * columnCount;
  const minArea = Math.max(400, info.width * info.height * 0.00035);
  const components = findAlphaComponents(data, info.width, info.height, info.channels, 12)
    .filter((component) => component.area >= minArea)
    .toSorted((a, b) => b.area - a.area)
    .slice(0, expected);

  if (components.length !== expected) return undefined;

  const rows = components
    .toSorted((a, b) => getComponentCenterY(a) - getComponentCenterY(b))
    .reduce((result, component, index) => {
      const row = Math.floor(index / columnCount);
      result[row] ??= [];
      result[row].push(component);
      return result;
    }, []);

  if (rows.length !== rowCount || rows.some((row) => row.length !== columnCount)) return undefined;

  const framesByRow = [];
  for (const row of rows) {
    const frames = [];
    for (const component of row.toSorted((a, b) => getComponentCenterX(a) - getComponentCenterX(b))) {
      frames.push(await fitTransparentFrame(await cropComponent(data, info, component, 14), fit));
    }
    framesByRow.push(frames);
  }
  return framesByRow;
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

function mirrorMissingDirections(framesByActionDirection) {
  for (const action of Object.keys(actionFrameCounts)) {
    for (const [sourceDirection, targetDirection] of mirroredDirections) {
      const frames = framesByActionDirection.get(getActionDirectionKey(action, sourceDirection));
      framesByActionDirection.set(
        getActionDirectionKey(action, targetDirection),
        frames.map((frame) => sharp(frame).flop().png().toBuffer()),
      );
    }
  }
}

async function writeRuntimeSheets(character, framesByActionDirection) {
  for (const action of Object.keys(actionFrameCounts)) {
    for (const direction of directions) {
      const frames = await Promise.all(framesByActionDirection.get(getActionDirectionKey(action, direction)));
      const fileName = `player_${character.id}_${toSnake(action)}_${toSnake(direction)}_artpass_v1.png`;
      await writeSpritesheet(path.join(assetDir, fileName), frames);
    }
  }
}

async function writeManifest(character) {
  const entries = [];
  for (const action of Object.keys(actionFrameCounts)) {
    for (const direction of directions) {
      const fileName = `player_${character.id}_${toSnake(action)}_${toSnake(direction)}_artpass_v1.png`;
      entries.push({
        action,
        direction,
        url: `/assets/characters/player/${fileName}`,
        ...(getEntryArtPass(action) ? { artPass: getEntryArtPass(action) } : {}),
      });
    }
  }

  const manifest = {
    frameSize,
    variant: character.id,
    artPass: character.artPass,
    paintedRunDirections: directions,
    paintedAttackDirections: directions,
    entries,
  };
  await writeFile(path.join(assetDir, character.manifest), `${JSON.stringify(manifest, null, 2)}\n`);
}

async function writeReviewSheets(character, framesByActionDirection) {
  await writeContactSheet(
    path.join(reviewDir, `player_${character.id}_all_actions_v1_contact.png`),
    Object.keys(actionFrameCounts).flatMap((action) =>
      directions.map((direction) => ({
        label: `${action} ${direction}`,
        frames: framesByActionDirection.get(getActionDirectionKey(action, direction)),
      })),
    ),
  );
}

async function removeChromaToAlpha(sourcePath, key) {
  const { data, info } = await sharp(sourcePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let offset = 0; offset < data.length; offset += info.channels) {
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    const alphaOffset = offset + 3;
    let removal = 0;

    if (key === "magenta") {
      const magentaStrength = Math.min(red, blue) - green;
      if (red > 130 && blue > 130 && magentaStrength > 16) {
        removal = clamp01((magentaStrength - 16) / 130);
      }
    } else {
      const greenDominance = green - Math.max(red, blue);
      if (green > 90 && greenDominance > 18) {
        removal = clamp01((greenDominance - 18) / 120);
      }
    }

    if (removal <= 0) continue;
    data[alphaOffset] = Math.round(data[alphaOffset] * (1 - removal));
    if (key === "magenta") {
      const neutral = Math.round((green + Math.min(red, blue)) / 2);
      data[offset] = Math.min(red, neutral);
      data[offset + 2] = Math.min(blue, neutral);
    } else {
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
  const cleaned = await removeSmallAlphaComponents(trimmed, 40);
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
  return removeSmallAlphaComponents(framed, 55);
}

async function transformStatusFrame(action, direction, input, progress) {
  const angle = directionAngles[direction];
  const forward = { x: Math.cos(angle), y: Math.sin(angle) };
  const side = { x: -forward.y, y: forward.x };
  let scaleX = 1;
  let scaleY;
  let rotate;
  let forwardOffset;
  let sideOffset;
  let yOffset = 0;

  if (action === "hurt") {
    const recoil = 1 - progress;
    rotate = -0.12 * recoil;
    forwardOffset = -7 * recoil;
    sideOffset = Math.sin(progress * Math.PI) * 2;
    scaleY = 1 - recoil * 0.03;
  } else {
    const fall = easeInOut(progress);
    rotate = fall * (direction === "left" || direction === "upLeft" || direction === "downLeft" ? -1.15 : 1.15);
    forwardOffset = -5 * fall;
    sideOffset = 9 * fall;
    yOffset = 8 * fall;
    scaleX = 1 + fall * 0.1;
    scaleY = 1 - fall * 0.18;
  }

  const subject = await trimTransparent(input);
  const transformed = await sharp(subject)
    .resize({
      width: Math.round(116 * scaleX),
      height: Math.round(116 * scaleY),
      fit: "inside",
      withoutEnlargement: false,
    })
    .rotate((rotate * 180) / Math.PI, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .resize(124, 124, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
  const meta = await sharp(transformed).metadata();
  const left = Math.round(
    (frameSize - (meta.width ?? frameSize)) / 2 + forward.x * forwardOffset + side.x * sideOffset,
  );
  const top = Math.round(
    (frameSize - (meta.height ?? frameSize)) / 2 + forward.y * forwardOffset + side.y * sideOffset + yOffset,
  );

  return sharp({
    create: {
      width: frameSize,
      height: frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: transformed, left: clampInt(left, -8, 20), top: clampInt(top, -8, 24) }])
    .png()
    .toBuffer();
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

async function writeContactSheet(outPath, rows) {
  const labelWidth = 220;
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
      composites.push({ input: await row.frames[frameIndex], left: labelWidth + frameIndex * frameSize, top: y });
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

function getEntryArtPass(action) {
  if (action === "idle") return "ai-painted-idle-standing-v1";
  if (action === "run") return "ai-painted-run-v1";
  if (action === "lightAttack" || action === "heavyAttack") return "ai-painted-sect-combat-v1";
  return undefined;
}

function getFit(character, action) {
  if (action === "lightAttack" || action === "heavyAttack") return character.attackFit;
  return character.fit;
}

function getSourceKey(character, kind) {
  return `${character}:${kind}`;
}

function getActionDirectionKey(action, direction) {
  return `${action}:${direction}`;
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

function clampInt(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function easeInOut(value) {
  return value * value * (3 - 2 * value);
}

function getFrameProgress(frame, frameCount) {
  return frameCount <= 1 ? 0 : frame / (frameCount - 1);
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
