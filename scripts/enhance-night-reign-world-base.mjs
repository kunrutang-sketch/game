import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const mapPath = path.join(root, "public", "assets", "maps", "night-reign-prototype.tmj");
const baseDir = path.join(root, "public", "assets", "maps", "night-reign-art", "base");
const sourceMasterPath = path.join(baseDir, "world-master-source.png");
const enhancedMasterPath = path.join(baseDir, "world-master.png");
const legacyEnhancedMasterPath = path.join(baseDir, "world-lowfreq-master.png");

const rawMap = JSON.parse(await readFile(mapPath, "utf8"));
const tileWidth = rawMap.tilewidth;
const tileHeight = rawMap.tileheight;
const mapWidthPx = rawMap.width * tileWidth;
const mapHeightPx = rawMap.height * tileHeight;

const terrain = {
  1: { kind: "grass", fill: "#65784b" },
  2: { kind: "grass-alt", fill: "#70815a" },
  3: { kind: "road", fill: "#ad976b" },
  4: { kind: "wet-field", fill: "#6f815a" },
  5: { kind: "field", fill: "#7f8652" },
  6: { kind: "packed-earth", fill: "#9b8f70" },
};

await mkdir(baseDir, { recursive: true });

const ground = getTileLayer("Ground");
const decals = getTileLayer("Decals");
const colorSvg = createColorSvg();
const detailSvg = createDetailSvg();
const colorBuffer = await sharp(Buffer.from(colorSvg)).blur(8).png().toBuffer();
const detailBuffer = await sharp(Buffer.from(detailSvg)).png().toBuffer();
const composites = [];

if (existsSync(sourceMasterPath)) {
  const sourceOpacityMask = await sharp(
    Buffer.from(
      `<svg width="${mapWidthPx}" height="${mapHeightPx}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#ffffff" fill-opacity="0.62"/></svg>`,
    ),
  )
    .png()
    .toBuffer();
  const sourceColorBuffer = await sharp(sourceMasterPath)
    .resize(mapWidthPx, mapHeightPx, { fit: "fill", kernel: "lanczos3" })
    .modulate({ brightness: 1.03, saturation: 1.04 })
    .ensureAlpha()
    .composite([{ input: sourceOpacityMask, blend: "dest-in" }])
    .png()
    .toBuffer();
  composites.push({ input: sourceColorBuffer, blend: "over" });
}

await sharp(colorBuffer)
  .composite([...composites, { input: detailBuffer, blend: "over" }])
  .flatten({ background: "#d8cfb9" })
  .sharpen({ sigma: 0.65, m1: 0.55, m2: 1.1 })
  .png({ compressionLevel: 9, adaptiveFiltering: true })
  .toFile(enhancedMasterPath);

await copyFile(enhancedMasterPath, legacyEnhancedMasterPath);

console.log(`Enhanced world master written to ${enhancedMasterPath}`);

function getTileLayer(name) {
  const layer = rawMap.layers.find((item) => item.name === name && Array.isArray(item.data));
  if (!layer) {
    throw new Error(`Missing tile layer: ${name}`);
  }
  return layer;
}

function getVisualGid(tileX, tileY) {
  const index = tileY * rawMap.width + tileX;
  const decalGid = decals.data[index] ?? 0;
  if (isSurfaceGid(decalGid)) return decalGid;

  const groundGid = ground.data[index] ?? 0;
  return isSurfaceGid(groundGid) ? groundGid : 1;
}

function isSurfaceGid(gid) {
  return gid >= 1 && gid <= 6;
}

function createColorSvg() {
  const parts = [
    `<svg width="${mapWidthPx}" height="${mapHeightPx}" viewBox="0 0 ${mapWidthPx} ${mapHeightPx}" xmlns="http://www.w3.org/2000/svg">`,
    `<rect width="100%" height="100%" fill="#d8cfb9"/>`,
  ];

  for (let tileY = 0; tileY < rawMap.height; tileY += 1) {
    for (let tileX = 0; tileX < rawMap.width; tileX += 1) {
      const gid = getVisualGid(tileX, tileY);
      const x = tileX * tileWidth;
      const y = tileY * tileHeight;
      const fill = terrain[gid]?.fill ?? "#d8cfb9";
      parts.push(`<rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" fill="${fill}"/>`);
    }
  }

  parts.push("</svg>");
  return parts.join("");
}

function createDetailSvg() {
  const parts = [
    `<svg width="${mapWidthPx}" height="${mapHeightPx}" viewBox="0 0 ${mapWidthPx} ${mapHeightPx}" xmlns="http://www.w3.org/2000/svg">`,
    `<rect width="100%" height="100%" fill="#000000" fill-opacity="0"/>`,
  ];

  for (let tileY = 0; tileY < rawMap.height; tileY += 1) {
    for (let tileX = 0; tileX < rawMap.width; tileX += 1) {
      appendTileDetail(parts, tileX, tileY, getVisualGid(tileX, tileY));
    }
  }

  parts.push("</svg>");
  return parts.join("");
}

