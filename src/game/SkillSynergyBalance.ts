import {
  SkillSynergyConfigs,
  type SkillSynergyCategory,
  type SkillSynergyRuntime,
  type SkillSynergyTier,
} from "../combat/SkillSynergies";
import { PlayerConfig } from "../config/GameConfig";

export type SkillSynergyBalanceFlagSeverity = "info" | "warning" | "danger";

export type SkillSynergyBalanceFlagId =
  | "triggerInvisible"
  | "minorWeak"
  | "majorWeakUpgrade"
  | "tempoTooHigh"
  | "survivalTooHigh"
  | "burstTooHigh";

export interface SkillSynergyBalanceFlag {
  id: SkillSynergyBalanceFlagId;
  severity: SkillSynergyBalanceFlagSeverity;
  label: string;
  message: string;
}

export interface SkillSynergyBalanceRow {
  category: SkillSynergyCategory;
  tier: SkillSynergyTier;
  label: string;
  name: string;
  effect: string;
  runtime: Partial<SkillSynergyRuntime>;
  triggerLine: string;
  tuningNote: string;
  impactScore: number;
  tempoScore: number;
  survivalScore: number;
  burstScore: number;
  triggerScore: number;
  flags: SkillSynergyBalanceFlag[];
  recommendation: string;
}

export interface SkillSynergyBalanceReport {
  version: 1;
  generatedAtMs: number;
  assumptions: {
    skillKillsPerMinute: number;
    dashTriggersPerMinute: number;
    enemyHitsTakenPerMinute: number;
    controlledSkillHitsPerMinute: number;
    playerMaxHealth: number;
  };
  rows: SkillSynergyBalanceRow[];
  recommendations: string[];
}

type SkillSynergyBalanceMetrics = Omit<SkillSynergyBalanceRow, "flags" | "recommendation">;

const SkillSynergyCategoryOrder: readonly SkillSynergyCategory[] = [
  "attack",
  "defense",
  "mobility",
  "control",
  "sustain",
  "special",
];
const SkillSynergyTierOrder: readonly SkillSynergyTier[] = ["minor", "major"];

const BalanceAssumptions = {
  skillKillsPerMinute: 2,
  dashTriggersPerMinute: 7,
  enemyHitsTakenPerMinute: 3,
  controlledSkillHitsPerMinute: 4,
  playerMaxHealth: PlayerConfig.health,
} as const;

const CategoryTuningNotes: Record<SkillSynergyCategory, string> = {
  attack: "Tune kill cooldown refund before raw damage; this route should feel fast after clean execution.",
  defense: "Tune damage reduction and thorns separately; it should stabilize pressure without becoming AFK damage.",
  mobility: "Tune dash refund first, then the major attack window; avoid infinite cooldown loops.",
  control: "Tune qi restore by hit cadence; control should pay for setup, not become free casting.",
  sustain: "Tune rescue heal ratio carefully; it should save a run once, not erase mistakes.",
  special: "Tune echo ratio around hit frequency; the route should feel magical without outscaling attack.",
};

export function createSkillSynergyBalanceReport(generatedAtMs: number = Date.now()): SkillSynergyBalanceReport {
  const metrics = SkillSynergyCategoryOrder.flatMap((category) =>
    SkillSynergyTierOrder.map((tier) => createBalanceMetrics(category, tier)),
  );
  const rows = metrics.map((row) => {
    const flags = createBalanceFlags(row, metrics);
    return {
      ...row,
      flags,
      recommendation: createRecommendation(row, flags),
    };
  });

  return {
    version: 1,
    generatedAtMs,
    assumptions: { ...BalanceAssumptions },
    rows,
    recommendations: createReportRecommendations(rows),
  };
}

export function serializeSkillSynergyBalanceReport(report: SkillSynergyBalanceReport): string {
  return JSON.stringify(report, null, 2);
}

export function formatSkillSynergyBalanceSummary(report: SkillSynergyBalanceReport): string {
  return [
    `Skill synergy balance | rows ${report.rows.length} | kill/min ${report.assumptions.skillKillsPerMinute} | dash/min ${report.assumptions.dashTriggersPerMinute}`,
    ...report.rows.map(
      (row) =>
        `${row.name}: impact ${row.impactScore} | tempo ${row.tempoScore} | survive ${row.survivalScore} | burst ${row.burstScore} | ${row.triggerLine} | ${
          row.flags.length === 0 ? "OK" : row.flags.map((flag) => flag.label).join("/")
        }`,
    ),
    "Recommendations:",
    ...report.recommendations.map((line) => `- ${line}`),
  ].join("\n");
}

