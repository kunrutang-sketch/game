import type { MartialInsightConfig, MartialInsightId } from "../combat/MartialInsights";
import { MartialInsightList } from "../combat/MartialInsights";
import { PlayerConfig, type WeaponKind } from "../config/GameConfig";
import { EncounterRewardLabels, type EncounterRewardKind } from "../game/EncounterConfig";
import type { RelicId } from "./Relics";

export type SectId = "wanderingSword" | "ironTemple" | "cloudStep" | "tangMechanism" | "fiveVenom" | "lotusHealer";
export type BuildTag = EncounterRewardKind;

export interface SectMinorStats {
  damageBonus: number;
  qiRegenBonus: number;
  moveSpeedBonus: number;
  maxPoiseBonus: number;
}

export interface SectBuildConfig {
  readonly id: SectId;
  readonly label: string;
  readonly description: string;
  readonly combatRole: string;
  readonly startingWeaponId: WeaponKind;
  readonly insightWeightTags: readonly BuildTag[];
  readonly startingRelicHints: readonly RelicId[];
  readonly minorStats: Readonly<Partial<SectMinorStats>>;
}

export interface SectBuildRuntimeState {
  sectId?: SectId;
  weapon: WeaponKind;
  poise: number;
  maxPoise: number;
  sectDamageBonus?: number;
  sectQiRegenBonus?: number;
  sectMoveSpeedBonus?: number;
  sectMaxPoiseBonus?: number;
}

export interface AppliedSectBuildState extends SectBuildRuntimeState {
  sectId: SectId;
  sectDamageBonus: number;
  sectQiRegenBonus: number;
  sectMoveSpeedBonus: number;
  sectMaxPoiseBonus: number;
}

export interface SectInsightMatchPreview {
  routeMatched: boolean;
  sectMatched: boolean;
  labels: string[];
}

export interface SectRouteMatchPreview {
  sectMatched: boolean;
  badgeLabel: string;
  detailLabel: string;
}

export const DefaultSectId: SectId = "wanderingSword";
export const SectBuildStorageKey = "ink-wuxia-sect-build-v1";

export const EmptySectMinorStats: SectMinorStats = {
  damageBonus: 0,
  qiRegenBonus: 0,
  moveSpeedBonus: 0,
  maxPoiseBonus: 0,
};

