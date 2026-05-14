import type { EncounterNodeId, EncounterRewardKind } from "./EncounterConfig";

export type RunOutcome = "cleared" | "defeated";

export interface RunResourceSnapshot {
  health: number;
  maxHealth: number;
  qi: number;
  maxQi: number;
  poise: number;
  maxPoise: number;
  healthRatio: number;
  qiRatio: number;
  poiseRatio: number;
  healthPotions: number;
  qiPotions: number;
  poisePotions: number;
}

export interface RunRouteDiagnostic {
  encounterIndex: number;
  stageLabel: string;
  nodeId: EncounterNodeId;
  routeLabel: string;
  rewardKind: EncounterRewardKind;
  nightTideLabel: string;
  selectedAtMs: number;
  startedAtMs: number | null;
  endedAtMs: number | null;
  durationMs: number | null;
  endSnapshot: RunResourceSnapshot | null;
}

export interface RunDiagnostics {
  startedAtMs: number;
  loadoutConfirmedAtMs: number | null;
  endedAtMs: number | null;
  outcome: RunOutcome | null;
  routes: RunRouteDiagnostic[];
  nightlordStartedAtMs: number | null;
  nightlordEndedAtMs: number | null;
  nightlordDurationMs: number | null;
  finalSnapshot: RunResourceSnapshot | null;
}

export interface RunDiagnosticsSummary extends RunDiagnostics {
  elapsedMs: number;
  routeDurationsMs: number[];
  averageRouteDurationMs: number | null;
}

export function createRunDiagnostics(startedAtMs: number): RunDiagnostics {
  return {
    startedAtMs,
    loadoutConfirmedAtMs: null,
    endedAtMs: null,
    outcome: null,
    routes: [],
    nightlordStartedAtMs: null,
    nightlordEndedAtMs: null,
    nightlordDurationMs: null,
    finalSnapshot: null,
  };
}

export function recordLoadoutConfirmed(diagnostics: RunDiagnostics, confirmedAtMs: number): RunDiagnostics {
  return {
    ...diagnostics,
    loadoutConfirmedAtMs: diagnostics.loadoutConfirmedAtMs ?? confirmedAtMs,
  };
}

export function recordRouteSelected(
  diagnostics: RunDiagnostics,
  route: Omit<RunRouteDiagnostic, "startedAtMs" | "endedAtMs" | "durationMs" | "endSnapshot">,
): RunDiagnostics {
  const routes = diagnostics.routes.filter((entry) => entry.encounterIndex !== route.encounterIndex);
  return {
    ...diagnostics,
    routes: [
      ...routes,
      {
        ...route,
        startedAtMs: null,
        endedAtMs: null,
        durationMs: null,
        endSnapshot: null,
      },
    ].sort((a, b) => a.encounterIndex - b.encounterIndex),
  };
}

export function recordRouteStarted(
  diagnostics: RunDiagnostics,
  encounterIndex: number,
  startedAtMs: number,
): RunDiagnostics {
  return {
    ...diagnostics,
    routes: diagnostics.routes.map((route) =>
      route.encounterIndex === encounterIndex ? { ...route, startedAtMs } : route,
    ),
  };
}

export function recordRouteEnded(
  diagnostics: RunDiagnostics,
  encounterIndex: number,
  endedAtMs: number,
  snapshot: RunResourceSnapshot,
): RunDiagnostics {
  return {
    ...diagnostics,
    routes: diagnostics.routes.map((route) =>
      route.encounterIndex === encounterIndex
        ? {
            ...route,
            endedAtMs,
            durationMs: route.startedAtMs === null ? null : Math.max(0, endedAtMs - route.startedAtMs),
            endSnapshot: snapshot,
          }
        : route,
    ),
  };
}

export function recordNightlordStarted(diagnostics: RunDiagnostics, startedAtMs: number): RunDiagnostics {
  return {
    ...diagnostics,
    nightlordStartedAtMs: diagnostics.nightlordStartedAtMs ?? startedAtMs,
  };
}

export function recordRunEnded(
  diagnostics: RunDiagnostics,
  endedAtMs: number,
  outcome: RunOutcome,
  snapshot: RunResourceSnapshot,
): RunDiagnostics {
  return {
    ...diagnostics,
    endedAtMs,
    outcome,
    finalSnapshot: snapshot,
    nightlordEndedAtMs: diagnostics.nightlordStartedAtMs === null ? diagnostics.nightlordEndedAtMs : endedAtMs,
    nightlordDurationMs:
      diagnostics.nightlordStartedAtMs === null ? null : Math.max(0, endedAtMs - diagnostics.nightlordStartedAtMs),
  };
}

export function summarizeRunDiagnostics(diagnostics: RunDiagnostics, nowMs: number): RunDiagnosticsSummary {
  const endedAtMs = diagnostics.endedAtMs ?? nowMs;
  const routeDurationsMs = diagnostics.routes
    .map((route) => route.durationMs)
    .filter((duration): duration is number => typeof duration === "number");
  const averageRouteDurationMs =
    routeDurationsMs.length === 0
      ? null
      : Math.round(routeDurationsMs.reduce((sum, duration) => sum + duration, 0) / routeDurationsMs.length);

  return {
    ...diagnostics,
    elapsedMs: Math.max(0, endedAtMs - diagnostics.startedAtMs),
    routeDurationsMs,
    averageRouteDurationMs,
  };
}

export function createResourceSnapshot(params: {
  health: number;
  maxHealth: number;
  qi: number;
  maxQi: number;
  poise: number;
  maxPoise: number;
  healthPotions: number;
  qiPotions: number;
  poisePotions: number;
}): RunResourceSnapshot {
  return {
    ...params,
    healthRatio: safeRatio(params.health, params.maxHealth),
    qiRatio: safeRatio(params.qi, params.maxQi),
    poiseRatio: safeRatio(params.poise, params.maxPoise),
  };
}

function safeRatio(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(1, value / max));
}
