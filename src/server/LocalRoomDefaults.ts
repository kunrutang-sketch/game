import { readFileSync } from "node:fs";
import { DefaultSafeZoneConfig, createSafeZoneConfigForBounds } from "../game/SafeZone";
import { EncounterNodeList, EncounterNodes, type EncounterNodeId } from "../game/EncounterConfig";
import { NightlordList, type NightlordId } from "../game/NightlordConfig";
import { SurvivalMapLayerNames } from "../assets/SurvivalMap";
import { createTileCollisionGridFromTiledMap, type TileCollisionGrid, type TiledMapData } from "../game/TileCollision";
import { SurvivalMapWorldBounds } from "../config/GameConfig";
import type { CreateAuthoritativeMatchOptions, ServerPoiAnchor } from "./AuthoritativeMatch";

export const ThreePlayerNetplayRoomPreset = {
  id: "threePlayerSlice",
  label: "Three-Player Netplay Slice",
  recommendedPlayers: 3,
  maxPlayers: 3,
  selectedNodeIds: ["mountainStronghold", "medicineShop", "ferryCrossing", "graveField"],
  nightlordId: "inkBlade",
  calamityTier: 2,
} as const satisfies {
  id: "threePlayerSlice";
  label: string;
  recommendedPlayers: number;
  maxPlayers: number;
  selectedNodeIds: readonly EncounterNodeId[];
  nightlordId: NightlordId;
  calamityTier: number;
};

const GeneratedPoiSlots: ReadonlyArray<Pick<ServerPoiAnchor, "x" | "y">> = [
  { x: -760, y: -620 },
  { x: 920, y: -860 },
  { x: 1180, y: 900 },
  { x: -1040, y: 1040 },
];

const LocalRoomArenaBounds = SurvivalMapWorldBounds;
const SurvivalTilemapFile = new URL("../../public/assets/maps/night-reign-prototype.tmj", import.meta.url);

let cachedNavigationGrid: TileCollisionGrid | null | undefined;

export function createLocalRoomMatchOptions(
  overrides: Partial<CreateAuthoritativeMatchOptions> = {},
): CreateAuthoritativeMatchOptions {
  const defaults: CreateAuthoritativeMatchOptions = {
    matchId: "local-night-room",
    seed: 17,
    startedAtMs: 0,
    arenaBounds: LocalRoomArenaBounds,
    spawnRegions: [
      { id: "north_gate", label: "North Gate", x: -1820, y: -1900, width: 192, height: 192, role: "player" },
      { id: "east_camp", label: "East Camp", x: 1830, y: -1080, width: 192, height: 192, role: "player" },
      { id: "south_watch", label: "South Watch", x: 1160, y: 1880, width: 192, height: 192, role: "player" },
      { id: "west_shrine", label: "West Shrine", x: -1940, y: 1240, width: 192, height: 192, role: "player" },
    ],
    poiAnchors: [
      { id: "sunken_shrine", label: "Sunken Shrine", x: -560, y: -420 },
      { id: "moonwell", label: "Moonwell", x: 820, y: -980 },
      { id: "charcoal_forge", label: "Charcoal Forge", x: 1120, y: 880 },
      { id: "nightlord_gate", label: "Nightlord Gate", x: -920, y: 940 },
    ],
    navigationGrid: getLocalRoomNavigationGrid(),
    safeZoneConfig: createSafeZoneConfigForBounds(LocalRoomArenaBounds, DefaultSafeZoneConfig),
    config: {
      maxPlayers: 8,
      tickRateHz: 20,
      playerSpeed: 205,
      poiArrivalRadius: 120,
      maxClientPositionError: 220,
    },
  };

  return {
    ...defaults,
    ...overrides,
    config: {
      ...defaults.config,
      ...(overrides.config ?? {}),
    },
  };
}

export function createGeneratedLocalRoomMatchOptions(
  roomId: string,
  serverSeed = 0,
  overrides: Partial<CreateAuthoritativeMatchOptions> = {},
): CreateAuthoritativeMatchOptions {
  const seed = finiteSeed(overrides.seed ?? createDeterministicRoomSeed(roomId, serverSeed));
  const selectedNodeIds = [...(overrides.selectedNodeIds ?? selectGeneratedEncounterNodeIds(seed))];
  const poiAnchors = overrides.poiAnchors ?? createGeneratedPoiAnchors(selectedNodeIds);

  return createLocalRoomMatchOptions({
    matchId: roomId,
    seed,
    selectedNodeIds,
    poiAnchors,
    nightlordId: overrides.nightlordId ?? selectGeneratedNightlordId(seed),
    calamityTier: overrides.calamityTier ?? selectGeneratedCalamityTier(seed),
    ...overrides,
  });
}

