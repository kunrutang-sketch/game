export interface TileCollisionPoint {
  x: number;
  y: number;
}

export interface TileCollisionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TileCollisionGrid {
  originX: number;
  originY: number;
  width: number;
  height: number;
  tileWidth: number;
  tileHeight: number;
  data: readonly number[];
}

export interface TiledTileLayerData {
  name?: string;
  type?: string;
  width?: number;
  height?: number;
  data?: unknown;
}

export interface TiledObjectData {
  name?: string;
  type?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface TiledObjectLayerData {
  name?: string;
  type?: string;
  objects?: unknown;
}

export interface TiledMapData {
  width?: number;
  height?: number;
  tilewidth?: number;
  tileheight?: number;
  layers?: Array<TiledTileLayerData | TiledObjectLayerData>;
}

export interface CreateTileCollisionGridOptions {
  layerName: string;
  originX: number;
  originY: number;
}

export interface FindNearestWalkableOptions {
  clearance?: number;
  maxRadius?: number;
  step?: number;
}

export interface ResolveTileCollisionMovementOptions {
  clearance?: number;
  stepDistance?: number;
}

const DefaultClearance = 24;
const DefaultNearestRadius = 384;
const DefaultNearestStep = 32;

export function createTileCollisionGridFromTiledMap(
  raw: TiledMapData | undefined,
  options: CreateTileCollisionGridOptions,
): TileCollisionGrid | null {
  const rawLayer = raw?.layers?.find((item): item is TiledTileLayerData => {
    const layer = item as TiledTileLayerData;
    return item.name === options.layerName && Array.isArray(layer.data);
  });

  if (
    !raw ||
    !rawLayer ||
    !Array.isArray(rawLayer.data) ||
    typeof raw.width !== "number" ||
    typeof raw.height !== "number" ||
    typeof raw.tilewidth !== "number" ||
    typeof raw.tileheight !== "number"
  ) {
    return null;
  }

  const data = rawLayer.data.map((value) => (typeof value === "number" && Number.isFinite(value) ? value : 0));
  if (data.length < raw.width * raw.height) return null;

  return {
    originX: options.originX,
    originY: options.originY,
    width: rawLayer.width ?? raw.width,
    height: rawLayer.height ?? raw.height,
    tileWidth: raw.tilewidth,
    tileHeight: raw.tileheight,
    data,
  };
}

export function mergeTileCollisionGrids(
  primary: TileCollisionGrid | null | undefined,
  secondary: TileCollisionGrid | null | undefined,
): TileCollisionGrid | null {
  if (!primary) return secondary ? { ...secondary, data: [...secondary.data] } : null;
  if (!secondary) return { ...primary, data: [...primary.data] };

  if (
    primary.originX !== secondary.originX ||
    primary.originY !== secondary.originY ||
    primary.width !== secondary.width ||
    primary.height !== secondary.height ||
    primary.tileWidth !== secondary.tileWidth ||
    primary.tileHeight !== secondary.tileHeight
  ) {
    return { ...primary, data: [...primary.data] };
  }

  const length = Math.max(primary.data.length, secondary.data.length);
  const data = Array.from({ length }, (_, index) =>
    (primary.data[index] ?? 0) > 0 || (secondary.data[index] ?? 0) > 0 ? 1 : 0,
  );

  return {
    ...primary,
    data,
  };
}

export function getTiledObjectLayerObjects(raw: TiledMapData | undefined, layerName: string): TiledObjectData[] {
  const rawLayer = raw?.layers?.find((item): item is TiledObjectLayerData => {
    const layer = item as TiledObjectLayerData;
    return item.name === layerName && Array.isArray(layer.objects);
  });
  if (!rawLayer || !Array.isArray(rawLayer.objects)) return [];

  return rawLayer.objects.filter(isTiledObjectData);
}

export function hasTileCollisionAt(grid: TileCollisionGrid, worldX: number, worldY: number): boolean {
  const tileX = Math.floor((worldX - grid.originX) / grid.tileWidth);
  const tileY = Math.floor((worldY - grid.originY) / grid.tileHeight);

  if (tileX < 0 || tileY < 0 || tileX >= grid.width || tileY >= grid.height) return true;
  return (grid.data[tileY * grid.width + tileX] ?? 0) > 0;
}

export function isTileCollisionPointWalkable(
  grid: TileCollisionGrid | null | undefined,
  x: number,
  y: number,
  clearance = DefaultClearance,
): boolean {
  if (!grid) return true;
  return getClearanceProbes(clearance).every(([dx, dy]) => !hasTileCollisionAt(grid, x + dx, y + dy));
}

export function resolveTileCollisionMovement(
  grid: TileCollisionGrid | null | undefined,
  from: TileCollisionPoint,
  to: TileCollisionPoint,
  options: ResolveTileCollisionMovementOptions = {},
): TileCollisionPoint {
  if (!grid) return { ...to };

  const clearance = options.clearance ?? DefaultClearance;
  const stepDistance = options.stepDistance ?? Math.max(8, Math.min(grid.tileWidth, grid.tileHeight) / 2);
  let current = isTileCollisionPointWalkable(grid, from.x, from.y, clearance)
    ? { ...from }
    : (findNearestTileCollisionWalkablePoint(grid, from, {
        clearance,
        maxRadius: Math.max(DefaultNearestRadius, stepDistance * 4),
      }) ?? { ...from });

  const distance = Math.hypot(to.x - current.x, to.y - current.y);
  const steps = Math.max(1, Math.ceil(distance / stepDistance));

  for (let step = 1; step <= steps; step++) {
    const amount = step / steps;
    const target = {
      x: from.x + (to.x - from.x) * amount,
      y: from.y + (to.y - from.y) * amount,
    };
    const resolved = resolveTileCollisionStep(grid, current, target, clearance);
    if (resolved.x === current.x && resolved.y === current.y) break;
    current = resolved;
  }

  return current;
}

export function findNearestTileCollisionWalkablePoint(
  grid: TileCollisionGrid | null | undefined,
  center: TileCollisionPoint,
  options: FindNearestWalkableOptions = {},
): TileCollisionPoint | null {
  if (!grid) return { ...center };

  const clearance = options.clearance ?? DefaultClearance;
  if (isTileCollisionPointWalkable(grid, center.x, center.y, clearance)) return { ...center };

  const maxRadius = Math.max(0, options.maxRadius ?? DefaultNearestRadius);
  const step = Math.max(4, options.step ?? DefaultNearestStep);
  for (let radius = step; radius <= maxRadius; radius += step) {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
      const point = {
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius,
      };
      if (isTileCollisionPointWalkable(grid, point.x, point.y, clearance)) return point;
    }
  }