function appendTileDetail(parts, tileX, tileY, gid) {
  const type = terrain[gid]?.kind ?? "grass";
  const x = tileX * tileWidth;
  const y = tileY * tileHeight;

  if (type === "road") {
    wash(parts, x, y, "#c4a36d", 0.12);
    addPebbles(parts, tileX, tileY, x, y, 12, "#6f6045", 0.3, 1.1, 2.8);
    addShortStrokes(parts, tileX, tileY, x, y, 7, "#7d6846", 0.24, 8, 20);
    return;
  }

  if (type === "packed-earth") {
    wash(parts, x, y, "#a89870", 0.1);
    addPebbles(parts, tileX, tileY, x, y, 9, "#655f50", 0.22, 0.9, 2.5);
    addShortStrokes(parts, tileX, tileY, x, y, 6, "#7a6a4f", 0.18, 8, 18);
    addCracks(parts, tileX, tileY, x, y, 2, "#65553f", 0.16);
    return;
  }

  if (type === "wet-field") {
    wash(parts, x, y, "#71875f", 0.12);
    addFieldRows(parts, tileX, tileY, x, y, 7, "#52663d", 0.2);
    addGrass(parts, tileX, tileY, x, y, 7, "#405934", 0.24, 6, 14);
    return;
  }

  if (type === "field") {
    wash(parts, x, y, "#858a53", 0.14);
    addFieldRows(parts, tileX, tileY, x, y, 9, "#5f6d3c", 0.24);
    addShortStrokes(parts, tileX, tileY, x, y, 5, "#b4a06c", 0.18, 7, 16);
    return;
  }

  wash(parts, x, y, gid === 2 ? "#78905d" : "#667e4e", 0.08);
  addGrass(parts, tileX, tileY, x, y, 11, "#38512f", 0.3, 6, 16);
  addPebbles(parts, tileX, tileY, x, y, 6, "#5d5f50", 0.22, 1, 3);
}

function wash(parts, x, y, color, opacity) {
  const softenedOpacity = opacity * 0.35;
  parts.push(
    `<rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" fill="${color}" fill-opacity="${softenedOpacity}"/>`,
  );
}

function addGrass(parts, tileX, tileY, x, y, count, color, opacity, minLen, maxLen) {
  for (let i = 0; i < count; i += 1) {
    const sx = x + rand(tileX, tileY, i, 1) * tileWidth;
    const sy = y + rand(tileX, tileY, i, 2) * tileHeight;
    const len = lerp(minLen, maxLen, rand(tileX, tileY, i, 3));
    const lean = lerp(-5, 5, rand(tileX, tileY, i, 4));
    const width = lerp(0.75, 1.5, rand(tileX, tileY, i, 5));
    parts.push(
      `<path d="M${fmt(sx)} ${fmt(sy)} q${fmt(lean)} ${fmt(-len * 0.45)} ${fmt(lean * 0.32)} ${fmt(-len)}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${fmt(width)}" fill="none" stroke-linecap="round"/>`,
    );
  }
}

function addPebbles(parts, tileX, tileY, x, y, count, color, opacity, minRadius, maxRadius) {
  for (let i = 0; i < count; i += 1) {
    const cx = x + rand(tileX, tileY, i, 11) * tileWidth;
    const cy = y + rand(tileX, tileY, i, 12) * tileHeight;
    const rx = lerp(minRadius, maxRadius, rand(tileX, tileY, i, 13));
    const ry = rx * lerp(0.55, 1.15, rand(tileX, tileY, i, 14));
    parts.push(
      `<ellipse cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(rx)}" ry="${fmt(ry)}" fill="${color}" fill-opacity="${opacity}"/>`,
    );
  }
}

function addShortStrokes(parts, tileX, tileY, x, y, count, color, opacity, minLen, maxLen) {
  for (let i = 0; i < count; i += 1) {
    const sx = x + rand(tileX, tileY, i, 21) * tileWidth;
    const sy = y + rand(tileX, tileY, i, 22) * tileHeight;
    const angle = lerp(-0.7, 0.7, rand(tileX, tileY, i, 23));
    const len = lerp(minLen, maxLen, rand(tileX, tileY, i, 24));
    const ex = sx + Math.cos(angle) * len;
    const ey = sy + Math.sin(angle) * len;
    parts.push(
      `<line x1="${fmt(sx)}" y1="${fmt(sy)}" x2="${fmt(ex)}" y2="${fmt(ey)}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.2" stroke-linecap="round"/>`,
    );
  }
}

function addCracks(parts, tileX, tileY, x, y, count, color, opacity) {
  for (let i = 0; i < count; i += 1) {
    const sx = x + rand(tileX, tileY, i, 31) * tileWidth;
    const sy = y + rand(tileX, tileY, i, 32) * tileHeight;
    const midX = sx + lerp(-12, 12, rand(tileX, tileY, i, 33));
    const midY = sy + lerp(-12, 12, rand(tileX, tileY, i, 34));
    const ex = midX + lerp(-16, 16, rand(tileX, tileY, i, 35));
    const ey = midY + lerp(-16, 16, rand(tileX, tileY, i, 36));
    parts.push(
      `<path d="M${fmt(sx)} ${fmt(sy)} L${fmt(midX)} ${fmt(midY)} L${fmt(ex)} ${fmt(ey)}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  }
}

function addFieldRows(parts, tileX, tileY, x, y, count, color, opacity) {
  for (let i = 0; i < count; i += 1) {
    const sx = x + rand(tileX, tileY, i, 41) * tileWidth;
    const sy = y + rand(tileX, tileY, i, 42) * tileHeight;
    const len = lerp(24, 58, rand(tileX, tileY, i, 43));
    const tilt = lerp(-0.22, 0.22, rand(tileX, tileY, i, 44));
    const ex = sx + Math.cos(tilt) * len;
    const ey = sy + Math.sin(tilt) * len;
    parts.push(
      `<line x1="${fmt(sx)}" y1="${fmt(sy)}" x2="${fmt(ex)}" y2="${fmt(ey)}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.1" stroke-linecap="round"/>`,
    );
  }
}

function rand(tileX, tileY, index, salt) {
  let value = tileX * 374761393 + tileY * 668265263 + index * 2246822519 + salt * 3266489917;
  value = (value ^ (value >>> 13)) >>> 0;
  value = Math.imul(value, 1274126177) >>> 0;
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function fmt(value) {
  return Number(value).toFixed(2);
}
