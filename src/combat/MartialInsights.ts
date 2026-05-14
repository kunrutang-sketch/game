import { PlayerConfig } from "../config/GameConfig";
import type { EncounterRewardKind } from "../game/EncounterConfig";

export type MartialInsightRarity = "common" | "uncommon" | "rare";

export type MartialInsightId =
  | "sharpEdge"
  | "sunderStance"
  | "qiBreath"
  | "swiftStep"
  | "guardingCrane"
  | "ironSkin"
  | "medicineLore"
  | "coolMind"
  | "riverFootwork"
  | "bloodCourage"
  | "deepFocus"
  | "breakingRhythm"
  | "thunderStrike"
  | "windDancer"
  | "stoneWall"
  | "vitalityFlow"
  | "shadowStep"
  | "dragonScale"
  | "phoenixHeart"
  | "tigerClaw"
  | "craneWing"
  | "serpentCoil";

export interface MartialInsightStats {
  insightDamageBonus: number;
  insightMaxPoiseBonus: number;
  insightQiRegenBonus: number;
  insightMoveSpeedBonus: number;
  insightDamageReduction: number;
  insightHeavyPoiseBonus: number;
  insightSkillCooldownReduction: number;
  insightItemHealBonus: number;
  insightGuardCounterDamageBonus: number;
}

export interface MartialInsightConfig {
  id: MartialInsightId;
  label: string;
  description: string;
  rarity: MartialInsightRarity;
  rewardKinds: readonly EncounterRewardKind[];
  effects: Partial<MartialInsightStats>;
}

export interface MartialInsightState extends MartialInsightStats {
  martialInsights: MartialInsightId[];
  poise: number;
  maxPoise: number;
  sectMaxPoiseBonus?: number;
}

export const EmptyMartialInsightStats: MartialInsightStats = {
  insightDamageBonus: 0,
  insightMaxPoiseBonus: 0,
  insightQiRegenBonus: 0,
  insightMoveSpeedBonus: 0,
  insightDamageReduction: 0,
  insightHeavyPoiseBonus: 0,
  insightSkillCooldownReduction: 0,
  insightItemHealBonus: 0,
  insightGuardCounterDamageBonus: 0,
};

export const MartialInsightConfigs: Record<MartialInsightId, MartialInsightConfig> = {
  sharpEdge: {
    id: "sharpEdge",
    label: "锋刃入骨",
    description: "攻击伤害 +12%",
    rarity: "common",
    rewardKinds: ["attack"],
    effects: { insightDamageBonus: 0.12 },
  },
  sunderStance: {
    id: "sunderStance",
    label: "破势重斩",
    description: "重击削韧 +22%",
    rarity: "common",
    rewardKinds: ["attack", "defense"],
    effects: { insightHeavyPoiseBonus: 0.22 },
  },
  qiBreath: {
    id: "qiBreath",
    label: "气息绵长",
    description: "内力恢复 +20%",
    rarity: "common",
    rewardKinds: ["qi"],
    effects: { insightQiRegenBonus: 0.2 },
  },
  swiftStep: {
    id: "swiftStep",
    label: "踏雪提纵",
    description: "移动速度 +10%",
    rarity: "common",
    rewardKinds: ["mobility"],
    effects: { insightMoveSpeedBonus: 0.1 },
  },
  guardingCrane: {
    id: "guardingCrane",
    label: "松鹤反震",
    description: "格挡反击伤害 +25%",
    rarity: "uncommon",
    rewardKinds: ["defense"],
    effects: { insightGuardCounterDamageBonus: 0.25 },
  },
  ironSkin: {
    id: "ironSkin",
    label: "铁骨沉肩",
    description: "架势上限 +15%",
    rarity: "common",
    rewardKinds: ["defense"],
    effects: { insightMaxPoiseBonus: 0.15 },
  },
  medicineLore: {
    id: "medicineLore",
    label: "药理通明",
    description: "药品回复 +20%",
    rarity: "common",
    rewardKinds: ["supply"],
    effects: { insightItemHealBonus: 0.2 },
  },
  coolMind: {
    id: "coolMind",
    label: "澄心运气",
    description: "技能冷却 -10%",
    rarity: "uncommon",
    rewardKinds: ["qi"],
    effects: { insightSkillCooldownReduction: 0.1 },
  },
  riverFootwork: {
    id: "riverFootwork",
    label: "临水步",
    description: "受到伤害 -8%",
    rarity: "uncommon",
    rewardKinds: ["mobility", "defense"],
    effects: { insightDamageReduction: 0.08 },
  },
  bloodCourage: {
    id: "bloodCourage",
    label: "血勇",
    description: "攻击伤害 +18%",
    rarity: "rare",
    rewardKinds: ["rare", "attack"],
    effects: { insightDamageBonus: 0.18 },
  },
  deepFocus: {
    id: "deepFocus",
    label: "玄关一窍",
    description: "内力恢复 +15%，技能冷却 -8%",
    rarity: "rare",
    rewardKinds: ["rare", "qi"],
    effects: { insightQiRegenBonus: 0.15, insightSkillCooldownReduction: 0.08 },
  },
  breakingRhythm: {
    id: "breakingRhythm",
    label: "断拍",
    description: "重击削韧 +35%",
    rarity: "rare",
    rewardKinds: ["rare", "attack"],
    effects: { insightHeavyPoiseBonus: 0.35 },
  },
  thunderStrike: {
    id: "thunderStrike",
    label: "雷霆一击",
    description: "攻击伤害 +15%，重击削韧 +15%",
    rarity: "uncommon",
    rewardKinds: ["attack"],
    effects: { insightDamageBonus: 0.15, insightHeavyPoiseBonus: 0.15 },
  },
  windDancer: {
    id: "windDancer",
    label: "御风身法",
    description: "移动速度 +15%，受到伤害 -5%",
    rarity: "uncommon",
    rewardKinds: ["mobility"],
    effects: { insightMoveSpeedBonus: 0.15, insightDamageReduction: 0.05 },
  },
  stoneWall: {
    id: "stoneWall",
    label: "金刚不坏",
    description: "架势上限 +20%，受到伤害 -6%",
    rarity: "uncommon",
    rewardKinds: ["defense"],
    effects: { insightMaxPoiseBonus: 0.2, insightDamageReduction: 0.06 },
  },
  vitalityFlow: {
    id: "vitalityFlow",
    label: "生生不息",
    description: "内力恢复 +25%，药品回复 +15%",
    rarity: "uncommon",
    rewardKinds: ["qi", "supply"],
    effects: { insightQiRegenBonus: 0.25, insightItemHealBonus: 0.15 },
  },
  shadowStep: {
    id: "shadowStep",
    label: "鬼影迷踪",
    description: "移动速度 +12%，技能冷却 -8%",
    rarity: "uncommon",
    rewardKinds: ["mobility", "qi"],
    effects: { insightMoveSpeedBonus: 0.12, insightSkillCooldownReduction: 0.08 },
  },
  dragonScale: {
    id: "dragonScale",
    label: "龙鳞护体",
    description: "架势上限 +25%，格挡反击伤害 +30%",
    rarity: "rare",
    rewardKinds: ["rare", "defense"],
    effects: { insightMaxPoiseBonus: 0.25, insightGuardCounterDamageBonus: 0.3 },
  },
  phoenixHeart: {
    id: "phoenixHeart",
    label: "凤凰涅槃",
    description: "内力恢复 +30%，药品回复 +25%",
    rarity: "rare",
    rewardKinds: ["rare", "supply"],
    effects: { insightQiRegenBonus: 0.3, insightItemHealBonus: 0.25 },
  },
  tigerClaw: {
    id: "tigerClaw",
    label: "猛虎撕爪",
    description: "攻击伤害 +20%，移动速度 +8%",
    rarity: "rare",
    rewardKinds: ["rare", "attack"],
    effects: { insightDamageBonus: 0.2, insightMoveSpeedBonus: 0.08 },
  },
  craneWing: {
    id: "craneWing",
    label: "白鹤亮翅",
    description: "受到伤害 -12%，移动速度 +12%",
    rarity: "rare",
    rewardKinds: ["rare", "mobility"],
    effects: { insightDamageReduction: 0.12, insightMoveSpeedBonus: 0.12 },
  },
  serpentCoil: {
    id: "serpentCoil",
    label: "灵蛇缠身",
    description: "技能冷却 -15%，内力恢复 +20%",
    rarity: "rare",
    rewardKinds: ["rare", "qi"],
    effects: { insightSkillCooldownReduction: 0.15, insightQiRegenBonus: 0.2 },
  },
};

