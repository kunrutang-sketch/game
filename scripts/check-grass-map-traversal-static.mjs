import { readFile } from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const args = parseArgs(process.argv.slice(2));
const mapPath = path.resolve(rootDir, args.map ?? "public/assets/maps/night-reign-prototype.tmj");
const sampleStep = parsePositiveInteger(args.step ?? process.env.GRASS_GRID_STEP ?? "128", "step");
const clearance = parsePositiveInteger(args.clearance ?? "24", "clearance");

const map = JSON.parse(await readFile(mapPath, "utf8"));
const collisionLayer = map.layers?.find((layer) => layer.name === "Collision");

if (!collisionLayer || !Array.isArray(collisionLayer.data)) {
  throw new Error(`Collision layer was not found in ${mapPath}`);
}

const tileWidth = readPositiveNumber(map.tilewidth, "tilewidth");
const tileHeight = readPositiveNumber(map.tileheight, "tileheight");
const mapWidth = readPositiveNumber(map.width, "width");
const mapHeight = readPositiveNumber(map.height, "height");
const originX = -(mapWidth * tileWidth) / 2;
const originY = -(mapHeight * tileHeight) / 2;
const worldWidth = mapWidth * tileWidth;
const worldHeight = mapHeight * tileHeight;
const xs = createSampleAxis(originX + sampleStep, originX + worldWidth - sampleStep, sampleStep);
const ys = createSampleAxis(originY + sampleStep, originY + worldHeight - sampleStep, sampleStep);
const points = [];

for (const y of ys) {
  for (const x of xs) {
    points.push({ x, y, walkable: isPointWalkable(x, y) });
  }
}

const components = findWalkableComponents(points, xs.length, ys.length).sort((a, b) => b.length - a.length);
const summary = {
  map: path.relative(rootDir, mapPath).replaceAll("\\", "/"),
  sampleStep,
  clearance,
  samples: points.length,
  walkable: points.filter((point) => point.walkable).length,
  blocked: points.filter((point) => !point.walkable).length,
  components: components.map((component) => component.length),
  islands: components.slice(1).map((component) => component.map((index) => points[index])),
};

console.log(JSON.stringify(summary, null, 2));

if (components.length > 1) {
  throw new Error(`Expected one connected walkable component, got ${components.length}.`);
}

function isPointWalkable(x, y) {
  return getClearanceProbes(clearance).every(([dx, dy]) => !hasCollisionAt(x + dx, y + dy));
}

function hasCollisionAt(worldX, worldY) {
  const tileX = Math.floor((worldX - originX) / tileWidth);
  const tileY = Math.floor((worldY - originY) / tileHeight);
  if (tileX < 0 || tileY < 0 || tileX >= mapWidth || tileY >= mapHeight) return true;
  return (collisionLayer.data[tileY * mapWidth + tileX] ?? 0) > 0;
}

function findWalkableComponents(samplePoints, width, height) {
  const seen = new Set();
  const components = [];
  const toIndex = (x, y) => y * width + x;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = toIndex(x, y);
      if (seen.has(index) || !samplePoints[index]?.walkable) continue;
      const queue = [index];
      const component = [];
      seen.add(index);

      while (queue.length > 0) {
        const current = queue.shift();
        component.push(current);
        const cx = current % width;
        const cy = Math.floor(current / width);
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = toIndex(nx, ny);
          if (seen.has(next) || !samplePoints[next]?.walkable) continue;
          seen.add(next);
          queue.push(next);
        }
      }

      components.push(component);
    }
  }

  return components;
}

function getClearanceProbes(radius) {
  const diagonal = radius * 0.72;
  return [
    [0, 0],
    [-radius, 0],
    [radius, 0],
    [0, -radius],
    [0, radius],
    [-diagonal, -diagonal],
    [diagonal, -diagonal],
    [-diagonal, diagonal],
    [diagonal, diagonal],
  ];
}

function createSampleAxis(start, endExclusive, step) {
  const axis = [];
  for (let value = start; value < endExclusive; value += step) axis.push(value);
  return axis;
}

function parseArgs(values) {
  const parsed = {};
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (value.startsWith("--") && value.includes("=")) {
      const [key, entry] = value.slice(2).split("=", 2);
      parsed[key] = entry;
      continue;
    }
    if (value.startsWith("--")) {
      parsed[value.slice(2)] = values[index + 1];
      index += 1;
    }
  }
  return parsed;
}

function parsePositiveInteger(value, label) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be a positive integer, got ${value}.`);
  }
  return parsed;
}

function readPositiveNumber(value, label) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number, got ${value}.`);
  }
  return value;
}
