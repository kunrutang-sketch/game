import { ItemConfigs, type ItemId } from "../config/GameConfig";
import type { PlayerArtVariantId } from "../assets/PlayerArt";
import type { EncounterRewardKind, EncounterRisk } from "./EncounterConfig";
import { getSkillStatRewardOption, type SkillStatRewardId } from "../combat/SkillLoadout";
import type { MapMutationId } from "./WorldOpportunities";
import {
  RunTreasureConfigs,
  RunTreasureList,
  getRunTreasureRecommendation,
  getRunTreasureRarityPresentation,
  getRunTreasureRarityLabel,
  getRunTreasureRewardKinds,
  scoreRunTreasureReward,
  type RunTreasureDropTier,
  type RunTreasureId,
  type RunTreasurePerformanceGrade,
} from "../progression/RunTreasures";

export type RunEventRewardKind = "chest" | "event";

export type RunEventRewardEffect =
  | { kind: "healPercent"; ratio: number }
  | { kind: "restoreQiPercent"; ratio: number }
  | { kind: "item"; itemId: ItemId; count: number }
  | { kind: "stat"; statId: SkillStatRewardId }
  | { kind: "treasure"; treasureId: RunTreasureId }
  | { kind: "upgradeRandomSkill" };

export interface RunEventRewardOption {
  id: string;
  kind: RunEventRewardKind;
  label: string;
  description: string;
  riskLabel: string;
  rewardLabel: string;
  sourceLabel?: string;
  displaySourceLabel?: string;
  payoffLabel?: string;
  recommendation?: string;
  rewardKinds: readonly EncounterRewardKind[];
  effect: RunEventRewardEffect;
}

export interface HighRiskSpoilsEchoInput {
  routeLabel?: string;
  optionLabel: string;
  payoffLabel?: string;
  appliedLabel?: string;
  nightlordRewriteLabel?: string;
}

export interface HighRiskSpoilsEchoLabels {
  routeLabel: string;
  insightLabel: string;
  nightlordLabel: string;
  settlementLabel: string;
}

export interface RunEventRewardInput {
  rewardKind: EncounterRewardKind;
  seed: number;
  healthRatio?: number;
  hasUpgradeableRandomSkill?: boolean;
  routeRisk?: EncounterRisk;
  routeLabel?: string;
  combatFormationLabel?: string;
  tideEdgeRiskLevel?: 2 | 3;
  mapMutationId?: MapMutationId;
  runTreasureIds?: readonly RunTreasureId[];
  playerVariantId?: PlayerArtVariantId;
  treasureDropTier?: RunTreasureDropTier;
  performanceGrade?: RunTreasurePerformanceGrade;
  routeDepth?: number;
}

const LowHealthRatio = 0.42;
export const HighRiskRewardSourceLabel = "\u9ad8\u9669\u6536\u76ca";
export const TideEdgeRewardSourceLabel = "\u96fe\u8fb9\u8d2a\u70b9";
export const MapMutationRewardSourceLabel = "\u5730\u56fe\u5f02\u53d8";
export const HighRiskWinPayoffLabel = "\u8d4c\u8d62\u6536\u76ca";
export const RareInsightBiasPayoffLabel = "\u7a00\u6709\u504f\u7f6e\u5df2\u5151\u73b0";
export const NightlordSealRewritePayoffLabel = "\u591c\u5c01\u6539\u5199\u6536\u76ca";
const DefaultHighRiskRouteLabel = "\u9ad8\u9669\u8def\u7ebf";

