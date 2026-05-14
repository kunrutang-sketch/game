import type { EncounterRewardKind, EncounterRisk } from "./EncounterConfig";
import { getRunEventRewardOptions } from "./RunEventRewards";
import {
  RunTreasureConfigs,
  RunTreasureList,
  type RunTreasureDropTier,
  type RunTreasureId,
  type RunTreasurePerformanceGrade,
  type RunTreasureRarity,
} from "../progression/RunTreasures";

export interface RunTreasureDropSimulationOptions {
  sampleCount?: number;
}

export interface RunTreasureDropSimulationScenario {
  id: string;
  label: string;
  dropTier: RunTreasureDropTier;
  performanceGrade: RunTreasurePerformanceGrade;
  routeRisk?: EncounterRisk;
  tideEdgeRiskLevel?: 2 | 3;
  rewardKindOffset: number;
}

export interface RunTreasureDropSimulationTreasureRow {
  treasureId: RunTreasureId;
  label: string;
  rarity: RunTreasureRarity;
  offeredCount: number;
  offerRate: number;
}

export interface RunTreasureDropSimulationRow {
  scenarioId: string;
  label: string;
  sampleCount: number;
  choiceCount: number;
  treasureChoiceCount: number;
  treasureChoiceRate: number;
  highRarityChoiceCount: number;
  highRarityChoiceRate: number;
  rarityCounts: Record<RunTreasureRarity, number>;
  topTreasures: RunTreasureDropSimulationTreasureRow[];
}

export interface RunTreasureDropSimulationReport {
  version: 1;
  generatedAtMs: number;
  sampleCount: number;
  rows: RunTreasureDropSimulationRow[];
  recommendations: string[];
}

interface SimulationCounters {
  choiceCount: number;
  treasureChoiceCount: number;
  highRarityChoiceCount: number;
  rarityCounts: Record<RunTreasureRarity, number>;
  treasureCounts: Record<RunTreasureId, number>;
}

const DefaultSampleCount = 180;
const RewardKindSequence: readonly EncounterRewardKind[] = ["attack", "defense", "mobility", "supply", "qi", "rare"];
const HealthRatioSequence: readonly number[] = [1, 0.92, 0.74, 0.38, 0.86, 0.31];
const EmptyOwnedSequence: readonly RunTreasureId[][] = [
  [],
  ["brokenSwordTassel"],
  ["windBellPendant"],
  ["ironBuddhaBeads", "springJade"],
  ["hundredVenomSac", "guMotherBell"],
  ["formationBreakingToken", "mountainSealTalisman"],
];

const RunTreasureDropSimulationScenarios: readonly RunTreasureDropSimulationScenario[] = [
  {
    id: "standardNormal",
    label: "普通路线",
    dropTier: "standard",
    performanceGrade: "normal",
    rewardKindOffset: 0,
  },
  {
    id: "eliteClean",
    label: "精英干净收官",
    dropTier: "elite",
    performanceGrade: "clean",
    routeRisk: 2,
    rewardKindOffset: 1,
  },
  {
    id: "highRiskFlawless",
    label: "高险无伤收官",
    dropTier: "highRisk",
    performanceGrade: "flawless",
    routeRisk: 3,
    rewardKindOffset: 2,
  },
  {
    id: "nightlordFlawless",
    label: "夜主战利",
    dropTier: "nightlord",
    performanceGrade: "flawless",
    routeRisk: 3,
    tideEdgeRiskLevel: 3,
    rewardKindOffset: 5,
  },
];

export function createRunTreasureDropSimulationReport(
  options: RunTreasureDropSimulationOptions = {},
  generatedAtMs: number = Date.now(),
): RunTreasureDropSimulationReport {
  const sampleCount = Math.max(1, Math.floor(options.sampleCount ?? DefaultSampleCount));
  const rows = RunTreasureDropSimulationScenarios.map((scenario) => createSimulationRow(scenario, sampleCount));
  return {
    version: 1,
    generatedAtMs,
    sampleCount,
    rows,
    recommendations: createRecommendations(rows),
  };
}

export function serializeRunTreasureDropSimulationReport(report: RunTreasureDropSimulationReport): string {
  return JSON.stringify(report, null, 2);
}

export function formatRunTreasureDropSimulationSummary(report: RunTreasureDropSimulationReport): string {
  return [
    `宝物掉落模拟 | 样本 ${report.sampleCount}`,
    ...report.rows.map((row) => {
      const rarityLine = `凡 ${row.rarityCounts.common} / 珍 ${row.rarityCounts.rare} / 绝 ${row.rarityCounts.epic} / 传 ${row.rarityCounts.legendary}`;
      const top = row.topTreasures
        .slice(0, 4)
        .map((treasure) => `${treasure.label} ${formatPercent(treasure.offerRate)}`)
        .join(" / ");
      return `${row.label}: 宝物位 ${formatPercent(row.treasureChoiceRate)} | 高稀有 ${formatPercent(
        row.highRarityChoiceRate,
      )} | ${rarityLine} | ${top}`;
    }),
    "建议:",
    ...report.recommendations.map((line) => `- ${line}`),
  ].join("\n");
}

