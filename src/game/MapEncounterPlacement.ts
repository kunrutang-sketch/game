export interface MapPlacementPoint {
  id?: string;
  label?: string;
  x: number;
  y: number;
}

export interface MapPlacementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LocalChoiceAnchorOptions {
  count: number;
  player: MapPlacementPoint;
  landmarks?: readonly MapPlacementPoint[];
  bounds?: MapPlacementBounds;
  center?: MapPlacementPoint;
  distance: number;
  idPrefix: string;
  labelPrefix: string;
  spreadRadians?: number;
  minimumDistanceScale?: number;
  travelDistanceRange?: MapPlacementDistanceRange;
  isPointWalkable?: (x: number, y: number) => boolean;
}

export interface LocalEncounterSpawnOptions {
  isPointWalkable?: (x: number, y: number) => boolean;
}

export interface MapPlacementDistanceRange {
  min?: number;
  max?: number;
}

export interface WalkablePathEstimate {
  distance: number;
  reachable: boolean;
  direct: boolean;
}

export interface WalkablePathEstimateOptions {
  bounds?: MapPlacementBounds;
  isPointWalkable?: (x: number, y: number) => boolean;
  gridSize?: number;
  sampleDistance?: number;
}

export type EncounterSpawnLike<TKind extends string = string> = readonly [TKind, number, number];

export const FirstRouteBeaconDistance = 1980;
export const FirstRouteBeaconMinTravelDistance = 1640;
export const FirstRouteBeaconMaxTravelDistance = 2460;
export const LaterRouteBeaconDistance = 920;
export const InsightBeaconDistance = 680;
export const RouteBeaconRadius = 172;
export const InsightBeaconRadius = 148;

const BoundsMargin = 220;
const DefaultSpreadRadians = Math.PI / 4.8;
const MinimumChoiceAnchorSeparation = 360;
const DefaultPathGridSize = 128;
const DefaultPathSampleDistance = 64;
const PathSearchPadding = 640;
const MaxPathSearchNodes = 3600;
const FormationSlots = [
  { forward: 160, side: -78 },
  { forward: 188, side: 82 },
  { forward: 228, side: 0 },
  { forward: 214, side: -154 },
  { forward: 214, side: 154 },
  { forward: 270, side: -88 },
  { forward: 270, side: 88 },
] as const;

export function createLocalChoiceAnchors(options: LocalChoiceAnchorOptions): MapPlacementPoint[] {
  const count = Math.max(0, Math.floor(options.count));
  if (count === 0) return [];

  const center = options.center ?? { x: 0, y: 0 };
  const baseAngle = Math.atan2(center.y - options.player.y, center.x - options.player.x);
  const spread = options.spreadRadians ?? DefaultSpreadRadians;
  const offsets = createCenteredOffsets(count, spread);
  const anchors: MapPlacementPoint[] = [];

  for (const [index, angleOffset] of offsets.entries()) {
    const point = chooseLocalAnchorPoint({
      player: options.player,
      baseAngle,
      angleOffset,
      distance: options.distance + (index % 2 === 0 ? 0 : 36),
      bounds: options.bounds,
      isPointWalkable: options.isPointWalkable,
      spread,
      minimumDistanceScale: options.minimumDistanceScale,
      travelDistanceRange: options.travelDistanceRange,
      avoidPoints: anchors,
    });
    const landmark = findNearestLandmark(point, options.landmarks);
    const landmarkLabel = landmark?.label ? `靠近 ${landmark.label}` : `${options.labelPrefix} ${index + 1}`;

    anchors.push({
      id: `${options.idPrefix}_${index + 1}`,
      label: landmarkLabel,
      x: point.x,
      y: point.y,
    });
  }

  return anchors;
}