const BaseRunEventRewardPool: readonly RunEventRewardOption[] = [
  {
    id: "dangerSpoils",
    kind: "chest",
    label: "\u9669\u80dc\u79d8\u5323",
    description: "\u8d4c\u8d62\u9ad8\u9669\uff0c\u7a00\u6709\u987f\u609f\u66f4\u6613\u51fa\u73b0",
    riskLabel: "\u9669",
    rewardLabel: "\u7a00",
    sourceLabel: HighRiskRewardSourceLabel,
    payoffLabel: RareInsightBiasPayoffLabel,
    rewardKinds: ["rare", "attack"],
    effect: { kind: "item", itemId: "attackScroll", count: 1 },
  },
  {
    id: "nightSealCrack",
    kind: "event",
    label: "\u591c\u5c01\u88c2\u7eb9",
    description: "\u6218\u679c\u6539\u5199\u591c\u4e3b\u5c01\u5370\uff0c\u5347\u7ea7\u4e00\u672c\u79d8\u7c4d",
    riskLabel: "\u591c",
    rewardLabel: "\u6539",
    sourceLabel: HighRiskRewardSourceLabel,
    payoffLabel: NightlordSealRewritePayoffLabel,
    rewardKinds: ["rare", "qi"],
    effect: { kind: "upgradeRandomSkill" },
  },
  {
    id: "forbiddenManualPage",
    kind: "event",
    label: "\u7981\u5377\u6b8b\u9875",
    description: "\u628a\u9669\u5c40\u4f59\u52bf\u5316\u6210\u5168\u5c40\u653b\u52bf",
    riskLabel: "\u609f",
    rewardLabel: "\u4f24",
    sourceLabel: HighRiskRewardSourceLabel,
    payoffLabel: HighRiskWinPayoffLabel,
    rewardKinds: ["rare", "attack"],
    effect: { kind: "stat", statId: "damage" },
  },
  {
    id: "tideEdgeSwordCache",
    kind: "event",
    label: "\u96fe\u5916\u5251\u5f71",
    description:
      "\u8d81\u591c\u6f6e\u5408\u56f4\u524d\u593a\u4e0b\u5251\u5f71\uff0c\u5168\u5c40\u653b\u52bf\u63d0\u5347",
    riskLabel: "\u96fe",
    rewardLabel: "\u653b",
    sourceLabel: TideEdgeRewardSourceLabel,
    rewardKinds: ["rare", "attack", "mobility"],
    effect: { kind: "stat", statId: "damage" },
  },
  {
    id: "tideEdgeManual",
    kind: "event",
    label: "\u6b8b\u706f\u79d8\u6284",
    description: "\u5728\u96fe\u7ebf\u524d\u62a2\u8bfb\u79d8\u6284\uff0c\u5347\u7ea7\u4e00\u672c\u79d8\u7c4d",
    riskLabel: "\u96fe",
    rewardLabel: "\u5347",
    sourceLabel: TideEdgeRewardSourceLabel,
    rewardKinds: ["rare", "qi"],
    effect: { kind: "upgradeRandomSkill" },
  },
  {
    id: "mutationSecretCache",
    kind: "event",
    label: "\u5f02\u53d8\u79d8\u85cf",
    description:
      "\u8fd9\u6761\u8def\u88ab\u6c5f\u6e56\u5f02\u8c61\u6539\u5199\uff0c\u5956\u52b1\u66f4\u504f\u7a00\u6709",
    riskLabel: "\u5f02",
    rewardLabel: "\u5947",
    sourceLabel: MapMutationRewardSourceLabel,
    rewardKinds: ["rare", "attack", "qi", "mobility"],
    effect: { kind: "upgradeRandomSkill" },
  },
  {
    id: "templeChest",
    kind: "chest",
    label: "\u53e4\u5bfa\u5b9d\u7bb1",
    description: "\u5f00\u7bb1\u83b7\u5f97\u4e00\u4efd\u8865\u7ed9",
    riskLabel: "\u7a33",
    rewardLabel: "\u836f",
    rewardKinds: ["supply", "defense"],
    effect: { kind: "item", itemId: "healthPotion", count: 1 },
  },
  {
    id: "weaponCache",
    kind: "chest",
    label: "\u5175\u5668\u5323",
    description: "\u83b7\u5f97\u4e00\u679a\u653b\u52bf\u7b26",
    riskLabel: "\u7a33",
    rewardLabel: "\u653b",
    rewardKinds: ["attack", "rare"],
    effect: { kind: "item", itemId: "attackScroll", count: 1 },
  },
  {
    id: "poisonDartCase",
    kind: "chest",
    label: "淬毒镖匣",
    description: "补入一组可点杀打断的战术暗器",
    riskLabel: "控",
    rewardLabel: "镖",
    rewardKinds: ["attack", "mobility"],
    effect: { kind: "item", itemId: "poisonDart", count: 1 },
  },
  {
    id: "thunderPelletCache",
    kind: "chest",
    label: "雷火药囊",
    description: "获得一枚范围爆发道具，适合清杂破势",
    riskLabel: "爆",
    rewardLabel: "雷",
    rewardKinds: ["attack", "rare"],
    effect: { kind: "item", itemId: "thunderPellet", count: 1 },
  },
  {
    id: "windSatchel",
    kind: "chest",
    label: "\u8e0f\u98ce\u884c\u56ca",
    description: "\u83b7\u5f97\u4e00\u679a\u8eab\u6cd5\u7b26",
    riskLabel: "\u7a33",
    rewardLabel: "\u8eab",
    rewardKinds: ["mobility", "supply"],
    effect: { kind: "item", itemId: "speedScroll", count: 1 },
  },
  {
    id: "smokeBombPouch",
    kind: "chest",
    label: "烟遁行囊",
    description: "获得一枚烟遁弹，低血量或被围时可强行脱身",
    riskLabel: "身",
    rewardLabel: "烟",
    rewardKinds: ["mobility", "defense", "supply"],
    effect: { kind: "item", itemId: "smokeBomb", count: 1 },
  },
  {
    id: "caltropSatchel",
    kind: "event",
    label: "铁蒺藜袋",
    description: "获得一份近身控场道具，克制围攻和精英压身",
    riskLabel: "守",
    rewardLabel: "刺",
    rewardKinds: ["defense", "attack"],
    effect: { kind: "item", itemId: "caltrops", count: 1 },
  },
  {
    id: "ironPage",
    kind: "event",
    label: "\u94c1\u8863\u6b8b\u7bc7",
    description: "\u9886\u609f\u540e\u6c14\u8840\u4e0a\u9650\u63d0\u5347",
    riskLabel: "\u609f",
    rewardLabel: "\u8840",
    rewardKinds: ["defense", "rare"],
    effect: { kind: "stat", statId: "maxHealth" },
  },
  {
    id: "quietBreath",
    kind: "event",
    label: "\u9759\u5ba4\u8c03\u606f",
    description: "\u8c03\u606f\u540e\u56de\u590d\u5185\u529b",
    riskLabel: "\u606f",
    rewardLabel: "\u6c14",
    rewardKinds: ["qi", "supply"],
    effect: { kind: "restoreQiPercent", ratio: 0.45 },
  },
  {
    id: "wanderingDoctor",
    kind: "event",
    label: "\u6e38\u533b\u7559\u65b9",
    description: "\u7acb\u5373\u56de\u590d\u4e00\u6bb5\u6c14\u8840",
    riskLabel: "\u6069",
    rewardLabel: "\u751f",
    rewardKinds: ["supply", "defense"],
    effect: { kind: "healPercent", ratio: 0.28 },
  },
  {
    id: "brokenShrine",
    kind: "event",
    label: "\u7834\u5e99\u8bd5\u62db",
    description: "\u5c06\u5df2\u6709\u968f\u673a\u79d8\u7c4d\u5347\u7ea7",
    riskLabel: "\u8bd5",
    rewardLabel: "\u5347",
    rewardKinds: ["attack", "rare"],
    effect: { kind: "upgradeRandomSkill" },
  },
  {
    id: "swiftMark",
    kind: "event",
    label: "\u98ce\u8def\u6807\u8bb0",
    description: "\u8eab\u6cd5\u5c0f\u5e45\u6210\u957f",
    riskLabel: "\u884c",
    rewardLabel: "\u901f",
    rewardKinds: ["mobility", "rare"],
    effect: { kind: "stat", statId: "speed" },
  },
];

