import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const outDir = path.join(root, "public", "assets", "maps");
const tileSize = 64;
const columns = 8;
const baseMapWidth = 96;
const baseMapHeight = 96;
const mapScale = parseMapScale(process.argv.slice(2));
const mapWidth = baseMapWidth * mapScale;
const mapHeight = baseMapHeight * mapScale;

const tileIds = {
  grass: 0,
  grassAlt: 1,
  road: 2,
  water: 3,
  reeds: 4,
  stone: 5,
  bamboo: 8,
  boulder: 9,
  cliff: 10,
  wall: 11,
  shrine: 12,
};

const gid = (tileId) => tileId + 1;

const roadSegments = [
  { ax: 5, ay: 48, bx: 91, by: 52, radius: 2.35 },
  { ax: 48, ay: 4, bx: 51, by: 91, radius: 2.15 },
  { ax: 18, ay: 18, bx: 78, by: 78, radius: 1.65 },
];

const groves = [
  { x: 16, y: 22, radius: 7 },
  { x: 77, y: 24, radius: 8 },
  { x: 20, y: 76, radius: 7 },
  { x: 78, y: 74, radius: 8 },
  { x: 48, y: 15, radius: 5 },
  { x: 68, y: 52, radius: 5 },
];

const compounds = [
  // Keep only visually framed POIs collidable; the current grass art leaves the central courtyard open.
  { x: 12, y: 58, width: 9, height: 8, gateX: 16 },
  { x: 73, y: 39, width: 10, height: 8, gateX: 78 },
];

const traversalPocketBlockers = [
  { x: 81, y: 20, radius: 1.35 },
  { x: 83, y: 23, radius: 1.35 },
  { x: 17, y: 28, radius: 1.35 },
];

const spawnRegions = [
  { name: "solo_start", type: "spawn", x: 46, y: 49, width: 4, height: 4 },
  { name: "player_spawn_northwest", type: "spawn", x: 10, y: 12, width: 5, height: 5 },
  { name: "player_spawn_northeast", type: "spawn", x: 81, y: 13, width: 5, height: 5 },
  { name: "player_spawn_southwest", type: "spawn", x: 12, y: 79, width: 5, height: 5 },
  { name: "player_spawn_southeast", type: "spawn", x: 80, y: 78, width: 5, height: 5 },
  { name: "player_spawn_north", type: "spawn", x: 46, y: 8, width: 5, height: 5 },
];

const pois = [
  { name: "Central Courtyard", type: "poi", x: 47, y: 47, width: 4, height: 4 },
  { name: "West Grove", type: "poi", x: 15, y: 22, width: 4, height: 4 },
  { name: "Riverside Dock", type: "poi", x: 62, y: 22, width: 4, height: 4 },
  { name: "Old Shrine", type: "poi", x: 78, y: 41, width: 4, height: 4 },
  { name: "Market Ruins", type: "poi", x: 16, y: 60, width: 4, height: 4 },
  { name: "South Pass", type: "poi", x: 50, y: 83, width: 4, height: 4 },
];

const scaledRoadSegments = roadSegments.map((segment) => scaleRoadSegment(segment, mapScale));
const scaledGroves = groves.map((grove) => scaleCircularArea(grove, mapScale));
const scaledCompounds = compounds.map((compound) => scaleRectArea(compound, mapScale));
const scaledSpawnRegions = spawnRegions.map((region) => scaleRectArea(region, mapScale));
const scaledPois = pois.map((poi) => scaleRectArea(poi, mapScale));
const scenicCollisionShapes = createScenicCollisionShapes();

await mkdir(outDir, { recursive: true });
await sharp(Buffer.from(createTilesetSvg())).png().toFile(path.join(outDir, "night-reign-tiles.png"));
await writeFile(path.join(outDir, "night-reign-prototype.tmj"), JSON.stringify(createMap(), null, 2), "utf8");

console.log(`Generated survival map assets in ${outDir} (${mapWidth}x${mapHeight} tiles, scale ${mapScale}x)`);