function createBalanceMetrics(category: SkillSynergyCategory, tier: SkillSynergyTier): SkillSynergyBalanceMetrics {
  const config = SkillSynergyConfigs[category];
  const runtime = config.runtime[tier];
  const tempoScore = createTempoScore(runtime);
  const survivalScore = createSurvivalScore(runtime);
  const burstScore = createBurstScore(runtime);
  const triggerScore = createTriggerScore(runtime);
  const impactScore = round(tempoScore + survivalScore + burstScore + triggerScore * 0.35, 1);

  return {
    category,
    tier,
    label: config.label,
    name: tier === "major" ? config.majorName : config.minorName,
    effect: tier === "major" ? config.majorEffect : config.minorEffect,
    runtime,
    triggerLine: createTriggerLine(runtime),
    tuningNote: CategoryTuningNotes[category],
    impactScore,
    tempoScore,
    survivalScore,
    burstScore,
    triggerScore,
  };
}

function createTempoScore(runtime: Partial<SkillSynergyRuntime>): number {
  const cooldownValue = (runtime.skillCooldownReduction ?? 0) * 140;
  const killRefundValue =
    ((runtime.attackKillCooldownRefundMs ?? 0) / 1000) * BalanceAssumptions.skillKillsPerMinute * 2.2;
  const dashRefundValue =
    ((runtime.mobilityDashCooldownRefundMs ?? 0) / 1000) * BalanceAssumptions.dashTriggersPerMinute * 1.2;
  const moveSpeedValue = (runtime.skillMoveSpeedBonus ?? 0) * 80;
  const qiRestoreValue =
    (runtime.controlQiRestore ?? 0) * Math.min(5, BalanceAssumptions.controlledSkillHitsPerMinute) * 0.45;

  return round(cooldownValue + killRefundValue + dashRefundValue + moveSpeedValue + qiRestoreValue, 1);
}

function createSurvivalScore(runtime: Partial<SkillSynergyRuntime>): number {
  const reductionValue = (runtime.skillDamageReduction ?? 0) * 120;
  const healValue = (runtime.healMultiplier ?? 0) * 45;
  const rescueValue = (runtime.sustainRescueHealRatio ?? 0) * 80;
  const thornsValue =
    (runtime.defenseThornsDamage ?? 0) * 0.8 +
    (runtime.defenseThornsPoiseDamage ?? 0) * 0.4 +
    BalanceAssumptions.enemyHitsTakenPerMinute * 0.4;

  return round(reductionValue + healValue + rescueValue + thornsValue, 1);
}

function createBurstScore(runtime: Partial<SkillSynergyRuntime>): number {
  const skillDamageValue = (runtime.skillDamageBonus ?? 0) * 100;
  const controlDamageValue = (runtime.controlDamageBonus ?? 0) * 75;
  const echoValue = (runtime.specialEchoDamageRatio ?? 0) * 70;
  const dashAttackValue = (runtime.mobilityDashAttackBonus ?? 0) * 45;

  return round(skillDamageValue + controlDamageValue + echoValue + dashAttackValue, 1);
}

function createTriggerScore(runtime: Partial<SkillSynergyRuntime>): number {
  let score = 0;
  if ((runtime.attackKillCooldownRefundMs ?? 0) > 0) score += 6;
  if ((runtime.mobilityDashCooldownRefundMs ?? 0) > 0) score += 6;
  if ((runtime.mobilityDashAttackBonus ?? 0) > 0) score += 4;
  if ((runtime.defenseThornsDamage ?? 0) > 0) score += 6;
  if ((runtime.sustainRescueHealRatio ?? 0) > 0) score += 7;
  if ((runtime.specialEchoDamageRatio ?? 0) > 0) score += 6;
  if ((runtime.controlQiRestore ?? 0) > 0) score += 5;
  return score;
}

