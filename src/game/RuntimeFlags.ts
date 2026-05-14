const TruthyFlagValues = new Set(["1", "true", "yes", "on"]);
const ExplicitDebugFlagNames = ["debug", "dev", "tools", "debugTools"];
const SimulatedErrorFallbackFlagNames = ["errorFallback", "simulateErrorFallback", "simulateError"];
const EnemyAnimatedArtPackFlagNames = ["enemyAnimatedPack", "simulateEnemyAnimatedPack"];
const PlayerArtPackFlagNames = ["playerArtPack", "simulatePlayerArtPack"];
const VfxArtPackFlagNames = ["vfxPack", "vfxArtPack", "simulateVfxPack"];

export type SimulatedErrorFallbackMode = "startup" | "bootLoad" | "runtime";
export type EnemyAnimatedArtPackMode = "missing";
export type PlayerArtPackMode = "missing";
export type VfxArtPackMode = "missing";

export function isExplicitDebugMode(search = getCurrentSearch()): boolean {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return ExplicitDebugFlagNames.some((name) => isTruthyFlag(params.get(name)));
}

export function isTruthyFlag(value: string | null): boolean {
  return value !== null && TruthyFlagValues.has(value.trim().toLowerCase());
}

export function getSimulatedErrorFallbackMode(search = getCurrentSearch()): SimulatedErrorFallbackMode | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const raw = SimulatedErrorFallbackFlagNames.map((name) => params.get(name)).find((value) => value !== null);
  if (!raw) return null;

  switch (raw.trim().toLowerCase()) {
    case "startup":
    case "start":
      return "startup";
    case "load":
    case "boot":
    case "bootload":
    case "boot-load":
      return "bootLoad";
    case "runtime":
    case "page":
      return "runtime";
    default:
      return null;
  }
}

export function getEnemyAnimatedArtPackMode(search = getCurrentSearch()): EnemyAnimatedArtPackMode | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const raw = EnemyAnimatedArtPackFlagNames.map((name) => params.get(name)).find((value) => value !== null);
  if (!raw) return null;

  switch (raw.trim().toLowerCase()) {
    case "missing":
    case "off":
    case "none":
      return "missing";
    default:
      return null;
  }
}

export function getPlayerArtPackMode(search = getCurrentSearch()): PlayerArtPackMode | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const raw = PlayerArtPackFlagNames.map((name) => params.get(name)).find((value) => value !== null);
  if (!raw) return null;

  switch (raw.trim().toLowerCase()) {
    case "missing":
    case "off":
    case "none":
      return "missing";
    default:
      return null;
  }
}

export function getVfxArtPackMode(search = getCurrentSearch()): VfxArtPackMode | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const raw = VfxArtPackFlagNames.map((name) => params.get(name)).find((value) => value !== null);
  if (!raw) return null;

  switch (raw.trim().toLowerCase()) {
    case "missing":
    case "off":
    case "none":
      return "missing";
    default:
      return null;
  }
}

function getCurrentSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}