function createMap() {
  const ground = [];
  const decals = [];
  const collision = [];

  for (let y = 0; y < mapHeight; y++) {
    for (let x = 0; x < mapWidth; x++) {
      const waterDistance = Math.abs(y - riverY(x));
      const roadDistance = nearestRoadDistance(x, y);
      const onRoad = roadDistance <= nearestRoadRadius(x, y);
      const nearRoad = roadDistance <= nearestRoadRadius(x, y) + 1.4;
      const isWater = waterDistance <= 1.35;
      const isReeds = waterDistance <= 2.6;

      let groundTile = hash2(x, y, 19) > 0.78 ? tileIds.grassAlt : tileIds.grass;
      if (nearRoad) groundTile = tileIds.road;
      if (isReeds) groundTile = tileIds.reeds;
      if (isWater) groundTile = tileIds.water;
      if (isWater && onRoad) groundTile = tileIds.road;
      ground.push(gid(groundTile));

      decals.push(createDecalTile(x, y, onRoad, isWater, isReeds));
      collision.push(createCollisionTile(x, y, onRoad, isWater, isReeds));
    }
  }

  return {
    compressionlevel: -1,
    height: mapHeight,
    infinite: false,
    layers: [
      createTileLayer(1, "Ground", ground, 1, true),
      createTileLayer(2, "Decals", decals, 0.82, true),
      createTileLayer(3, "Collision", collision, 0.94, true),
      createObjectLayer(4, "SpawnRegions", scaledSpawnRegions),
      createObjectLayer(5, "PointsOfInterest", scaledPois),
    ],
    nextlayerid: 6,
    nextobjectid: scaledSpawnRegions.length + scaledPois.length + 1,
    orientation: "orthogonal",
    renderorder: "right-down",
    tiledversion: "1.11.2",
    tileheight: tileSize,
    tilesets: [createTileset()],
    tilewidth: tileSize,
    type: "map",
    version: "1.10",
    width: mapWidth,
  };
}

function createTileLayer(id, name, data, opacity, visible) {
  return {
    data,
    height: mapHeight,
    id,
    name,
    opacity,
    type: "tilelayer",
    visible,
    width: mapWidth,
    x: 0,
    y: 0,
  };
}

function createObjectLayer(id, name, objects) {
  return {
    draworder: "topdown",
    id,
    name,
    objects: objects.map((object, index) => ({
      height: object.height * tileSize,
      id: id * 100 + index + 1,
      name: object.name,
      rotation: 0,
      type: object.type,
      visible: true,
      width: object.width * tileSize,
      x: object.x * tileSize,
      y: object.y * tileSize,
    })),
    opacity: 1,
    type: "objectgroup",
    visible: false,
    x: 0,
    y: 0,
  };
}

function createTileset() {
  const collisionTiles = [tileIds.bamboo, tileIds.boulder, tileIds.cliff, tileIds.wall, tileIds.shrine];
  return {
    columns,
    firstgid: 1,
    image: "night-reign-tiles.png",
    imageheight: tileSize * columns,
    imagewidth: tileSize * columns,
    margin: 0,
    name: "night_reign_tiles",
    spacing: 0,
    tilecount: columns * columns,
    tiledversion: "1.11.2",
    tileheight: tileSize,
    tiles: collisionTiles.map((id) => ({
      id,
      properties: [{ name: "collides", type: "bool", value: true }],
    })),
    tilewidth: tileSize,
    type: "tileset",
    version: "1.10",
  };
}

function createDecalTile(x, y, onRoad, isWater, isReeds) {
  if (isWater) return 0;
  if (isReeds && hash2(x, y, 7) > 0.35) return gid(tileIds.reeds);
  if (!onRoad && hash2(x, y, 3) > 0.965) return gid(tileIds.stone);
  return 0;
}

function createCollisionTile(x, y, onRoad, isWater, isReeds) {
  if (x <= 1 || y <= 1 || x >= mapWidth - 2 || y >= mapHeight - 2) return gid(tileIds.cliff);
  if (isInsideTraversalPocketBlocker(x, y)) return gid(tileIds.cliff);
  if (isWater && !onRoad) return gid(tileIds.cliff);
  const scenicCollisionTileId = getScenicCollisionTileId(x, y);
  if (scenicCollisionTileId !== null) return gid(scenicCollisionTileId);
  if (isReeds) return 0;
  if (isCompoundWall(x, y)) return gid(tileIds.wall);
  if (!onRoad && isInsideGrove(x, y)) return gid(tileIds.bamboo);
  return 0;
}

