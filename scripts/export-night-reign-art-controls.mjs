import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const mapPath = path.join(root, "public", "assets", "maps", "night-reign-prototype.tmj");
const outDir = path.join(root, "public", "assets", "maps", "night-reign-art");
const controlDir = path.join(outDir, "control");
const baseDir = path.join(outDir, "base");
const sourceDir = path.join(baseDir, "source");
const propDir = path.join(outDir, "props");
const promptDir = path.join(outDir, "prompts");
const manifestPath = path.join(outDir, "manifest.json");

const surfaceMasterId = "world-master";
const baseChunkSize = 3072;
const assetRevision = createAssetRevision();
const defaultSurfaceTheme = "grass";
const requestedThemeIds = parseThemeIds(process.argv.slice(2));

const allSurfaceThemeConfigs = [
  {
    id: "grass",
    label: "Grassland",
    sourceFile: "grass-imagegen.png",
    tileSize: 1536,
    modulate: { brightness: 0.97, saturation: 0.9 },
    shade: { broad: 950, mid: 320, strength: 0.12 },
  },
  {
    id: "desert",
    label: "Desert Borderland",
    sourceFile: "desert-imagegen.png",
    tileSize: 1536,
    modulate: { brightness: 0.96, saturation: 0.86 },
    shade: { broad: 820, mid: 280, strength: 0.1 },
  },
  {
    id: "snow",
    label: "Snowfield",
    sourceFile: "snow-imagegen.png",
    tileSize: 1536,
    modulate: { brightness: 0.92, saturation: 0.82 },
    shade: { broad: 760, mid: 240, strength: 0.09 },
  },
  {
    id: "rainCanal",
    label: "Rainy Canal Town",
    sourceFile: "rain-canal-imagegen.png",
    tileSize: 1536,
    modulate: { brightness: 0.9, saturation: 0.74 },
    shade: { broad: 680, mid: 220, strength: 0.13 },
    promptDetail:
      "wet blue-grey stone, mossy mud, shallow rain puddle glints, broken Jiangnan canal-town ground material, cool rainy atmosphere, no buildings or bridges in this source texture.",
  },
  {
    id: "cloudTemple",
    label: "Cloud Cliff Temple",
    sourceFile: "cloud-temple-imagegen.png",
    tileSize: 1536,
    modulate: { brightness: 0.94, saturation: 0.68 },
    shade: { broad: 720, mid: 260, strength: 0.11 },
    promptDetail:
      "pale cliff stone, wind-worn mountain dust, soft cloud mist traces, old Taoist mountain-gate ground material, restrained moss, no stairs, walls, buildings, or cliff silhouettes in this source texture.",
  },
  {
    id: "tombGarden",
    label: "Ancient Tomb Garden",
    sourceFile: "tomb-garden-imagegen.png",
    tileSize: 1536,
    modulate: { brightness: 0.84, saturation: 0.62 },
    shade: { broad: 620, mid: 210, strength: 0.12 },
    promptDetail:
      "dark damp stone, old earth, desaturated moss, cold jade-grey undertones, ancient tomb outer-garden ground material, no tomb doors, statues, graves, or architecture in this source texture.",
  },
  {
    id: "miasmaSwamp",
    label: "Miasma Swamp",
    sourceFile: "miasma-swamp-imagegen.png",
    tileSize: 1536,
    modulate: { brightness: 0.86, saturation: 0.76 },
    shade: { broad: 700, mid: 230, strength: 0.14 },
    promptDetail:
      "murky green-black marsh soil, damp moss, stagnant water hints, muted poisonous violet-green stains, Miao border swamp ground material, no huts, trees, altars, or creature shapes in this source texture.",
  },
];
const surfaceThemeConfigs =
  requestedThemeIds.size > 0
    ? allSurfaceThemeConfigs.filter((theme) => requestedThemeIds.has(theme.id))
    : allSurfaceThemeConfigs;

if (surfaceThemeConfigs.length === 0) {
  throw new Error(`No surface themes matched the requested filter: ${[...requestedThemeIds].join(", ") || "(empty)"}.`);
}

const layers = {
  ground: "Ground",
  decals: "Decals",
};

const terrain = {
  1: { kind: "grass", fill: "#65784b" },
  2: { kind: "grass-alt", fill: "#70815a" },
  3: { kind: "road", fill: "#ad976b" },
  4: { kind: "wet-field", fill: "#6f815a" },
  5: { kind: "field", fill: "#7f8652" },
  6: { kind: "packed-earth", fill: "#9b8f70" },
};

const rawMap = JSON.parse(await readFile(mapPath, "utf8"));
const tileWidth = rawMap.tilewidth;
const tileHeight = rawMap.tileheight;
const mapWidthPx = rawMap.width * tileWidth;
const mapHeightPx = rawMap.height * tileHeight;
const world = {
  x: -mapWidthPx / 2,
  y: -mapHeightPx / 2,
  width: mapWidthPx,
  height: mapHeightPx,
};