const TreasureRunEventRewardPool: readonly RunEventRewardOption[] = RunTreasureList.map((treasureId) => {
  const config = RunTreasureConfigs[treasureId];
  return {
    id: `treasure-${treasureId}`,
    kind: config.rarity === "common" || config.rarity === "rare" ? "chest" : "event",
    label: config.label,
    description: config.description,
    riskLabel: getRunTreasureRarityPresentation(treasureId).label || getRunTreasureRarityLabel(treasureId),
    rewardLabel: "宝",
    rewardKinds: getRunTreasureRewardKinds(treasureId),
    effect: { kind: "treasure", treasureId },
  };
});

const RunEventRewardPool: readonly RunEventRewardOption[] = [...BaseRunEventRewardPool, ...TreasureRunEventRewardPool];

export function getRunEventRewardOptions(input: RunEventRewardInput, count = 3): RunEventRewardOption[] {
  const candidates = RunEventRewardPool.filter((option) => {
    if (option.sourceLabel === HighRiskRewardSourceLabel && !isHighRiskWin(input)) return false;
    if (option.sourceLabel === TideEdgeRewardSourceLabel && !isTideEdgeWin(input)) return false;
    if (option.sourceLabel === MapMutationRewardSourceLabel && !input.mapMutationId) return false;
    if (option.effect.kind === "treasure" && input.runTreasureIds?.includes(option.effect.treasureId)) return false;
    return input.hasUpgradeableRandomSkill === false ? option.effect.kind !== "upgradeRandomSkill" : true;
  })
    .map((option) => ({
      option,
      score: getRunEventRewardScore(option, input),
      jitter: getSeededJitter(option.id, input.seed),
    }))
    .sort((a, b) => b.score - a.score || b.jitter - a.jitter || a.option.id.localeCompare(b.option.id));

  const selected: RunEventRewardOption[] = [];
  const matchingChest = candidates.find(
    (entry) => entry.option.kind === "chest" && matchesRewardKind(entry.option, input),
  );
  if (matchingChest) selected.push(matchingChest.option);

  const matchingEvent = candidates.find(
    (entry) =>
      entry.option.kind === "event" && matchesRewardKind(entry.option, input) && !selected.includes(entry.option),
  );
  if (matchingEvent && selected.length < count) selected.push(matchingEvent.option);

  for (const entry of candidates) {
    if (selected.length >= count) break;
    if (!selected.includes(entry.option)) selected.push(entry.option);
  }

  const selectedWithHighRiskCoverage = ensureHighRiskRewardCoverage(selected.slice(0, count), candidates, input, count);
  const selectedWithTreasureCoverage = ensureTreasureRewardCoverage(
    selectedWithHighRiskCoverage,
    candidates,
    input,
    count,
  );

  return addRewardRecommendations(
    ensureLowHealthRewardCoverage(selectedWithTreasureCoverage, candidates, input, count),
    input,
  );
}

