import {
  NightlordWaveNumber,
  RunEncounterCount,
  getWatchStageForEncounterIndex,
  type EncounterNodeId,
  type WatchStageConfig,
} from "./EncounterConfig";

export type RunPhase = "routeChoice" | "combat" | "nightlord" | "completed";

export interface RogueliteRunState {
  seed: number;
  phase: RunPhase;
  encounterIndex: number;
  selectedNodeIds: EncounterNodeId[];
  currentNodeId: EncounterNodeId | null;
  completedAtMs: number | null;
}

export interface RunProgress {
  waveNumber: number;
  totalWaves: number;
  encounterNumber: number;
  totalEncounters: number;
  stageLabel: string;
  routeLabel: string;
  isNightlord: boolean;
}

export function createRunState(seed = 0): RogueliteRunState {
  return {
    seed,
    phase: "routeChoice",
    encounterIndex: 0,
    selectedNodeIds: [],
    currentNodeId: null,
    completedAtMs: null,
  };
}

export function selectRouteNode(state: RogueliteRunState, nodeId: EncounterNodeId): RogueliteRunState {
  if (state.phase !== "routeChoice") return state;

  return {
    ...state,
    phase: "combat",
    selectedNodeIds: [...state.selectedNodeIds, nodeId],
    currentNodeId: nodeId,
  };
}

export function completeCurrentEncounter(state: RogueliteRunState): RogueliteRunState {
  if (state.phase !== "combat") return state;

  const nextIndex = state.encounterIndex + 1;
  if (nextIndex >= RunEncounterCount) {
    return {
      ...state,
      phase: "nightlord",
      encounterIndex: RunEncounterCount,
      currentNodeId: null,
    };
  }

  return {
    ...state,
    phase: "routeChoice",
    encounterIndex: nextIndex,
    currentNodeId: null,
  };
}

export function startNightlord(state: RogueliteRunState): RogueliteRunState {
  if (state.phase !== "nightlord") return state;
  return {
    ...state,
    currentNodeId: null,
  };
}

export function completeRun(state: RogueliteRunState, completedAtMs: number): RogueliteRunState {
  return {
    ...state,
    phase: "completed",
    currentNodeId: null,
    completedAtMs,
  };
}

export function getCurrentWatchStage(state: RogueliteRunState): WatchStageConfig {
  return getWatchStageForEncounterIndex(state.encounterIndex);
}

export function getRunWaveNumber(state: RogueliteRunState): number {
  if (state.phase === "nightlord" || state.phase === "completed") return NightlordWaveNumber;
  return Math.min(RunEncounterCount, state.encounterIndex + 1);
}

export function getRunProgress(state: RogueliteRunState, routeLabel = ""): RunProgress {
  const isNightlord = state.phase === "nightlord" || state.phase === "completed";
  const watch = getCurrentWatchStage(state);

  return {
    waveNumber: getRunWaveNumber(state),
    totalWaves: NightlordWaveNumber,
    encounterNumber: Math.min(RunEncounterCount, state.encounterIndex + 1),
    totalEncounters: RunEncounterCount,
    stageLabel: isNightlord ? "夜主" : watch.label,
    routeLabel: isNightlord ? "终战" : routeLabel,
    isNightlord,
  };
}
