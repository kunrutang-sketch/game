export interface CalamityRewardTier {
  tier: number;
  label: string;
  description: string;
  effects: CalamityRewardEffects;
}

export interface CalamityRewardEffects {
  rareInsightChanceBonus: number;
  startingInsightCount: number;
  relicSlotCount: number;
  startingHealCount: number;
  treasureDropBonus: number;
  specialUnlock?: string;
}

export interface CalamityBreakpoint {
  tier: number;
  label: string;
  description: string;
  type: "reward" | "mechanic" | "surprise";
  effect: string;
}

const RewardTiers: Record<number, CalamityRewardTier> = {
  0: {
    tier: 0,
    label: "基准",
    description: "标准难度",
    effects: {
      rareInsightChanceBonus: 0,
      startingInsightCount: 0,
      relicSlotCount: 1,
      startingHealCount: 0,
      treasureDropBonus: 0,
    },
  },
  1: {
    tier: 1,
    label: "劫数 1",
    description: "稀有顿悟出现率 +10%",
    effects: {
      rareInsightChanceBonus: 0.1,
      startingInsightCount: 0,
      relicSlotCount: 1,
      startingHealCount: 0,
      treasureDropBonus: 0,
    },
  },
  2: {
    tier: 2,
    label: "劫数 2",
    description: "稀有顿悟出现率 +10%",
    effects: {
      rareInsightChanceBonus: 0.1,
      startingInsightCount: 0,
      relicSlotCount: 1,
      startingHealCount: 0,
      treasureDropBonus: 0,
    },
  },
  3: {
    tier: 3,
    label: "劫数 3",
    description: "解锁第 2 信物槽",
    effects: {
      rareInsightChanceBonus: 0.12,
      startingInsightCount: 0,
      relicSlotCount: 2,
      startingHealCount: 0,
      treasureDropBonus: 0,
      specialUnlock: "第 2 信物槽",
    },
  },
  4: {
    tier: 4,
    label: "劫数 4",
    description: "稀有顿悟 +15% / 开局获赠 1 基础顿悟",
    effects: {
      rareInsightChanceBonus: 0.15,
      startingInsightCount: 1,
      relicSlotCount: 2,
      startingHealCount: 0,
      treasureDropBonus: 0,
    },
  },
  5: {
    tier: 5,
    label: "劫数 5",
    description: "开局额外 1 金创药 / 信物掉落 +5%",
    effects: {
      rareInsightChanceBonus: 0.15,
      startingInsightCount: 1,
      relicSlotCount: 2,
      startingHealCount: 1,
      treasureDropBonus: 0.05,
      specialUnlock: "夜主新机制",
    },
  },
  6: {
    tier: 6,
    label: "劫数 6",
    description: "稀有顿悟 +18%",
    effects: {
      rareInsightChanceBonus: 0.18,
      startingInsightCount: 1,
      relicSlotCount: 2,
      startingHealCount: 1,
      treasureDropBonus: 0.05,
    },
  },
  7: {
    tier: 7,
    label: "劫数 7",
    description: "解锁第 3 信物槽",
    effects: {
      rareInsightChanceBonus: 0.18,
      startingInsightCount: 2,
      relicSlotCount: 3,
      startingHealCount: 1,
      treasureDropBonus: 0.08,
      specialUnlock: "第 3 信物槽",
    },
  },
  8: {
    tier: 8,
    label: "劫数 8",
    description: "稀有顿悟 +20% / 信物掉落 +10%",
    effects: {
      rareInsightChanceBonus: 0.2,
      startingInsightCount: 2,
      relicSlotCount: 3,
      startingHealCount: 2,
      treasureDropBonus: 0.1,
    },
  },
  9: {
    tier: 9,
    label: "劫数 9",
    description: "稀有顿悟 +22% / 开局获赠 3 基础顿悟",
    effects: {
      rareInsightChanceBonus: 0.22,
      startingInsightCount: 3,
      relicSlotCount: 3,
      startingHealCount: 2,
      treasureDropBonus: 0.1,
    },
  },
  10: {
    tier: 10,
    label: "劫数 10",
    description: "开局自选 1 稀有顿悟 / 信物掉落 +15%",
    effects: {
      rareInsightChanceBonus: 0.25,
      startingInsightCount: 3,
      relicSlotCount: 3,
      startingHealCount: 2,
      treasureDropBonus: 0.15,
      specialUnlock: "夜主新机制",
    },
  },
};

