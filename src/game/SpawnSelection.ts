export type SpawnRegionRole = "solo" | "player" | "generic";

export interface SpawnRegion {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  role: SpawnRegionRole;
}

export interface SpawnSelectionOptions {
  seed?: number;
  playerIndex?: number;
  preferredId?: string;
  preferredIndex?: number;
}

export interface SpawnSelection {
  region: SpawnRegion;
  position: { x: number; y: number };
  poolIndex: number;
}

export function selectSpawnRegion(
  regions: readonly SpawnRegion[],
  options: SpawnSelectionOptions = {},
): SpawnSelection | null {
  if (regions.length === 0) return null;

  const preferred = options.preferredId ? regions.find((region) => region.id === options.preferredId) : null;
  if (preferred) {
    return createSelection(preferred, Math.max(0, regions.indexOf(preferred)));
  }

  const pool = getMatchSpawnRegions(regions);
  if (pool.length === 0) return null;

  if (Number.isFinite(options.preferredIndex)) {
    const poolIndex = positiveModulo(Math.floor(options.preferredIndex ?? 0), pool.length);
    return createSelection(pool[poolIndex], poolIndex);
  }

  const seed = Number.isFinite(options.seed) ? Math.round(options.seed ?? 0) : 0;
  const playerIndex = Number.isFinite(options.playerIndex) ? Math.max(0, Math.floor(options.playerIndex ?? 0)) : 0;
  const poolIndex = positiveModulo(seed + playerIndex, pool.length);
  return createSelection(pool[poolIndex], poolIndex);
}

export function getMatchSpawnRegions(regions: readonly SpawnRegion[]): SpawnRegion[] {
  const playerRegions = regions.filter((region) => region.role === "player");
  if (playerRegions.length > 0) return playerRegions;

  const nonSoloRegions = regions.filter((region) => region.role !== "solo");
  return nonSoloRegions.length > 0 ? nonSoloRegions : [...regions];
}

export function createSpawnPosition(region: Pick<SpawnRegion, "x" | "y">): { x: number; y: number } {
  return { x: region.x, y: region.y };
}

function createSelection(region: SpawnRegion, poolIndex: number): SpawnSelection {
  return {
    region,
    position: createSpawnPosition(region),
    poolIndex,
  };
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}
