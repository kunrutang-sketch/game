import { EnemyConfigs } from "../config/GameConfig";
import { EncounterNodes, EncounterRewardLabels, type EncounterNodeId } from "./EncounterConfig";
import { getNightlordBattlefieldRuntime } from "./NightlordBattlefield";
import {
  NightlordList,
  getNightlordAddSpawns,
  getNightlordBossHealthMultiplierForRoutes,
  getNightlordRoutePressureRuntime,
  type NightlordId,
} from "./NightlordConfig";
import { RunBalance, getNightlordBossHealthMultiplier } from "./RunBalance";

export interface RunBalanceSimulationOptions {
  sampleCount?: number;
}

export interface RunBalanceSimulationRouteScenario {
  readonly id: string;
  readonly label: string;
  readonly selectedNodeIds: readonly EncounterNodeId[];
}

export interface RunBalanceSimulationRow {
  readonly nightlordId: NightlordId;
  readonly nightlordLabel: string;
  readonly scenarioId: string;
  readonly scenarioLabel: string;
  readonly routeLabels: readonly string[];
  readonly rewardLabels: readonly string[];
  readonly rewardScore: number;
  readonly routeRiskScore: number;
  readonly addSpawnCount: number;
  readonly bossHealthMultiplier: number;
  readonly estimatedBossHealth: number;
  readonly specialCooldownMultiplier: number;
  readonly battlefieldRuleLabel: string;
  readonly battlefieldPressureScore: number;
  readonly difficultyScore: number;
  readonly rewardPressureRatio: number;
  readonly verdict: "healthy" | "tooGenerous" | "tooPunishing";
  readonly recommendation: string;
}

export interface RunBalanceSimulationReport {
  readonly version: 1;
  readonly generatedAtMs: number;
  readonly sampleCount: number;
  readonly routeScenarioCount: number;
  readonly rows: readonly RunBalanceSimulationRow[];
  readonly recommendations: readonly string[];
}

const DefaultSampleCount = 1;
const HealthyRatioMin = 0.38;
const HealthyRatioMax = 0.92;
const RewardBaseScores = {
  attack: 4,
  defense: 3,
  qi: 4,
  mobility: 4,
  supply: 2,
  rare: 5,
} as const;

const RouteScenarios: readonly RunBalanceSimulationRouteScenario[] = [
  { id: "clean", label: "空路线基准", selectedNodeIds: [] },
  {
    id: "steady",
    label: "稳健三路",
    selectedNodeIds: ["medicineShop", "oldTemple", "mountainStronghold"],
  },
  {
    id: "mobilityPressure",
    label: "机动压迫",
    selectedNodeIds: ["ferryCrossing", "oreCave", "nightMarket"],
  },
  {
    id: "highRiskChain",
    label: "高险连赌",
    selectedNodeIds: ["graveField", "nightMarket", "hundredTrades"],
  },
];

export function getRunBalanceSimulationRouteScenarios(): RunBalanceSimulationRouteScenario[] {
  return RouteScenarios.map((scenario) => ({ ...scenario, selectedNodeIds: [...scenario.selectedNodeIds] }));
}

export function createRunBalanceSimulationReport(
  options: RunBalanceSimulationOptions = {},
  generatedAtMs: number = Date.now(),
): RunBalanceSimulationReport {
  const sampleCount = Math.max(1, Math.floor(options.sampleCount ?? DefaultSampleCount));
  const rows = NightlordList.flatMap((nightlord) =>
    RouteScenarios.map((scenario) => createSimulationRow(nightlord.id, scenario)),
  );

  return {
    version: 1,
    generatedAtMs,
    sampleCount,
    routeScenarioCount: RouteScenarios.length,
    rows,
    recommendations: createRecommendations(rows),
  };
}

export function serializeRunBalanceSimulationReport(report: RunBalanceSimulationReport): string {
  return JSON.stringify(report, null, 2);
}

export function formatRunBalanceSimulationMarkdown(report: RunBalanceSimulationReport): string {
  const lines = [
    "# Run Balance Simulation",
    "",
    `Generated: ${new Date(report.generatedAtMs).toISOString()}`,
    `Nightlords: ${NightlordList.length}`,
    `Route scenarios: ${report.routeScenarioCount}`,
    "",
    "| Nightlord | Scenario | Rule | Reward | Risk | Adds | HP x | Special x | Pressure | Ratio | Verdict |",
    "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
  ];

  for (const row of report.rows) {
    lines.push(
      `| ${row.nightlordLabel} | ${row.scenarioLabel} | ${row.battlefieldRuleLabel} | ${row.rewardScore} | ${row.routeRiskScore} | ${row.addSpawnCount} | ${row.bossHealthMultiplier} | ${row.specialCooldownMultiplier} | ${row.difficultyScore} | ${row.rewardPressureRatio} | ${row.verdict} |`,
    );
  }

  lines.push("", "## Recommendations", "");
  for (const recommendation of report.recommendations) {
    lines.push(`- ${recommendation}`);
  }

  return `${lines.join("\n")}\n`;
}

export function formatRunBalanceSimulationSummary(report: RunBalanceSimulationReport): string {
  const verdictCounts = report.rows.reduce(
    (counts, row) => {
      counts[row.verdict] += 1;
      return counts;
    },
    { healthy: 0, tooGenerous: 0, tooPunishing: 0 },
  );

  return `Run balance simulation | ${report.rows.length} rows | healthy ${verdictCounts.healthy} | generous ${verdictCounts.tooGenerous} | punishing ${verdictCounts.tooPunishing}`;
}

