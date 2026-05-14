import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const artRoot = path.join(root, "public", "assets", "maps", "night-reign-art");
const mapPath = path.join(root, "public", "assets", "maps", "night-reign-prototype.tmj");
const manifestPath = path.join(artRoot, "manifest.json");
const propDir = path.join(artRoot, "props");
const sourceDir = path.join(propDir, "source");
const promptDir = path.join(artRoot, "prompts");
const overviewDir = path.join(root, "output", "map-overview");

const teaProp = {
  id: "soft-tea-terrace-flower-slope",
  label: "NEW Tea terraces / flower slope",
  width: 1536,
  height: 1536,
  placement: { x: 2816, y: 768, width: 1536, height: 1536 },
  prompt: `Use case: stylized-concept
Asset type: transparent scenic prop overlay for a top-down 2D Chinese wuxia ARPG map
Primary request: Create a soft tea-field terrace and flower slope scene.
Scene/backdrop: layered tea terraces, curved contour rows, gentle grassy slope, scattered wildflowers in pale pink, cream white, soft yellow, and lavender, a few mossy stones, and a narrow earthy footpath.
Style/medium: polished hand-painted 2D game asset, orthographic top-down / slightly 3-quarter RPG map view, painterly, combat-readable.
Composition/framing: square overlay displayed at 1536x1536; the terraces form soft diagonal contours with irregular grassy edges and open walkable transitions.
Color palette: soft tea green, fresh moss, warm earth, pastel blossom pink, cream white, muted lavender, tiny gold highlights.
Transparency workflow: generated on a flat #ff00ff chroma-key background, then converted locally to alpha.
Constraints: keep the scene serene, beautiful, and landscape-first. No buildings, characters, monsters, UI, labels, readable text, logo, watermark, tile grid, hard rectangular border, or dark ruin mood.`,
};

const waterfallProp = {
  id: "misty-cliff-waterfall",
  label: "NEW Misty cliff waterfall",
  width: 2304,
  height: 1280,
  placement: { x: 3584, y: -5632, width: 2304, height: 1280 },
  prompt: `Use case: stylized-concept
Asset type: transparent wide scenic prop overlay for a top-down 2D Chinese wuxia ARPG map
Primary request: Create a dramatic cliff waterfall with dense drifting mist and an airy immortal-mountain feeling.
Scene/backdrop: a tall rocky cliff wall, bright white waterfall, splashing pool, wet moss, dark stone ledges, pine and bamboo accents, pale blue spray, and layered fog rolling across the lower gorge.
Style/medium: polished hand-painted 2D game asset, orthographic top-down / slightly 3-quarter RPG map view, painterly, combat-readable.
Composition/framing: wide landmark overlay displayed at 2304x1280; the waterfall is centered, side cliffs frame it, and the strongest visual identity comes from luminous mist around the base.
Color palette: blue-grey stone, dark moss green, cool white foam, pale cyan mist, deep jade water, restrained warm stone highlights.
Transparency workflow: generated on a flat #ff00ff chroma-key background, then converted locally to alpha.
Constraints: this is the strongest memory point on the grass map. No buildings, characters, monsters, UI, labels, readable text, logo, watermark, tile grid, hard rectangular border, or duplicate old prop placement.`,
};

const scenicProps = [teaProp, waterfallProp];
const scenicPropIds = new Set(scenicProps.map((prop) => prop.id));

await mkdir(propDir, { recursive: true });
await mkdir(sourceDir, { recursive: true });
await mkdir(promptDir, { recursive: true });
await mkdir(overviewDir, { recursive: true });

const teaAlpha = await renderSvgToPng(createTeaTerraceSvg(), teaProp.width, teaProp.height);
await writePropImages(teaProp, teaAlpha);

const waterfallAlpha = await createMistyWaterfallAlpha();
await writePropImages(waterfallProp, waterfallAlpha);