function chooseLocalAnchorPoint(options: {
  player: MapPlacementPoint;
  baseAngle: number;
  angleOffset: number;
  distance: number;
  bounds: MapPlacementBounds | undefined;
  isPointWalkable: ((x: number, y: number) => boolean) | undefined;
  spread: number;
  minimumDistanceScale: number | undefined;
  travelDistanceRange: MapPlacementDistanceRange | undefined;
  avoidPoints: readonly Pick<MapPlacementPoint, "x" | "y">[];
}): Pick<MapPlacementPoint, "x" | "y"> {
  const candidateAngleOffsets = createSearchAngleOffsets(options.angleOffset, options.spread);
  const distanceScales = [1, 0.94, 0.88, 0.82, 0.76, 0.68];
  const minimumDistance = options.distance * (options.minimumDistanceScale ?? 0);

  let fallback: Pick<MapPlacementPoint, "x" | "y"> | null = null;
  let walkableFallback: Pick<MapPlacementPoint, "x" | "y"> | null = null;
  let pathFallback: { point: Pick<MapPlacementPoint, "x" | "y">; score: number } | null = null;
  let overlappingWalkableFallback: Pick<MapPlacementPoint, "x" | "y"> | null = null;
  let overlappingWalkableFallbackDistance = Number.NEGATIVE_INFINITY;
  for (const scale of distanceScales) {
    for (const angleOffset of candidateAngleOffsets) {
      const point = createCandidatePoint(
        options.player,
        options.baseAngle + angleOffset,
        options.distance * scale,
        options.bounds,
      );
      const distance = Math.hypot(point.x - options.player.x, point.y - options.player.y);
      fallback ??= point;
      if (distance < minimumDistance) {
        continue;
      }
      const avoidedPointDistance = getNearestAvoidedPointDistance(point, options.avoidPoints);
      if (avoidedPointDistance < MinimumChoiceAnchorSeparation) {
        if (isWalkablePath(options.player, point, options.isPointWalkable)) {
          if (avoidedPointDistance > overlappingWalkableFallbackDistance) {
            overlappingWalkableFallback = point;
            overlappingWalkableFallbackDistance = avoidedPointDistance;
          }
        }
        continue;
      }
      if (isPointWalkable(point, options.isPointWalkable)) {
        walkableFallback ??= point;
      }
      if (isWalkablePath(options.player, point, options.isPointWalkable)) {
        if (isDistanceInRange(distance, options.travelDistanceRange)) {
          return point;
        }
        const score = getDistanceRangeScore(distance, options.travelDistanceRange);
        if (!pathFallback || score < pathFallback.score) {
          pathFallback = { point, score };
        }
        continue;
      }

      const path = estimateWalkablePathDistance(options.player, point, {
        bounds: options.bounds,
        isPointWalkable: options.isPointWalkable,
      });
      if (!path.reachable) continue;
      const score = getDistanceRangeScore(path.distance, options.travelDistanceRange);
      if (score === 0) {
        return point;
      }
      if (!pathFallback || score < pathFallback.score) {
        pathFallback = { point, score };
      }
    }
  }

  return (
    pathFallback?.point ??
    overlappingWalkableFallback ??
    walkableFallback ??
    fallback ?? { x: options.player.x, y: options.player.y }
  );
}

function getNearestAvoidedPointDistance(
  point: Pick<MapPlacementPoint, "x" | "y">,
  avoidPoints: readonly Pick<MapPlacementPoint, "x" | "y">[],
): number {
  if (avoidPoints.length === 0) return Number.POSITIVE_INFINITY;
  return Math.min(...avoidPoints.map((avoidPoint) => Math.hypot(point.x - avoidPoint.x, point.y - avoidPoint.y)));
}

function createSearchAngleOffsets(angleOffset: number, spread: number): number[] {
  const step = Math.max(Math.PI / 48, spread * 0.2);
  const maxSteps = Math.ceil(Math.PI / step);
  const offsets = [angleOffset];

  for (let i = 1; i <= maxSteps; i++) {
    offsets.push(angleOffset - i * step, angleOffset + i * step);
  }

  return offsets;
}