export const SectBuildConfigs = {
  wanderingSword: {
    id: "wanderingSword",
    label: "\u6e38\u4fa0\u5251\u8def",
    description:
      "\u5747\u8861\u3001\u6613\u4e0a\u624b\uff0c\u9760\u7a81\u8fdb\u7834\u52bf\u548c\u5251\u6c14\u6e05\u573a\u6210\u578b\u3002",
    combatRole: "\u5747\u8861\u6e05\u573a",
    startingWeaponId: "sword",
    insightWeightTags: ["attack", "mobility", "rare"],
    startingRelicHints: ["brokenSwordTassel", "windBoots"],
    minorStats: {
      damageBonus: 0.04,
      moveSpeedBonus: 0.02,
    },
  },
  ironTemple: {
    id: "ironTemple",
    label: "\u94c1\u5bfa\u5200\u8def",
    description:
      "\u6162\u3001\u7a33\u3001\u6297\u538b\uff0c\u9760\u9738\u4f53\u3001\u805a\u63a7\u548c\u91cd\u5200\u6253\u7cbe\u82f1\u3002",
    combatRole: "\u9738\u4f53\u6297\u538b",
    startingWeaponId: "saber",
    insightWeightTags: ["defense", "attack", "supply"],
    startingRelicHints: ["oldMedicineGourd", "tideLantern"],
    minorStats: {
      maxPoiseBonus: 0.08,
    },
  },
  cloudStep: {
    id: "cloudStep",
    label: "\u4e91\u6b65\u67aa\u8def",
    description:
      "\u8f7b\u3001\u7075\u3001\u6280\u80fd\u9891\u7e41\uff0c\u9760\u7a7f\u523a\u548c\u8d70\u4f4d\u62c9\u5f00\u7a7a\u6863\u3002",
    combatRole: "\u673a\u52a8\u7a7f\u523a",
    startingWeaponId: "spear",
    insightWeightTags: ["qi", "mobility", "rare"],
    startingRelicHints: ["namelessManual", "windBoots"],
    minorStats: {
      qiRegenBonus: 0.08,
      moveSpeedBonus: 0.03,
    },
  },
  tangMechanism: {
    id: "tangMechanism",
    label: "\u5510\u95e8\u6697\u5668",
    description:
      "\u8fdc\u7a0b\u3001\u9677\u9631\u3001\u63a7\u573a\uff0c\u9760\u8ddd\u79bb\u548c\u673a\u5173\u538b\u4f4e\u654c\u7fa4\u8840\u7ebf\u3002",
    combatRole: "\u8fdc\u7a0b\u63a7\u573a",
    startingWeaponId: "crossbow",
    insightWeightTags: ["attack", "mobility", "rare"],
    startingRelicHints: ["namelessManual", "windBoots"],
    minorStats: {
      damageBonus: 0.03,
      moveSpeedBonus: 0.02,
    },
  },
  fiveVenom: {
    id: "fiveVenom",
    label: "\u4e94\u6bd2\u86ca\u672f",
    description:
      "\u5f02\u5e38\u3001\u6301\u7eed\u3001\u5438\u8840\uff0c\u9760\u86ca\u6bd2\u53e0\u538b\u548c\u5f15\u7206\u6eda\u8d77\u6765\u3002",
    combatRole: "\u5f02\u5e38\u7eed\u822a",
    startingWeaponId: "bell",
    insightWeightTags: ["rare", "supply", "attack"],
    startingRelicHints: ["tideLantern", "oldMedicineGourd"],
    minorStats: {
      damageBonus: 0.02,
      qiRegenBonus: 0.05,
    },
  },
  lotusHealer: {
    id: "lotusHealer",
    label: "\u6148\u822a\u533b\u5b97",
    description:
      "\u6cbb\u7597\u3001\u5c01\u8109\u3001\u7ed3\u754c\uff0c\u9760\u957f\u6218\u5bb9\u9519\u548c\u9632\u7ebf\u6162\u6162\u53d6\u80dc\u3002",
    combatRole: "\u7eed\u822a\u5b88\u52bf",
    startingWeaponId: "whisk",
    insightWeightTags: ["supply", "defense", "qi"],
    startingRelicHints: ["oldMedicineGourd", "tideLantern"],
    minorStats: {
      qiRegenBonus: 0.06,
      maxPoiseBonus: 0.04,
    },
  },
} as const satisfies Record<SectId, SectBuildConfig>;

export const SectBuildList: readonly SectBuildConfig[] = Object.values(SectBuildConfigs);

export function isSectId(value: unknown): value is SectId {
  return typeof value === "string" && value in SectBuildConfigs;
}

export function parseSectId(raw: string | null | undefined): SectId {
  return isSectId(raw) ? raw : DefaultSectId;
}

export function getSectBuildConfig(id: SectId): SectBuildConfig {
  return SectBuildConfigs[id];
}

export function getSectBuildStats(id: SectId): SectMinorStats {
  return {
    ...EmptySectMinorStats,
    ...SectBuildConfigs[id].minorStats,
  };
}

export function getSectInsightWeightTags(id: SectId): BuildTag[] {
  return [...SectBuildConfigs[id].insightWeightTags];
}

export function getSectStartingRelicHints(id: SectId): RelicId[] {
  return [...SectBuildConfigs[id].startingRelicHints];
}

export function formatSectStatLine(id: SectId): string {
  const stats = getSectBuildStats(id);
  const parts: string[] = [];

  if (stats.damageBonus) parts.push(`\u4f24\u5bb3 +${Math.round(stats.damageBonus * 100)}%`);
  if (stats.qiRegenBonus) parts.push(`\u56de\u6c14 +${Math.round(stats.qiRegenBonus * 100)}%`);
  if (stats.moveSpeedBonus) parts.push(`\u8eab\u6cd5 +${Math.round(stats.moveSpeedBonus * 100)}%`);
  if (stats.maxPoiseBonus) parts.push(`\u67b6\u52bf +${Math.round(stats.maxPoiseBonus * 100)}%`);

  return parts.length > 0 ? parts.join(" / ") : "\u65e0\u989d\u5916\u6570\u503c";
}

export function formatSectInsightFocusLine(id: SectId): string {
  return getSectInsightWeightTags(id)
    .map((tag) => EncounterRewardLabels[tag])
    .join(" / ");
}

