import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  containsNormalizedPoint,
  getCollisionShapesForTheme,
  type CollisionThemeId,
} from "../src/game/BiomeCollisionShapes";

interface MapArtManifest {
  assetRevision?: string;
  surfaceThemes?: MapArtSurfaceTheme[];
  world?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

interface MapArtSurfaceTheme {
  id?: string;
  props?: MapArtPlacement[];
}

interface MapArtPlacement {
  id?: string;
  url?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  depth?: number;
  alpha?: number;
  enabled?: boolean;
  controlUrl?: string;
}

const root = process.cwd();
const artRoot = path.join(root, "public", "assets", "maps", "night-reign-art");
const manifestPath = path.join(artRoot, "manifest.json");
const sourceDir = path.join(artRoot, "base", "source");
const propDir = path.join(artRoot, "props");
const controlDir = path.join(artRoot, "control");
const outputDir = path.join(root, "output", "biome-structure-overlays");

const themeConfigs: Array<{
  id: CollisionThemeId;
  label: string;
  sourceFile: string;
  propFile: string;
  maskFile: string;
  previewFile: string;
}> = [
  {
    id: "desert",
    label: "Loulan desert structures",
    sourceFile: "desert-second-pass-loulan-v1.png",
    propFile: "desert-collision-structures.webp",
    maskFile: "desert-collision-structures-mask.png",
    previewFile: "desert-structure-overlay-preview.png",
  },
  {
    id: "snow",
    label: "Northeast snow structures",
    sourceFile: "snow-second-pass-northeast-xinjiang-v1.png",
    propFile: "snow-collision-structures.webp",
    maskFile: "snow-collision-structures-mask.png",
    previewFile: "snow-structure-overlay-preview.png",
  },
];

const previewSize = 1024;
const revision = createAssetRevision();
const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as MapArtManifest;
const world = readWorld(manifest);

await Promise.all([propDir, controlDir, outputDir].map((dir) => mkdir(dir, { recursive: true })));

const summaries = [];
for (const theme of themeConfigs) {
  const sourcePath = path.join(sourceDir, theme.sourceFile);
  const propPath = path.join(propDir, theme.propFile);
  const maskPath = path.join(controlDir, theme.maskFile);
  const previewPath = path.join(outputDir, theme.previewFile);
  const mask = await createThemeMask(theme.id, Math.round(world.width), Math.round(world.height));
  const prop = await sharp(sourcePath)
    .resize(Math.round(world.width), Math.round(world.height), { fit: "fill", kernel: "lanczos3" })
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .webp({ quality: 90, effort: 5 })
    .toBuffer();

  await writeFile(propPath, prop);
  await writeFile(maskPath, mask);
  await createPreview(sourcePath, propPath, maskPath, previewPath);
  upsertThemeProp(manifest, theme, world);

  const sourceMetadata = await sharp(sourcePath).metadata();
  const propMetadata = await sharp(propPath).metadata();
  summaries.push({
    theme: theme.id,
    label: theme.label,
    source: path.relative(root, sourcePath).replaceAll("\\", "/"),
    prop: path.relative(root, propPath).replaceAll("\\", "/"),
    mask: path.relative(root, maskPath).replaceAll("\\", "/"),
    preview: path.relative(root, previewPath).replaceAll("\\", "/"),
    sourceSize: { width: sourceMetadata.width, height: sourceMetadata.height },
    propSize: { width: propMetadata.width, height: propMetadata.height },
  });
}

manifest.assetRevision = revision;
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ revision, world, summaries }, null, 2));

