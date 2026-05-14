import { EnemyConfigs, type EnemyKind } from "../config/GameConfig";
import {
  EncounterNodes,
  getEncounterSpawns,
  getNightlordSpawns,
  type EncounterNodeId,
  type EncounterRisk,
  type EnemySpawn,
} from "./EncounterConfig";
import { RunPresets } from "./RunPresets";
import {
  RunBalance,
  getEncounterRiskPressureMultiplier,
  getNightlordBossHealthMultiplier,
  getRunBalanceNightTidePressure,
  getRunBalancePresetOption,
  getRunBalancePresetOptions,
  type NightTidePressureBalanceId,
  type RunBalancePresetId,
  type RunBalancePresetOption,
} from "./RunBalance";

export type RunTempoRoutePlanId = "safe" | "mixed" | "risky" | "verticalSlice";
export type RunTempoTargetStatus = "under" | "within" | "over";

export interface RunTempoRoutePlan {
  id: RunTempoRoutePlanId;
  label: string;
  description: string;
  nodeIds: readonly EncounterNodeId[];
}

export interface RunTempoSegmentEstimate {
  type: "route" | "nightlord";
  label: string;
  nodeId: EncounterNodeId | null;
  encounterIndex: number | null;
  risk: EncounterRisk | null;
  enemyCount: number;
  durabilityBudget: number;
  estimatedMs: number;
  targetStatus: RunTempoTargetStatus;
}

export interface RunTempoPresetEstimate {
  balancePreset: RunBalancePresetOption;
  routePlan: RunTempoRoutePlan;
  estimatedRunMs: number;
  routeAverageMs: number;
  nightlordMs: number;
  targetStatus: RunTempoTargetStatus;
  segments: RunTempoSegmentEstimate[];
  warnings: string[];
}

export interface RunTempoComparison {
  version: 1;
  generatedAtMs: number;
  model: typeof RunTempoEstimateModel;
  targetRunMinutes: {
    min: number;
    max: number;
  };
  estimates: RunTempoPresetEstimate[];
}

export const RunTempoEstimateModel = {
  version: 1,
  poiseBudgetWeight: 0.35,
  routeBaseMs: 54_000,
  routeDurabilityBudgetMs: 245,
  routeEnemyCountMs: 9_500,
  nightlordBaseMs: 145_000,
  nightlordDurabilityBudgetMs: 125,
  nightlordEnemyCountMs: 9_500,
  nonCombatOverheadMs: 100_000,
} as const;

const RunTempoRoutePlans: Record<RunTempoRoutePlanId, RunTempoRoutePlan> = {
  safe: {
    id: "safe",
    label: "稳妥",
    description: "低风险路线，包含一个补给节点和三场常规战斗。",
    nodeIds: ["medicineShop", "oldTemple", "mountainStronghold", "ferryCrossing"],
  },
  mixed: {
    id: "mixed",
    label: "均衡",
    description: "基准路线，包含四个常规战斗节点。",
    nodeIds: ["mountainStronghold", "ferryCrossing", "oreCave", "oldTemple"],
  },
  risky: {
    id: "risky",
    label: "冒险",
    description: "高压力路线，后段安排稀有和高风险节点。",
    nodeIds: ["ferryCrossing", "oreCave", "nightMarket", "graveField"],
  },
  verticalSlice: {
    id: "verticalSlice",
    label: "纵切体验",
    description: "默认剑客草地到墨刃夜主的固定体验路线。",
    nodeIds: RunPresets.verticalSlice.routeSteps.map((step) => step.recommendedNodeId),
  },
};

export function getRunTempoRoutePlans(): RunTempoRoutePlan[] {
  return Object.values(RunTempoRoutePlans);
}

export function createRunTempoEstimate(
  balancePresetId: RunBalancePresetId,
  routePlanId: RunTempoRoutePlanId,
): RunTempoPresetEstimate {
  const routePlan = RunTempoRoutePlans[routePlanId];
  const routeSegments = routePlan.nodeIds.map((nodeId, encounterIndex) =>
    estimateRouteSegment(nodeId, encounterIndex, balancePresetId),
  );
  const nightlordSegment = estimateNightlordSegment(routePlan.nodeIds, balancePresetId);
  const segments = [...routeSegments, nightlordSegment];
  const estimatedRunMs =
    RunTempoEstimateModel.nonCombatOverheadMs + segments.reduce((sum, segment) => sum + segment.estimatedMs, 0);
  const routeAverageMs = Math.round(
    routeSegments.reduce((sum, segment) => sum + segment.estimatedMs, 0) / Math.max(1, routeSegments.length),
  );

  return {
    balancePreset: getRunBalancePresetOption(balancePresetId),
    routePlan,
    estimatedRunMs,
    routeAverageMs,
    nightlordMs: nightlordSegment.estimatedMs,
    targetStatus: getTargetStatus(estimatedRunMs, RunBalance.targets.standardRun),
    segments,
    warnings: createTempoWarnings(estimatedRunMs, routeSegments, nightlordSegment),
  };
}