export function createHighRiskSpoilsEchoLabels(input: HighRiskSpoilsEchoInput): HighRiskSpoilsEchoLabels {
  const routeLabel = input.routeLabel?.trim() || DefaultHighRiskRouteLabel;
  const optionLabel = input.optionLabel.trim();
  const payoffLabel = input.payoffLabel?.trim() || optionLabel;
  const appliedLabel = input.appliedLabel?.trim() ?? "";
  const nightlordRewriteLabel = input.nightlordRewriteLabel?.trim() ?? "";
  const applied = appliedLabel.length > 0 && appliedLabel !== optionLabel ? ` -> ${appliedLabel}` : "";
  const isNightlordSealRewrite = payoffLabel === NightlordSealRewritePayoffLabel;
  const rewriteSuffix = isNightlordSealRewrite && nightlordRewriteLabel ? ` \u00b7 ${nightlordRewriteLabel}` : "";
  const insightLabel = `\u9ad8\u9669\u6218\u5229\u751f\u6548\uff1a${payoffLabel}${rewriteSuffix}`;
  const nightlordLabel = isNightlordSealRewrite
    ? `\u591c\u5c01\u5df2\u88ab${routeLabel}\u6218\u679c\u6539\u5199\uff1a${nightlordRewriteLabel || payoffLabel}`
    : `\u591c\u5c01\u56de\u54cd\uff1a${routeLabel}\u6218\u5229\u300c${payoffLabel}\u300d`;

  return {
    routeLabel,
    insightLabel,
    nightlordLabel,
    settlementLabel: `${routeLabel}\u8d4c\u7ea6\u5df2\u5151\u73b0 -> \u9009\u62e9${optionLabel}${applied} -> \u987f\u609f\u56de\u54cd\uff1a${payoffLabel} -> ${nightlordLabel}`,
  };
}

