#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const reviewDir = path.join(rootDir, "output", "ai-art", "player", "review");
const variantDir = path.join(rootDir, "public", "assets", "characters", "player", "weapon_variants");
const manifestPath = path.join(variantDir, "player_weapon_variants_manifest.json");

const options = parseArgs(process.argv.slice(2));
const character = options.character ?? "tangmen";
const version = options.version ?? "v1";
const sourceDir = path.resolve(
  rootDir,
  options.sourceDir ?? path.join("output", "ai-art", "player", `${character}-imagegen-sources`),
);
const reportStem = options.reportStem ?? `player_${character}_imagegen_contact_processing`;
const frameSize = 128;
const rows = 8;
const rowGroups = [
  { id: "front", startRow: 0, directions: ["down", "downRight", "right", "upRight"] },
  { id: "back", startRow: 4, directions: ["up", "upLeft", "left", "downLeft"] },
];
const weapons = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const actions = [
  { id: "idle", slug: "idle", frameCount: 4 },
  { id: "run", slug: "run", frameCount: 8 },
  { id: "lightAttack", slug: "light_attack", frameCount: 6 },
  { id: "heavyAttack", slug: "heavy_attack", frameCount: 8 },
];

await main();

async function main() {
  await fs.mkdir(sourceDir, { recursive: true });
  await fs.mkdir(reviewDir, { recursive: true });
  await fs.mkdir(variantDir, { recursive: true });

  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  const entries = Array.isArray(manifest.entries) ? manifest.entries : [];
  const entryByKey = new Map(entries.map((entry) => [entryKey(entry), entry]));
  const generatedEntries = [];
  const missingSources = [];
  const processedSources = [];

  for (const weapon of weapons) {
    for (const action of actions) {
      const groupedSources = [];
      for (const group of rowGroups) {
        const groupedPath = path.join(sourceDir, `${character}_${weapon}_${action.id}_${group.id}_contact.png`);
        if (await exists(groupedPath))
          groupedSources.push({ ...group, sourcePath: groupedPath, rows: group.directions.length });
      }

      let sources;
      if (groupedSources.length === rowGroups.length) {
        sources = groupedSources;
      } else {
        const sourcePath = path.join(sourceDir, `${character}_${weapon}_${action.id}_contact.png`);
        if (!(await exists(sourcePath))) {
          missingSources.push(
            ...rowGroups
              .filter((group) => !groupedSources.some((source) => source.id === group.id))
              .map((group) =>
                path.relative(
                  rootDir,
                  path.join(sourceDir, `${character}_${weapon}_${action.id}_${group.id}_contact.png`),
                ),
              ),
          );
          continue;
        }
        sources = [{ id: "full", startRow: 0, directions, sourcePath, rows }];
      }

      for (const source of sources) {
        const sourceMeta = await sharp(source.sourcePath).metadata();
        const cellWidth = Math.floor(sourceMeta.width / action.frameCount);
        const cellHeight = Math.floor(sourceMeta.height / source.rows);
        if (cellWidth < 24 || cellHeight < 24) {
          throw new Error(`Source grid cells are too small in ${path.relative(rootDir, source.sourcePath)}`);
        }

        processedSources.push({
          source: path.relative(rootDir, source.sourcePath),
          width: sourceMeta.width,
          height: sourceMeta.height,
          columns: action.frameCount,
          rows: source.rows,
          cellWidth,
          cellHeight,
        });

        for (let row = 0; row < source.rows; row += 1) {
          const direction = source.directions[row];
          const frames = [];
          for (let column = 0; column < action.frameCount; column += 1) {
            const cell = await sharp(source.sourcePath)
              .extract({
                left: Math.min(column * cellWidth, sourceMeta.width - cellWidth),
                top: Math.min(row * cellHeight, sourceMeta.height - cellHeight),
                width: column === action.frameCount - 1 ? sourceMeta.width - column * cellWidth : cellWidth,
                height: row === source.rows - 1 ? sourceMeta.height - row * cellHeight : cellHeight,
              })
              .ensureAlpha()
              .raw()
              .toBuffer({ resolveWithObject: true });
            frames.push(await prepareFrame(cell));
          }

          const fileName = `player_${character}_${weapon}_${action.slug}_${toSnake(direction)}_artpass_${version}.png`;
          const outPath = path.join(variantDir, fileName);
          await sharp({
            create: {
              width: frameSize * action.frameCount,
              height: frameSize,
              channels: 4,
              background: { r: 0, g: 0, b: 0, alpha: 0 },
            },
          })
            .composite(frames.map((input, index) => ({ input, left: index * frameSize, top: 0 })))
            .png({ compressionLevel: 9 })
            .toFile(outPath);

          const nextEntry = {
            character,
            weapon,
            action: action.id,
            direction,
            url: `/assets/characters/player/weapon_variants/${fileName}`,
            artPass: `gpt-image-2-${character}-${weapon}-integrated-${action.id}-${version}`,
          };
          const key = entryKey(nextEntry);
          const existing = entryByKey.get(key);
          if (existing) {
            Object.assign(existing, nextEntry);
          } else {
            entries.push(nextEntry);
            entryByKey.set(key, nextEntry);
          }
          generatedEntries.push(nextEntry);
        }
      }
    }
  }

  if (missingSources.length > 0) {
    throw new Error(`Missing ${missingSources.length} source contact sheets:\n${missingSources.join("\n")}`);
  }

  const artPasses = [...new Set(generatedEntries.map((entry) => entry.artPass))];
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
    artPass: appendArtPassSuffixes(manifest.artPass, artPasses),
    generatedAt: new Date().toISOString(),
    entries: sortManifestEntries(entries),
  };
  await fs.writeFile(manifestPath, `${JSON.stringify(nextManifest, null, 2)}\n`, "utf8");

  const validation = await validateGenerated(generatedEntries);
  const report = {
    generatedAt: nextManifest.generatedAt,
    sourceDir: path.relative(rootDir, sourceDir),
    processedSources,
    validation,
  };
  const reportPath = path.join(reviewDir, `${reportStem}_report.json`);
  await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  const previewPath = path.join(reviewDir, `${reportStem}_preview.png`);
  await writePreview(previewPath, generatedEntries);

  console.log(
    JSON.stringify(
      {
        processedSources: processedSources.length,
        generatedSheets: generatedEntries.length,
        validation: validation.summary,
        reportPath: path.relative(rootDir, reportPath),
        previewPath: path.relative(rootDir, previewPath),
      },
      null,
      2,
    ),
  );
}