for (const prop of scenicProps) {
  await writeFile(path.join(promptDir, `${prop.id}.txt`), `${prop.prompt}\n`, "utf8");
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
upsertManifestProps(manifest);
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

const overviewPath = await createPlacementOverview(manifest);

console.log(
  JSON.stringify(
    {
      props: scenicProps.map((prop) => ({
        id: prop.id,
        asset: path.join(propDir, `${prop.id}.webp`),
        source: path.join(sourceDir, `${prop.id}-source.png`),
        alpha: path.join(sourceDir, `${prop.id}-alpha.png`),
        placement: prop.placement,
      })),
      manifest: manifestPath,
      overview: overviewPath,
    },
    null,
    2,
  ),
);

async function renderSvgToPng(svg, width, height) {
  return sharp(Buffer.from(svg), { density: 144 })
    .resize(width, height, { fit: "fill", kernel: "lanczos3" })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
}

async function writePropImages(prop, alphaBuffer) {
  const alphaPath = path.join(sourceDir, `${prop.id}-alpha.png`);
  const sourcePath = path.join(sourceDir, `${prop.id}-source.png`);
  const webpPath = path.join(propDir, `${prop.id}.webp`);

  await sharp(alphaBuffer).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(alphaPath);

  await sharp({
    create: {
      width: prop.width,
      height: prop.height,
      channels: 4,
      background: "#ff00ff",
    },
  })
    .composite([{ input: alphaBuffer, left: 0, top: 0 }])
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(sourcePath);

  await sharp(alphaBuffer).webp({ quality: 92, effort: 5 }).toFile(webpPath);
}

async function createMistyWaterfallAlpha() {
  const oldWaterfallPath = path.join(propDir, "north-ridge-waterfall.webp");
  if (!existsSync(oldWaterfallPath)) {
    throw new Error(`Missing source waterfall asset: ${oldWaterfallPath}`);
  }

  const base = await sharp(oldWaterfallPath)
    .resize(2220, 1110, { fit: "contain", kernel: "lanczos3" })
    .modulate({ brightness: 1.06, saturation: 0.9 })
    .png()
    .toBuffer();

  const backRock = await renderSvgToPng(createMistyWaterfallBackSvg(), waterfallProp.width, waterfallProp.height);
  const mist = await renderSvgToPng(createMistyWaterfallMistSvg(), waterfallProp.width, waterfallProp.height);

  return sharp({
    create: {
      width: waterfallProp.width,
      height: waterfallProp.height,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: backRock, left: 0, top: 0, blend: "over" },
      { input: base, left: 42, top: 84, blend: "over" },
      { input: mist, left: 0, top: 0, blend: "over" },
    ])
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
}

function upsertManifestProps(manifest) {
  const version = manifest.assetRevision ? `?v=${manifest.assetRevision}` : "";
  const grassTheme = ensureSurfaceTheme(manifest, "grass");
  const entries = scenicProps.map((prop) => ({
    id: prop.id,
    url: `/assets/maps/night-reign-art/props/${prop.id}.webp${version}`,
    x: prop.placement.x,
    y: prop.placement.y,
    width: prop.placement.width,
    height: prop.placement.height,
    depth: -16,
    alpha: 1,
    enabled: true,
    promptUrl: `/assets/maps/night-reign-art/prompts/${prop.id}.txt`,
  }));

  const props = Array.isArray(grassTheme.props) ? [...grassTheme.props] : [];
  for (const entry of entries) {
    const index = props.findIndex((prop) => prop?.id === entry.id);
    if (index >= 0) {
      props[index] = { ...props[index], ...entry };
    } else {
      props.push(entry);
    }
  }
  grassTheme.props = props;
  manifest.props = Array.isArray(manifest.props)
    ? manifest.props.filter((prop) => !scenicPropIds.has(prop?.id))
    : [];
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

async function createPlacementOverview(manifest) {
  const rawMap = JSON.parse(await readFile(mapPath, "utf8"));
  const tileWidth = rawMap.tilewidth;
  const tileHeight = rawMap.tileheight;
  const mapWidthPx = rawMap.width * tileWidth;
  const mapHeightPx = rawMap.height * tileHeight;
  const world = manifest.world ?? { x: -mapWidthPx / 2, y: -mapHeightPx / 2, width: mapWidthPx, height: mapHeightPx };
  const ground = getTileLayer(rawMap, "Ground");
  const decals = getTileLayer(rawMap, "Decals");
  const terrain = {
    1: "#8dae66",
    2: "#99b574",
    3: "#c4ad78",
    4: "#7f9867",
    5: "#929a60",
    6: "#aa9b78",
  };

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${mapWidthPx}" height="${mapHeightPx}" viewBox="0 0 ${mapWidthPx} ${mapHeightPx}">`,
    `<rect width="100%" height="100%" fill="#182014"/>`,
  ];

  for (let tileY = 0; tileY < rawMap.height; tileY += 1) {
    for (let tileX = 0; tileX < rawMap.width; tileX += 1) {
      const gid = getVisualGid(tileX, tileY, ground, decals, rawMap.width);
      const x = tileX * tileWidth;
      const y = tileY * tileHeight;
      parts.push(
        `<rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" fill="${terrain[gid] ?? "#8dae66"}"/>`,
      );
    }
  }

  for (let line = manifest.baseChunkSize ?? 3072; line < mapWidthPx; line += manifest.baseChunkSize ?? 3072) {
    parts.push(
      `<line x1="${line}" y1="0" x2="${line}" y2="${mapHeightPx}" stroke="#26311f" stroke-width="16" opacity="0.6"/>`,
    );
    parts.push(
      `<line x1="0" y1="${line}" x2="${mapWidthPx}" y2="${line}" stroke="#26311f" stroke-width="16" opacity="0.6"/>`,
    );
  }

  parts.push(
    `<rect x="64" y="64" width="${mapWidthPx - 128}" height="${mapHeightPx - 128}" fill="none" stroke="#e5dfb5" stroke-width="24" opacity="0.85"/>`,
  );
  parts.push(
    `<text x="220" y="360" font-family="Arial, sans-serif" font-size="220" font-weight="700" fill="#fff7d1" stroke="#11170e" stroke-width="26" paint-order="stroke">Grass 192x192: scenic additions</text>`,
  );

  const oldProps = [
    ...(Array.isArray(manifest.poiPlates) ? manifest.poiPlates : []),
    ...(Array.isArray(manifest.props) ? manifest.props.filter((prop) => prop.enabled !== false) : []),
  ].filter((entry) => entry?.id !== "collision-structures");

  for (const entry of oldProps) {
    drawPlacement(parts, entry, world);
  }

  parts.push("</svg>");

  const overviewPath = path.join(overviewDir, "grass-192-scenic-additions-overview.png");
  await sharp(Buffer.from(parts.join("\n")))
    .resize(1280, 1280, { fit: "contain", background: "#11170e" })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(overviewPath);

  return overviewPath;
}

function drawPlacement(parts, entry, world) {
  const isNew = scenicPropIds.has(entry.id);
  const isPoi = Boolean(entry.poiName);
  const x = entry.x - world.x;
  const y = entry.y - world.y;
  const width = entry.width;
  const height = entry.height;
  const fill = isNew ? (entry.id === waterfallProp.id ? "#dffcff" : "#ffe39c") : isPoi ? "#ffd66e" : "#c5e6b6";
  const stroke = isNew ? "#ffffff" : isPoi ? "#ffd66e" : "#e4e8c6";
  const opacity = isNew ? 0.34 : 0.15;
  const strokeWidth = isNew ? 28 : 16;

  parts.push(
    `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(width)}" height="${fmt(height)}" rx="28" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-opacity="${isNew ? 0.95 : 0.5}"/>`,
  );

  const label = getPlacementLabel(entry);
  if (!label) return;

  const labelX = entry.id === waterfallProp.id ? x - 180 : x + 30;
  const labelY = entry.id === waterfallProp.id ? y + height + 230 : y - 80;
  const fontSize = isNew ? 170 : 118;
  const labelFill = isNew ? "#fffbe6" : "#f1e6b5";
  parts.push(
    `<text x="${fmt(labelX)}" y="${fmt(labelY)}" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="${isNew ? 800 : 700}" fill="${labelFill}" stroke="#11170e" stroke-width="${isNew ? 26 : 18}" paint-order="stroke">${escapeXml(label)}</text>`,
  );
}

function getPlacementLabel(entry) {
  const labels = {
    "soft-tea-terrace-flower-slope": "NEW Tea terraces",
    "misty-cliff-waterfall": "NEW Misty waterfall",
    "spawn-bamboo-flower-garden": "Spawn garden",
    "market-ruins-night-market": "Market ruins",
    "riverside-dock": "Riverside dock",
    "old-shrine-chinese-temple": "Old shrine",
    "north-ridge-waterfall": "Old waterfall",
    "southeast-peach-blossom-fairyland": "Peach fairyland",
    "west-bamboo-grove": "West bamboo",
    "rice-paddy-village-entrance": "Rice paddy",
    "tea-pavilion-relay-station": "Tea pavilion",
  };
  return labels[entry.id] ?? null;
}

function getTileLayer(rawMap, name) {
  const layer = rawMap.layers.find((item) => item.name === name && Array.isArray(item.data));
  if (!layer) throw new Error(`Missing tile layer: ${name}`);
  return layer;
}

function getVisualGid(tileX, tileY, ground, decals, mapWidth) {
  const index = tileY * mapWidth + tileX;
  const decalGid = decals.data[index] ?? 0;
  if (isSurfaceGid(decalGid)) return decalGid;
  const groundGid = ground.data[index] ?? 0;
  return isSurfaceGid(groundGid) ? groundGid : 1;
}

function isSurfaceGid(gid) {
  return gid >= 1 && gid <= 6;
}

function createTeaTerraceSvg() {
  const width = teaProp.width;
  const height = teaProp.height;
  const hillPath =
    "M124 1094 C126 812 206 470 438 242 C655 30 1000 94 1206 254 C1436 432 1486 842 1352 1110 C1192 1428 728 1514 400 1390 C230 1326 142 1232 124 1094 Z";
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs>
      <linearGradient id="teaGround" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#9ebd73"/>
        <stop offset="0.45" stop-color="#81975d"/>
        <stop offset="1" stop-color="#596b3e"/>
      </linearGradient>
      <linearGradient id="terraceEarth" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#c7b67d"/>
        <stop offset="0.55" stop-color="#a18e5f"/>
        <stop offset="1" stop-color="#736849"/>
      </linearGradient>
      <radialGradient id="flowerHaze" cx="58%" cy="35%" r="62%">
        <stop offset="0" stop-color="#fff8d6" stop-opacity="0.3"/>
        <stop offset="0.55" stop-color="#ffffff" stop-opacity="0.08"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <filter id="softEdge"><feGaussianBlur stdDeviation="7"/></filter>
      <filter id="mistBlur"><feGaussianBlur stdDeviation="18"/></filter>
      <clipPath id="hillClip"><path d="${hillPath}"/></clipPath>
    </defs>`,
  ];

  parts.push(
    `<path d="${hillPath}" fill="#253119" opacity="0.28" filter="url(#softEdge)" transform="translate(12 22)"/>`,
  );
  parts.push(`<path d="${hillPath}" fill="url(#teaGround)" opacity="0.96"/>`);
  parts.push(`<path d="${hillPath}" fill="url(#flowerHaze)" opacity="0.8"/>`);
  parts.push(`<g clip-path="url(#hillClip)">`);

  for (let i = 0; i < 230; i += 1) {
    const x = lerp(170, 1370, random(i, 1));
    const y = lerp(190, 1385, random(i, 2));
    if (!pointInSoftHill(x, y)) continue;
    const len = lerp(10, 28, random(i, 3));
    const lean = lerp(-13, 13, random(i, 4));
    const color = random(i, 5) > 0.45 ? "#3e5c2e" : "#617941";
    parts.push(
      `<path d="M${fmt(x)} ${fmt(y)} q${fmt(lean)} ${fmt(-len * 0.42)} ${fmt(lean * 0.2)} ${fmt(-len)}" stroke="${color}" stroke-width="${fmt(lerp(1.2, 2.7, random(i, 6)))}" stroke-opacity="${fmt(lerp(0.22, 0.48, random(i, 7)))}" fill="none" stroke-linecap="round"/>`,
    );
  }

  const bands = [
    { y: 265, width: 96, fill: "#799257", phase: 0.2, edge: "#d7c184" },
    { y: 438, width: 112, fill: "#687f49", phase: 0.9, edge: "#c7ad72" },
    { y: 620, width: 118, fill: "#7e9757", phase: 1.55, edge: "#d5c18d" },
    { y: 810, width: 120, fill: "#5f7440", phase: 2.15, edge: "#bfa46c" },
    { y: 1002, width: 126, fill: "#819b5e", phase: 2.88, edge: "#d2bf88" },
    { y: 1190, width: 104, fill: "#687e48", phase: 3.4, edge: "#c3aa75" },
  ];

  for (let index = 0; index < bands.length; index += 1) {
    const band = bands[index];
    const pathData = buildTerraceRibbon(band.y, band.width, band.phase);
    parts.push(`<path d="${pathData}" fill="${band.edge}" opacity="0.8"/>`);
    parts.push(
      `<path d="${buildTerraceRibbon(band.y + 8, band.width - 24, band.phase + 0.08)}" fill="${band.fill}" opacity="0.94"/>`,
    );
    parts.push(
      `<path d="${buildTerraceLine(band.y - band.width * 0.44, band.phase)}" fill="none" stroke="#eef0b8" stroke-width="4" stroke-opacity="0.38" stroke-linecap="round"/>`,
    );
    parts.push(
      `<path d="${buildTerraceLine(band.y + band.width * 0.44, band.phase)}" fill="none" stroke="#443c28" stroke-width="3" stroke-opacity="0.26" stroke-linecap="round"/>`,
    );
    addTeaBushRows(parts, band, index);
  }

  parts.push(`<path d="${buildFootpathRibbon()}" fill="url(#terraceEarth)" opacity="0.78"/>`);
  addSteppingStones(parts);
  addRockClusters(parts);
  addFlowerClusters(parts);

  parts.push(`<ellipse cx="1030" cy="430" rx="420" ry="190" fill="#fff7dc" opacity="0.16" filter="url(#mistBlur)"/>`);
  parts.push(`<ellipse cx="382" cy="1150" rx="360" ry="180" fill="#ffffff" opacity="0.09" filter="url(#mistBlur)"/>`);
  parts.push("</g>");
  parts.push("</svg>");
  return parts.join("\n");
}

function buildTerraceRibbon(baseY, bandWidth, phase) {
  const top = [];
  const bottom = [];
  const samples = 14;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const x = lerp(112, 1426, t);
    const centerY = terraceCenterY(x, baseY, phase);
    const wiggle = Math.sin(t * Math.PI * 2 + phase) * 7;
    top.push([x, centerY - bandWidth / 2 + wiggle]);
    bottom.push([x, centerY + bandWidth / 2 - wiggle * 0.6]);
  }
  return polygonPath([...top, ...bottom.reverse()]);
}

function buildTerraceLine(baseY, phase) {
  const points = [];
  const samples = 18;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const x = lerp(136, 1390, t);
    points.push([x, terraceCenterY(x, baseY, phase)]);
  }
  return smoothPolyline(points);
}

function terraceCenterY(x, baseY, phase) {
  const slope = (x - 768) * 0.14;
  return baseY + slope + Math.sin(x * 0.0075 + phase) * 42 + Math.sin(x * 0.0027 + phase * 1.8) * 28;
}

function addTeaBushRows(parts, band, bandIndex) {
  const count = 86;
  for (let i = 0; i < count; i += 1) {
    const t = random(i + bandIndex * 97, 18);
    const x = lerp(170, 1364, t);
    const center = terraceCenterY(x, band.y, band.phase);
    const y = center + lerp(-band.width * 0.28, band.width * 0.28, random(i + bandIndex * 131, 19));
    if (!pointInSoftHill(x, y)) continue;
    const angle = lerp(-14, 14, random(i + bandIndex * 53, 20));
    const rx = lerp(7, 15, random(i, 21));
    const ry = lerp(3.5, 7.5, random(i, 22));
    const color = random(i, 23) > 0.5 ? "#405a2e" : "#58743d";
    parts.push(
      `<ellipse cx="${fmt(x)}" cy="${fmt(y)}" rx="${fmt(rx)}" ry="${fmt(ry)}" fill="${color}" fill-opacity="${fmt(lerp(0.58, 0.86, random(i, 24)))}" transform="rotate(${fmt(angle)} ${fmt(x)} ${fmt(y)})"/>`,
    );
    parts.push(
      `<ellipse cx="${fmt(x - 5)}" cy="${fmt(y - 3)}" rx="${fmt(rx * 0.52)}" ry="${fmt(ry * 0.45)}" fill="#99b86c" fill-opacity="0.28" transform="rotate(${fmt(angle)} ${fmt(x)} ${fmt(y)})"/>`,
    );
  }
}

function buildFootpathRibbon() {
  const pointsA = [
    [530, 1430],
    [610, 1270],
    [682, 1110],
    [756, 950],
    [850, 790],
    [926, 645],
    [990, 510],
    [1056, 352],
  ];
  const pointsB = pointsA
    .map(([x, y], i) => [x + lerp(76, 120, i / (pointsA.length - 1)), y + lerp(28, -8, i / (pointsA.length - 1))])
    .reverse();
  return polygonPath([...pointsA, ...pointsB]);
}

function addSteppingStones(parts) {
  for (let i = 0; i < 18; i += 1) {
    const t = i / 17;
    const x = lerp(608, 1076, t) + Math.sin(t * 11) * 18;
    const y = lerp(1350, 392, t) + Math.cos(t * 7) * 18;
    parts.push(
      `<ellipse cx="${fmt(x)}" cy="${fmt(y)}" rx="${fmt(lerp(12, 24, random(i, 60)))}" ry="${fmt(lerp(6, 13, random(i, 61)))}" fill="#cbc0a3" fill-opacity="0.5" stroke="#69604c" stroke-width="2" stroke-opacity="0.18" transform="rotate(${fmt(lerp(-28, 28, random(i, 62)))} ${fmt(x)} ${fmt(y)})"/>`,
    );
  }
}

function addRockClusters(parts) {
  const clusters = [
    [244, 350],
    [1320, 675],
    [290, 1260],
    [1200, 1190],
    [840, 210],
  ];
  for (let c = 0; c < clusters.length; c += 1) {
    const [cx, cy] = clusters[c];
    for (let i = 0; i < 7; i += 1) {
      const x = cx + lerp(-46, 48, random(c * 17 + i, 70));
      const y = cy + lerp(-30, 34, random(c * 17 + i, 71));
      const radius = lerp(10, 28, random(c * 17 + i, 72));
      parts.push(
        `<ellipse cx="${fmt(x)}" cy="${fmt(y)}" rx="${fmt(radius)}" ry="${fmt(radius * lerp(0.44, 0.82, random(i, 73)))}" fill="#747866" fill-opacity="0.7" stroke="#e8e0bd" stroke-width="2" stroke-opacity="0.2" transform="rotate(${fmt(lerp(-34, 34, random(i, 74)))} ${fmt(x)} ${fmt(y)})"/>`,
      );
    }
  }
}

function addFlowerClusters(parts) {
  const palettes = ["#ffe6ec", "#ffffff", "#f5cae2", "#d8cdf5", "#ffe08b", "#f39abf"];
  for (let i = 0; i < 520; i += 1) {
    const zone = random(i, 80);
    let x;
    let y;
    if (zone < 0.35) {
      x = lerp(152, 520, random(i, 81));
      y = lerp(250, 1320, random(i, 82));
    } else if (zone < 0.7) {
      x = lerp(1040, 1415, random(i, 83));
      y = lerp(245, 1240, random(i, 84));
    } else {
      x = lerp(390, 1215, random(i, 85));
      y = lerp(1010, 1410, random(i, 86));
    }
    if (!pointInSoftHill(x, y)) continue;
    const color = palettes[Math.floor(random(i, 87) * palettes.length) % palettes.length];
    parts.push(
      `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(lerp(1.4, 4.4, random(i, 88)))}" fill="${color}" fill-opacity="${fmt(lerp(0.58, 0.92, random(i, 89)))}"/>`,
    );
    if (random(i, 90) > 0.7) {
      parts.push(
        `<circle cx="${fmt(x + lerp(-8, 8, random(i, 91)))}" cy="${fmt(y + lerp(-8, 8, random(i, 92)))}" r="${fmt(lerp(0.8, 2.2, random(i, 93)))}" fill="#fff9ce" fill-opacity="0.72"/>`,
      );
    }
  }
}

