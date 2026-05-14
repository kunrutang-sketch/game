import type { MapRouteAnchor, MapSpawnRegion } from "../arenas/Arena";
import { getDistanceFromSafeZoneEdge, getSafeZoneDamagePerSecond, type SafeZoneSnapshot } from "./SafeZone";
import { selectSpawnRegion, type SpawnSelection } from "./SpawnSelection";

export type SimulatedPlayerFaction = "ally" | "rival";
export type SimulatedPlayerStatus = "alive" | "downed";
export type SimulatedPlayerTargetKind = "safeZone" | "poi" | "boss" | "route" | "reward";
export type LocalMultiplayerPoiStatus = "open" | "allyArrived" | "rivalLooted" | "contested";
export type LocalMultiplayerPoiPressure = "open" | "support" | "danger" | "contested";

export interface SimulatedPlayerTarget {
  id: string;
  label: string;
  kind: SimulatedPlayerTargetKind;
  x: number;
  y: number;
  priority?: number;
}

export interface SimulatedPlayerState {
  id: string;
  label: string;
  index: number;
  faction: SimulatedPlayerFaction;
  spawnId: string;
  x: number;
  y: number;
  speed: number;
  health: number;
  status: SimulatedPlayerStatus;
  targetId: string;
  targetLabel: string;
  targetKind: SimulatedPlayerTargetKind;
  targetX: number;
  targetY: number;
  reachedPoiCount: number;
  visitedTargetIds: string[];
  downedBy: "circle" | null;
}

export interface LocalMultiplayerPoiState {
  id: string;
  label: string;
  kind: SimulatedPlayerTargetKind;
  x: number;
  y: number;
  status: LocalMultiplayerPoiStatus;
  pressure: LocalMultiplayerPoiPressure;
  ownerFaction: SimulatedPlayerFaction | null;
  arrivedPlayerIds: string[];
  contestedByHuman: boolean;
  firstArrivedAtMs: number | null;
  lastUpdatedAtMs: number;
}

export interface LocalMultiplayerTelemetry {
  active: boolean;
  totalCount: number;
  aliveCount: number;
  alliedAliveCount: number;
  rivalAliveCount: number;
  averageDistanceToHuman: number | null;
  averageDistanceToNextFight: number | null;
  averageDistanceToObjective: number | null;
  averageDistanceToSafeZoneEdge: number | null;
  circlePressureDeaths: number;
  poiArrivals: number;
  convergedAliveCount: number;
  openPoiCount: number;
  allyControlledPoiCount: number;
  rivalControlledPoiCount: number;
  contestedPoiCount: number;
  averageHumanDistanceToContestedPoi: number | null;
}

export interface LocalMultiplayerSimulation {
  players: SimulatedPlayerState[];
  poiStates: LocalMultiplayerPoiState[];
  telemetry: LocalMultiplayerTelemetry;
}

export interface CreateLocalMultiplayerSimulationOptions {
  spawnRegions: readonly MapSpawnRegion[];
  seed?: number;
  count?: number;
  humanSpawnId?: string;
  baseSpeed?: number;
}

export interface StepLocalMultiplayerSimulationOptions {
  deltaMs: number;
  safeZone: SafeZoneSnapshot;
  human: { x: number; y: number };
  targets: readonly SimulatedPlayerTarget[];
  poiAnchors: readonly MapRouteAnchor[];
  arenaBounds: { x: number; y: number; width: number; height: number };
  safeZonePriorityMargin?: number;
  arrivalRadius?: number;
  convergenceRadius?: number;
  nowMs?: number;
}

const DefaultSimulatedPlayerCount = 3;
const DefaultBaseSpeed = 176;
const DefaultSafeZonePriorityMargin = 260;
const DefaultArrivalRadius = 92;
const DefaultConvergenceRadius = 720;
const MaxStepMs = 250;

export function createLocalMultiplayerSimulation(
  options: CreateLocalMultiplayerSimulationOptions,
): LocalMultiplayerSimulation {
  const count = Math.max(0, Math.floor(options.count ?? DefaultSimulatedPlayerCount));
  const seed = finiteOr(options.seed, 0);
  const usedSpawnIds = new Set<string>();
  if (options.humanSpawnId) usedSpawnIds.add(options.humanSpawnId);

  const players: SimulatedPlayerState[] = [];
  for (let i = 0; i < count; i++) {
    const selection = selectDistinctSpawn(options.spawnRegions, seed, i + 1, usedSpawnIds);
    if (!selection) break;

    usedSpawnIds.add(selection.region.id);
    const faction: SimulatedPlayerFaction = i === 0 ? "ally" : "rival";
    const speedJitter = (seededFraction(seed + 31, i + 1) - 0.5) * 28;
    const speed = Math.max(120, (options.baseSpeed ?? DefaultBaseSpeed) + speedJitter);
    players.push({
      id: `sim-${i + 1}`,
      label: faction === "ally" ? `盟友 ${i + 1}` : `对手 ${i}`,
      index: i + 1,
      faction,
      spawnId: selection.region.id,
      x: selection.position.x,
      y: selection.position.y,
      speed,
      health: 100,
      status: "alive",
      targetId: "safe-zone",
      targetLabel: "安全区",
      targetKind: "safeZone",
      targetX: 0,
      targetY: 0,
      reachedPoiCount: 0,
      visitedTargetIds: [],
      downedBy: null,
    });
  }

  return {
    players,
    poiStates: [],
    telemetry: createTelemetry(players, [], { x: 0, y: 0 }, null, DefaultConvergenceRadius),
  };
}