  return null;
}

export function clampTileCollisionPointToBounds(
  point: TileCollisionPoint,
  bounds: TileCollisionBounds,
): TileCollisionPoint {
  return {
    x: clamp(point.x, bounds.x, bounds.x + bounds.width),
    y: clamp(point.y, bounds.y, bounds.y + bounds.height),
  };
}

function resolveTileCollisionStep(
  grid: TileCollisionGrid,
  from: TileCollisionPoint,
  to: TileCollisionPoint,
  clearance: number,
): TileCollisionPoint {
  if (isTileCollisionPointWalkable(grid, to.x, to.y, clearance)) return { ...to };

  const xOnly = { x: to.x, y: from.y };
  const yOnly = { x: from.x, y: to.y };
  const candidates = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y) ? [xOnly, yOnly] : [yOnly, xOnly];
  for (const candidate of candidates) {
    if (isTileCollisionPointWalkable(grid, candidate.x, candidate.y, clearance)) return candidate;
  }

  return { ...from };
}

function getClearanceProbes(clearance: number): Array<readonly [number, number]> {
  const safeClearance = Math.max(0, clearance);
  if (safeClearance <= 0) return [[0, 0]];
  const diagonal = safeClearance * 0.72;
  return [
    [0, 0],
    [-safeClearance, 0],
    [safeClearance, 0],
    [0, -safeClearance],
    [0, safeClearance],
    [-diagonal, -diagonal],
    [diagonal, -diagonal],
    [-diagonal, diagonal],
    [diagonal, diagonal],
  ];
}

function isTiledObjectData(value: unknown): value is TiledObjectData {
  if (!value || typeof value !== "object") return false;
  const object = value as TiledObjectData;
  return (
    (object.name === undefined || typeof object.name === "string") &&
    (object.type === undefined || typeof object.type === "string") &&
    (object.x === undefined || typeof object.x === "number") &&
    (object.y === undefined || typeof object.y === "number") &&
    (object.width === undefined || typeof object.width === "number") &&
    (object.height === undefined || typeof object.height === "number")
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