function createScenicCollisionShapes() {
  return [
    {
      tileId: tileIds.cliff,
      points: propPolygon(
        {
          x: -1024,
          y: -2816,
          width: 2048,
          height: 1024,
        },
        [
          [0.05, 0.28],
          [0.13, 0.2],
          [0.26, 0.17],
          [0.39, 0.15],
          [0.52, 0.18],
          [0.64, 0.14],
          [0.8, 0.18],
          [0.94, 0.28],
          [1, 0.46],
          [0.98, 0.62],
          [0.92, 0.71],
          [0.82, 0.79],
          [0.68, 0.82],
          [0.58, 0.9],
          [0.5, 0.98],
          [0.42, 0.9],
          [0.32, 0.82],
          [0.18, 0.79],
          [0.08, 0.69],
          [0, 0.58],
        ],
      ),
    },
    {
      tileId: tileIds.cliff,
      points: propPolygon(
        {
          x: 3584,
          y: -5632,
          width: 2304,
          height: 1280,
        },
        [
          [0.06, 0.44],
          [0.14, 0.3],
          [0.28, 0.24],
          [0.42, 0.22],
          [0.52, 0.26],
          [0.64, 0.2],
          [0.79, 0.25],
          [0.93, 0.38],
          [1, 0.58],
          [0.96, 0.76],
          [0.84, 0.86],
          [0.69, 0.88],
          [0.57, 0.94],
          [0.5, 0.99],
          [0.43, 0.94],
          [0.31, 0.88],
          [0.16, 0.86],
          [0.04, 0.75],
          [0, 0.6],
        ],
      ),
    },
  ];
}

function getScenicCollisionTileId(x, y) {
  if (scenicCollisionShapes.length === 0) return null;
  const point = tileCenterToWorld(x, y);
  const shape = scenicCollisionShapes.find((candidate) => isPointInPolygon(point, candidate.points));
  return shape?.tileId ?? null;
}

function propPolygon(prop, normalizedPoints) {
  return normalizedPoints.map(([x, y]) => ({
    x: prop.x + x * prop.width,
    y: prop.y + y * prop.height,
  }));
}

function tileCenterToWorld(x, y) {
  return {
    x: (x + 0.5) * tileSize - (mapWidth * tileSize) / 2,
    y: (y + 0.5) * tileSize - (mapHeight * tileSize) / 2,
  };
}

function isPointInPolygon(point, polygon) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
    const currentPoint = polygon[index];
    const previousPoint = polygon[previous];
    const crosses =
      currentPoint.y > point.y !== previousPoint.y > point.y &&
      point.x <
        ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)) / (previousPoint.y - currentPoint.y) +
          currentPoint.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function isInsideGrove(x, y) {
  return scaledGroves.some((grove) => {
    const dx = x - grove.x;
    const dy = y - grove.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance <= grove.radius && hash2(x, y, grove.x + grove.y) > 0.18;
  });
}

function isInsideTraversalPocketBlocker(x, y) {
  return traversalPocketBlockers.some((blocker) => {
    const centerX = blocker.x * mapScale + mapScale / 2;
    const centerY = blocker.y * mapScale + mapScale / 2;
    return Math.hypot(x - centerX, y - centerY) <= blocker.radius * mapScale;
  });
}

function isCompoundWall(x, y) {
  return scaledCompounds.some((compound) => {
    const left = compound.x;
    const right = compound.x + compound.width - 1;
    const top = compound.y;
    const bottom = compound.y + compound.height - 1;
    const inside = x >= left && x <= right && y >= top && y <= bottom;
    if (!inside) return false;
    const wall = x === left || x === right || y === top || y === bottom;
    const southGate = y === bottom && Math.abs(x - compound.gateX) <= 1;
    const northGate = typeof compound.northGateX === "number" && y === top && Math.abs(x - compound.northGateX) <= 1;
    return wall && !southGate && !northGate;
  });
}

function isFarFromCenter(x, y) {
  const dx = x - mapWidth / 2;
  const dy = y - mapHeight / 2;
  return Math.sqrt(dx * dx + dy * dy) > 12;
}

function riverY(x) {
  const baseX = x / mapScale;
  return (25 + Math.sin(baseX / 7) * 3 + Math.sin(baseX / 15) * 2) * mapScale;
}

function nearestRoadDistance(x, y) {
  return Math.min(...scaledRoadSegments.map((segment) => distanceToSegment(x, y, segment)));
}

function nearestRoadRadius(x, y) {
  const nearest = scaledRoadSegments
    .map((segment) => ({ segment, distance: distanceToSegment(x, y, segment) }))
    .sort((a, b) => a.distance - b.distance)[0];
  return nearest?.segment.radius ?? 0;
}

function distanceToSegment(x, y, segment) {
  const vx = segment.bx - segment.ax;
  const vy = segment.by - segment.ay;
  const wx = x - segment.ax;
  const wy = y - segment.ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(x - segment.ax, y - segment.ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(x - segment.bx, y - segment.by);
  const b = c1 / c2;
  return Math.hypot(x - (segment.ax + b * vx), y - (segment.ay + b * vy));
}

function hash2(x, y, seed) {
  const n = Math.sin((x * 127.1 + y * 311.7 + seed * 74.7) * 12.9898) * 43758.5453;
  return n - Math.floor(n);
}

function parseMapScale(args) {
  let scale = 2;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--scale") {
      scale = parsePositiveInteger(args[index + 1], "--scale");
      index += 1;
      continue;
    }
    if (arg.startsWith("--scale=")) {
      scale = parsePositiveInteger(arg.slice("--scale=".length), "--scale");
    }
  }

  if (!Number.isInteger(scale) || scale < 1) {
    throw new Error(`Map scale must be a positive integer, got ${scale}.`);
  }

  return scale;
}