function createTriggerLine(runtime: Partial<SkillSynergyRuntime>): string {
  const parts: string[] = [];
  if ((runtime.attackKillCooldownRefundMs ?? 0) > 0) {
    parts.push(`kill refund ${formatSeconds(runtime.attackKillCooldownRefundMs ?? 0)}`);
  }
  if ((runtime.mobilityDashCooldownRefundMs ?? 0) > 0) {
    parts.push(`dash refund ${formatSeconds(runtime.mobilityDashCooldownRefundMs ?? 0)}`);
  }
  if ((runtime.mobilityDashAttackBonus ?? 0) > 0) {
    parts.push(`dash atk +${formatPercent(runtime.mobilityDashAttackBonus ?? 0)}`);
  }
  if ((runtime.defenseThornsDamage ?? 0) > 0) {
    parts.push(`thorns ${runtime.defenseThornsDamage} dmg/${runtime.defenseThornsPoiseDamage ?? 0} poise`);
  }
  if ((runtime.sustainRescueHealRatio ?? 0) > 0) {
    parts.push(`rescue ${formatPercent(runtime.sustainRescueHealRatio ?? 0)} HP`);
  }
  if ((runtime.specialEchoDamageRatio ?? 0) > 0) {
    parts.push(`echo ${formatPercent(runtime.specialEchoDamageRatio ?? 0)}`);
  }
  if ((runtime.controlQiRestore ?? 0) > 0) {
    parts.push(`control qi +${runtime.controlQiRestore}`);
  }
  return parts.length > 0 ? parts.join(" / ") : "passive only";
}

function createBalanceFlags(
  row: SkillSynergyBalanceMetrics,
  rows: readonly SkillSynergyBalanceMetrics[],
): SkillSynergyBalanceFlag[] {
  const flags: SkillSynergyBalanceFlag[] = [];
  const minor = rows.find((entry) => entry.category === row.category && entry.tier === "minor");

  if (row.triggerScore <= 0) {
    flags.push(createFlag("triggerInvisible", "warning", "trigger-low", "No distinctive trigger is visible."));
  }
  if (row.tier === "minor" && row.impactScore < 9) {
    flags.push(createFlag("minorWeak", "warning", "minor-low", "Minor synergy may not feel worth chasing."));
  }
  if (row.tier === "major" && minor && row.impactScore < minor.impactScore * 1.45) {
    flags.push(createFlag("majorWeakUpgrade", "warning", "major-upgrade-low", "Major tier is not enough stronger."));
  }
  if (row.tempoScore > 28) {
    flags.push(createFlag("tempoTooHigh", "danger", "tempo-high", "Cooldown or qi economy may create loops."));
  }
  if (row.survivalScore > 40) {
    flags.push(createFlag("survivalTooHigh", "warning", "survival-high", "Survival value may erase pressure."));
  }
  if (row.burstScore > 36) {
    flags.push(createFlag("burstTooHigh", "warning", "burst-high", "Damage scaling may crowd out other routes."));
  }

  return flags;
}

function createRecommendation(row: SkillSynergyBalanceMetrics, flags: readonly SkillSynergyBalanceFlag[]): string {
  if (flags.some((flag) => flag.id === "triggerInvisible")) return "Add a visible trigger before changing numbers.";
  if (flags.some((flag) => flag.id === "minorWeak")) return "Raise the minor trigger value slightly.";
  if (flags.some((flag) => flag.id === "majorWeakUpgrade")) return "Raise the major trigger delta or add a new hook.";
  if (flags.some((flag) => flag.id === "tempoTooHigh")) return "Lower cooldown refund before lowering damage.";
  if (flags.some((flag) => flag.id === "survivalTooHigh")) return "Lower rescue or reduction before touching identity.";
  if (flags.some((flag) => flag.id === "burstTooHigh")) return "Lower echo or damage bonus first.";
  if (row.tier === "major") return "Use this as the first live-test target for the route.";
  return "Keep as an early identity hook; verify it is noticeable in wave 2.";
}

function createReportRecommendations(rows: readonly SkillSynergyBalanceRow[]): string[] {
  const flagged = rows.filter((row) => row.flags.length > 0);
  if (flagged.length > 0) {
    return flagged.slice(0, 5).map((row) => `${row.name}: ${row.recommendation}`);
  }

  const majorTargets = rows
    .filter((row) => row.tier === "major")
    .sort((a, b) => b.impactScore - a.impactScore)
    .slice(0, 3)
    .map((row) => row.name)
    .join(" / ");
  return [`No automatic outliers. First manual live-test targets: ${majorTargets}.`];
}

function createFlag(
  id: SkillSynergyBalanceFlagId,
  severity: SkillSynergyBalanceFlagSeverity,
  label: string,
  message: string,
): SkillSynergyBalanceFlag {
  return { id, severity, label, message };
}

function formatSeconds(ms: number): string {
  return `${round(ms / 1000, 2)}s`;
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