await Promise.all(
  [
    baseDir,
    sourceDir,
    controlDir,
    propDir,
    promptDir,
    ...surfaceThemeConfigs.map((theme) => path.join(baseDir, theme.id)),
  ].map((dir) => mkdir(dir, { recursive: true })),
);

const ground = getTileLayer(layers.ground);
const decals = getTileLayer(layers.decals);
const existingManifest = await readExistingManifest();

await writeFile(path.join(promptDir, `${surfaceMasterId}.txt`), createSurfaceMasterPrompt(), "utf8");
await Promise.all(
  surfaceThemeConfigs.map((theme) =>
    writeFile(path.join(promptDir, `${surfaceMasterId}-${theme.id}.txt`), createThemePrompt(theme), "utf8"),
  ),
);
await sharp(Buffer.from(createOverviewSvg()))
  .resize(1024, 1024, { fit: "contain", background: "#171512" })
  .png()
  .toFile(path.join(controlDir, "full-layout-overview.png"));

const exportedThemes = await Promise.all(surfaceThemeConfigs.map((theme) => exportSurfaceTheme(theme)));
const defaultTheme = exportedThemes.find((theme) => theme.id === defaultSurfaceTheme) ?? exportedThemes[0];
const preservedOverlayEntries = getPreservedOverlayEntries(existingManifest);
const surfaceThemes = exportedThemes.map((theme) => {
  const overlayEntries = preservedOverlayEntries.get(theme.id) ?? { poiPlates: [], props: [] };
  const publicTheme = {
    ...theme,
    ...(overlayEntries.poiPlates.length > 0 ? { poiPlates: overlayEntries.poiPlates } : {}),
    ...(overlayEntries.props.length > 0 ? { props: overlayEntries.props } : {}),
  };
  delete publicTheme.masterPath;
  return publicTheme;
});
const baseChunks = defaultTheme.baseChunks;
await sharp(defaultTheme.masterPath)
  .png({ compressionLevel: 9, adaptiveFiltering: true })
  .toFile(path.join(baseDir, `${surfaceMasterId}.png`));

await writeFile(
  manifestPath,
  `${JSON.stringify(
    {
      version: 2,
      assetRevision,
      enabled: true,
      surfaceMode: "single-master-sliced",
      defaultSurfaceTheme,
      surfaceThemes,
      sourceTilemap: "/assets/maps/night-reign-prototype.tmj",
      surfaceMaster: defaultTheme.surfaceMaster,
      world,
      tileLayerAlpha: 0,
      decalLayerAlpha: 0,
      collisionLayerAlpha: 0,
      showCollisionLayer: false,
      baseChunkSize,
      chunkSize: null,
      baseChunks,
      chunks: [],
      poiPlates: [],
      props: [],
    },
    null,
    2,
  )}\n`,
  "utf8",
);

console.log(
  `Exported themed surface map art: ${surfaceThemes.length} themes, ${baseChunks.length} default slices, ${countPreservedProps(
    preservedOverlayEntries,
  )} preserved prop overlays to ${outDir}`,
);

function getTileLayer(name) {
  const layer = rawMap.layers.find((item) => item.name === name && item.type === "tilelayer");
  if (!layer?.data) throw new Error(`Missing tile layer: ${name}`);
  return layer;
}

async function readExistingManifest() {
  if (!existsSync(manifestPath)) return null;

  try {
    return JSON.parse(await readFile(manifestPath, "utf8"));
  } catch {
    return null;
  }
}

async function exportSurfaceTheme(theme) {
  const themeDir = path.join(baseDir, theme.id);
  const sourcePath = path.join(sourceDir, theme.sourceFile);
  const masterPath = path.join(themeDir, `${surfaceMasterId}.png`);
  const tilePath = path.join(themeDir, `${surfaceMasterId}-tile-${theme.tileSize}.png`);

  if (!existsSync(sourcePath)) {
    throw new Error(`Missing ${theme.id} surface source: ${sourcePath}`);
  }

  await buildTiledSurfaceMaster(theme, sourcePath, masterPath, tilePath);
  const baseChunks = await sliceSurfaceMaster(masterPath, theme);

  return {
    id: theme.id,
    label: theme.label,
    surfaceMaster: withCacheBuster(`/assets/maps/night-reign-art/base/${theme.id}/${surfaceMasterId}.png`),
    baseChunks,
    ...getThemeOverlayEntries(theme),
    masterPath,
  };
}