export function createLocalEncounterSpawns<TKind extends string>(
  spawns: readonly EncounterSpawnLike<TKind>[],
  origin: MapPlacementPoint,
  focus: MapPlacementPoint = { x: 0, y: 0 },
  options: LocalEncounterSpawnOptions = {},
): Array<EncounterSpawnLike<TKind>> {
  const baseAngle = Math.atan2(focus.y - origin.y, focus.x - origin.x);

  return spawns.map(([kind], index) => {
    const slot = FormationSlots[index % FormationSlots.length];
    const row = Math.floor(index / FormationSlots.length);
    const forward = slot.forward + row * 58;
    const side = slot.side + row * (index % 2 === 0 ? -34 : 34);
    const point = chooseLocalEncounterSpawnPoint({
      origin,
      baseAngle,
      forward,
      side,
      isPointWalkable: options.isPointWalkable,
    });
    const { x, y } = point;
    return [kind, Math.round(x), Math.round(y)] as const;
  });
}

function chooseLocalEncounterSpawnPoint(options: {
  origin: MapPlacementPoint;
  baseAngle: number;
  forward: number;
  side: number;
  isPointWalkable: ((x: number, y: number) => boolean) | undefined;
}): Pick<MapPlacementPoint, "x" | "y"> {
  const point = createFormationPoint(options.origin, options.baseAngle, options.forward, options.side);
  if (isWalkablePath(options.origin, point, options.isPointWalkable)) return point;

  const forwardScales = [0.86, 0.72, 1.12, 0.58];
  const sideOffsets = [0, -56, 56, -112, 112, -168, 168];
  for (const forwardScale of forwardScales) {
    for (const sideOffset of sideOffsets) {
      const candidate = createFormationPoint(
        options.origin,
        options.baseAngle,
        options.forward * forwardScale,
        options.side + sideOffset,
      );
      if (isWalkablePath(options.origin, candidate, options.isPointWalkable)) {
        return candidate;
      }
    }
  }

  return point;
}

function createFormationPoint(
  origin: MapPlacementPoint,
  baseAngle: number,
  forward: number,
  side: number,
): Pick<MapPlacementPoint, "x" | "y"> {
  return {
    x: origin.x + Math.cos(baseAngle) * forward - Math.sin(baseAngle) * side,
    y: origin.y + Math.sin(baseAngle) * forward + Math.cos(baseAngle) * side,
  };
}

function createCenteredOffsets(count: number, spreadRadians: number): number[] {
  if (count === 1) return [0];

  const offsets: number[] = [];
  for (let i = 0; i < count; i++) {
    const centeredIndex = i - (count - 1) / 2;
    offsets.push(centeredIndex * spreadRadians);
  }
  return offsets;
}

function clampToBounds(point: Pick<MapPlacementPoint, "x" | "y">, bounds: MapPlacementBounds | undefined) {
  if (!bounds) return point;

  return {
    x: clamp(point.x, bounds.x + BoundsMargin, bounds.x + bounds.width - BoundsMargin),
    y: clamp(point.y, bounds.y + BoundsMargin, bounds.y + bounds.height - BoundsMargin),
  };
}

function createCandidatePoint(
  player: MapPlacementPoint,
  angle: number,
  distance: number,
  bounds: MapPlacementBounds | undefined,
): Pick<MapPlacementPoint, "x" | "y"> {
  return clampToBounds(
    {
      x: player.x + Math.cos(angle) * distance,
      y: player.y + Math.sin(angle) * distance,
    },
    bounds,
  );
}