export function getSectInsightMatchPreview(
  id: SectId,
  insight: Pick<MartialInsightConfig, "rewardKinds">,
  routeRewardKind: EncounterRewardKind,
): SectInsightMatchPreview {
  const sectTags = new Set(getSectInsightWeightTags(id));
  const routeMatched = insight.rewardKinds.includes(routeRewardKind);
  const sectMatched = insight.rewardKinds.some((kind) => sectTags.has(kind));
  const labels: string[] = [];

  if (sectMatched) labels.push("\u95e8\u6d3e\u5951\u5408");
  if (routeMatched) labels.push("\u8def\u7ebf\u5951\u5408");

  return {
    routeMatched,
    sectMatched,
    labels,
  };
}

export function getSectRouteMatchPreview(id: SectId, routeRewardKind: EncounterRewardKind): SectRouteMatchPreview {
  const rewardLabel = EncounterRewardLabels[routeRewardKind];
  const sectMatched = getSectInsightWeightTags(id).includes(routeRewardKind);

  return {
    sectMatched,
    badgeLabel: sectMatched ? "\u95e8\u6d3e\u5951\u5408" : "\u62d3\u5c55\u6784\u7b51",
    detailLabel: sectMatched
      ? `\u987a\u52bf\u5f3a\u5316\uff1a${rewardLabel}`
      : `\u8865\u8db3\u65b9\u5411\uff1a${rewardLabel}`,
  };
}

export function applySectBuildState<T extends SectBuildRuntimeState>(
  state: T,
  sectId: SectId,
  baseMaxPoise: number = PlayerConfig.maxPoise,
): T & AppliedSectBuildState {
  const config = SectBuildConfigs[sectId];
  const stats = getSectBuildStats(sectId);
  const poiseRatio = state.maxPoise > 0 ? state.poise / state.maxPoise : 1;
  const maxPoise = Math.round(baseMaxPoise * (1 + stats.maxPoiseBonus));
  const poise = Math.min(maxPoise, Math.max(state.poise, maxPoise * poiseRatio));

  return {
    ...state,
    sectId,
    weapon: config.startingWeaponId,
    sectDamageBonus: stats.damageBonus,
    sectQiRegenBonus: stats.qiRegenBonus,
    sectMoveSpeedBonus: stats.moveSpeedBonus,
    sectMaxPoiseBonus: stats.maxPoiseBonus,
    maxPoise,
    poise,
  };
}

export function getSectMartialInsightOptions(
  sectId: SectId,
  ownedInsightIds: readonly MartialInsightId[],
  routeRewardKind: EncounterRewardKind,
  seed = 0,
  count = 3,
): MartialInsightConfig[] {
  const owned = new Set(ownedInsightIds);
  const available = rotateInsights(
    MartialInsightList.filter((insight) => !owned.has(insight.id)),
    seed,
  );
  const scored = available.map((insight, index) => ({
    insight,
    index,
    score: getSectInsightScore(sectId, insight, routeRewardKind),
  }));

  return scored
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, normalizeCount(count))
    .map(({ insight }) => insight);
}

export function getSectInsightScore(
  sectId: SectId,
  insight: Pick<MartialInsightConfig, "rewardKinds">,
  routeRewardKind: EncounterRewardKind,
): number {
  const tagWeights = getSectInsightTagWeights(sectId);
  const routeScore = insight.rewardKinds.includes(routeRewardKind) ? 6 : 0;
  const sectScore = insight.rewardKinds.reduce((score, tag) => {
    if (tag === "rare" && routeRewardKind !== "rare") return score;
    return score + (tagWeights.get(tag) ?? 0);
  }, 0);

  return routeScore + sectScore;
}

function getSectInsightTagWeights(sectId: SectId): Map<BuildTag, number> {
  const tags = SectBuildConfigs[sectId].insightWeightTags;
  return new Map(tags.map((tag, index) => [tag, tags.length - index]));
}

function rotateInsights(insights: readonly MartialInsightConfig[], seed: number): MartialInsightConfig[] {
  if (insights.length <= 1) return [...insights];
  const offset = positiveModulo(seed, insights.length);
  return [...insights.slice(offset), ...insights.slice(0, offset)];
}

function normalizeCount(count: number): number {
  if (!Number.isFinite(count)) return 3;
  return Math.max(0, Math.floor(count));
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}
