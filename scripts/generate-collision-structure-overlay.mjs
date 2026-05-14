import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const mapPath = path.join(root, "public", "assets", "maps", "night-reign-prototype.tmj");
const artRoot = path.join(root, "public", "assets", "maps", "night-reign-art");
const propDir = path.join(artRoot, "props");
const sourceDir = path.join(propDir, "source");
const brushDir = path.join(sourceDir, "collision-structures-image2");
const controlDir = path.join(artRoot, "control");
const outputDir = path.join(root, "output", "collision-debug");
const manifestPath = path.join(artRoot, "manifest.json");
const revision = createAssetRevision();
const propFilename = `collision-structures-${revision}.webp`;

const atlasPath = path.join(sourceDir, "collision-structures-image2-atlas-alpha.png");
const propPath = path.join(propDir, propFilename);
const maskPath = path.join(controlDir, "collision-structures-mask.png");
const previewPath = path.join(outputDir, "collision-structures-preview.png");
const visiblePreviewPath = path.join(outputDir, "visible-plus-collision-structures-1024.png");
const visibleMapPreviewPath = path.join(outputDir, "visible-map-1024.png");

const previewSize = 1024;
const skipVisiblePreview = process.argv.includes("--skip-visible-preview");

const tileGids = {
  bamboo: 9,
  boulder: 10,
  cliff: 11,
  wall: 12,
  shrine: 13,
};

const rawMap = JSON.parse(await readFile(mapPath, "utf8"));
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const collisionLayer = rawMap.layers.find((layer) => layer.name === "Collision");
if (!collisionLayer?.data) {
  throw new Error("Collision layer data was not found.");
}

const tileWidth = requirePositiveNumber(rawMap.tilewidth, "tilewidth");
const tileHeight = requirePositiveNumber(rawMap.tileheight, "tileheight");
const mapWidth = requirePositiveNumber(collisionLayer.width ?? rawMap.width, "map width");
const mapHeight = requirePositiveNumber(collisionLayer.height ?? rawMap.height, "map height");
const mapPixelWidth = mapWidth * tileWidth;
const mapPixelHeight = mapHeight * tileHeight;
const world = resolveWorldBounds(manifest, mapPixelWidth, mapPixelHeight);
const targetWidth = Math.round(world.width);
const targetHeight = Math.round(world.height);
const scaleX = targetWidth / world.width;
const scaleY = targetHeight / world.height;
const tileOutputWidth = tileWidth * scaleX;
const tileOutputHeight = tileHeight * scaleY;
const tileOutputSize = Math.max(tileOutputWidth, tileOutputHeight);

if (!Array.isArray(collisionLayer.data) || collisionLayer.data.length < mapWidth * mapHeight) {
  throw new Error(`Collision layer data is incomplete: expected ${mapWidth * mapHeight} entries.`);
}

await ensureFile(
  atlasPath,
  "Missing image2 collision atlas. Expected public/assets/maps/night-reign-art/props/source/collision-structures-image2-atlas-alpha.png",
);

await mkdir(propDir, { recursive: true });
await mkdir(sourceDir, { recursive: true });
await mkdir(brushDir, { recursive: true });
await mkdir(controlDir, { recursive: true });
await mkdir(outputDir, { recursive: true });

const collision = collisionLayer.data;
const components = findCollisionComponents();
const brushes = await loadImage2Brushes();
const composites = [];

for (const component of components) {
  composites.push(await createComponentComposite(component, brushes));
}