export function estimateWalkablePathDistance(
  from: Pick<MapPlacementPoint, "x" | "y">,
  to: Pick<MapPlacementPoint, "x" | "y">,
  options: WalkablePathEstimateOptions = {},
): WalkablePathEstimate {
  const directDistance = Math.hypot(to.x - from.x, to.y - from.y);
  const isPointWalkable = options.isPointWalkable;
  if (!isPointWalkable) return { distance: directDistance, reachable: true, direct: true };
  if (!isPointWalkable(to.x, to.y)) return { distance: directDistance, reachable: false, direct: false };
  if (isWalkablePath(from, to, isPointWalkable, options.sampleDistance)) {
    return { distance: directDistance, reachable: true, direct: true };
  }

  const gridSize = Math.max(48, options.gridSize ?? DefaultPathGridSize);
  const bounds = createPathSearchBounds(from, to, options.bounds, gridSize);
  const columns = Math.floor(bounds.width / gridSize) + 1;
  const rows = Math.floor(bounds.height / gridSize) + 1;
  if (columns * rows > MaxPathSearchNodes) {
    return { distance: directDistance, reachable: false, direct: false };
  }

  const points: Array<Pick<MapPlacementPoint, "x" | "y">> = [];
  const walkable: boolean[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const point = {
        x: bounds.x + column * gridSize,
        y: bounds.y + row * gridSize,
      };
      points.push(point);
      walkable.push(isPointWalkable(point.x, point.y));
    }
  }

  const startIndex = findNearestWalkableGridPoint(from, points, walkable);
  const goalIndex = findNearestWalkableGridPoint(to, points, walkable);
  if (startIndex < 0 || goalIndex < 0) return { distance: directDistance, reachable: false, direct: false };

  const pathDistance = findGridPathDistance({
    points,
    walkable,
    columns,
    rows,
    startIndex,
    goalIndex,
    isPointWalkable,
    sampleDistance: options.sampleDistance ?? DefaultPathSampleDistance,
  });
  if (pathDistance === null) return { distance: directDistance, reachable: false, direct: false };

  return {
    distance:
      Math.hypot(points[startIndex].x - from.x, points[startIndex].y - from.y) +
      pathDistance +
      Math.hypot(to.x - points[goalIndex].x, to.y - points[goalIndex].y),
    reachable: true,
    direct: false,
  };
}

function isWalkablePath(
  from: Pick<MapPlacementPoint, "x" | "y">,
  to: Pick<MapPlacementPoint, "x" | "y">,
  isPointWalkable: ((x: number, y: number) => boolean) | undefined,
  sampleDistance = DefaultPathSampleDistance,
): boolean {
  if (!isPointWalkable) return true;
  if (!isPointWalkable(to.x, to.y)) return false;

  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / sampleDistance));
  for (let i = 1; i <= steps; i++) {
    const amount = i / steps;
    const x = from.x + (to.x - from.x) * amount;
    const y = from.y + (to.y - from.y) * amount;
    if (!isPointWalkable(x, y)) return false;
  }
  return true;
}

function isPointWalkable(
  point: Pick<MapPlacementPoint, "x" | "y">,
  isPointWalkable: ((x: number, y: number) => boolean) | undefined,
): boolean {
  return !isPointWalkable || isPointWalkable(point.x, point.y);
}

function findNearestLandmark(
  point: Pick<MapPlacementPoint, "x" | "y">,
  landmarks: readonly MapPlacementPoint[] | undefined,
): MapPlacementPoint | null {
  if (!landmarks || landmarks.length === 0) return null;

  return [...landmarks].sort((a, b) => distanceSquared(point, a) - distanceSquared(point, b))[0];
}

function distanceSquared(a: Pick<MapPlacementPoint, "x" | "y">, b: Pick<MapPlacementPoint, "x" | "y">): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function isDistanceInRange(distance: number, range: MapPlacementDistanceRange | undefined): boolean {
  return getDistanceRangeScore(distance, range) === 0;
}

function getDistanceRangeScore(distance: number, range: MapPlacementDistanceRange | undefined): number {
  if (!range) return 0;
  if (typeof range.min === "number" && distance < range.min) return range.min - distance;
  if (typeof range.max === "number" && distance > range.max) return distance - range.max;
  return 0;
}