export function formatRunEventRewardEffect(effect: RunEventRewardEffect): string {
  switch (effect.kind) {
    case "healPercent":
      return `气血 +${Math.round(effect.ratio * 100)}%`;
    case "restoreQiPercent":
      return `内力 +${Math.round(effect.ratio * 100)}%`;
    case "item":
      return `${ItemConfigs[effect.itemId]?.label ?? effect.itemId} x${effect.count}`;
    case "stat":
      return `属性 ${getSkillStatRewardOption(effect.statId).label}`;
    case "treasure":
      return `宝物: ${RunTreasureConfigs[effect.treasureId].shortLabel}`;
    case "upgradeRandomSkill":
      return "秘籍升级";
  }
}

function getRunEventRewardScore(option: RunEventRewardOption, input: RunEventRewardInput): number {
  let score = option.effect.kind === "treasure" ? 68 : 100;
  if (matchesRewardKind(option, input)) score += 42;
  if (option.kind === "chest" && input.rewardKind === "supply") score += 18;
  if (option.kind === "event" && input.rewardKind === "rare") score += 18;
  if (option.effect.kind === "treasure") {
    score += scoreRunTreasureReward(option.effect.treasureId, {
      rewardKind: input.rewardKind,
      seed: input.seed,
      ownedTreasureIds: input.runTreasureIds,
      healthRatio: input.healthRatio,
      playerVariantId: input.playerVariantId,
      dropTier: input.treasureDropTier,
      performanceGrade: input.performanceGrade,
    });
    if ((input.routeDepth ?? 0) >= 1) score += 8;
    if ((input.runTreasureIds?.length ?? 0) < Math.min(2, Math.max(1, input.routeDepth ?? 0))) score += 16;
  }

  if (isHighRiskWin(input)) {
    if (option.sourceLabel === HighRiskRewardSourceLabel) score += 74;
    if (option.rewardKinds.includes("rare")) score += 18;
    if (option.effect.kind === "upgradeRandomSkill") score += 10;
    if (option.effect.kind === "stat" && option.effect.statId === "damage") score += 8;
    if (option.effect.kind === "treasure") score += 10;
  }

  if (isTideEdgeWin(input)) {
    if (option.sourceLabel === TideEdgeRewardSourceLabel) score += 72 + (input.tideEdgeRiskLevel === 3 ? 14 : 0);
    if (option.rewardKinds.includes("rare")) score += 12;
  }

  if (input.mapMutationId) {
    if (option.sourceLabel === MapMutationRewardSourceLabel) score += 70;
    if (option.effect.kind === "upgradeRandomSkill") score += 10;
    if (option.effect.kind === "treasure") score += 8;
  }

  if ((input.healthRatio ?? 1) <= LowHealthRatio) {
    if (option.effect.kind === "healPercent") score += 52;
    if (option.effect.kind === "item" && option.effect.itemId === "healthPotion") score += 42;
    if (
      option.effect.kind === "item" &&
      (option.effect.itemId === "smokeBomb" || option.effect.itemId === "shieldScroll")
    ) {
      score += 30;
    }
    if (option.effect.kind === "stat" && option.effect.statId === "maxHealth") score += 22;
    if (option.effect.kind === "treasure" && option.rewardKinds.includes("defense")) score += 12;
    if (option.effect.kind === "treasure" && option.rewardKinds.includes("supply")) score += 14;
  }

  return score;
}

