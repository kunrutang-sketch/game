import { RunBalance } from "./RunBalance";

export type CalamityAffixId = "wetRobes" | "bloodMoon" | "coldMeridians" | "banditSiege" | "brokenLantern";

export interface CalamityAffixEffects {
  dodgeCooldownMultiplier?: number;
  eliteSpawnChanceBonus?: number;
  qiRegenMultiplier?: number;
  extraHighRiskSpawns?: number;
  thirdWatchHintVisibility?: number;
}

export interface CalamityAffixConfig {
  id: CalamityAffixId;
  label: string;
  description: string;
  unlockTier: number;
  effects: CalamityAffixEffects;
}

export interface CalamityTierConfig {
  tier: number;
  label: string;
  enemyHealthMultiplier: number;
  enemyPoiseMultiplier: number;
  attackDelayMultiplier: number;
  extraRouteSpawnBudget: number;
  affixIds: CalamityAffixId[];
}

export interface CalamityEnemyVitals {
  health: number;
  poise: number;
}

export const CalamityTierStorageKey = "ink-wuxia-calamity-tier-v1";

export const CalamityBalance = {
  enemyHealthPerTier: 0.06,
  enemyPoisePerTier: 0.04,
  attackDelayReductionPerTier: 0.025,
  minAttackDelayMultiplier: 0.82,
  extraRouteSpawnBudgetPerTiers: 2,
  affixSlotUnlockTiers: [3, 5, 7],
} as const;

export const CalamityAffixConfigs: Record<CalamityAffixId, CalamityAffixConfig> = {
  wetRobes: {
    id: "wetRobes",
    label: "夜雨湿衣",
    description: "闪避冷却小幅提高。",
    unlockTier: 3,
    effects: {
      dodgeCooldownMultiplier: 1.08,
    },
  },
  bloodMoon: {
    id: "bloodMoon",
    label: "血月照影",
    description: "精英敌人出现率提高。",
    unlockTier: 5,
    effects: {
      eliteSpawnChanceBonus: 0.12,
    },
  },
  coldMeridians: {
    id: "coldMeridians",
    label: "寒雾封脉",
    description: "内力恢复降低。",
    unlockTier: 7,
    effects: {
      qiRegenMultiplier: 0.9,
    },
  },
  banditSiege: {
    id: "banditSiege",
    label: "群盗围山",
    description: "高风险节点额外小怪。",
    unlockTier: 9,
    effects: {
      extraHighRiskSpawns: 1,
    },
  },
  brokenLantern: {
    id: "brokenLantern",
    label: "破灯无明",
    description: "三更 UI 提示略微减少。",
    unlockTier: 11,
    effects: {
      thirdWatchHintVisibility: 0.82,
    },
  },
};

export const CalamityAffixList: readonly CalamityAffixConfig[] = Object.values(CalamityAffixConfigs);

export function normalizeCalamityTier(tier: number): number {
  if (!Number.isFinite(tier)) return 0;
  return Math.max(0, Math.floor(tier));
}

export function normalizeSelectableCalamityTier(tier: number, maxUnlockedTier: number): number {
  return Math.min(normalizeCalamityTier(maxUnlockedTier), normalizeCalamityTier(tier));
}

export function parseCalamityTier(raw: string | null | undefined, maxUnlockedTier = 0): number {
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  return normalizeSelectableCalamityTier(parsed, maxUnlockedTier);
}

export function formatCalamityAffixLine(config: CalamityTierConfig): string {
  if (config.affixIds.length === 0) return "无额外词条";
  return getCalamityAffixes(config.affixIds)
    .map((affix) => affix.label)
    .join(" / ");
}

export function getCalamityTierConfig(tier: number): CalamityTierConfig {
  const normalizedTier = normalizeCalamityTier(tier);
  const affixSlotCount = getCalamityAffixSlotCount(normalizedTier);

  return {
    tier: normalizedTier,
    label: normalizedTier === 0 ? "无劫" : `劫数 ${normalizedTier}`,
    enemyHealthMultiplier: round(1 + normalizedTier * CalamityBalance.enemyHealthPerTier, 3),
    enemyPoiseMultiplier: round(1 + normalizedTier * CalamityBalance.enemyPoisePerTier, 3),
    attackDelayMultiplier: round(
      Math.max(
        CalamityBalance.minAttackDelayMultiplier,
        1 - normalizedTier * CalamityBalance.attackDelayReductionPerTier,
      ),
      3,
    ),
    extraRouteSpawnBudget: Math.floor(normalizedTier / CalamityBalance.extraRouteSpawnBudgetPerTiers),
    affixIds: getAvailableCalamityAffixIds(normalizedTier).slice(0, affixSlotCount),
  };
}

export function getCalamityAffixSlotCount(tier: number): number {
  const normalizedTier = normalizeCalamityTier(tier);
  return CalamityBalance.affixSlotUnlockTiers.filter((unlockTier) => normalizedTier >= unlockTier).length;
}

export function getAvailableCalamityAffixIds(tier: number): CalamityAffixId[] {
  const normalizedTier = normalizeCalamityTier(tier);
  return CalamityAffixList.filter((affix) => normalizedTier >= affix.unlockTier).map((affix) => affix.id);
}

export function getCalamityAffixes(affixIds: readonly CalamityAffixId[]): CalamityAffixConfig[] {
  return affixIds.map((id) => CalamityAffixConfigs[id]);
}

export function scaleCalamityEnemyVitals(
  vitals: CalamityEnemyVitals,
  calamity: CalamityTierConfig,
): CalamityEnemyVitals {
  return {
    health: Math.max(1, Math.round(vitals.health * calamity.enemyHealthMultiplier)),
    poise: Math.max(1, Math.round(vitals.poise * calamity.enemyPoiseMultiplier)),
  };
}

export function scaleCalamityAttackDelayMs(
  baseDelayMs: number,
  calamity: CalamityTierConfig,
  minDelayMs: number = RunBalance.nightTide.minAttackDelayMs,
): number {
  return Math.max(minDelayMs, Math.round(baseDelayMs * calamity.attackDelayMultiplier));
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
