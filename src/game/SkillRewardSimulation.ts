import { PlayerArtVariants, type PlayerArtVariantId } from "../assets/PlayerArt";
import {
  EmptySkillRewardOfferHistory,
  EmptySkillRewardStats,
  RandomSkillPool,
  applySkillStatReward,
  createInitialSkillBar,
  equipRandomSkill,
  getFirstEmptyRandomSkillSlot,
  getNextSkillRewardOfferHistory,
  getRandomSkillSlots,
  getSkillRewardMetadata,
  getSkillRewardOptions,
  replaceRandomSkill,
  upgradeSkillLevel,
  type SkillLevels,
  type SkillRewardCategory,
  type SkillRewardOfferHistory,
  type SkillRewardOption,
  type SkillRewardStats,
} from "../combat/SkillLoadout";
import { SkillConfigs, type SkillId, type SkillSlot } from "../config/GameConfig";
import type { EncounterRewardKind } from "./EncounterConfig";

export interface SkillRewardSimulationOptions {
  seedCount?: number;
  roundsPerSeed?: number;
}

export interface SkillRewardSimulationSkillRow {
  skillId: SkillId;
  label: string;
  category: SkillRewardCategory;
  categoryLabel: string;
  offeredCount: number;
  offerRate: number;
  pickedCount: number;
  pickRate: number;
}

export interface SkillRewardSimulationRoleRow {
  roleId: PlayerArtVariantId;
  label: string;
  offerCount: number;
  averageChoiceDiversity: number;
  lowHealthSafetyRate: number;
  defensePitySatisfiedRate: number | null;
  mobilityPitySatisfiedRate: number | null;
  categoryOfferRates: Record<SkillRewardCategory, number>;
  skillRows: SkillRewardSimulationSkillRow[];
  flags: string[];
  recommendation: string;
}

export interface SkillRewardSimulationReport {
  version: 1;
  generatedAtMs: number;
  seedCount: number;
  roundsPerSeed: number;
  roleRows: SkillRewardSimulationRoleRow[];
  recommendations: string[];
}

interface SimulatedRewardState {
  skillBar: SkillSlot[];
  skillLevels: SkillLevels;
  skillRewardStats: SkillRewardStats;
  offerHistory: SkillRewardOfferHistory;
}

interface RoleCounters {
  offerCount: number;
  totalChoiceDiversity: number;
  lowHealthOfferCount: number;
  lowHealthSafetyOfferCount: number;
  defensePityOfferCount: number;
  defensePitySatisfiedCount: number;
  mobilityPityOfferCount: number;
  mobilityPitySatisfiedCount: number;
  categoryOffers: Record<SkillRewardCategory, number>;
  skillOffers: Record<SkillId, number>;
  skillPicks: Record<SkillId, number>;
}

const DefaultSeedCount = 160;
const DefaultRoundsPerSeed = 6;
const RewardKindSequence: readonly EncounterRewardKind[] = ["attack", "defense", "mobility", "supply", "qi", "rare"];
const HealthRatioSequence: readonly number[] = [1, 0.72, 0.38, 0.86, 0.31, 0.58];
const SafetyCategories = new Set<SkillRewardCategory>(["defense", "mobility", "sustain"]);
const CategoryOrder: readonly SkillRewardCategory[] = [
  "attack",
  "defense",
  "mobility",
  "control",
  "sustain",
  "special",
  "stat",
];
const ExpectedRoleCategories: Record<PlayerArtVariantId, readonly SkillRewardCategory[]> = {
  default: ["attack", "special"],
  female: ["mobility", "attack"],
  monk: ["control", "defense"],
  nun: ["sustain", "defense"],
  tangmen: ["control", "mobility", "attack"],
  wudu: ["special", "sustain", "control"],
};