async function buildTiledSurfaceMaster(theme, sourcePath, masterPath, tilePath) {
  const tile = await sharp(sourcePath)
    .resize(theme.tileSize, theme.tileSize, { fit: "cover", position: "centre", kernel: "lanczos3" })
    .modulate(theme.modulate)
    .sharpen({ sigma: 0.75, m1: 1, m2: 1.55, x1: 2, y2: 7, y3: 14 })
    .removeAlpha()
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();

  await sharp(tile).toFile(tilePath);

  const variants = {
    normal: tile,
    flipX: await sharp(tile).flop().png().toBuffer(),
    flipY: await sharp(tile).flip().png().toBuffer(),
    flipXY: await sharp(tile).flip().flop().png().toBuffer(),
  };
  const composites = [];
  const tileCountX = Math.ceil(mapWidthPx / theme.tileSize);
  const tileCountY = Math.ceil(mapHeightPx / theme.tileSize);

  for (let y = 0; y < tileCountY; y += 1) {
    for (let x = 0; x < tileCountX; x += 1) {
      const input =
        y % 2 === 0 ? (x % 2 === 0 ? variants.normal : variants.flipX) : x % 2 === 0 ? variants.flipY : variants.flipXY;
      composites.push({ input, left: x * theme.tileSize, top: y * theme.tileSize });
    }
  }

  const { data, info } = await sharp({
    create: {
      width: mapWidthPx,
      height: mapHeightPx,
      channels: 3,
      background: "#777777",
    },
  })
    .composite(composites)
    .raw()
    .toBuffer({ resolveWithObject: true });

  applyBroadSurfaceShade(data, info, theme);

  await sharp(data, { raw: info }).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(masterPath);
}

function applyBroadSurfaceShade(data, info, theme) {
  const shade = theme.shade ?? { broad: 900, mid: 300, strength: 0.08 };
  for (let y = 0; y < info.height; y += 1) {
    const row = y * info.width * info.channels;
    for (let x = 0; x < info.width; x += 1) {
      const wave = (valueNoise(x, y, shade.broad, 5) - 0.5) * shade.strength;
      const detail = (valueNoise(x, y, shade.mid, 9) - 0.5) * shade.strength * 0.42;
      const amount = wave + detail;
      const i = row + x * info.channels;
      data[i] = clamp(data[i] * (1 + amount * 0.6));
      data[i + 1] = clamp(data[i + 1] * (1 + amount));
      data[i + 2] = clamp(data[i + 2] * (1 + amount * 0.45));
    }
  }
}

async function sliceSurfaceMaster(surfaceMasterPath, theme) {
  const baseChunks = [];
  const resized = sharp(surfaceMasterPath).resize(mapWidthPx, mapHeightPx, { fit: "fill", kernel: "lanczos3" });
  const themeDir = path.join(baseDir, theme.id);

  for (let y = 0; y < mapHeightPx; y += baseChunkSize) {
    for (let x = 0; x < mapWidthPx; x += baseChunkSize) {
      const baseX = x / baseChunkSize;
      const baseY = y / baseChunkSize;
      const id = `${theme.id}-${surfaceMasterId}-${baseX}-${baseY}`;
      const fileName = `${id}.webp`;
      const width = Math.min(baseChunkSize, mapWidthPx - x);
      const height = Math.min(baseChunkSize, mapHeightPx - y);

      await resized
        .clone()
        .extract({ left: x, top: y, width, height })
        .webp({ lossless: true, effort: 6 })
        .toFile(path.join(themeDir, fileName));

      baseChunks.push({
        id,
        url: withCacheBuster(`/assets/maps/night-reign-art/base/${theme.id}/${fileName}`),
        x: world.x + x,
        y: world.y + y,
        width,
        height,
        depth: -29,
        alpha: 1,
        enabled: true,
      });
    }
  }

  return baseChunks;
}

function getPreservedOverlayEntries(existingManifest) {
  const overlays = new Map();
  for (const theme of surfaceThemeConfigs) {
    const existingTheme = (existingManifest?.surfaceThemes ?? []).find((entry) => entry?.id === theme.id);
    const legacyPoi = theme.id === defaultSurfaceTheme ? (existingManifest?.poiPlates ?? []) : [];
    const legacyProps = theme.id === defaultSurfaceTheme ? (existingManifest?.props ?? []) : [];
    overlays.set(theme.id, {
      poiPlates: getPoiEntries([...(existingTheme?.poiPlates ?? []), ...legacyPoi]),
      props: getPropEntries(theme.id, [...(existingTheme?.props ?? []), ...legacyProps]),
    });
  }
  return overlays;
}

function countPreservedProps(overlays) {
  return [...overlays.values()].reduce((total, overlay) => total + overlay.props.length, 0);
}

function getPropEntries(themeId, existingProps) {
  const props = Array.isArray(existingProps) ? existingProps : [];
  return dedupePlacementsById(props).map((prop) => ({
    ...prop,
    url: withCacheBuster(prop.url),
    enabled: prop.enabled !== false,
  }));
}