function ensureLowHealthRewardCoverage(
  selected: RunEventRewardOption[],
  candidates: Array<{ option: RunEventRewardOption }>,
  input: RunEventRewardInput,
  count: number,
): RunEventRewardOption[] {
  if ((input.healthRatio ?? 1) > LowHealthRatio) return selected;
  const preserveGuaranteedTreasure = shouldGuaranteeTreasureReward(input);

  const healOption = candidates.find((entry) => entry.option.effect.kind === "healPercent")?.option;
  const sustainOption = candidates.find(
    (entry) =>
      (entry.option.effect.kind === "item" && entry.option.effect.itemId === "healthPotion") ||
      (entry.option.effect.kind === "stat" && entry.option.effect.statId === "maxHealth"),
  )?.option;

  return [healOption, sustainOption].reduce(
    (result, option) => (option ? ensureSelectedOption(result, option, count, preserveGuaranteedTreasure) : result),
    selected,
  );
}

function ensureHighRiskRewardCoverage(
  selected: RunEventRewardOption[],
  candidates: Array<{ option: RunEventRewardOption }>,
  input: RunEventRewardInput,
  count: number,
): RunEventRewardOption[] {
  if (!isHighRiskWin(input)) return selected;

  const highRiskOptions = candidates
    .map((entry) => entry.option)
    .filter((option) => option.sourceLabel === HighRiskRewardSourceLabel);
  const requiredOptions = shouldGuaranteeTreasureReward(input)
    ? ["dangerSpoils", "nightSealCrack"]
        .map((id) => highRiskOptions.find((option) => option.id === id))
        .filter((option): option is RunEventRewardOption => Boolean(option))
    : highRiskOptions.slice(0, count);

  const remainingOptions = selected.filter((option) => !requiredOptions.includes(option));
  return [...requiredOptions, ...remainingOptions].slice(0, count);
}

function ensureTreasureRewardCoverage(
  selected: RunEventRewardOption[],
  candidates: Array<{ option: RunEventRewardOption }>,
  input: RunEventRewardInput,
  count: number,
): RunEventRewardOption[] {
  if (!shouldGuaranteeTreasureReward(input)) return selected;
  const treasureOption = candidates.find((entry) => entry.option.effect.kind === "treasure")?.option;
  if (!treasureOption) return selected;

  if (selected.some((option) => option.effect.kind === "treasure")) {
    return shouldPreferTopTreasureCandidate(input) ? ensureSelectedOption(selected, treasureOption, count) : selected;
  }

  return ensureSelectedOption(selected, treasureOption, count);
}

function shouldPreferTopTreasureCandidate(input: RunEventRewardInput): boolean {
  return (
    input.treasureDropTier === "highRisk" ||
    input.treasureDropTier === "nightlord" ||
    input.performanceGrade === "flawless"
  );
}

function ensureSelectedOption(
  selected: RunEventRewardOption[],
  option: RunEventRewardOption,
  count: number,
  preserveTreasure = false,
): RunEventRewardOption[] {
  if (selected.includes(option)) return selected;
  const next = [...selected];
  if (next.length < count) {
    next.push(option);
    return next;
  }

  const replaceIndex = preserveTreasure
    ? getNonTreasureReplacementIndex(next)
    : next.findIndex((entry) => entry.effect.kind === "treasure" && !entry.sourceLabel);
  next[replaceIndex >= 0 ? replaceIndex : next.length - 1] = option;
  return next;
}

function getNonTreasureReplacementIndex(options: readonly RunEventRewardOption[]): number {
  const nonTreasureNonCoreHighRisk = options.findIndex(
    (entry) => entry.effect.kind !== "treasure" && entry.id !== "dangerSpoils",
  );
  if (nonTreasureNonCoreHighRisk >= 0) return nonTreasureNonCoreHighRisk;
  return options.findIndex((entry) => entry.effect.kind !== "treasure");
}