export function createSkillRewardSimulationReport(
  options: SkillRewardSimulationOptions = {},
  generatedAtMs: number = Date.now(),
): SkillRewardSimulationReport {
  const seedCount = Math.max(1, Math.floor(options.seedCount ?? DefaultSeedCount));
  const roundsPerSeed = Math.max(1, Math.floor(options.roundsPerSeed ?? DefaultRoundsPerSeed));
  const roleRows = PlayerArtVariants.map((variant) => createRoleSimulationRow(variant.id, seedCount, roundsPerSeed));

  return {
    version: 1,
    generatedAtMs,
    seedCount,
    roundsPerSeed,
    roleRows,
    recommendations: createReportRecommendations(roleRows),
  };
}

export function serializeSkillRewardSimulationReport(report: SkillRewardSimulationReport): string {
  return JSON.stringify(report, null, 2);
}

export function formatSkillRewardSimulationSummary(report: SkillRewardSimulationReport): string {
  return [
    `秘籍推荐模拟 | 种子 ${report.seedCount} | 每种子 ${report.roundsPerSeed} 轮`,
    ...report.roleRows.map((row) => {
      const topSkills = row.skillRows
        .slice(0, 4)
        .map((skill) => `${skill.label} ${formatPercent(skill.offerRate)}`)
        .join(" / ");
      return `${row.label}: 多样性 ${formatNumber(row.averageChoiceDiversity)} | 低血保命 ${formatPercent(
        row.lowHealthSafetyRate,
      )} | 防御保底 ${formatNullablePercent(row.defensePitySatisfiedRate)} | 身法保底 ${formatNullablePercent(
        row.mobilityPitySatisfiedRate,
      )} | ${topSkills} | ${row.flags.length === 0 ? "OK" : row.flags.join("/")}`;
    }),
    "建议:",
    ...report.recommendations.map((line) => `- ${line}`),
  ].join("\n");
}

function createRoleSimulationRow(
  roleId: PlayerArtVariantId,
  seedCount: number,
  roundsPerSeed: number,
): SkillRewardSimulationRoleRow {
  const variant = PlayerArtVariants.find((entry) => entry.id === roleId) ?? PlayerArtVariants[0];
  const counters = createRoleCounters();

  for (let seedIndex = 0; seedIndex < seedCount; seedIndex++) {
    let state = createInitialSimulationState();
    for (let round = 0; round < roundsPerSeed; round++) {
      const rewardKind = RewardKindSequence[(seedIndex + round) % RewardKindSequence.length];
      const healthRatio = HealthRatioSequence[(seedIndex * 3 + round) % HealthRatioSequence.length];
      const seed = seedIndex * 997 + round * 37 + roleId.length;
      const options = getSkillRewardOptions(
        {
          ...state,
          playerVariantId: roleId,
          healthRatio,
        },
        rewardKind,
        seed,
      );

      recordOffer(counters, options, state.offerHistory, healthRatio);
      const picked = chooseSimulationOption(options, state, seed);
      if (picked) {
        if (picked.kind !== "stat") counters.skillPicks[picked.skillId] += 1;
        state = applySimulationOption(state, picked, seed);
      }
      state = {
        ...state,
        offerHistory: getNextSkillRewardOfferHistory(state.offerHistory, options),
      };
    }
  }

  const skillRows = RandomSkillPool.map((skillId) => createSkillRow(skillId, counters)).sort(
    (a, b) => b.offerRate - a.offerRate || b.pickRate - a.pickRate,
  );
  const averageChoiceDiversity = round(counters.totalChoiceDiversity / Math.max(1, counters.offerCount), 2);
  const lowHealthSafetyRate = round(counters.lowHealthSafetyOfferCount / Math.max(1, counters.lowHealthOfferCount), 3);
  const defensePitySatisfiedRate =
    counters.defensePityOfferCount === 0
      ? null
      : round(counters.defensePitySatisfiedCount / counters.defensePityOfferCount, 3);
  const mobilityPitySatisfiedRate =
    counters.mobilityPityOfferCount === 0
      ? null
      : round(counters.mobilityPitySatisfiedCount / counters.mobilityPityOfferCount, 3);
  const categoryOfferRates = createCategoryOfferRates(counters);
  const flags = createRoleFlags(
    roleId,
    averageChoiceDiversity,
    lowHealthSafetyRate,
    defensePitySatisfiedRate,
    mobilityPitySatisfiedRate,
    categoryOfferRates,
  );

  return {
    roleId,
    label: variant.label,
    offerCount: counters.offerCount,
    averageChoiceDiversity,
    lowHealthSafetyRate,
    defensePitySatisfiedRate,
    mobilityPitySatisfiedRate,
    categoryOfferRates,
    skillRows,
    flags,
    recommendation: createRoleRecommendation(flags),
  };
}