export function createThreePlayerVerticalSliceRoomMatchOptions(
  roomId = "three-player-slice",
  serverSeed = 0,
  overrides: Partial<CreateAuthoritativeMatchOptions> = {},
): CreateAuthoritativeMatchOptions {
  return createLocalRoomMatchOptions({
    matchId: roomId,
    seed: finiteSeed(overrides.seed ?? createDeterministicRoomSeed(roomId, serverSeed)),
    selectedNodeIds: [...(overrides.selectedNodeIds ?? ThreePlayerNetplayRoomPreset.selectedNodeIds)],
    nightlordId: overrides.nightlordId ?? ThreePlayerNetplayRoomPreset.nightlordId,
    calamityTier: overrides.calamityTier ?? ThreePlayerNetplayRoomPreset.calamityTier,
    ...overrides,
    config: {
      maxPlayers: ThreePlayerNetplayRoomPreset.maxPlayers,
      reviveRadius: 84,
      reviveDelayMs: 900,
      downedSpectateAfterMs: 45_000,
      coopBossHealthPerExtraPlayer: 0.28,
      coopBossPoisePerExtraPlayer: 0.18,
      coopBossAttackDelayReductionPerExtraPlayer: 0.035,
      enemySpawnCountPerPoi: 2,
      ...(overrides.config ?? {}),
    },
  });
}

export function createDeterministicRoomSeed(roomId: string, serverSeed = 0): number {
  let hash = finiteSeed(serverSeed);
  for (let index = 0; index < roomId.length; index++) {
    hash = (hash * 33 + roomId.charCodeAt(index)) % 100_000;
  }
  return hash;
}

export function selectGeneratedEncounterNodeIds(seed: number, count = GeneratedPoiSlots.length): EncounterNodeId[] {
  const nodeCount = EncounterNodeList.length;
  const desiredCount = Math.max(0, Math.min(Math.floor(count), nodeCount));
  const offset = positiveModulo(Math.round(seed), nodeCount);
  const stride = getGeneratedNodeStride(nodeCount);
  const selected: EncounterNodeId[] = [];

  for (let step = 0; selected.length < desiredCount && step < nodeCount * 2; step++) {
    const node = EncounterNodeList[positiveModulo(offset + step * stride, nodeCount)];
    if (!selected.includes(node.id)) selected.push(node.id);
  }

  return selected;
}

function createGeneratedPoiAnchors(nodeIds: readonly EncounterNodeId[]): ServerPoiAnchor[] {
  return nodeIds.map((nodeId, index) => {
    const node = EncounterNodes[nodeId];
    const slot = GeneratedPoiSlots[index % GeneratedPoiSlots.length];
    return {
      id: node.id,
      label: node.label,
      x: slot.x,
      y: slot.y,
    };
  });
}

function selectGeneratedNightlordId(seed: number): NightlordId {
  return NightlordList[positiveModulo(Math.round(seed), NightlordList.length)].id;
}

function selectGeneratedCalamityTier(seed: number): number {
  return positiveModulo(Math.floor(seed / 7), 6);
}

function getLocalRoomNavigationGrid(): TileCollisionGrid | null {
  if (cachedNavigationGrid !== undefined) return cachedNavigationGrid;

  try {
    const raw = JSON.parse(readFileSync(SurvivalTilemapFile, "utf8")) as TiledMapData;
    cachedNavigationGrid = createTileCollisionGridFromTiledMap(raw, {
      layerName: SurvivalMapLayerNames.collision,
      originX: LocalRoomArenaBounds.x,
      originY: LocalRoomArenaBounds.y,
    });
  } catch {
    cachedNavigationGrid = null;
  }

  return cachedNavigationGrid;
}

function finiteSeed(seed: number): number {
  return Number.isFinite(seed) ? Math.max(0, Math.round(seed)) % 100_000 : 0;
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}

function getGeneratedNodeStride(nodeCount: number): number {
  for (const candidate of [3, 5, 2, 7, 1]) {
    if (candidate < nodeCount && greatestCommonDivisor(candidate, nodeCount) === 1) return candidate;
  }
  return 1;
}

function greatestCommonDivisor(a: number, b: number): number {
  let left = Math.abs(Math.round(a));
  let right = Math.abs(Math.round(b));
  while (right !== 0) {
    const next = left % right;
    left = right;
    right = next;
  }
  return left;
}