export function createRunTempoComparison(generatedAtMs: number = Date.now()): RunTempoComparison {
  const estimates = getRunBalancePresetOptions().flatMap((preset) =>
    getRunTempoRoutePlans().map((routePlan) => createRunTempoEstimate(preset.id, routePlan.id)),
  );

  return {
    version: 1,
    generatedAtMs,
    model: RunTempoEstimateModel,
    targetRunMinutes: {
      min: RunBalance.targets.standardRun.minMs / 60_000,
      max: RunBalance.targets.standardRun.maxMs / 60_000,
    },
    estimates,
  };
}

export function serializeRunTempoComparison(comparison: RunTempoComparison): string {
  return JSON.stringify(comparison, null, 2);
}

export function findClosestRunTempoEstimate(
  comparison: RunTempoComparison,
  routePlanId: RunTempoRoutePlanId = "mixed",
): RunTempoPresetEstimate | null {
  return (
    comparison.estimates
      .filter((estimate) => estimate.routePlan.id === routePlanId)
      .sort((a, b) => scoreTempoEstimate(a) - scoreTempoEstimate(b))[0] ?? null
  );
}

export function formatRunTempoComparisonSummary(comparison: RunTempoComparison): string {
  const closest = findClosestRunTempoEstimate(comparison);
  const lines = [
    `节奏估算目标 ${comparison.targetRunMinutes.min}-${comparison.targetRunMinutes.max} 分钟`,
    `模型 v${comparison.model.version}：启发式护栏，不能替代实机测试`,
    closest
      ? `最接近的均衡估算：${closest.balancePreset.label} ${formatDurationMs(closest.estimatedRunMs)}${formatEstimateMark(
          closest,
        )}`
      : "",
  ];

  for (const estimate of comparison.estimates) {
    const warningText = estimate.warnings.length > 0 ? ` | ${estimate.warnings.join("; ")}` : "";
    lines.push(
      `${estimate.balancePreset.label}/${estimate.routePlan.label}：全局 ${formatDurationMs(
        estimate.estimatedRunMs,
      )}（${formatTargetStatusLabel(estimate.targetStatus)}） | 路线均值 ${formatDurationMs(estimate.routeAverageMs)} | 夜主 ${formatDurationMs(
        estimate.nightlordMs,
      )}${warningText}`,
    );
  }

  return lines.join("\n");
}

export function formatRunTempoPanelSummary(comparison: RunTempoComparison): string {
  const closest = findClosestRunTempoEstimate(comparison);
  const routePlanIds: RunTempoRoutePlanId[] = ["safe", "mixed", "risky", "verticalSlice"];
  const lines = [
    `节奏 ${comparison.targetRunMinutes.min}-${comparison.targetRunMinutes.max}分 | 稳妥/均衡/冒险/纵切体验`,
  ];

  if (closest) {
    lines.push(`最接近均衡：${closest.balancePreset.label} ${formatDurationMs(closest.estimatedRunMs)}`);
  }

  for (const preset of getRunBalancePresetOptions()) {
    const estimateText = routePlanIds
      .map((routePlanId) => {
        const estimate = comparison.estimates.find(
          (entry) => entry.balancePreset.id === preset.id && entry.routePlan.id === routePlanId,
        );
        return estimate ? `${formatDurationMs(estimate.estimatedRunMs)}${formatEstimateMark(estimate)}` : "--";
      })
      .join(" / ");
    lines.push(`${preset.label}：${estimateText}`);
  }

  lines.push("< 低于目标 | > 高于目标 | ! 分段警告");
  return lines.join("\n");
}

function estimateRouteSegment(
  nodeId: EncounterNodeId,
  encounterIndex: number,
  balancePresetId: RunBalancePresetId,
): RunTempoSegmentEstimate {
  const node = EncounterNodes[nodeId];
  const spawns = getEncounterSpawns(nodeId, encounterIndex);
  const pressureId = getRoutePressureId(encounterIndex);
  const durabilityBudget = estimateSpawnDurabilityBudget(spawns, pressureId, balancePresetId, node.risk);
  const estimatedMs = Math.round(
    RunTempoEstimateModel.routeBaseMs +
      durabilityBudget * RunTempoEstimateModel.routeDurabilityBudgetMs +
      spawns.length * RunTempoEstimateModel.routeEnemyCountMs,
  );

  return {
    type: "route",
    label: node.label,
    nodeId,
    encounterIndex,
    risk: node.risk,
    enemyCount: spawns.length,
    durabilityBudget: round(durabilityBudget, 1),
    estimatedMs,
    targetStatus: getTargetStatus(estimatedMs, RunBalance.targets.routeEncounter),
  };
}

