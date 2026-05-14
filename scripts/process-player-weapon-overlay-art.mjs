import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const rootDir = process.cwd();
const sourceArg = getArg("--source");
if (!sourceArg) {
  throw new Error("Usage: node scripts/process-player-weapon-overlay-art.mjs --source <generated-atlas.png>");
}

const sourcePath = path.resolve(rootDir, sourceArg);
const outputSourceDir = path.join(rootDir, "output", "ai-art", "player", "source");
const outputReviewDir = path.join(rootDir, "output", "ai-art", "player", "review");
const weaponDir = path.join(rootDir, "public", "assets", "characters", "player", "weapons");
const atlasSourcePath = path.join(outputSourceDir, "player_weapon_overlay_atlas_v1_source.png");
const transparentAtlasPath = path.join(outputReviewDir, "player_weapon_overlay_atlas_v1_transparent.png");
const reviewPath = path.join(outputReviewDir, "player_weapon_overlay_v1_contact.png");

const weapons = [
  { id: "sword", label: "jian sword", fit: 116 },
  { id: "saber", label: "dao saber", fit: 118 },
  { id: "spear", label: "spear", fit: 122 },
  { id: "crossbow", label: "crossbow", fit: 108 },
  { id: "bell", label: "gu bell", fit: 92 },
  { id: "whisk", label: "daoist whisk", fit: 116 },
];

await mkdir(outputSourceDir, { recursive: true });
await mkdir(outputReviewDir, { recursive: true });
await mkdir(weaponDir, { recursive: true });
await copyFile(sourcePath, atlasSourcePath);

const transparent = await removeGreenToAlpha(atlasSourcePath);
await sharp(transparent).png().toFile(transparentAtlasPath);

const metadata = await sharp(transparent).metadata();
const width = metadata.width ?? 0;
const height = metadata.height ?? 0;
if (width <= 0 || height <= 0) {
  throw new Error("Generated weapon atlas has invalid dimensions.");
}

const manifest = {
  frameSize: 128,
  artPass: "built-in-gpt-image-2-weapon-overlay-v1",
  source: "/output/ai-art/player/source/player_weapon_overlay_atlas_v1_source.png",
  entries: [],
};

const reviewInputs = [];
for (let index = 0; index < weapons.length; index++) {
  const weapon = weapons[index];
  const left = Math.floor((width * index) / weapons.length);
  const right = Math.floor((width * (index + 1)) / weapons.length);
  const cell = await sharp(transparent)
    .extract({ left, top: 0, width: right - left, height })
    .png()
    .toBuffer();
  const cropped = await cropToAlpha(cell, 8);
  const fitted = await fitIntoFrame(cropped, weapon.fit);
  const fileName = `player_weapon_${weapon.id}_overlay_v1.png`;
  const outPath = path.join(weaponDir, fileName);
  await sharp(fitted).png().toFile(outPath);
  reviewInputs.push({ input: fitted, left: index * 128, top: 0 });
  manifest.entries.push({
    weapon: weapon.id,
    label: weapon.label,
    textureKey: `player_weapon_${weapon.id}_overlay`,
    url: `/assets/characters/player/weapons/${fileName}`,
  });
}

await writeFile(path.join(weaponDir, "player_weapon_art_manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
await sharp({
  create: {
    width: weapons.length * 128,
    height: 128,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(reviewInputs)
  .png()
  .toFile(reviewPath);

console.log(
  JSON.stringify(
    {
      source: atlasSourcePath,
      transparentAtlas: transparentAtlasPath,
      review: reviewPath,
      manifest: path.join(weaponDir, "player_weapon_art_manifest.json"),
      weapons: manifest.entries,
    },
    null,
    2,
  ),
);

async function removeGreenToAlpha(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const isGreen = g > 120 && g > r * 1.45 && g > b * 1.45;
    if (isGreen) {
      data[i + 3] = 0;
      continue;
    }
    if (g > r && g > b) {
      data[i + 1] = Math.max(r, b, Math.round(g * 0.45));
    }
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

async function cropToAlpha(input, padding) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const alpha = data[(y * info.width + x) * info.channels + 3];
      if (alpha <= 8) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < minX || maxY < minY) return input;
  const left = Math.max(0, minX - padding);
  const top = Math.max(0, minY - padding);
  const right = Math.min(info.width - 1, maxX + padding);
  const bottom = Math.min(info.height - 1, maxY + padding);
  return sharp(input)
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .png()
    .toBuffer();
}

async function fitIntoFrame(input, fit) {
  const meta = await sharp(input).metadata();
  const width = meta.width ?? fit;
  const height = meta.height ?? fit;
  const scale = Math.min(fit / width, fit / height);
  const resizedWidth = Math.max(1, Math.round(width * scale));
  const resizedHeight = Math.max(1, Math.round(height * scale));
  const resized = await sharp(input).resize(resizedWidth, resizedHeight, { fit: "fill" }).png().toBuffer();
  return sharp({
    create: {
      width: 128,
      height: 128,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: resized,
        left: Math.round((128 - resizedWidth) / 2),
        top: Math.round((128 - resizedHeight) / 2),
      },
    ])
    .png()
    .toBuffer();
}

function getArg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}
