import { RunBalance } from "./RunBalance";
import type { SafeZonePressureSeverity } from "./SafeZone";

export type MapDensitySignalKind =
  | "routeChoice"
  | "rewardChoice"
  | "poiEvent"
  | "routeObjective"
  | "pressureDetour"
  | "safeZonePressure"
  | "nightlordObjective";

export interface MapDensitySignal {
  id: string;
  kind: MapDensitySignalKind;
  label: string;
  expiresInMs: number | null;
  ambushCount?: number;
  distance?: number;
}

export interface MapDensityTelemetryInput {
  routeDepth: number;
  routeChoiceCount: number;
  rewardChoiceCount: number;
  opportunitySignals: readonly MapDensitySignal[];
  nightlordObjectiveActive: boolean;
  safeZoneSeverity: SafeZonePressureSeverity;
}

export interface MapDensityTelemetry {
  activeSignalCount: number;
  decisionSignalCount: number;
  rewardSignalCount: number;
  threatSignalCount: number;
  timedSignalCount: number;
  nextTimedSignalMs: number | null;
  targetCadenceMs: number;
  targetCadencePassed: boolean;
  emptyStretchRisk: "low" | "medium" | "high";
  summaryLabel: string;
}

export function createMapDensityTelemetry(input: MapDensityTelemetryInput): MapDensityTelemetry {
  const choiceSignals = input.routeChoiceCount + input.rewardChoiceCount + (input.nightlordObjectiveActive ? 1 : 0);
  const safeZoneThreat = input.safeZoneSeverity === "outside" || input.safeZoneSeverity === "critical" ? 1 : 0;
  const activeSignalCount = choiceSignals + input.opportunitySignals.length + safeZoneThreat;
  const decisionSignalCount =
    choiceSignals +
    input.opportunitySignals.filter((signal) => signal.kind !== "poiEvent" || signal.expiresInMs !== null).length;
  const rewardSignalCount =
    input.rewardChoiceCount +
    input.opportunitySignals.filter((signal) => signal.kind === "poiEvent" || signal.kind === "routeObjective").length;
  const threatSignalCount =
    safeZoneThreat + input.opportunitySignals.filter((signal) => (signal.ambushCount ?? 0) > 0).length;
  const timedSignals = input.opportunitySignals
    .map((signal) => signal.expiresInMs)
    .filter((expiresInMs): expiresInMs is number => typeof expiresInMs === "number")
    .sort((a, b) => a - b);
  const nextTimedSignalMs = timedSignals[0] ?? null;
  const targetCadenceMs = RunBalance.contentDensity.maxEmptyTravelStretchMs;
  const targetCadencePassed =
    activeSignalCount >= RunBalance.contentDensity.minActiveMapSignals &&
    (choiceSignals > 0 || nextTimedSignalMs === null || nextTimedSignalMs <= targetCadenceMs);
  const emptyStretchRisk =
    targetCadencePassed && (nextTimedSignalMs === null || nextTimedSignalMs <= 45_000)
      ? "low"
      : targetCadencePassed
        ? "medium"
        : "high";
  const emptyStretchRiskLabel = { low: "低", medium: "中", high: "高" }[emptyStretchRisk];

  return {
    activeSignalCount,
    decisionSignalCount,
    rewardSignalCount,
    threatSignalCount,
    timedSignalCount: timedSignals.length,
    nextTimedSignalMs,
    targetCadenceMs,
    targetCadencePassed,
    emptyStretchRisk,
    summaryLabel: `地图密度: ${activeSignalCount} 个信号 / ${decisionSignalCount} 个决策 / 空档风险${emptyStretchRiskLabel}`,
  };
}