function shouldGuaranteeTreasureReward(input: RunEventRewardInput): boolean {
  return (
    input.treasureDropTier === "elite" ||
    input.treasureDropTier === "highRisk" ||
    input.treasureDropTier === "nightlord" ||
    input.performanceGrade === "flawless" ||
    ((input.routeDepth ?? 0) >= 2 && (input.runTreasureIds?.length ?? 0) < 2)
  );
}

function addRewardRecommendations(
  options: readonly RunEventRewardOption[],
  input: RunEventRewardInput,
): RunEventRewardOption[] {
  return options.map((option) => ({
    ...option,
    displaySourceLabel:
      option.effect.kind === "treasure" ? getRunEventTreasureDisplaySourceLabel(input) : option.sourceLabel,
    recommendation: getRunEventRewardRecommendation(option, input),
  }));
}

function getRunEventTreasureDisplaySourceLabel(input: RunEventRewardInput): string {
  if (input.performanceGrade === "flawless") return "无伤收官";
  if (input.treasureDropTier === "nightlord") return "夜封战利";
  if (input.tideEdgeRiskLevel === 3) return "雾边重赏";
  if (input.mapMutationId) return "异变奇物";
  if (input.treasureDropTier === "highRisk") return "高风险战利";
  if (input.performanceGrade === "clean") return "状态收官";
  if (input.treasureDropTier === "elite") return "精英战利";
  if (input.tideEdgeRiskLevel === 2) return "雾边贪点";
  if ((input.routeDepth ?? 0) >= 2) return "成型宝物";
  return "江湖宝物";
}

function getRunEventRewardRecommendation(option: RunEventRewardOption, input: RunEventRewardInput): string {
  if (option.effect.kind === "treasure") {
    return getRunTreasureRecommendation(option.effect.treasureId, {
      rewardKind: input.rewardKind,
      seed: input.seed,
      ownedTreasureIds: input.runTreasureIds,
      healthRatio: input.healthRatio,
      playerVariantId: input.playerVariantId,
      dropTier: input.treasureDropTier,
      performanceGrade: input.performanceGrade,
    });
  }

  if ((input.healthRatio ?? 1) <= LowHealthRatio) {
    if (option.effect.kind === "healPercent") return "血量偏低，保底回血";
    if (option.effect.kind === "item" && option.effect.itemId === "healthPotion") return "血量偏低，补充药品";
    if (option.effect.kind === "item" && option.effect.itemId === "smokeBomb") return "血量偏低，补一个脱身道具";
    if (option.effect.kind === "item" && option.effect.itemId === "shieldScroll") return "血量偏低，提高容错";
    if (option.effect.kind === "stat" && option.effect.statId === "maxHealth") return "血量偏低，提高容错";
  }

  if (option.payoffLabel) return option.payoffLabel;
  if (option.sourceLabel) return option.sourceLabel;
  if (option.effect.kind === "upgradeRandomSkill") return "已有秘籍可升级，强化成型";
  if (matchesRewardKind(option, input)) return "契合当前路线奖励";
  if (option.effect.kind === "stat") return "不占格子的稳定成长";
  if (option.effect.kind === "item") return "战术消耗品，改变下一场打法";
  return "";
}

function matchesRewardKind(option: RunEventRewardOption, input: RunEventRewardInput): boolean {
  return option.rewardKinds.includes(input.rewardKind);
}

function isHighRiskWin(input: RunEventRewardInput): boolean {
  return (input.routeRisk ?? 0) >= 3;
}

function isTideEdgeWin(input: RunEventRewardInput): boolean {
  return (input.tideEdgeRiskLevel ?? 0) >= 2;
}

function getSeededJitter(id: string, seed: number): number {
  let hash = positiveModulo(seed, 7919);
  for (let i = 0; i < id.length; i++) {
    hash = positiveModulo(hash * 33 + id.charCodeAt(i), 7919);
  }
  return hash / 7919;
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