function createSimulationRow(
  scenario: RunTreasureDropSimulationScenario,
  sampleCount: number,
): RunTreasureDropSimulationRow {
  const counters = createCounters();

  for (let sample = 0; sample < sampleCount; sample++) {
    const rewardKind = RewardKindSequence[(sample + scenario.rewardKindOffset) % RewardKindSequence.length];
    const healthRatio = HealthRatioSequence[(sample * 3 + scenario.rewardKindOffset) % HealthRatioSequence.length];
    const ownedTreasureIds = EmptyOwnedSequence[(sample + scenario.rewardKindOffset) % EmptyOwnedSequence.length];
    const options = getRunEventRewardOptions({
      rewardKind,
      seed: 101 + sample * 37 + scenario.rewardKindOffset * 997,
      healthRatio,
      routeRisk: scenario.routeRisk,
      tideEdgeRiskLevel: scenario.tideEdgeRiskLevel,
      treasureDropTier: scenario.dropTier,
      performanceGrade: scenario.performanceGrade,
      runTreasureIds: ownedTreasureIds,
      routeDepth: sample % 4,
    });

    counters.choiceCount += options.length;
    for (const option of options) {
      if (option.effect.kind !== "treasure") continue;
      const treasureId = option.effect.treasureId;
      const rarity = RunTreasureConfigs[treasureId].rarity;
      counters.treasureChoiceCount += 1;
      counters.rarityCounts[rarity] += 1;
      counters.treasureCounts[treasureId] += 1;
      if (rarity === "epic" || rarity === "legendary") {
        counters.highRarityChoiceCount += 1;
      }
    }
  }

  return {
    scenarioId: scenario.id,
    label: scenario.label,
    sampleCount,
    choiceCount: counters.choiceCount,
    treasureChoiceCount: counters.treasureChoiceCount,
    treasureChoiceRate: round(counters.treasureChoiceCount / Math.max(1, counters.choiceCount), 3),
    highRarityChoiceCount: counters.highRarityChoiceCount,
    highRarityChoiceRate: round(counters.highRarityChoiceCount / Math.max(1, counters.treasureChoiceCount), 3),
    rarityCounts: counters.rarityCounts,
    topTreasures: createTopTreasureRows(counters),
  };
}

function createCounters(): SimulationCounters {
  return {
    choiceCount: 0,
    treasureChoiceCount: 0,
    highRarityChoiceCount: 0,
    rarityCounts: { common: 0, rare: 0, epic: 0, legendary: 0 },
    treasureCounts: Object.fromEntries(RunTreasureList.map((treasureId) => [treasureId, 0])) as Record<
      RunTreasureId,
      number
    >,
  };
}

function createTopTreasureRows(counters: SimulationCounters): RunTreasureDropSimulationTreasureRow[] {
  return RunTreasureList.map((treasureId) => ({
    treasureId,
    label: RunTreasureConfigs[treasureId].shortLabel,
    rarity: RunTreasureConfigs[treasureId].rarity,
    offeredCount: counters.treasureCounts[treasureId],
    offerRate: round(counters.treasureCounts[treasureId] / Math.max(1, counters.treasureChoiceCount), 3),
  })).sort((a, b) => b.offeredCount - a.offeredCount || a.treasureId.localeCompare(b.treasureId));
}

function createRecommendations(rows: readonly RunTreasureDropSimulationRow[]): string[] {
  const standard = rows.find((row) => row.scenarioId === "standardNormal");
  const highRisk = rows.find((row) => row.scenarioId === "highRiskFlawless");
  const nightlord = rows.find((row) => row.scenarioId === "nightlordFlawless");
  const recommendations: string[] = [];

  if (standard && highRisk && highRisk.highRarityChoiceRate <= standard.highRarityChoiceRate) {
    recommendations.push("高险路线高稀有率没有拉开，需要继续提高高险/无伤的稀有权重。");
  }
  if (standard && standard.rarityCounts.common === 0) {
    recommendations.push("普通路线没有凡品露出，早期成长会过快，需要压回普通掉落。");
  }
  if (nightlord && nightlord.rarityCounts.legendary === 0) {
    recommendations.push("夜主战利没有传说露出，终局奖励记忆点偏弱。");
  }
  if (recommendations.length === 0) {
    recommendations.push("掉落曲线健康：普通路线保留凡品，高险/夜主会明显抬高绝品与传说露出。");
  }
  return recommendations;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
