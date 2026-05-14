#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const assetDir = path.join(rootDir, "public", "assets", "characters", "player");
const sourceDir = path.join(rootDir, "output", "ai-art", "player", "source");
const manifestPath = path.join(assetDir, "player_manifest.json");

await loadLocalEnv();

const model = process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-2";
const apiKey = process.env.OPENAI_API_KEY;
const frameSize = 128;
const generationSize = process.env.OPENAI_IMAGE_SIZE ?? "1024x1024";
const outputFormat = "png";
const chromaColor = "#57ff57";

const actions = {
  idle: { frames: 4, prompt: "quiet breathing idle stance" },
  run: { frames: 8, prompt: "fast footwork running cycle" },
  lightAttack: { frames: 6, prompt: "quick sword slash attack with clear anticipation and follow-through" },
  heavyAttack: { frames: 8, prompt: "wide heavy martial strike with stronger body turn" },
  hurt: { frames: 3, prompt: "brief hit reaction, knocked back but still readable" },
  death: { frames: 8, prompt: "falling and defeated animation, readable top-down silhouette" },
};

const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const onlyMissing = args.has("--only-missing");
const limit = getArgNumber("--limit");
const actionFilter = getArgValue("--action");
const directionFilter = getArgValue("--direction");

async function main() {
  await mkdir(assetDir, { recursive: true });
  await mkdir(sourceDir, { recursive: true });

  const existingManifest = await readManifest();
  const jobs = buildJobs(existingManifest);

  if (dryRun) {
    for (const job of jobs) {
      console.log(`${job.fileName}: ${job.prompt}`);
    }
    console.log(`Dry run: ${jobs.length} prompt(s), no API calls made.`);
    return;
  }

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required. Use --dry-run to inspect prompts without calling the API.");
  }

  const entries = [...(existingManifest.entries ?? [])];
  for (const job of jobs) {
    console.log(`Generating ${job.fileName}`);
    const image = await generateImage(job.prompt);
    const sourcePath = path.join(sourceDir, job.fileName);
    const outputPath = path.join(assetDir, job.fileName);
    await writeFile(sourcePath, image);
    const processed = await postProcessImage(image, job.frameCount);
    await writeFile(outputPath, processed);
    upsertManifestEntry(entries, job);
  }

  const manifest = {
    frameSize,
    generatedAt: new Date().toISOString(),
    model,
    entries: sortEntries(entries),
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Wrote ${manifest.entries.length} manifest entr${manifest.entries.length === 1 ? "y" : "ies"}.`);
}

function buildJobs(existingManifest) {
  const entries = [];
  for (const [action, config] of Object.entries(actions)) {
    if (actionFilter && actionFilter !== action) continue;
    for (const direction of directions) {
      if (directionFilter && directionFilter !== direction) continue;
      const fileName = `player_${toSnake(action)}_${toSnake(direction)}.png`;
      const manifestEntry = existingManifest.entries?.find(
        (entry) => entry.action === action && entry.direction === direction,
      );
      if (onlyMissing && manifestEntry) continue;
      entries.push({
        action,
        direction,
        frameCount: config.frames,
        fileName,
        url: `/assets/characters/player/${fileName}`,
        prompt: buildPrompt(action, direction, config.frames, config.prompt),
      });
    }
  }
  return typeof limit === "number" ? entries.slice(0, limit) : entries;
}

function buildPrompt(action, direction, frameCount, actionDescription) {
  return [
    `Create a single horizontal sprite sheet for a 2D top-down real-time wuxia combat game.`,
    `Subject: one original martial hero in black ink robes with a small red scarf, readable from a top-down three-quarter camera.`,
    `Animation: ${actionDescription}.`,
    `Facing direction: ${direction}.`,
    `Sheet requirements: exactly ${frameCount} equal-width frames in one row, no text, no frame numbers, no border lines, no duplicate characters outside the panels.`,
    `Game constraints: each pose centered, consistent character size and costume across frames, weapon held clearly, strong silhouette, minimal motion blur.`,
    `Style: Chinese ink wash, painterly brush edges, high contrast, handmade game sprite art.`,
    `Background: flat solid chroma green ${chromaColor} only, so it can be removed later.`,
  ].join(" ");
}

async function generateImage(prompt) {
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      prompt,
      size: generationSize,
      output_format: outputFormat,
      n: 1,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Image generation failed (${response.status}): ${detail}`);
  }

  const data = await response.json();
  const base64 = data?.data?.[0]?.b64_json;
  if (typeof base64 !== "string") {
    throw new Error("Image generation response did not contain data[0].b64_json.");
  }
  return Buffer.from(base64, "base64");
}

async function postProcessImage(image, frameCount) {
  const width = frameSize * frameCount;
  const height = frameSize;
  const { data, info } = await sharp(image)
    .resize(width, height, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  removeChromaKey(data, info.channels);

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

function removeChromaKey(data, channels) {
  for (let i = 0; i < data.length; i += channels) {
    const red = data[i];
    const green = data[i + 1];
    const blue = data[i + 2];
    const alphaIndex = i + 3;
    const isGreenScreen = green > 120 && green > red * 1.25 && green > blue * 1.25;
    if (isGreenScreen) {
      data[alphaIndex] = 0;
    }
  }
}

async function readManifest() {
  try {
    const text = await readFile(manifestPath, "utf8");
    const parsed = JSON.parse(text);
    return {
      frameSize: parsed.frameSize,
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    };
  } catch {
    return { frameSize, entries: [] };
  }
}

function upsertManifestEntry(entries, job) {
  const next = { action: job.action, direction: job.direction, url: job.url };
  const index = entries.findIndex((entry) => entry.action === job.action && entry.direction === job.direction);
  if (index >= 0) {
    entries[index] = next;
  } else {
    entries.push(next);
  }
}

function sortEntries(entries) {
  return entries.toSorted((a, b) => {
    const actionDelta = Object.keys(actions).indexOf(a.action) - Object.keys(actions).indexOf(b.action);
    if (actionDelta !== 0) return actionDelta;
    return directions.indexOf(a.direction) - directions.indexOf(b.direction);
  });
}

function getArgValue(name) {
  const prefix = `${name}=`;
  const match = process.argv.slice(2).find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

function getArgNumber(name) {
  const value = getArgValue(name);
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toSnake(value) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

async function loadLocalEnv() {
  for (const fileName of [".env.local", ".env"]) {
    const envPath = path.join(rootDir, fileName);
    try {
      const text = await readFile(envPath, "utf8");
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const separator = trimmed.indexOf("=");
        if (separator <= 0) continue;
        const key = trimmed.slice(0, separator).trim();
        const rawValue = trimmed.slice(separator + 1).trim();
        if (!key || process.env[key]) continue;
        process.env[key] = rawValue.replace(/^["']|["']$/g, "");
      }
    } catch {
      continue;
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