export function stepLocalMultiplayerSimulation(
  simulation: LocalMultiplayerSimulation,
  options: StepLocalMultiplayerSimulationOptions,
): LocalMultiplayerSimulation {
  const deltaSeconds = Math.max(0, Math.min(MaxStepMs, finiteOr(options.deltaMs, 0))) / 1000;
  const safeZonePriorityMargin = options.safeZonePriorityMargin ?? DefaultSafeZonePriorityMargin;
  const arrivalRadius = options.arrivalRadius ?? DefaultArrivalRadius;
  const convergenceRadius = options.convergenceRadius ?? DefaultConvergenceRadius;
  const nowMs = finiteOr(options.nowMs, 0);

  const players = simulation.players.map((player) => {
    if (player.status !== "alive") return player;

    const target = chooseSimulatedPlayerTarget(player, options.safeZone, options.targets, options.poiAnchors, {
      safeZonePriorityMargin,
    });
    const damagePerSecond = getSafeZoneDamagePerSecond(options.safeZone, player.x, player.y);
    const health = Math.max(0, player.health - damagePerSecond * deltaSeconds);
    if (health <= 0) {
      return {
        ...player,
        health,
        status: "downed" as const,
        targetId: target.id,
        targetLabel: target.label,
        targetKind: target.kind,
        targetX: target.x,
        targetY: target.y,
        downedBy: damagePerSecond > 0 ? ("circle" as const) : player.downedBy,
      };
    }

    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.hypot(dx, dy);
    const moveDistance = Math.min(distance, player.speed * deltaSeconds);
    const ratio = distance > 0 ? moveDistance / distance : 0;
    const nextX = clamp(
      player.x + dx * ratio,
      options.arenaBounds.x,
      options.arenaBounds.x + options.arenaBounds.width,
    );
    const nextY = clamp(
      player.y + dy * ratio,
      options.arenaBounds.y,
      options.arenaBounds.y + options.arenaBounds.height,
    );
    const arrived = Math.hypot(target.x - nextX, target.y - nextY) <= arrivalRadius;
    const isNewPoiArrival = arrived && isRouteLikeTarget(target.kind) && !player.visitedTargetIds.includes(target.id);

    return {
      ...player,
      x: nextX,
      y: nextY,
      health,
      targetId: target.id,
      targetLabel: target.label,
      targetKind: target.kind,
      targetX: target.x,
      targetY: target.y,
      reachedPoiCount: isNewPoiArrival ? player.reachedPoiCount + 1 : player.reachedPoiCount,
      visitedTargetIds: isNewPoiArrival ? [...player.visitedTargetIds, target.id] : player.visitedTargetIds,
    };
  });
  const poiStates = updatePoiStates({
    previousStates: simulation.poiStates,
    players,
    human: options.human,
    targets: options.targets,
    poiAnchors: options.poiAnchors,
    arrivalRadius,
    nowMs,
  });

  return {
    players,
    poiStates,
    telemetry: createTelemetry(players, poiStates, options.human, options.safeZone, convergenceRadius),
  };
}