function createInitialSimulationState(): SimulatedRewardState {
  return {
    skillBar: createInitialSkillBar(),
    skillLevels: {},
    skillRewardStats: { ...EmptySkillRewardStats },
    offerHistory: { ...EmptySkillRewardOfferHistory },
  };
}

function recordOffer(
  counters: RoleCounters,
  options: readonly SkillRewardOption[],
  history: SkillRewardOfferHistory,
  healthRatio: number,
) {
  counters.offerCount += 1;
  const categories = new Set<SkillRewardCategory>();
  for (const option of options) {
    categories.add(option.category);
    counters.categoryOffers[option.category] += 1;
    if (option.kind !== "stat") {
      counters.skillOffers[option.skillId] += 1;
    }
  }
  counters.totalChoiceDiversity += categories.size;

  if (healthRatio <= 0.42) {
    counters.lowHealthOfferCount += 1;
    if ([...categories].some((category) => SafetyCategories.has(category))) {
      counters.lowHealthSafetyOfferCount += 1;
    }
  }

  if (history.offersWithoutDefense >= 2) {
    counters.defensePityOfferCount += 1;
    if (categories.has("defense")) counters.defensePitySatisfiedCount += 1;
  }
  if (history.offersWithoutMobility >= 2) {
    counters.mobilityPityOfferCount += 1;
    if (categories.has("mobility")) counters.mobilityPitySatisfiedCount += 1;
  }
}

function chooseSimulationOption(
  options: readonly SkillRewardOption[],
  state: SimulatedRewardState,
  seed: number,
): SkillRewardOption | null {
  const emptySlot = getFirstEmptyRandomSkillSlot(state.skillBar);
  if (emptySlot !== null) {
    return options.find((option) => option.kind === "newSkill") ?? options[0] ?? null;
  }
  return (
    options.find((option) => option.kind === "upgradeSkill") ??
    options.find((option) => option.kind === "stat") ??
    options[positiveModulo(seed, options.length)] ??
    null
  );
}

function applySimulationOption(
  state: SimulatedRewardState,
  option: SkillRewardOption,
  seed: number,
): SimulatedRewardState {
  if (option.kind === "newSkill") {
    const equipped = equipRandomSkill(state.skillBar, option.skillId);
    if (equipped) {
      return {
        ...state,
        skillBar: equipped,
      };
    }
    const randomSlots = getRandomSkillSlots(state.skillBar);
    const replacement = randomSlots[positiveModulo(seed, randomSlots.length)];
    return {
      ...state,
      skillBar: replacement ? replaceRandomSkill(state.skillBar, replacement.slot, option.skillId) : state.skillBar,
    };
  }

  if (option.kind === "upgradeSkill") {
    return {
      ...state,
      skillLevels: upgradeSkillLevel(state.skillLevels, option.skillId),
    };
  }

  return {
    ...state,
    skillRewardStats: applySkillStatReward(state.skillRewardStats, option.statId),
  };
}