export const MartialInsightList = Object.values(MartialInsightConfigs);

export function getMartialInsightOptions(
  ownedInsightIds: readonly MartialInsightId[],
  rewardKind: EncounterRewardKind,
  seed = 0,
  count = 3,
): MartialInsightConfig[] {
  const owned = new Set(ownedInsightIds);
  const available = MartialInsightList.filter((insight) => !owned.has(insight.id));
  const preferred = available.filter((insight) => insight.rewardKinds.includes(rewardKind));
  const fallback = available.filter((insight) => !insight.rewardKinds.includes(rewardKind));
  const ordered = [
    ...rotateInsights(preferred, seed + rarityOffset(rewardKind)),
    ...rotateInsights(fallback, seed + preferred.length + 1),
  ];
  const unique: MartialInsightConfig[] = [];

  for (const insight of ordered) {
    if (unique.some((option) => option.id === insight.id)) continue;
    unique.push(insight);
    if (unique.length >= count) break;
  }

  return unique;
}

export function getMartialInsightStats(insightIds: readonly MartialInsightId[]): MartialInsightStats {
  const stats = { ...EmptyMartialInsightStats };

  for (const id of insightIds) {
    const config = MartialInsightConfigs[id];
    for (const key of Object.keys(stats) as Array<keyof MartialInsightStats>) {
      stats[key] += config.effects[key] ?? 0;
    }
  }

  return stats;
}

export function applyMartialInsightState<T extends MartialInsightState>(
  state: T,
  insightId: MartialInsightId,
  baseMaxPoise = PlayerConfig.maxPoise,
): T {
  if (state.martialInsights.includes(insightId)) return state;

  const martialInsights = [...state.martialInsights, insightId];
  const stats = getMartialInsightStats(martialInsights);
  const poiseRatio = state.maxPoise > 0 ? state.poise / state.maxPoise : 1;
  const maxPoise = Math.round(baseMaxPoise * (1 + (state.sectMaxPoiseBonus ?? 0)) * (1 + stats.insightMaxPoiseBonus));
  const poise = Math.min(maxPoise, Math.max(state.poise, maxPoise * poiseRatio));

  return {
    ...state,
    ...stats,
    martialInsights,
    maxPoise,
    poise,
  };
}

export function getMartialInsightLabel(id: MartialInsightId): string {
  return MartialInsightConfigs[id].label;
}

function rotateInsights(insights: MartialInsightConfig[], seed: number): MartialInsightConfig[] {
  if (insights.length <= 1) return [...insights];
  const offset = positiveModulo(seed, insights.length);
  return [...insights.slice(offset), ...insights.slice(0, offset)];
}

function rarityOffset(rewardKind: EncounterRewardKind): number {
  if (rewardKind === "rare") return 2;
  if (rewardKind === "supply") return 1;
  return 0;
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}