function createAssetRevision() {
  return new Date()
    .toISOString()
    .replace(/[^0-9]/g, "")
    .slice(0, 14);
}

function clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function valueNoise(x, y, scale, salt) {
  const cellSize = Math.max(1, scale);
  const gridX = Math.floor(x / cellSize);
  const gridY = Math.floor(y / cellSize);
  const tx = x / cellSize - gridX;
  const ty = y / cellSize - gridY;
  const sx = smoothstep(tx);
  const sy = smoothstep(ty);
  const top = lerp(hashNoise(gridX, gridY, salt), hashNoise(gridX + 1, gridY, salt), sx);
  const bottom = lerp(hashNoise(gridX, gridY + 1, salt), hashNoise(gridX + 1, gridY + 1, salt), sx);
  return lerp(top, bottom, sy);
}

function hashNoise(x, y, salt) {
  const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function smoothstep(value) {
  return value * value * (3 - 2 * value);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function withCacheBuster(url) {
  if (typeof url !== "string" || url.trim().length === 0) return url;
  const [baseUrl] = url.split("?");
  return `${baseUrl}?v=${assetRevision}`;
}

function getPoiEntries(existingPoiPlates) {
  if (!Array.isArray(existingPoiPlates)) return [];
  return dedupePlacementsById(existingPoiPlates).map((poi) => ({
    ...poi,
    url: withCacheBuster(poi.url),
    enabled: poi.enabled !== false,
  }));
}

function dedupePlacementsById(placements) {
  const byId = new Map();
  for (const placement of placements) {
    if (!placement?.id) continue;
    byId.set(placement.id, placement);
  }
  return [...byId.values()];
}

function getThemeOverlayEntries(theme) {
  const poiPlates = withCacheBustedPlacements(theme.poiPlates);
  const props = withCacheBustedPlacements(theme.props);

  return {
    ...(poiPlates.length > 0 ? { poiPlates } : {}),
    ...(props.length > 0 ? { props } : {}),
  };
}

function withCacheBustedPlacements(placements) {
  if (!Array.isArray(placements)) return [];
  return placements.map((placement) => ({
    ...placement,
    url: withCacheBuster(placement.url),
    enabled: placement.enabled !== false,
  }));
}

function createOverviewSvg() {
  const tiles = [];
  for (let ty = 0; ty < rawMap.height; ty++) {
    for (let tx = 0; tx < rawMap.width; tx++) {
      const gid = getVisualGid(tx, ty);
      const color = terrain[gid]?.fill ?? "#d8cfb9";
      tiles.push(
        `<rect x="${tx * tileWidth}" y="${ty * tileHeight}" width="${tileWidth}" height="${tileHeight}" fill="${color}"/>`,
      );
    }
  }
  return svg(mapWidthPx, mapHeightPx, tiles);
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

function svg(width, height, children) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
${children.join("\n")}
</svg>`;
}

function createSurfaceMasterPrompt() {
  return `Use case: stylized-concept
Asset type: top-down ARPG terrain-only surface texture
Required output role: source texture for a ${mapWidthPx}x${mapHeightPx} game map surface.
Primary request: create a pure ground material only. All roads, rivers, buildings, walls, trees, large rocks, and collision structures are generated later as separate overlays.
Style/medium: polished hand-painted 2D game background material, orthographic top-down, crisp enough at gameplay zoom.
Composition/framing: seamless square texture; no tile seam, no frame, no hard border, no vignette, no perspective tilt.
Hard constraints: no roads, no paths, no rivers, no lakes, no buildings, no walls, no fences, no gates, no ruins, no bridges, no stairs, no pillars, no statues, no cliffs, no boulders, no trees, no bamboo thickets, no props, no characters, no monsters, no UI, no labels, no text, no logo, no watermark.
Avoid: blurry low-resolution texture, flat solid color, obvious repeated stamps, directional landmarks, high-contrast patterns that hide enemies or the player.`;
}

function createThemePrompt(theme) {
  const detail = theme.promptDetail ? `\nBiome material notes: ${theme.promptDetail}` : "";
  return `${createSurfaceMasterPrompt()}

Theme variant: ${theme.label}
Keep the same top-down terrain-only composition and collision readability, but tune only the ground material, temperature, and tiny surface details toward this biome.${detail}`;
}

function parseThemeIds(args) {
  const ids = new Set();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--theme" || arg === "--themes") {
      collectThemeIds(ids, args[index + 1]);
      index += 1;
      continue;
    }
    if (arg.startsWith("--theme=")) {
      collectThemeIds(ids, arg.slice("--theme=".length));
      continue;
    }
    if (arg.startsWith("--themes=")) {
      collectThemeIds(ids, arg.slice("--themes=".length));
    }
  }
  return ids;
}

function collectThemeIds(target, value) {
  for (const id of String(value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)) {
    target.add(id);
  }
}