function createSimulationRow(
  nightlordId: NightlordId,
  scenario: RunBalanceSimulationRouteScenario,
): RunBalanceSimulationRow {
  const nightlord = NightlordList.find((config) => config.id === nightlordId) ?? NightlordList[0];
  const selectedNodeIds = scenario.selectedNodeIds;
  const routePressure = getNightlordRoutePressureRuntime(nightlordId, selectedNodeIds);
  const battlefield = getNightlordBattlefieldRuntime(nightlordId, selectedNodeIds);
  const addSpawns = getNightlordAddSpawns(nightlordId, selectedNodeIds);
  const bossHealthMultiplier = getNightlordBossHealthMultiplierForRoutes(
    nightlordId,
    selectedNodeIds,
    getNightlordBossHealthMultiplier(),
  );
  const rewardScore = getRouteRewardScore(selectedNodeIds);
  const routeRiskScore = selectedNodeIds.reduce((sum, nodeId) => sum + EncounterNodes[nodeId].risk, 0);
  const estimatedBossHealth = Math.round(EnemyConfigs[nightlord.bossKind].health * bossHealthMultiplier);
  const difficultyScore = getDifficultyScore({
    routeRiskScore,
    addSpawnCount: addSpawns.length,
    bossHealthMultiplier,
    specialCooldownMultiplier: battlefield.effectiveSpecialCooldownMultiplier,
    battlefieldPressureScore: battlefield.finalPressureScore,
  });
  const rewardPressureRatio = round(rewardScore / Math.max(1, difficultyScore), 3);
  const verdict = getVerdict(rewardPressureRatio, selectedNodeIds.length);

  return {
    nightlordId,
    nightlordLabel: nightlord.label,
    scenarioId: scenario.id,
    scenarioLabel: scenario.label,
    routeLabels: selectedNodeIds.map((nodeId) => EncounterNodes[nodeId].label),
    rewardLabels: selectedNodeIds.map((nodeId) => EncounterRewardLabels[EncounterNodes[nodeId].rewardKind]),
    rewardScore,
    routeRiskScore,
    addSpawnCount: addSpawns.length,
    bossHealthMultiplier,
    estimatedBossHealth,
    specialCooldownMultiplier: battlefield.effectiveSpecialCooldownMultiplier,
    battlefieldRuleLabel: battlefield.label,
    battlefieldPressureScore: battlefield.finalPressureScore,
    difficultyScore,
    rewardPressureRatio,
    verdict,
    recommendation: getRowRecommendation(verdict, routePressure.addSpawnCount, battlefield.label),
  };
}

function getRouteRewardScore(selectedNodeIds: readonly EncounterNodeId[]): number {
  if (selectedNodeIds.length === 0) return 0;
  return selectedNodeIds.reduce((sum, nodeId) => sum + RewardBaseScores[EncounterNodes[nodeId].rewardKind], 0);
}

function getDifficultyScore(input: {
  routeRiskScore: number;
  addSpawnCount: number;
  bossHealthMultiplier: number;
  specialCooldownMultiplier: number;
  battlefieldPressureScore: number;
}): number {
  const bossHealthPressure = Math.max(0, input.bossHealthMultiplier - 1) * 12;
  const specialPressure = Math.max(0, 1 / input.specialCooldownMultiplier - 1) * 8;
  return round(
    input.routeRiskScore * 1.25 +
      input.addSpawnCount * 1.45 +
      bossHealthPressure +
      specialPressure +
      input.battlefieldPressureScore,
    2,
  );
}

function getVerdict(rewardPressureRatio: number, selectedRouteCount: number): RunBalanceSimulationRow["verdict"] {
  if (selectedRouteCount === 0) return "healthy";
  if (rewardPressureRatio < HealthyRatioMin) return "tooPunishing";
  if (rewardPressureRatio > HealthyRatioMax) return "tooGenerous";
  return "healthy";
}

function getRowRecommendation(
  verdict: RunBalanceSimulationRow["verdict"],
  addSpawnCount: number,
  battlefieldLabel: string,
): string {
  if (verdict === "tooPunishing") {
    return addSpawnCount >= RunBalance.nightlord.routeAddSpawnLimit
      ? `${battlefieldLabel}: 终战增援已顶满，优先提高该路线奖励质量。`
      : `${battlefieldLabel}: 压力偏高，优先降低夜主场地或特招频率。`;
  }
  if (verdict === "tooGenerous") {
    return `${battlefieldLabel}: 回报偏高，适合增加一条明确终战代价。`;
  }
  return `${battlefieldLabel}: 风险和收益处在健康区间。`;
}

function createRecommendations(rows: readonly RunBalanceSimulationRow[]): string[] {
  const punishing = rows.filter((row) => row.verdict === "tooPunishing");
  const generous = rows.filter((row) => row.verdict === "tooGenerous");
  const recommendations: string[] = [];

  if (punishing.length > 0) {
    recommendations.push(`有 ${punishing.length} 个组合偏惩罚，优先检查高险连赌和终战增援上限是否给了足够回报。`);
  }
  if (generous.length > 0) {
    recommendations.push(`有 ${generous.length} 个组合偏慷慨，可以加终战代价或降低稳定成长收益。`);
  }
  if (recommendations.length === 0) {
    recommendations.push("当前夜主、路线和奖励压力比健康，可以进入人工试玩验证手感。");
  }

  return recommendations;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