async function prepareFrame(cell) {
  const { data, info } = cell;
  const pixels = Buffer.from(data);
  const key = detectKeyColor(pixels, info.width, info.height);
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const red = pixels[offset];
    const green = pixels[offset + 1];
    const blue = pixels[offset + 2];
    const alpha = pixels[offset + 3];
    const distance = Math.hypot(red - key.r, green - key.g, blue - key.b);
    if (distance < 36) {
      pixels[offset + 3] = 0;
      continue;
    }
    if (distance < 120) {
      pixels[offset + 3] = Math.round(alpha * ((distance - 36) / 84));
      pixels[offset] = Math.min(red, 220);
      pixels[offset + 2] = Math.min(blue, 220);
    }
  }

  return sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim({ background: { r: 255, g: 0, b: 255, alpha: 0 }, threshold: 2 })
    .resize({
      width: frameSize,
      height: frameSize,
      fit: "contain",
      kernel: sharp.kernel.nearest,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function validateGenerated(generatedEntries) {
  const invalid = [];
  for (const entry of generatedEntries) {
    const action = actions.find((candidate) => candidate.id === entry.action);
    const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
    const meta = await sharp(filePath).metadata();
    if (meta.width !== frameSize * action.frameCount || meta.height !== frameSize || !meta.hasAlpha) {
      invalid.push({ url: entry.url, width: meta.width, height: meta.height, hasAlpha: meta.hasAlpha });
    }
  }
  return {
    summary: {
      expectedSheets: weapons.length * actions.length * directions.length,
      generatedSheets: generatedEntries.length,
      validSheets: generatedEntries.length - invalid.length,
      invalidSheets: invalid.length,
    },
    invalid,
  };
}

async function writePreview(previewPath, entries) {
  const rowsOut = [];
  for (const weapon of weapons) {
    for (const action of actions) {
      const rowFrames = [];
      for (const direction of directions) {
        const entry = entries.find(
          (candidate) =>
            candidate.weapon === weapon && candidate.action === action.id && candidate.direction === direction,
        );
        const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
        rowFrames.push(
          await sharp(filePath)
            .extract({ left: 0, top: 0, width: frameSize, height: frameSize })
            .resize(64, 64, { kernel: sharp.kernel.nearest })
            .png()
            .toBuffer(),
        );
      }
      rowsOut.push({ label: `${weapon} ${action.id}`, frames: rowFrames });
    }
  }

  const labelWidth = 150;
  const rowHeight = 72;
  const width = labelWidth + directions.length * 72;
  const height = rowsOut.length * rowHeight;
  const composites = [];
  rowsOut.forEach((row, rowIndex) => {
    composites.push({
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${labelWidth}" height="${rowHeight}">
          <rect width="100%" height="100%" fill="#151c1d"/>
          <text x="8" y="42" fill="#d8e5e2" font-family="Arial" font-size="16">${escapeXml(row.label)}</text>
        </svg>`,
      ),
      left: 0,
      top: rowIndex * rowHeight,
    });
    row.frames.forEach((frame, columnIndex) => {
      composites.push({ input: frame, left: labelWidth + columnIndex * 72 + 4, top: rowIndex * rowHeight + 4 });
    });
  });

  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 21, g: 28, b: 29, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(previewPath);
}

function sortManifestEntries(entries) {
  const characterOrder = ["male", "female", "monk", "nun", "tangmen", "wudu"];
  const actionOrder = ["idle", "run", "lightAttack", "heavyAttack", "hurt", "death"];
  return [...entries].sort(
    (a, b) =>
      compareBy(characterOrder, a.character, b.character) ||
      compareBy(weapons, a.weapon, b.weapon) ||
      compareBy(actionOrder, a.action, b.action) ||
      compareBy(directions, a.direction, b.direction) ||
      String(a.url).localeCompare(String(b.url)),
  );
}

function appendArtPassSuffixes(value, suffixes) {
  const parts = String(value ?? "")
    .split("+")
    .filter(Boolean);
  for (const suffix of suffixes) {
    if (!parts.includes(suffix)) parts.push(suffix);
  }
  return parts.join("+");
}

function entryKey(entry) {
  return `${entry.character}/${entry.weapon}/${entry.action}/${entry.direction}`;
}

function toSnake(value) {
  return value.replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`);
}

function compareBy(order, a, b) {
  const ai = order.indexOf(a);
  const bi = order.indexOf(b);
  return (ai === -1 ? Number.MAX_SAFE_INTEGER : ai) - (bi === -1 ? Number.MAX_SAFE_INTEGER : bi);
}

function detectKeyColor(pixels, width, height) {
  const bins = new Map();
  const addSample = (x, y) => {
    const clampedX = Math.max(0, Math.min(width - 1, x));
    const clampedY = Math.max(0, Math.min(height - 1, y));
    const offset = (clampedY * width + clampedX) * 4;
    const red = pixels[offset];
    const green = pixels[offset + 1];
    const blue = pixels[offset + 2];
    const key = `${red >> 4},${green >> 4},${blue >> 4}`;
    const bin = bins.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    bin.count += 1;
    bin.r += red;
    bin.g += green;
    bin.b += blue;
    bins.set(key, bin);
  };

  const xStep = Math.max(1, Math.floor(width / 18));
  const yStep = Math.max(1, Math.floor(height / 18));
  for (let x = 0; x < width; x += xStep) {
    addSample(x, 0);
    addSample(x, height - 1);
  }
  for (let y = 0; y < height; y += yStep) {
    addSample(0, y);
    addSample(width - 1, y);
  }

  const winningBin = [...bins.values()].sort((a, b) => b.count - a.count)[0];
  if (!winningBin) return { r: 255, g: 0, b: 255 };
  return {
    r: Math.round(winningBin.r / winningBin.count),
    g: Math.round(winningBin.g / winningBin.count),
    b: Math.round(winningBin.b / winningBin.count),
  };
}

function escapeXml(value) {
  return String(value).replace(/[<>&"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[char]);
}

function parseArgs(args) {
  const parsed = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--character") parsed.character = args[++index];
    else if (arg === "--source-dir") parsed.sourceDir = args[++index];
    else if (arg === "--version") parsed.version = args[++index];
    else if (arg === "--report-stem") parsed.reportStem = args[++index];
  }
  return parsed;
}

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