async function createThemeMask(themeId: CollisionThemeId, width: number, height: number): Promise<Buffer> {
  const tileSize = 64;
  const { data, info } = await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const shapes = getCollisionShapesForTheme(themeId);
  const tilesX = Math.ceil(info.width / tileSize);
  const tilesY = Math.ceil(info.height / tileSize);

  for (let tileY = 0; tileY < tilesY; tileY += 1) {
    const v = (tileY + 0.5) / tilesY;
    for (let tileX = 0; tileX < tilesX; tileX += 1) {
      const u = (tileX + 0.5) / tilesX;
      if (!shapes.some((shape) => containsNormalizedPoint(shape, u, v))) continue;

      const startX = tileX * tileSize;
      const startY = tileY * tileSize;
      const endX = Math.min(info.width, startX + tileSize);
      const endY = Math.min(info.height, startY + tileSize);
      for (let y = startY; y < endY; y += 1) {
        for (let x = startX; x < endX; x += 1) {
          const offset = (y * info.width + x) * info.channels;
          data[offset] = 255;
          data[offset + 1] = 255;
          data[offset + 2] = 255;
          data[offset + 3] = 255;
        }
      }
    }
  }

  return sharp(data, { raw: info }).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}

async function createPreview(sourcePath: string, propPath: string, maskPath: string, previewPath: string): Promise<void> {
  const tileWidth = 384;
  const tileHeight = 384;
  const source = await sharp(sourcePath).resize(tileWidth, tileHeight, { fit: "cover" }).png().toBuffer();
  const prop = await sharp(propPath)
    .resize(tileWidth, tileHeight, { fit: "fill" })
    .flatten({ background: "#262018" })
    .png()
    .toBuffer();
  const mask = await sharp(maskPath)
    .resize(tileWidth, tileHeight, { fit: "fill" })
    .flatten({ background: "#000000" })
    .png()
    .toBuffer();

  const contact = await sharp({
    create: {
      width: tileWidth * 3,
      height: tileHeight,
      channels: 4,
      background: "#171512",
    },
  })
    .composite([
      { input: source, left: 0, top: 0 },
      { input: prop, left: tileWidth, top: 0 },
      { input: mask, left: tileWidth * 2, top: 0 },
    ])
    .png()
    .toBuffer();

  await sharp(contact)
    .resize(previewSize, Math.round(previewSize / 3), { fit: "fill", withoutEnlargement: true })
    .png()
    .toFile(previewPath);
}

function upsertThemeProp(
  targetManifest: MapArtManifest,
  theme: (typeof themeConfigs)[number],
  bounds: NonNullable<MapArtManifest["world"]>,
): void {
  if (!Array.isArray(targetManifest.surfaceThemes)) targetManifest.surfaceThemes = [];
  let targetTheme = targetManifest.surfaceThemes.find((item) => item.id === theme.id);
  if (!targetTheme) {
    targetTheme = { id: theme.id };
    targetManifest.surfaceThemes.push(targetTheme);
  }

  const props = Array.isArray(targetTheme.props) ? [...targetTheme.props] : [];
  const id = `${theme.id}-collision-structures`;
  const index = props.findIndex((prop) => prop.id === id);
  const nextProp: MapArtPlacement = {
    ...(index >= 0 ? props[index] : {}),
    id,
    url: `/assets/maps/night-reign-art/props/${theme.propFile}?v=${revision}`,
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    depth: -16.5,
    alpha: 1,
    enabled: true,
    controlUrl: `/assets/maps/night-reign-art/control/${theme.maskFile}`,
  };

  if (index >= 0) {
    props[index] = nextProp;
  } else {
    props.unshift(nextProp);
  }
  targetTheme.props = props;
}

function readWorld(targetManifest: MapArtManifest): NonNullable<MapArtManifest["world"]> {
  const candidate = targetManifest.world;
  if (
    candidate &&
    Number.isFinite(candidate.x) &&
    Number.isFinite(candidate.y) &&
    Number.isFinite(candidate.width) &&
    Number.isFinite(candidate.height) &&
    candidate.width > 0 &&
    candidate.height > 0
  ) {
    return candidate;
  }

  return { x: -6144, y: -6144, width: 12288, height: 12288 };
}

function createAssetRevision(date = new Date()): string {
  const pad = (value: number) => `${value}`.padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(
    date.getMinutes(),
  )}${pad(date.getSeconds())}`;
}