function pointInSoftHill(x, y) {
  const nx = (x - 780) / 690;
  const ny = (y - 790) / 715;
  const edge = nx * nx + ny * ny;
  return edge < 0.98 + Math.sin(x * 0.009 + y * 0.004) * 0.08;
}

function createMistyWaterfallBackSvg() {
  const width = waterfallProp.width;
  const height = waterfallProp.height;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs>
  <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#667268" stop-opacity="0.42"/>
    <stop offset="0.54" stop-color="#394338" stop-opacity="0.36"/>
    <stop offset="1" stop-color="#1e2c25" stop-opacity="0"/>
  </linearGradient>
  <filter id="blur"><feGaussianBlur stdDeviation="12"/></filter>
</defs>
<path d="M92 852 C94 380 318 134 692 118 C914 108 1014 250 1148 254 C1288 258 1404 104 1706 104 C2050 104 2240 318 2212 824 C2112 1068 1672 1158 1142 1126 C584 1092 190 1068 92 852 Z" fill="#182218" opacity="0.14" filter="url(#blur)"/>
<path d="M120 810 C132 418 352 168 702 152 C936 144 1022 276 1156 280 C1298 284 1402 136 1694 132 C1996 128 2190 330 2180 790 C2058 1018 1640 1084 1138 1062 C624 1040 226 1024 120 810 Z" fill="url(#rock)" opacity="0.28"/>
<ellipse cx="1162" cy="982" rx="470" ry="176" fill="#9fe9ff" opacity="0.08" filter="url(#blur)"/>
</svg>`;
}

function createMistyWaterfallMistSvg() {
  const width = waterfallProp.width;
  const height = waterfallProp.height;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs>
      <radialGradient id="mistWhite" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.74"/>
        <stop offset="0.48" stop-color="#e9fbff" stop-opacity="0.32"/>
        <stop offset="1" stop-color="#e9fbff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="mistBlue" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#bff6ff" stop-opacity="0.5"/>
        <stop offset="0.55" stop-color="#e5fdff" stop-opacity="0.15"/>
        <stop offset="1" stop-color="#e5fdff" stop-opacity="0"/>
      </radialGradient>
      <filter id="mistBlur"><feGaussianBlur stdDeviation="24"/></filter>
      <filter id="sprayBlur"><feGaussianBlur stdDeviation="7"/></filter>
    </defs>`,
    `<ellipse cx="1155" cy="800" rx="500" ry="190" fill="url(#mistWhite)" opacity="0.92" filter="url(#mistBlur)"/>`,
    `<ellipse cx="1120" cy="968" rx="620" ry="210" fill="url(#mistBlue)" opacity="0.7" filter="url(#mistBlur)"/>`,
    `<ellipse cx="750" cy="690" rx="260" ry="94" fill="url(#mistWhite)" opacity="0.35" filter="url(#mistBlur)"/>`,
    `<ellipse cx="1540" cy="690" rx="300" ry="110" fill="url(#mistWhite)" opacity="0.36" filter="url(#mistBlur)"/>`,
    `<ellipse cx="1165" cy="405" rx="230" ry="92" fill="url(#mistWhite)" opacity="0.38" filter="url(#mistBlur)"/>`,
  ];

  for (let i = 0; i < 58; i += 1) {
    const x = lerp(930, 1370, random(i, 110)) + Math.sin(i * 1.7) * 32;
    const y = lerp(442, 910, random(i, 111));
    const len = lerp(42, 125, random(i, 112));
    parts.push(
      `<path d="M${fmt(x)} ${fmt(y)} C${fmt(x + lerp(-22, 22, random(i, 113)))} ${fmt(y + len * 0.32)} ${fmt(x + lerp(-28, 28, random(i, 114)))} ${fmt(y + len * 0.68)} ${fmt(x + lerp(-18, 18, random(i, 115)))} ${fmt(y + len)}" stroke="#f8fdff" stroke-opacity="${fmt(lerp(0.16, 0.42, random(i, 116)))}" stroke-width="${fmt(lerp(3, 10, random(i, 117)))}" fill="none" stroke-linecap="round" filter="url(#sprayBlur)"/>`,
    );
  }

  for (let i = 0; i < 120; i += 1) {
    const angle = random(i, 120) * Math.PI * 2;
    const radius = lerp(30, 390, random(i, 121));
    const x = 1150 + Math.cos(angle) * radius * 1.1;
    const y = 888 + Math.sin(angle) * radius * 0.45;
    parts.push(
      `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(lerp(2, 8, random(i, 122)))}" fill="#ffffff" fill-opacity="${fmt(lerp(0.12, 0.35, random(i, 123)))}"/>`,
    );
  }

  parts.push("</svg>");
  return parts.join("\n");
}

function polygonPath(points) {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  return `M${fmt(first[0])} ${fmt(first[1])} ${rest.map(([x, y]) => `L${fmt(x)} ${fmt(y)}`).join(" ")} Z`;
}

function smoothPolyline(points) {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  return `M${fmt(first[0])} ${fmt(first[1])} ${rest.map(([x, y]) => `L${fmt(x)} ${fmt(y)}`).join(" ")}`;
}

function random(index, salt) {
  let value = Math.imul(index + 1, 374761393) ^ Math.imul(salt + 31, 668265263);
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

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