function parsePositiveInteger(value, label) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    throw new Error(`${label} must be a positive integer, got ${value}.`);
  }
  return parsed;
}

function scaleCircularArea(area, scale) {
  return {
    ...area,
    x: area.x * scale,
    y: area.y * scale,
    radius: area.radius * scale,
  };
}

function scaleRectArea(area, scale) {
  return {
    ...area,
    x: area.x * scale,
    y: area.y * scale,
    width: area.width * scale,
    height: area.height * scale,
    gateX: typeof area.gateX === "number" ? area.gateX * scale : area.gateX,
    northGateX: typeof area.northGateX === "number" ? area.northGateX * scale : area.northGateX,
  };
}

function scaleRoadSegment(segment, scale) {
  return {
    ax: segment.ax * scale,
    ay: segment.ay * scale,
    bx: segment.bx * scale,
    by: segment.by * scale,
    radius: segment.radius * scale,
  };
}

function createTilesetSvg() {
  const size = tileSize * columns;
  const tiles = [
    tile(0, "#65784b", "#74875a", "grass"),
    tile(1, "#70815a", "#5f7249", "grass-alt"),
    tile(2, "#ad976b", "#8f7953", "road"),
    tile(3, "#3e7180", "#285462", "water"),
    tile(4, "#6f8350", "#8b9564", "reeds"),
    tile(5, "#8d887a", "#625f55", "stone"),
    tile(8, "#345b39", "#1f3c29", "bamboo"),
    tile(9, "#615f57", "#34332f", "boulder"),
    tile(10, "#4d4b42", "#272721", "cliff"),
    tile(11, "#8c7653", "#473827", "wall"),
    tile(12, "#9f8d68", "#5b4530", "shrine"),
  ].join("");

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#d8cfb9"/>
  ${tiles}
</svg>`;
}

function tile(id, fill, accent, kind) {
  const x = (id % columns) * tileSize;
  const y = Math.floor(id / columns) * tileSize;
  const inner = createTilePattern(x, y, fill, accent, kind);
  return `<g>${inner}</g>`;
}

function createTilePattern(x, y, fill, accent, kind) {
  const base = `<rect x="${x}" y="${y}" width="${tileSize}" height="${tileSize}" fill="${fill}"/>`;
  if (kind === "water") {
    return `${base}<path d="M${x + 4} ${y + 20} C${x + 18} ${y + 12},${x + 34} ${y + 28},${x + 60} ${y + 18}" stroke="${accent}" stroke-width="5" fill="none" opacity=".55"/><path d="M${x + 2} ${y + 44} C${x + 18} ${y + 36},${x + 34} ${y + 52},${x + 62} ${y + 40}" stroke="#9ec5c6" stroke-width="3" fill="none" opacity=".42"/>`;
  }
  if (kind === "road") {
    return `${base}<path d="M${x + 4} ${y + 52} C${x + 22} ${y + 34},${x + 38} ${y + 30},${x + 60} ${y + 12}" stroke="${accent}" stroke-width="8" fill="none" opacity=".35"/>`;
  }
  if (kind === "bamboo") {
    return `${base}<circle cx="${x + 20}" cy="${y + 24}" r="15" fill="${accent}" opacity=".7"/><circle cx="${x + 41}" cy="${y + 37}" r="18" fill="${accent}" opacity=".64"/>`;
  }
  if (kind === "boulder" || kind === "cliff") {
    return `${base}<polygon points="${x + 13},${y + 44} ${x + 28},${y + 12} ${x + 49},${y + 18} ${x + 56},${y + 48}" fill="${accent}" opacity=".78"/>`;
  }
  if (kind === "wall" || kind === "shrine") {
    return `${base}<rect x="${x + 10}" y="${y + 16}" width="44" height="32" fill="${accent}" opacity=".66"/><path d="M${x + 8} ${y + 16} L${x + 32} ${y + 6} L${x + 56} ${y + 16}" stroke="#c8b37c" stroke-width="5" fill="none" opacity=".76"/>`;
  }
  return `${base}<circle cx="${x + 17}" cy="${y + 21}" r="4" fill="${accent}" opacity=".25"/><circle cx="${x + 47}" cy="${y + 42}" r="3" fill="${accent}" opacity=".2"/>`;
}
