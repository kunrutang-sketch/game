import type { MartialInsightId } from "../combat/MartialInsights";
import type { TriggerInsightId } from "../combat/TriggerInsights";
import type { EncounterNodeId } from "./EncounterConfig";
import type { NightlordId } from "./NightlordConfig";
import type { HighlightMoment, HighlightStats } from "./HighlightTracking";
import type { SectId } from "../progression/SectBuilds";

// Re-export HighlightMoment for external use
export type { HighlightMoment } from "./HighlightTracking";

export interface RunRecapData {
  sectId: SectId;
  sectLabel: string;
  sectRole: string;
  weaponLabel: string;
  ultimateLabel: string;
  routeNodes: EncounterNodeId[];
  routeLabels: string[];
  routeLine?: string;
  routeEchoes: string[];
  martialInsights: MartialInsightId[];
  martialInsightLabels: string[];
  insightLabels: string[];
  triggerInsights: TriggerInsightId[];
  triggerInsightLabels: string[];
  triggerLabels: string[];
  hybridBonuses: string[];
  hybridLabels: string[];
  nightlordId: NightlordId;
  nightlordLabel: string;
  nightlordMechanic: string;
  nightlordRouteInfluences: string[];
  nightlordMemoryLine: string;
  nightlordCounterLine: string;
  highlights: HighlightMoment[];
  highlightMoments: HighlightMoment[];
  stats: HighlightStats;
  runStats: RunStats;
  scoring: RunScoring;
  outcome: RunOutcome;
  rewards: RunRewards;
  recommendations: string[];
  title: string;
  gradeTitle: string;
  buildName: string;
  buildFantasyLabels: string[];
  buildIdentityLine: string;
  buildIdentityBehaviorLine: string;
  buildIdentityPressureLine: string;
  buildIdentityNextDecisionLine: string;
  deathNarrative?: string;
  nextRunSuggestion?: string;
  earnedRelics: string[];
  relicProgress?: string;
}

export interface RunStats {
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalEnemiesKilled: number;
  totalElitesKilled: number;
  totalBossesKilled: number;
  survivalTimeMs: number;
  perfectParries: number;
  perfectDodges: number;
  skillsCasted: number;
  itemsUsed: number;
}

export interface RunScoring {
  overall: ScoreGrade;
  offense: ScoreGrade;
  survival: ScoreGrade;
  mobility: ScoreGrade;
  build: ScoreGrade;
  offenseScore: number;
  survivalScore: number;
  mobilityScore: number;
  buildScore: number;
}

export type ScoreGrade = "C" | "B" | "A" | "S";

export interface RunOutcome {
  victory: boolean;
  defeatedBy?: string;
  defeatedByLabel?: string;
  finalWaveReached?: number;
  nightlordDefeated: boolean;
}

export interface RunRewards {
  fragmentsEarned: number;
  relicsUnlocked: string[];
  insightsUnlocked: string[];
  calamityTierReached: number;
}

export const EmptyRunStats: RunStats = {
  totalDamageDealt: 0,
  totalDamageTaken: 0,
  totalEnemiesKilled: 0,
  totalElitesKilled: 0,
  totalBossesKilled: 0,
  survivalTimeMs: 0,
  perfectParries: 0,
  perfectDodges: 0,
  skillsCasted: 0,
  itemsUsed: 0,
};

export function calculateRunScoring(stats: RunStats, highlights: HighlightStats): RunScoring {
  const offenseScore = calculateOffenseScore(stats, highlights);
  const survivalScore = calculateSurvivalScore(stats, highlights);
  const mobilityScore = calculateMobilityScore(stats, highlights);
  const buildScore = calculateBuildScore(stats, highlights);

  const overall = calculateOverallGrade(offenseScore, survivalScore, mobilityScore, buildScore);

  return {
    overall,
    offense: scoreToGrade(offenseScore),
    survival: scoreToGrade(survivalScore),
    mobility: scoreToGrade(mobilityScore),
    build: scoreToGrade(buildScore),
    offenseScore,
    survivalScore,
    mobilityScore,
    buildScore,
  };
}

function calculateOffenseScore(stats: RunStats, highlights: HighlightStats): number {
  let score = 0;
  score += Math.min(40, stats.totalDamageDealt / 100);
  score += Math.min(20, stats.totalEnemiesKilled * 2);
  score += Math.min(20, stats.totalElitesKilled * 5);
  score += Math.min(10, stats.totalBossesKilled * 10);
  score += Math.min(10, highlights.maxSingleDamage / 10);
  return Math.min(100, score);
}

function calculateSurvivalScore(stats: RunStats, highlights: HighlightStats): number {
  let score = 0;
  const damageRatio = stats.totalDamageTaken / Math.max(1, stats.totalDamageDealt);
  score += Math.min(40, (1 - Math.min(1, damageRatio)) * 40);
  score += Math.min(30, stats.perfectParries * 3);
  score += Math.min(20, highlights.totalBossesNoHit * 20);
  score += Math.min(10, stats.survivalTimeMs / 6000);
  return Math.min(100, score);
}

function calculateMobilityScore(stats: RunStats, highlights: HighlightStats): number {
  let score = 0;
  score += Math.min(50, stats.perfectDodges * 5);
  score += Math.min(30, highlights.maxPerfectParryChain * 10);
  score += Math.min(20, stats.skillsCasted * 2);
  return Math.min(100, score);
}

function calculateBuildScore(stats: RunStats, highlights: HighlightStats): number {
  let score = 50;
  score += Math.min(30, highlights.totalUltimateKills * 3);
  score += Math.min(20, highlights.totalClutchKills * 5);
  return Math.min(100, score);
}

function scoreToGrade(score: number): ScoreGrade {
  if (score >= 90) return "S";
  if (score >= 75) return "A";
  if (score >= 60) return "B";
  return "C";
}

function calculateOverallGrade(offense: number, survival: number, mobility: number, build: number): ScoreGrade {
  const average = (offense + survival + mobility + build) / 4;
  return scoreToGrade(average);
}

export function generateRecommendations(outcome: RunOutcome, scoring: RunScoring, stats: RunStats): string[] {
  const recommendations: string[] = [];

  if (!outcome.victory) {
    if (outcome.defeatedBy === "nightlord" || outcome.defeatedBy === "boss") {
      if (scoring.survival === "C" || scoring.survival === "B") {
        recommendations.push("建议选择防御类顿悟提升生存能力");
      }
      if (stats.perfectParries < 5) {
        recommendations.push("多练习完美弹反，可大幅降低受伤");
      }
    }

    if (outcome.defeatedBy === "enemy" || outcome.defeatedBy === "circle") {
      if (scoring.offense === "C" || scoring.offense === "B") {
        recommendations.push("提升输出能力，快速清理敌人");
      }
      if (scoring.mobility === "C") {
        recommendations.push("选择身法类顿悟提升机动性");
      }
    }
  }

  if (scoring.build === "C" || scoring.build === "B") {
    recommendations.push("尝试流派杂交，解锁特殊词条");
  }

  if (stats.skillsCasted < 10) {
    recommendations.push("多使用技能，合理分配内力");
  }

  if (recommendations.length === 0) {
    recommendations.push("表现优秀！尝试挑战更高劫数");
  }

  return recommendations;
}