await sharp({
  create: {
    width: targetWidth,
    height: targetHeight,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(composites)
  .webp({ quality: 90, effort: 5 })
  .toFile(propPath);

await sharp(Buffer.from(createMaskSvg())).png().toFile(maskPath);
const manifestEntry = await upsertManifestCollisionStructureEntry();
await sharp(propPath).resize(previewSize, previewSize, { fit: "fill" }).png().toFile(previewPath);
if (!skipVisiblePreview) {
  await createVisibleCompositePreview();
}

console.log(
  JSON.stringify(
    {
      propPath,
      maskPath,
      previewPath,
      visiblePreviewPath,
      atlasPath,
      brushDir,
      mapWidth,
      mapHeight,
      targetWidth,
      targetHeight,
      collisionTiles: collision.filter((gid) => gid > 0).length,
      components: components.length,
      manifestEntry,
    },
    null,
    2,
  ),
);

async function ensureFile(filePath, message) {
  try {
    await access(filePath, constants.R_OK);
  } catch {
    throw new Error(message);
  }
}

function requirePositiveNumber(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return value;
}

function resolveWorldBounds(manifest, width, height) {
  const candidate = manifest?.world;
  if (
    candidate &&
    Number.isFinite(candidate.x) &&
    Number.isFinite(candidate.y) &&
    Number.isFinite(candidate.width) &&
    Number.isFinite(candidate.height) &&
    candidate.width > 0 &&
    candidate.height > 0
  ) {
    return {
      x: candidate.x,
      y: candidate.y,
      width: candidate.width,
      height: candidate.height,
    };
  }

  return {
    x: -width / 2,
    y: -height / 2,
    width,
    height,
  };
}

async function loadImage2Brushes() {
  const atlasComponents = await findAlphaComponents(atlasPath);
  if (atlasComponents.length < 6) {
    throw new Error(`Expected 6 image2 atlas subjects, found ${atlasComponents.length}.`);
  }

  const selected = atlasComponents
    .sort((a, b) => b.pixels - a.pixels)
    .slice(0, 6)
    .sort((a, b) => a.centerY - b.centerY);
  const topRow = selected.slice(0, 3).sort((a, b) => a.centerX - b.centerX);
  const bottomRow = selected.slice(3, 6).sort((a, b) => a.centerX - b.centerX);
  const ordered = [...topRow, ...bottomRow];
  const names = ["bamboo", "boulder", "river", "cliff", "wall", "shrine"];
  const brushes = {};

  for (let index = 0; index < names.length; index++) {
    const name = names[index];
    const crop = expandBounds(ordered[index], 8, ordered[index].atlasWidth, ordered[index].atlasHeight);
    const buffer = await sharp(atlasPath)
      .extract({ left: crop.minX, top: crop.minY, width: crop.width, height: crop.height })
      .png()
      .toBuffer();
    const brushPath = path.join(brushDir, `${name}.png`);
    await writeFile(brushPath, buffer);
    const metadata = await sharp(buffer).metadata();
    brushes[name] = { name, buffer, path: brushPath, width: metadata.width, height: metadata.height };
  }

  return brushes;
}

async function findAlphaComponents(inputPath) {
  const { data, info } = await sharp(inputPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const seen = new Uint8Array(info.width * info.height);
  const components = [];
  const threshold = 24;

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const start = y * info.width + x;
      if (seen[start] || data[start * 4 + 3] <= threshold) continue;

      let head = 0;
      const queue = [start];
      seen[start] = 1;
      let pixels = 0;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;

      while (head < queue.length) {
        const index = queue[head++];
        const cx = index % info.width;
        const cy = Math.floor(index / info.width);
        pixels++;
        minX = Math.min(minX, cx);
        maxX = Math.max(maxX, cx);
        minY = Math.min(minY, cy);
        maxY = Math.max(maxY, cy);

        for (const next of neighborIndexes(cx, cy, info.width, info.height)) {
          if (seen[next] || data[next * 4 + 3] <= threshold) continue;
          seen[next] = 1;
          queue.push(next);
        }
      }

      if (pixels >= 3000) {
        components.push({
          minX,
          maxX,
          minY,
          maxY,
          width: maxX - minX + 1,
          height: maxY - minY + 1,
          centerX: (minX + maxX) / 2,
          centerY: (minY + maxY) / 2,
          pixels,
          atlasWidth: info.width,
          atlasHeight: info.height,
        });
      }
    }
  }

  return components;
}

function neighborIndexes(x, y, width, height) {
  const neighbors = [];
  if (x > 0) neighbors.push(y * width + x - 1);
  if (x < width - 1) neighbors.push(y * width + x + 1);
  if (y > 0) neighbors.push((y - 1) * width + x);
  if (y < height - 1) neighbors.push((y + 1) * width + x);
  return neighbors;
}

function expandBounds(bounds, padding, maxWidth, maxHeight) {
  const minX = clampInt(bounds.minX - padding, 0, maxWidth - 1);
  const minY = clampInt(bounds.minY - padding, 0, maxHeight - 1);
  const maxX = clampInt(bounds.maxX + padding, 0, maxWidth - 1);
  const maxY = clampInt(bounds.maxY + padding, 0, maxHeight - 1);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

async function createComponentComposite(component, brushes) {
  const kind = selectBrushKind(component);
  const padding = Math.round(tileOutputSize * 0.35);
  const bounds = getComponentOutputBounds(component, padding);
  const brush = brushes[kind];
  const texture = await createMaskedTexture(brush, bounds.width, bounds.height, component, bounds, kind);

  return { input: texture, left: bounds.left, top: bounds.top };
}

function selectBrushKind(component) {
  if (component.gid === tileGids.bamboo) return "bamboo";
  if (component.gid === tileGids.boulder) return "boulder";
  if (component.gid === tileGids.wall) return "wall";
  if (component.gid === tileGids.shrine) return "shrine";

  const isLong = component.width > component.height * 1.45 || component.height > component.width * 1.45;
  const isOuterRing =
    component.minX <= 1 && component.minY <= 1 && component.maxX >= mapWidth - 2 && component.maxY >= mapHeight - 2;
  return isOuterRing || !isLong ? "cliff" : "river";
}

function getComponentOutputBounds(component, padding) {
  const left = clampInt(Math.floor(component.minX * tileOutputWidth) - padding, 0, targetWidth - 1);
  const top = clampInt(Math.floor(component.minY * tileOutputHeight) - padding, 0, targetHeight - 1);
  const right = clampInt(Math.ceil((component.maxX + 1) * tileOutputWidth) + padding, 1, targetWidth);
  const bottom = clampInt(Math.ceil((component.maxY + 1) * tileOutputHeight) + padding, 1, targetHeight);
  return { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
}

async function createMaskedTexture(brush, width, height, component, bounds, kind) {
  const seed = hash(component.minX, component.minY, component.tiles.length);
  const texture = await createTextureFill(brush, width, height, kind, seed);
  const mask = await createComponentAlphaMask(component, bounds);

  return sharp(texture)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
}

async function createTextureFill(brush, width, height, kind, seed) {
  const brightness = kind === "river" ? 0.92 : kind === "wall" || kind === "shrine" ? 0.9 : 0.88 + seed * 0.08;
  const saturation = kind === "river" ? 0.8 : kind === "bamboo" ? 0.92 : 0.78;
  const patternWidth = Math.max(Math.round(tileOutputWidth * 2), Math.round(brush.width * 0.7));
  const patternHeight = Math.max(Math.round(tileOutputHeight * 2), Math.round(brush.height * 0.7));
  const pattern = await sharp(brush.buffer)
    .flatten({ background: getTextureFallbackColor(kind) })
    .resize(patternWidth, patternHeight, { fit: "cover", position: "center" })
    .modulate({ brightness, saturation })
    .png()
    .toBuffer();
  const columns = Math.ceil(width / patternWidth) + 1;
  const rows = Math.ceil(height / patternHeight) + 1;
  const tiledWidth = columns * patternWidth;
  const tiledHeight = rows * patternHeight;
  const offsetX = Math.min(tiledWidth - width, Math.max(0, Math.round((patternWidth - 1) * seed)));
  const offsetY = Math.min(tiledHeight - height, Math.max(0, Math.round((patternHeight - 1) * (1 - seed))));
  const composites = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      composites.push({
        input: pattern,
        left: column * patternWidth,
        top: row * patternHeight,
      });
    }
  }

  const tiled = await sharp({
    create: {
      width: tiledWidth,
      height: tiledHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .png()
    .toBuffer();

  return sharp(tiled).extract({ left: offsetX, top: offsetY, width, height }).ensureAlpha(1).png().toBuffer();
}

function getTextureFallbackColor(kind) {
  if (kind === "bamboo") return { r: 38, g: 82, b: 43 };
  if (kind === "boulder") return { r: 105, g: 98, b: 86 };
  if (kind === "river") return { r: 62, g: 96, b: 108 };
  if (kind === "wall" || kind === "shrine") return { r: 150, g: 111, b: 76 };
  return { r: 90, g: 82, b: 73 };
}

async function createComponentAlphaMask(component, bounds) {
  const rects = component.tiles
    .map((tile) => {
      const x = tile.x * tileOutputWidth - bounds.left;
      const y = tile.y * tileOutputHeight - bounds.top;
      return `<rect x="${round(x)}" y="${round(y)}" width="${round(tileOutputWidth + 0.8)}" height="${round(tileOutputHeight + 0.8)}" fill="#fff"/>`;
    })
    .join("\n");
  const svgMask = `<svg xmlns="http://www.w3.org/2000/svg" width="${bounds.width}" height="${bounds.height}" viewBox="0 0 ${bounds.width} ${bounds.height}">
    <g>${rects}</g>
  </svg>`;

  const baseMask = sharp(Buffer.from(svgMask)).ensureAlpha();
  return baseMask.png().toBuffer();
}

async function createVisibleCompositePreview() {
  try {
    await access(manifestPath, constants.R_OK);
  } catch {
    return createLegacyVisibleCompositePreview();
  }

  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const worldBounds = manifest.world ?? world;
  const previewScale = previewSize / worldBounds.width;
  const defaultTheme =
    (manifest.surfaceThemes ?? []).find((theme) => theme.id === (manifest.defaultSurfaceTheme ?? "grass")) ??
    (manifest.surfaceThemes ?? [])[0];
  const entries = [
    ...toPreviewEntries(defaultTheme?.baseChunks ?? manifest.baseChunks, "base", -29),
    ...toPreviewEntries(manifest.chunks, "chunk", -17),
    ...toPreviewEntries(manifest.poiPlates, "poi", -16),
    ...toPreviewEntries(manifest.props, "prop", -8),
    ...toPreviewEntries(defaultTheme?.chunks, "chunk", -17),
    ...toPreviewEntries(defaultTheme?.poiPlates, "poi", -16),
    ...toPreviewEntries(defaultTheme?.props, "prop", -8),
  ].sort((a, b) => a.depth - b.depth || a.order - b.order);
  const composites = [];

  for (const entry of entries) {
    const filePath = toLocalAssetPath(entry.url);
    try {
      await access(filePath, constants.R_OK);
    } catch {
      continue;
    }
    const width = Math.max(1, Math.round(entry.width * previewScale));
    const height = Math.max(1, Math.round(entry.height * previewScale));
    const input = await sharp(filePath).resize(width, height, { fit: "fill" }).png().toBuffer();
    composites.push({
      input,
      left: Math.round((entry.x - worldBounds.x) * previewScale),
      top: Math.round((entry.y - worldBounds.y) * previewScale),
    });
  }

  await sharp({
    create: {
      width: previewSize,
      height: previewSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .png()
    .toFile(visiblePreviewPath);
}

async function upsertManifestCollisionStructureEntry() {
  const nextManifest = JSON.parse(await readFile(manifestPath, "utf8"));
  nextManifest.assetRevision = revision;
  const grassTheme = ensureSurfaceTheme(nextManifest, "grass");
  const props = Array.isArray(grassTheme.props) ? [...grassTheme.props] : [];
  const index = props.findIndex((entry) => entry?.id === "collision-structures");
  const existing = index >= 0 ? props[index] : {};
  const entry = {
    ...existing,
    id: "collision-structures",
    url: `/assets/maps/night-reign-art/props/${propFilename}?v=${revision}`,
    x: world.x,
    y: world.y,
    width: world.width,
    height: world.height,
    depth: existing.depth ?? -16.5,
    alpha: existing.alpha ?? 1,
    enabled: true,
    controlUrl: "/assets/maps/night-reign-art/control/collision-structures-mask.png",
  };

  if (index >= 0) {
    props[index] = entry;
  } else {
    props.unshift(entry);
  }
  grassTheme.props = props;
  nextManifest.props = Array.isArray(nextManifest.props)
    ? nextManifest.props.filter((prop) => prop?.id !== "collision-structures")
    : [];
  await writeFile(manifestPath, `${JSON.stringify(nextManifest, null, 2)}\n`, "utf8");
  return entry;
}

function ensureSurfaceTheme(manifest, themeId) {
  if (!Array.isArray(manifest.surfaceThemes)) manifest.surfaceThemes = [];
  let theme = manifest.surfaceThemes.find((entry) => entry?.id === themeId);
  if (!theme) {
    theme = { id: themeId };
    manifest.surfaceThemes.push(theme);
  }
  return theme;
}

function createAssetRevision(date = new Date()) {
  const pad = (value) => `${value}`.padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(
    date.getMinutes(),
  )}${pad(date.getSeconds())}`;
}

function toLocalAssetPath(url) {
  const [baseUrl] = url.split("?");
  return path.join(root, "public", baseUrl.replace(/^\/assets\//, "assets/"));
}

async function createLegacyVisibleCompositePreview() {
  try {
    await access(visibleMapPreviewPath, constants.R_OK);
  } catch {
    return;
  }

  const overlay = await sharp(propPath).resize(previewSize, previewSize, { fit: "fill" }).png().toBuffer();
  await sharp(visibleMapPreviewPath)
    .composite([{ input: overlay, left: 0, top: 0 }])
    .png()
    .toFile(visiblePreviewPath);
}

function toPreviewEntries(entries, layer, fallbackDepth) {
  return (entries ?? [])
    .filter((entry) => entry.enabled !== false && typeof entry.url === "string")
    .map((entry, index) => ({
      ...entry,
      layer,
      depth: entry.depth ?? fallbackDepth,
      order: index,
    }));
}

function createMaskSvg() {
  const elements = [];
  forEachCollisionTile((x, y, gid) => {
    const color =
      gid === tileGids.bamboo
        ? "#1f7a3c"
        : gid === tileGids.boulder
          ? "#7f7768"
          : gid === tileGids.wall || gid === tileGids.shrine
            ? "#b08a61"
            : "#496d77";
    elements.push(rect(x * tileOutputWidth, y * tileOutputHeight, tileOutputWidth, tileOutputHeight, color, 0.9));
  });
  return svg(world.width, world.height, elements);
}

function findCollisionComponents() {
  const seen = new Set();
  const components = [];
  forEachCollisionTile((x, y, gid) => {
    const key = `${x},${y}`;
    if (seen.has(key)) return;
    const queue = [{ x, y }];
    const tiles = [];
    seen.add(key);
    let minX = x;
    let maxX = x;
    let minY = y;
    let maxY = y;
    while (queue.length > 0) {
      const tile = queue.shift();
      tiles.push(tile);
      minX = Math.min(minX, tile.x);
      maxX = Math.max(maxX, tile.x);
      minY = Math.min(minY, tile.y);
      maxY = Math.max(maxY, tile.y);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = tile.x + dx;
        const ny = tile.y + dy;
        const nextKey = `${nx},${ny}`;
        if (seen.has(nextKey) || getCollisionGid(nx, ny) !== gid) continue;
        seen.add(nextKey);
        queue.push({ x: nx, y: ny });
      }
    }
    components.push({
      gid,
      tiles,
      minX,
      maxX,
      minY,
      maxY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    });
  });
  return components;
}

function forEachCollisionTile(callback) {
  for (let y = 0; y < mapHeight; y++) {
    for (let x = 0; x < mapWidth; x++) {
      const gid = getCollisionGid(x, y);
      if (gid > 0) callback(x, y, gid);
    }
  }
}

function getCollisionGid(x, y) {
  if (x < 0 || y < 0 || x >= mapWidth || y >= mapHeight) return 0;
  return collision[y * mapWidth + x] ?? 0;
}

function rect(x, y, width, height, fill, opacity) {
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" fill="${fill}" fill-opacity="${opacity}"/>`;
}

function svg(width, height, elements) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <g>${elements.join("\n")}</g>
</svg>`;
}

function hash(x, y, salt) {
  const value = Math.sin(x * 127.1 + y * 311.7 + salt * 91.3) * 43758.5453;
  return value - Math.floor(value);
}

function clampInt(value, min, max) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function round(value) {
  return Math.round(value * 100) / 100;
}