function createSkillRow(skillId: SkillId, counters: RoleCounters): SkillRewardSimulationSkillRow {
  const metadata = getSkillRewardMetadata(skillId);
  return {
    skillId,
    label: SkillConfigs[skillId].label,
    category: metadata.category,
    categoryLabel: metadata.categoryLabel,
    offeredCount: counters.skillOffers[skillId],
    offerRate: round(counters.skillOffers[skillId] / Math.max(1, counters.offerCount), 3),
    pickedCount: counters.skillPicks[skillId],
    pickRate: round(counters.skillPicks[skillId] / Math.max(1, counters.offerCount), 3),
  };
}

function createRoleCounters(): RoleCounters {
  return {
    offerCount: 0,
    totalChoiceDiversity: 0,
    lowHealthOfferCount: 0,
    lowHealthSafetyOfferCount: 0,
    defensePityOfferCount: 0,
    defensePitySatisfiedCount: 0,
    mobilityPityOfferCount: 0,
    mobilityPitySatisfiedCount: 0,
    categoryOffers: Object.fromEntries(CategoryOrder.map((category) => [category, 0])) as Record<
      SkillRewardCategory,
      number
    >,
    skillOffers: Object.fromEntries(RandomSkillPool.map((skillId) => [skillId, 0])) as Record<SkillId, number>,
    skillPicks: Object.fromEntries(RandomSkillPool.map((skillId) => [skillId, 0])) as Record<SkillId, number>,
  };
}

function createCategoryOfferRates(counters: RoleCounters): Record<SkillRewardCategory, number> {
  return Object.fromEntries(
    CategoryOrder.map((category) => [
      category,
      round(counters.categoryOffers[category] / Math.max(1, counters.offerCount), 3),
    ]),
  ) as Record<SkillRewardCategory, number>;
}

function createRoleFlags(
  roleId: PlayerArtVariantId,
  averageChoiceDiversity: number,
  lowHealthSafetyRate: number,
  defensePitySatisfiedRate: number | null,
  mobilityPitySatisfiedRate: number | null,
  categoryOfferRates: Record<SkillRewardCategory, number>,
): string[] {
  const flags: string[] = [];
  if (averageChoiceDiversity < 2) flags.push("choice-diversity-low");
  if (lowHealthSafetyRate < 0.72) flags.push("low-health-safety-low");
  if (defensePitySatisfiedRate !== null && defensePitySatisfiedRate < 0.95) flags.push("defense-pity-miss");
  if (mobilityPitySatisfiedRate !== null && mobilityPitySatisfiedRate < 0.95) flags.push("mobility-pity-miss");

  const expectedCategories = ExpectedRoleCategories[roleId];
  const expectedRate = expectedCategories.reduce((sum, category) => sum + categoryOfferRates[category], 0);
  if (expectedRate < 0.62) flags.push("role-bias-weak");
  return flags;
}

function createRoleRecommendation(flags: readonly string[]): string {
  if (flags.includes("defense-pity-miss") || flags.includes("mobility-pity-miss")) return "先修保底规则。";
  if (flags.includes("choice-diversity-low")) return "提高三选一类别分散度。";
  if (flags.includes("low-health-safety-low")) return "低血时继续提高续航、防御、身法权重。";
  if (flags.includes("role-bias-weak")) return "角色推荐倾向不够明显，调高专属路线权重。";
  return "推荐分布健康，可进入数值基准。";
}

function createReportRecommendations(roleRows: readonly SkillRewardSimulationRoleRow[]): string[] {
  const flagged = roleRows.filter((row) => row.flags.length > 0);
  if (flagged.length === 0) return ["三选一分布没有明显系统性异常，下一步看固定技能数值基准。"];
  return flagged.slice(0, 4).map((row) => `${row.label}: ${row.recommendation}`);
}

function positiveModulo(value: number, divisor: number): number {
  if (divisor <= 0) return 0;
  return ((value % divisor) + divisor) % divisor;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatNullablePercent(value: number | null): string {
  return value === null ? "--" : formatPercent(value);
}

function formatNumber(value: number): string {
  return String(round(value, 2));
}