function estimateNightlordSegment(
  selectedNodeIds: readonly EncounterNodeId[],
  balancePresetId: RunBalancePresetId,
): RunTempoSegmentEstimate {
  const spawns = getNightlordSpawns(selectedNodeIds);
  const durabilityBudget = estimateSpawnDurabilityBudget(spawns, "nightlord", balancePresetId, null);
  const estimatedMs = Math.round(
    RunTempoEstimateModel.nightlordBaseMs +
      durabilityBudget * RunTempoEstimateModel.nightlordDurabilityBudgetMs +
      spawns.length * RunTempoEstimateModel.nightlordEnemyCountMs,
  );

  return {
    type: "nightlord",
    label: "夜主",
    nodeId: null,
    encounterIndex: null,
    risk: null,
    enemyCount: spawns.length,
    durabilityBudget: round(durabilityBudget, 1),
    estimatedMs,
    targetStatus: getTargetStatus(estimatedMs, RunBalance.targets.nightlord),
  };
}

function estimateSpawnDurabilityBudget(
  spawns: readonly EnemySpawn[],
  pressureId: NightTidePressureBalanceId,
  balancePresetId: RunBalancePresetId,
  risk: EncounterRisk | null,
): number {
  const pressure = getRunBalanceNightTidePressure(pressureId, balancePresetId);
  const riskMultiplier = risk === null ? 1 : getEncounterRiskPressureMultiplier(risk, balancePresetId);

  return spawns.reduce((sum, [kind]) => {
    const config = EnemyConfigs[kind as EnemyKind];
    const bossMultiplier = kind === "boss" ? getNightlordBossHealthMultiplier(balancePresetId) : 1;
    const health = config.health * pressure.enemyHealthMultiplier * riskMultiplier * bossMultiplier;
    const poise = config.poise * pressure.enemyPoiseMultiplier * riskMultiplier;
    return sum + health + poise * RunTempoEstimateModel.poiseBudgetWeight;
  }, 0);
}

function getRoutePressureId(encounterIndex: number): NightTidePressureBalanceId {
  if (encounterIndex <= 0) return "quiet";
  if (encounterIndex === 1) return "rising";
  return "surging";
}

function createTempoWarnings(
  estimatedRunMs: number,
  routeSegments: readonly RunTempoSegmentEstimate[],
  nightlordSegment: RunTempoSegmentEstimate,
): string[] {
  const warnings: string[] = [];

  if (estimatedRunMs < RunBalance.targets.standardRun.minMs) {
    warnings.push("整局低于目标");
  } else if (estimatedRunMs > RunBalance.targets.standardRun.maxMs) {
    warnings.push("整局高于目标");
  }

  const shortRoutes = routeSegments.filter((segment) => segment.targetStatus === "under").length;
  const longRoutes = routeSegments.filter((segment) => segment.targetStatus === "over").length;
  if (shortRoutes > 0) warnings.push(`${shortRoutes} 段路线低于目标`);
  if (longRoutes > 0) warnings.push(`${longRoutes} 段路线高于目标`);
  if (nightlordSegment.targetStatus !== "within") {
    warnings.push(`夜主${formatTargetStatusLabel(nightlordSegment.targetStatus)}目标`);
  }

  return warnings;
}

function getTargetStatus(ms: number, target: { minMs: number; maxMs: number }): RunTempoTargetStatus {
  if (ms < target.minMs) return "under";
  if (ms > target.maxMs) return "over";
  return "within";
}

function formatDurationMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatEstimateMark(estimate: RunTempoPresetEstimate): string {
  if (estimate.targetStatus === "under") return "<";
  if (estimate.targetStatus === "over") return ">";
  return estimate.warnings.length > 0 ? "!" : "";
}

function formatTargetStatusLabel(status: RunTempoTargetStatus): string {
  switch (status) {
    case "under":
      return "偏短";
    case "within":
      return "达标";
    case "over":
      return "偏长";
  }
}

function scoreTempoEstimate(estimate: RunTempoPresetEstimate): number {
  const targetCenterMs = (RunBalance.targets.standardRun.minMs + RunBalance.targets.standardRun.maxMs) / 2;
  const targetStatusPenalty = estimate.targetStatus === "within" ? 0 : 120_000;
  const segmentPenalty = estimate.segments.filter((segment) => segment.targetStatus !== "within").length * 30_000;

  return Math.abs(estimate.estimatedRunMs - targetCenterMs) + targetStatusPenalty + segmentPenalty;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