function createPathSearchBounds(
  from: Pick<MapPlacementPoint, "x" | "y">,
  to: Pick<MapPlacementPoint, "x" | "y">,
  worldBounds: MapPlacementBounds | undefined,
  gridSize: number,
): MapPlacementBounds {
  const minX = Math.min(from.x, to.x) - PathSearchPadding;
  const minY = Math.min(from.y, to.y) - PathSearchPadding;
  const maxX = Math.max(from.x, to.x) + PathSearchPadding;
  const maxY = Math.max(from.y, to.y) + PathSearchPadding;
  const x = worldBounds
    ? clamp(minX, worldBounds.x + BoundsMargin, worldBounds.x + worldBounds.width - BoundsMargin)
    : minX;
  const y = worldBounds
    ? clamp(minY, worldBounds.y + BoundsMargin, worldBounds.y + worldBounds.height - BoundsMargin)
    : minY;
  const right = worldBounds
    ? clamp(maxX, worldBounds.x + BoundsMargin, worldBounds.x + worldBounds.width - BoundsMargin)
    : maxX;
  const bottom = worldBounds
    ? clamp(maxY, worldBounds.y + BoundsMargin, worldBounds.y + worldBounds.height - BoundsMargin)
    : maxY;

  return {
    x: Math.floor(x / gridSize) * gridSize,
    y: Math.floor(y / gridSize) * gridSize,
    width: Math.max(gridSize, Math.ceil((right - x) / gridSize) * gridSize),
    height: Math.max(gridSize, Math.ceil((bottom - y) / gridSize) * gridSize),
  };
}

function findNearestWalkableGridPoint(
  point: Pick<MapPlacementPoint, "x" | "y">,
  points: readonly Pick<MapPlacementPoint, "x" | "y">[],
  walkable: readonly boolean[],
): number {
  let bestIndex = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length; i++) {
    if (!walkable[i]) continue;
    const distance = distanceSquared(point, points[i]);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function findGridPathDistance(options: {
  points: readonly Pick<MapPlacementPoint, "x" | "y">[];
  walkable: readonly boolean[];
  columns: number;
  rows: number;
  startIndex: number;
  goalIndex: number;
  isPointWalkable: (x: number, y: number) => boolean;
  sampleDistance: number;
}): number | null {
  const open = new Set<number>([options.startIndex]);
  const cost = new Map<number, number>([[options.startIndex, 0]]);
  const offsets = [
    { x: 1, y: 0, cost: 1 },
    { x: -1, y: 0, cost: 1 },
    { x: 0, y: 1, cost: 1 },
    { x: 0, y: -1, cost: 1 },
    { x: 1, y: 1, cost: Math.SQRT2 },
    { x: -1, y: 1, cost: Math.SQRT2 },
    { x: 1, y: -1, cost: Math.SQRT2 },
    { x: -1, y: -1, cost: Math.SQRT2 },
  ];

  while (open.size > 0) {
    let current = -1;
    let currentScore = Number.POSITIVE_INFINITY;
    for (const index of open) {
      const score =
        (cost.get(index) ?? Number.POSITIVE_INFINITY) +
        heuristic(options.points[index], options.points[options.goalIndex]);
      if (score < currentScore) {
        current = index;
        currentScore = score;
      }
    }

    if (current === options.goalIndex) return cost.get(current) ?? null;
    open.delete(current);
    const column = current % options.columns;
    const row = Math.floor(current / options.columns);
    for (const offset of offsets) {
      const nextColumn = column + offset.x;
      const nextRow = row + offset.y;
      if (nextColumn < 0 || nextRow < 0 || nextColumn >= options.columns || nextRow >= options.rows) continue;
      const nextIndex = nextRow * options.columns + nextColumn;
      if (!options.walkable[nextIndex]) continue;
      if (
        !isWalkablePath(
          options.points[current],
          options.points[nextIndex],
          options.isPointWalkable,
          options.sampleDistance,
        )
      ) {
        continue;
      }
      const nextCost = (cost.get(current) ?? 0) + heuristic(options.points[current], options.points[nextIndex]);
      if (nextCost >= (cost.get(nextIndex) ?? Number.POSITIVE_INFINITY)) continue;
      cost.set(nextIndex, nextCost);
      open.add(nextIndex);
    }
  }

  return null;
}

function heuristic(a: Pick<MapPlacementPoint, "x" | "y">, b: Pick<MapPlacementPoint, "x" | "y">): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
