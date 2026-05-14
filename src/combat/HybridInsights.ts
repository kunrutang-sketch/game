import type { MartialInsightId } from "./MartialInsights";
import type { EncounterRewardKind } from "../game/EncounterConfig";

export type HybridSchool = "sword" | "saber" | "spear" | "mechanism" | "venom" | "healing";

export type HybridPair = `${HybridSchool}_${HybridSchool}`;

export interface HybridInsightConfig {
  id: string;
  label: string;
  description: string;
  schools: [HybridSchool, HybridSchool];
  requiredCounts: [number, number];
  effects: HybridInsightEffects;
}

export interface HybridInsightEffects {
  damageBonus?: number;
  moveSpeedBonus?: number;
  qiRegenBonus?: number;
  poiseBonus?: number;
  hybridSpecial?: string;
}

export interface ActiveHybrid {
  config: HybridInsightConfig;
  active: boolean;
}

const schoolInsightMap: Record<HybridSchool, MartialInsightId[]> = {
  sword: ["sharpEdge", "bloodCourage"],
  saber: ["sunderStance", "ironSkin"],
  spear: ["swiftStep", "riverFootwork"],
  mechanism: ["coolMind", "deepFocus"],
  venom: ["breakingRhythm", "bloodCourage"],
  healing: ["guardingCrane", "medicineLore"],
};

const rewardKindToSchool: Partial<Record<EncounterRewardKind, HybridSchool>> = {
  attack: "sword",
  defense: "saber",
  mobility: "spear",
  qi: "mechanism",
  rare: "venom",
  supply: "healing",
};

export const HybridConfigs: HybridInsightConfig[] = [
  {
    id: "sword_mobility_dragon",
    label: "游龙点水",
    description: "闪避后首次轻击距离翻倍",
    schools: ["sword", "spear"],
    requiredCounts: [2, 2],
    effects: { damageBonus: 0.08, moveSpeedBonus: 0.06, hybridSpecial: "dodgeAttackRangeDouble" },
  },
  {
    id: "saber_qi_slash",
    label: "气贯刀罡",
    description: "重击消耗内力造成等额额外伤害",
    schools: ["saber", "mechanism"],
    requiredCounts: [2, 2],
    effects: { damageBonus: 0.1, hybridSpecial: "heavyQiDrainBonus" },
  },
  {
    id: "spear_defense_lock",
    label: "铁锁横江",
    description: "架势恢复期间枪击范围 +40%",
    schools: ["spear", "saber"],
    requiredCounts: [2, 2],
    effects: { poiseBonus: 0.1, hybridSpecial: "poiseRegenRangeBonus" },
  },
  {
    id: "sword_healing_grace",
    label: "剑心通明",
    description: "格挡成功时回复少量生命",
    schools: ["sword", "healing"],
    requiredCounts: [2, 2],
    effects: { hybridSpecial: "guardHealOnBlock" },
  },
  {
    id: "venom_spear_ambush",
    label: "影刺毒牙",
    description: "从敌人背后攻击附加中毒",
    schools: ["venom", "spear"],
    requiredCounts: [2, 2],
    effects: { damageBonus: 0.06, hybridSpecial: "backstabPoison" },
  },
  {
    id: "mechanism_healing_ward",
    label: "机关药阵",
    description: "使用药品时释放一个减速力场",
    schools: ["mechanism", "healing"],
    requiredCounts: [2, 2],
    effects: { hybridSpecial: "healSlowField" },
  },
];

export function detectActiveHybrids(insightIds: readonly MartialInsightId[]): ActiveHybrid[] {
  const schoolCounts = getSchoolCounts(insightIds);
  return HybridConfigs.map((config) => ({
    config,
    active: checkHybridActive(config, schoolCounts),
  }));
}

export function getActiveHybridLabels(insightIds: readonly MartialInsightId[]): string[] {
  return detectActiveHybrids(insightIds)
    .filter((hybrid) => hybrid.active)
    .map((hybrid) => hybrid.config.label);
}

export function getActiveHybridEffects(insightIds: readonly MartialInsightId[]): HybridInsightEffects {
  const effects: HybridInsightEffects = {};
  const actives = detectActiveHybrids(insightIds);
  for (const hybrid of actives) {
    if (!hybrid.active) continue;
    effects.damageBonus = (effects.damageBonus ?? 0) + (hybrid.config.effects.damageBonus ?? 0);
    effects.moveSpeedBonus = (effects.moveSpeedBonus ?? 0) + (hybrid.config.effects.moveSpeedBonus ?? 0);
    effects.qiRegenBonus = (effects.qiRegenBonus ?? 0) + (hybrid.config.effects.qiRegenBonus ?? 0);
    effects.poiseBonus = (effects.poiseBonus ?? 0) + (hybrid.config.effects.poiseBonus ?? 0);
    effects.hybridSpecial = hybrid.config.effects.hybridSpecial;
  }
  return effects;
}

export function getHybridHints(insightIds: readonly MartialInsightId[], rewardKind: EncounterRewardKind): string[] {
  const schoolCounts = getSchoolCounts(insightIds);
  const targetSchool = rewardKindToSchool[rewardKind];
  if (!targetSchool) return [];

  return HybridConfigs.filter((config) => {
    if (detectActiveHybrids(insightIds).some((h) => h.config.id === config.id && h.active)) return false;
    const [a, b] = config.schools;
    const currentA = schoolCounts[a] ?? 0;
    const currentB = schoolCounts[b] ?? 0;
    return (
      (a === targetSchool && currentB >= config.requiredCounts[1] - 1 && currentA < config.requiredCounts[0]) ||
      (b === targetSchool && currentA >= config.requiredCounts[0] - 1 && currentB < config.requiredCounts[1])
    );
  }).map((config) => `再选${targetSchool}系可触发「${config.label}」`);
}

function getSchoolCounts(insightIds: readonly MartialInsightId[]): Partial<Record<HybridSchool, number>> {
  const counts: Partial<Record<HybridSchool, number>> = {};
  for (const id of insightIds) {
    for (const [school, ids] of Object.entries(schoolInsightMap) as [HybridSchool, MartialInsightId[]][]) {
      if (ids.includes(id)) {
        counts[school] = (counts[school] ?? 0) + 1;
      }
    }
  }
  return counts;
}

function checkHybridActive(config: HybridInsightConfig, counts: Partial<Record<HybridSchool, number>>): boolean {
  const [a, b] = config.schools;
  return (counts[a] ?? 0) >= config.requiredCounts[0] && (counts[b] ?? 0) >= config.requiredCounts[1];
}