export function chooseSimulatedPlayerTarget(
  player: Pick<SimulatedPlayerState, "index" | "x" | "y" | "reachedPoiCount"> & {
    visitedTargetIds?: readonly string[];
  },
  safeZone: SafeZoneSnapshot,
  activeTargets: readonly SimulatedPlayerTarget[],
  poiAnchors: readonly MapRouteAnchor[],
  options: { safeZonePriorityMargin?: number } = {},
): SimulatedPlayerTarget {
  const validTargets = activeTargets.filter(isFiniteTarget);
  const edgeDistance = getDistanceFromSafeZoneEdge(safeZone, player.x, player.y);
  if (edgeDistance < (options.safeZonePriorityMargin ?? DefaultSafeZonePriorityMargin)) {
    const safeActiveTargets = validTargets.filter(
      (target) => getDistanceFromSafeZoneEdge(safeZone, target.x, target.y) >= 0,
    );
    if (safeActiveTargets.length > 0) return chooseFromTargets(player, safeActiveTargets);

    return {
      id: "safe-zone",
      label: safeZone.phaseLabel,
      kind: "safeZone",
      x: safeZone.center.x,
      y: safeZone.center.y,
      priority: 200,
    };
  }

  if (validTargets.length > 0) {
    return chooseFromTargets(player, validTargets);
  }

  const poiTargets = poiAnchors
    .filter(isFiniteTarget)
    .map((anchor): SimulatedPlayerTarget => ({ ...anchor, kind: "poi", priority: 10 }));
  if (poiTargets.length > 0) {
    return chooseFromTargets(player, poiTargets);
  }

  return {
    id: "safe-zone",
    label: safeZone.phaseLabel,
    kind: "safeZone",
    x: safeZone.center.x,
    y: safeZone.center.y,
    priority: 0,
  };
}

function chooseFromTargets(
  player: Pick<SimulatedPlayerState, "index" | "x" | "y" | "reachedPoiCount"> & {
    visitedTargetIds?: readonly string[];
  },
  targets: readonly SimulatedPlayerTarget[],
): SimulatedPlayerTarget {
  const sorted = [...targets].sort((a, b) => {
    const priorityDelta = (b.priority ?? 0) - (a.priority ?? 0);
    if (priorityDelta !== 0) return priorityDelta;
    return a.id.localeCompare(b.id);
  });
  const topPriority = sorted[0]?.priority ?? 0;
  const primary = sorted.filter((target) => (target.priority ?? 0) === topPriority);
  const unvisited = primary.filter((target) => !(player.visitedTargetIds ?? []).includes(target.id));
  const pool = unvisited.length > 0 ? unvisited : primary;
  const index = positiveModulo(player.index + player.reachedPoiCount, pool.length);
  return pool[index] ?? sorted[0];
}

function createTelemetry(
  players: readonly SimulatedPlayerState[],
  poiStates: readonly LocalMultiplayerPoiState[],
  human: { x: number; y: number },
  safeZone: SafeZoneSnapshot | null,
  convergenceRadius: number,
): LocalMultiplayerTelemetry {
  const alive = players.filter((player) => player.status === "alive");
  const distancesToHuman = alive.map((player) => Math.hypot(player.x - human.x, player.y - human.y));
  const distancesToNextFight = alive.map((player) => getNearestFightDistance(player, alive, human));
  const distancesToObjective = alive.map((player) => Math.hypot(player.targetX - player.x, player.targetY - player.y));
  const distancesToEdge = safeZone
    ? alive.map((player) => getDistanceFromSafeZoneEdge(safeZone, player.x, player.y))
    : [];
  const contestedPoiStates = poiStates.filter((poi) => poi.status === "contested");
  const distancesToContestedPoi = contestedPoiStates.map((poi) => Math.hypot(poi.x - human.x, poi.y - human.y));

  return {
    active: players.length > 0,
    totalCount: players.length,
    aliveCount: alive.length,
    alliedAliveCount: alive.filter((player) => player.faction === "ally").length,
    rivalAliveCount: alive.filter((player) => player.faction === "rival").length,
    averageDistanceToHuman: average(distancesToHuman),
    averageDistanceToNextFight: average(distancesToNextFight),
    averageDistanceToObjective: average(distancesToObjective),
    averageDistanceToSafeZoneEdge: average(distancesToEdge),
    circlePressureDeaths: players.filter((player) => player.downedBy === "circle").length,
    poiArrivals: players.reduce((sum, player) => sum + player.reachedPoiCount, 0),
    convergedAliveCount: alive.filter(
      (player) => Math.hypot(player.x - human.x, player.y - human.y) <= convergenceRadius,
    ).length,
    openPoiCount: poiStates.filter((poi) => poi.status === "open").length,
    allyControlledPoiCount: poiStates.filter((poi) => poi.status === "allyArrived").length,
    rivalControlledPoiCount: poiStates.filter((poi) => poi.status === "rivalLooted").length,
    contestedPoiCount: contestedPoiStates.length,
    averageHumanDistanceToContestedPoi: average(distancesToContestedPoi),
  };
}