export const CalamityBreakpoints: CalamityBreakpoint[] = [
  {
    tier: 3,
    label: "信物解放",
    description: "解锁第 2 个信物槽，可以同时装备两个信物",
    type: "reward",
    effect: "信物槽 +1",
  },
  { tier: 5, label: "夜主进化", description: "夜主获得一个新战斗机制", type: "mechanic", effect: "Boss 新机制" },
  { tier: 7, label: "信物全开", description: "解锁第 3 个信物槽", type: "reward", effect: "信物槽 +1" },
  {
    tier: 10,
    label: "夜主觉醒",
    description: "夜主获得第二个新战斗机制，正面突破给稀有信物",
    type: "mechanic",
    effect: "Boss 双机制",
  },
  { tier: 15, label: "深层惊喜", description: "随机正面或负面效果，每局不同", type: "surprise", effect: "随机效果" },
];

export function getCalamityRewardTier(tier: number): CalamityRewardTier {
  const normalized = Math.max(0, Math.floor(tier));
  if (normalized in RewardTiers) return RewardTiers[normalized];

  const base = RewardTiers[10];
  const extra = normalized - 10;
  return {
    tier: normalized,
    label: `劫数 ${normalized}`,
    description: `每层额外 +2% 稀有顿悟 / +1% 信物掉落`,
    effects: {
      rareInsightChanceBonus: base.effects.rareInsightChanceBonus + extra * 0.02,
      startingInsightCount: base.effects.startingInsightCount,
      relicSlotCount: base.effects.relicSlotCount,
      startingHealCount: base.effects.startingHealCount,
      treasureDropBonus: Math.min(0.4, base.effects.treasureDropBonus + extra * 0.01),
    },
  };
}

export function getCalamityBreakpointsForTier(tier: number): CalamityBreakpoint[] {
  return CalamityBreakpoints.filter((bp) => tier >= bp.tier);
}

export function getNextCalamityBreakpoint(tier: number): CalamityBreakpoint | null {
  return CalamityBreakpoints.find((bp) => bp.tier > tier) ?? null;
}

export function getCalamityRewardSummary(tier: number): string[] {
  const reward = getCalamityRewardTier(tier);
  const lines = [`劫数 ${tier} 正面效果:`, `稀有顿悟概率 +${Math.round(reward.effects.rareInsightChanceBonus * 100)}%`];
  if (reward.effects.relicSlotCount > 1) lines.push(`信物槽: ${reward.effects.relicSlotCount} 个`);
  if (reward.effects.startingInsightCount > 0) lines.push(`开局获赠 ${reward.effects.startingInsightCount} 个顿悟`);
  if (reward.effects.startingHealCount > 0) lines.push(`开局额外 ${reward.effects.startingHealCount} 金创药`);
  if (reward.effects.treasureDropBonus > 0)
    lines.push(`信物掉落率 +${Math.round(reward.effects.treasureDropBonus * 100)}%`);
  if (reward.effects.specialUnlock) lines.push(`特殊解锁: ${reward.effects.specialUnlock}`);
  return lines;
}

export function buildCalamityProgressText(tier: number): string {
  const next = getNextCalamityBreakpoint(tier);
  if (!next) return `劫数 ${tier} — 已抵达当前最高深度`;
  return `劫数 ${tier} → 下一突破: 劫数 ${next.tier} ${next.label}（${next.effect}）`;
}