function updatePoiStates(options: {
  previousStates: readonly LocalMultiplayerPoiState[];
  players: readonly SimulatedPlayerState[];
  human: { x: number; y: number };
  targets: readonly SimulatedPlayerTarget[];
  poiAnchors: readonly MapRouteAnchor[];
  arrivalRadius: number;
  nowMs: number;
}): LocalMultiplayerPoiState[] {
  const previousById = new Map(options.previousStates.map((state) => [state.id, state]));
  return createPoiTargets(options.targets, options.poiAnchors).map((target) => {
    const previous = previousById.get(target.id);
    const arrivals = options.players.filter(
      (player) =>
        player.status === "alive" &&
        player.visitedTargetIds.includes(target.id) &&
        Math.hypot(player.x - target.x, player.y - target.y) <= options.arrivalRadius * 1.5,
    );
    const arrivedPlayerIds = Array.from(new Set([...(previous?.arrivedPlayerIds ?? []), ...arrivals.map((p) => p.id)]));
    const arrivalFactions = new Set(
      options.players.filter((player) => arrivedPlayerIds.includes(player.id)).map((player) => player.faction),
    );
    const contestedByHuman =
      arrivedPlayerIds.length > 0 &&
      Math.hypot(options.human.x - target.x, options.human.y - target.y) <= options.arrivalRadius * 1.35;
    const status = getPoiStatus(arrivalFactions, contestedByHuman);
    const ownerFaction = status === "allyArrived" ? "ally" : status === "rivalLooted" ? "rival" : null;
    const firstArrivedAtMs = previous?.firstArrivedAtMs ?? (arrivedPlayerIds.length > 0 ? options.nowMs : null);

    return {
      id: target.id,
      label: target.label,
      kind: target.kind,
      x: target.x,
      y: target.y,
      status,
      pressure: getPoiPressure(status),
      ownerFaction,
      arrivedPlayerIds,
      contestedByHuman,
      firstArrivedAtMs,
      lastUpdatedAtMs:
        status !== (previous?.status ?? "open") || arrivedPlayerIds.length !== (previous?.arrivedPlayerIds.length ?? 0)
          ? options.nowMs
          : (previous?.lastUpdatedAtMs ?? options.nowMs),
    };
  });
}

function createPoiTargets(
  activeTargets: readonly SimulatedPlayerTarget[],
  poiAnchors: readonly MapRouteAnchor[],
): SimulatedPlayerTarget[] {
  const targets = new Map<string, SimulatedPlayerTarget>();
  for (const target of activeTargets) {
    if (isRouteLikeTarget(target.kind) && isFiniteTarget(target)) {
      targets.set(target.id, target);
    }
  }
  for (const anchor of poiAnchors) {
    if (isFiniteTarget(anchor) && !targets.has(anchor.id)) {
      targets.set(anchor.id, { ...anchor, kind: "poi", priority: 10 });
    }
  }
  return [...targets.values()];
}

function getPoiStatus(
  arrivalFactions: ReadonlySet<SimulatedPlayerFaction>,
  contestedByHuman: boolean,
): LocalMultiplayerPoiStatus {
  if (arrivalFactions.size === 0) return "open";
  if (arrivalFactions.size > 1 || contestedByHuman) return "contested";
  return arrivalFactions.has("ally") ? "allyArrived" : "rivalLooted";
}

function getPoiPressure(status: LocalMultiplayerPoiStatus): LocalMultiplayerPoiPressure {
  switch (status) {
    case "allyArrived":
      return "support";
    case "rivalLooted":
      return "danger";
    case "contested":
      return "contested";
    default:
      return "open";
  }
}

function selectDistinctSpawn(
  regions: readonly MapSpawnRegion[],
  seed: number,
  playerIndex: number,
  usedSpawnIds: Set<string>,
): SpawnSelection | null {
  const attempts = Math.max(1, regions.length);
  let fallback: SpawnSelection | null = null;
  for (let offset = 0; offset < attempts; offset++) {
    const selection = selectSpawnRegion(regions, { seed, playerIndex: playerIndex + offset });
    if (!selection) return null;
    fallback ??= selection;
    if (!usedSpawnIds.has(selection.region.id)) return selection;
  }
  return fallback;
}

function getNearestFightDistance(
  player: SimulatedPlayerState,
  alivePlayers: readonly SimulatedPlayerState[],
  human: { x: number; y: number },
): number {
  const distances = [
    Math.hypot(player.x - human.x, player.y - human.y),
    ...alivePlayers
      .filter((other) => other.id !== player.id)
      .map((other) => Math.hypot(player.x - other.x, player.y - other.y)),
  ];
  return Math.min(...distances);
}

function isRouteLikeTarget(kind: SimulatedPlayerTargetKind): boolean {
  return kind === "poi" || kind === "route" || kind === "reward" || kind === "boss";
}

function isFiniteTarget(target: { x: number; y: number }): boolean {
  return Number.isFinite(target.x) && Number.isFinite(target.y);
}

function average(values: readonly number[]): number | null {
  const finiteValues = values.filter(Number.isFinite);
  if (finiteValues.length === 0) return null;
  return finiteValues.reduce((sum, value) => sum + value, 0) / finiteValues.length;
}

function seededFraction(seed: number, index: number): number {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}
