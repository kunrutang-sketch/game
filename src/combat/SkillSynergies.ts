import type { SkillSlot } from "../config/GameConfig";
import { getRandomSkillSlots, getSkillRewardMetadata, type SkillRewardCategory } from "./SkillLoadout";

export type SkillSynergyCategory = Exclude<SkillRewardCategory, "stat">;
export type SkillSynergyTier = "minor" | "major";

export interface SkillSynergyConfig {
  category: SkillSynergyCategory;
  label: string;
  minorName: string;
  majorName: string;
  minorEffect: string;
  majorEffect: string;
  runtime: {
    minor: Partial<SkillSynergyRuntime>;
    major: Partial<SkillSynergyRuntime>;
  };
}

export interface ActiveSkillSynergy {
  category: SkillSynergyCategory;
  count: number;
  tier: SkillSynergyTier;
  label: string;
  name: string;
  effect: string;
}

export interface SkillSynergyState {
  counts: Partial<Record<SkillSynergyCategory, number>>;
  active: ActiveSkillSynergy[];
  nextHints: string[];
}

export interface SkillSynergyRuntime {
  skillDamageBonus: number;
  skillCooldownReduction: number;
  skillMoveSpeedBonus: number;
  skillDamageReduction: number;
  healMultiplier: number;
  controlDamageBonus: number;
  controlQiRestore: number;
  attackKillCooldownRefundMs: number;
  mobilityDashCooldownRefundMs: number;
  mobilityDashAttackBonus: number;
  defenseThornsDamage: number;
  defenseThornsPoiseDamage: number;
  sustainRescueHealRatio: number;
  specialEchoDamageRatio: number;
}

const EmptySkillSynergyRuntime: SkillSynergyRuntime = {
  skillDamageBonus: 0,
  skillCooldownReduction: 0,
  skillMoveSpeedBonus: 0,
  skillDamageReduction: 0,
  healMultiplier: 0,
  controlDamageBonus: 0,
  controlQiRestore: 0,
  attackKillCooldownRefundMs: 0,
  mobilityDashCooldownRefundMs: 0,
  mobilityDashAttackBonus: 0,
  defenseThornsDamage: 0,
  defenseThornsPoiseDamage: 0,
  sustainRescueHealRatio: 0,
  specialEchoDamageRatio: 0,
};

const SkillSynergyCategoryOrder: readonly SkillSynergyCategory[] = [
  "attack",
  "defense",
  "mobility",
  "control",
  "sustain",
  "special",
];

export const SkillSynergyConfigs: Record<SkillSynergyCategory, SkillSynergyConfig> = {
  attack: {
    category: "attack",
    label: "\u653b\u52bf",
    minorName: "\u653b\u52bf\u5c0f\u6210",
    majorName: "\u653b\u52bf\u5927\u6210",
    minorEffect: "\u6280\u80fd\u4f24\u5bb3 +6%\uff0c\u6280\u80fd\u51fb\u6740\u8fd4\u8fd8 0.6 \u79d2\u51b7\u5374",
    majorEffect: "\u6280\u80fd\u4f24\u5bb3 +12%\uff0c\u6280\u80fd\u51fb\u6740\u8fd4\u8fd8 1.2 \u79d2\u51b7\u5374",
    runtime: {
      minor: { skillDamageBonus: 0.06, skillCooldownReduction: 0.02, attackKillCooldownRefundMs: 600 },
      major: { skillDamageBonus: 0.12, skillCooldownReduction: 0.05, attackKillCooldownRefundMs: 1200 },
    },
  },
  defense: {
    category: "defense",
    label: "\u94c1\u8863",
    minorName: "\u94c1\u8863\u5c0f\u6210",
    majorName: "\u94c1\u8863\u5927\u6210",
    minorEffect: "\u5e38\u9a7b\u51cf\u4f24 +6%\uff0c\u53d7\u51fb\u5c0f\u5e45\u53cd\u9707\u8fd1\u8eab\u654c\u4eba",
    majorEffect: "\u5e38\u9a7b\u51cf\u4f24 +11%\uff0c\u53d7\u51fb\u53cd\u9707\u8fd1\u8eab\u654c\u4eba",
    runtime: {
      minor: { skillDamageReduction: 0.06, defenseThornsDamage: 4, defenseThornsPoiseDamage: 10 },
      major: { skillDamageReduction: 0.11, defenseThornsDamage: 8, defenseThornsPoiseDamage: 18 },
    },
  },
  mobility: {
    category: "mobility",
    label: "\u8eab\u6cd5",
    minorName: "\u8eab\u6cd5\u5c0f\u6210",
    majorName: "\u8eab\u6cd5\u5927\u6210",
    minorEffect: "\u79fb\u901f +6%\uff0c\u95ea\u907f\u8fd4\u8fd8 0.35 \u79d2\u51b7\u5374",
    majorEffect:
      "\u79fb\u901f +12%\uff0c\u95ea\u907f\u8fd4\u8fd8 0.75 \u79d2\u51b7\u5374\u5e76\u77ed\u6682\u52a0\u653b",
    runtime: {
      minor: { skillMoveSpeedBonus: 0.06, skillCooldownReduction: 0.02, mobilityDashCooldownRefundMs: 350 },
      major: {
        skillMoveSpeedBonus: 0.12,
        skillCooldownReduction: 0.05,
        mobilityDashCooldownRefundMs: 750,
        mobilityDashAttackBonus: 0.22,
      },
    },
  },
  control: {
    category: "control",
    label: "\u63a7\u573a",
    minorName: "\u63a7\u573a\u5c0f\u6210",
    majorName: "\u63a7\u573a\u5927\u6210",
    minorEffect: "\u5bf9\u53d7\u63a7\u654c\u4eba\u6280\u80fd\u4f24\u5bb3 +10%\uff0c\u547d\u4e2d\u56de\u5185\u529b 2",
    majorEffect: "\u5bf9\u53d7\u63a7\u654c\u4eba\u6280\u80fd\u4f24\u5bb3 +18%\uff0c\u547d\u4e2d\u56de\u5185\u529b 4",
    runtime: {
      minor: { controlDamageBonus: 0.1, controlQiRestore: 2 },
      major: { controlDamageBonus: 0.18, controlQiRestore: 4 },
    },
  },
  sustain: {
    category: "sustain",
    label: "\u56de\u751f",
    minorName: "\u56de\u751f\u5c0f\u6210",
    majorName: "\u56de\u751f\u5927\u6210",
    minorEffect: "\u6cbb\u7597\u6548\u679c +16%\uff0c\u6bcf\u5c40\u4e00\u6b21\u5f31\u5316\u6025\u6551",
    majorEffect: "\u6cbb\u7597\u6548\u679c +32%\uff0c\u6bcf\u5c40\u4e00\u6b21\u6fd2\u6b7b\u6025\u6551",
    runtime: {
      minor: { healMultiplier: 0.16, sustainRescueHealRatio: 0.16 },
      major: { healMultiplier: 0.32, sustainRescueHealRatio: 0.28 },
    },
  },
  special: {
    category: "special",
    label: "\u5947\u672f",
    minorName: "\u5947\u672f\u5c0f\u6210",
    majorName: "\u5947\u672f\u5927\u6210",
    minorEffect: "\u6280\u80fd\u4f24\u5bb3 +3%\uff0c\u547d\u4e2d\u89e6\u53d1\u5c0f\u6bb5\u5947\u672f\u4f59\u54cd",
    majorEffect: "\u6280\u80fd\u4f24\u5bb3 +6%\uff0c\u547d\u4e2d\u89e6\u53d1\u66f4\u5f3a\u5947\u672f\u4f59\u54cd",
    runtime: {
      minor: { skillDamageBonus: 0.03, skillCooldownReduction: 0.03, specialEchoDamageRatio: 0.16 },
      major: { skillDamageBonus: 0.06, skillCooldownReduction: 0.07, specialEchoDamageRatio: 0.28 },
    },
  },
};

export function createSkillSynergyState(skillBar: readonly SkillSlot[]): SkillSynergyState {
  const counts = getRandomSkillCategoryCounts(skillBar);
  const active = SkillSynergyCategoryOrder.flatMap((category) => {
    const count = counts[category] ?? 0;
    if (count < 2) return [];
    const config = SkillSynergyConfigs[category];
    const tier: SkillSynergyTier = count >= 3 ? "major" : "minor";
    return [
      {
        category,
        count,
        tier,
        label: config.label,
        name: tier === "major" ? config.majorName : config.minorName,
        effect: tier === "major" ? config.majorEffect : config.minorEffect,
      },
    ];
  });

  return {
    counts,
    active,
    nextHints: createNextSynergyHints(counts),
  };
}

export function getSkillSynergyRuntime(skillBar: readonly SkillSlot[]): SkillSynergyRuntime {
  const state = createSkillSynergyState(skillBar);
  return state.active.reduce<SkillSynergyRuntime>(
    (runtime, synergy) => {
      const config = SkillSynergyConfigs[synergy.category];
      const bonus = config.runtime[synergy.tier];
      return {
        skillDamageBonus: runtime.skillDamageBonus + (bonus.skillDamageBonus ?? 0),
        skillCooldownReduction: runtime.skillCooldownReduction + (bonus.skillCooldownReduction ?? 0),
        skillMoveSpeedBonus: runtime.skillMoveSpeedBonus + (bonus.skillMoveSpeedBonus ?? 0),
        skillDamageReduction: Math.max(runtime.skillDamageReduction, bonus.skillDamageReduction ?? 0),
        healMultiplier: runtime.healMultiplier + (bonus.healMultiplier ?? 0),
        controlDamageBonus: runtime.controlDamageBonus + (bonus.controlDamageBonus ?? 0),
        controlQiRestore: runtime.controlQiRestore + (bonus.controlQiRestore ?? 0),
        attackKillCooldownRefundMs: runtime.attackKillCooldownRefundMs + (bonus.attackKillCooldownRefundMs ?? 0),
        mobilityDashCooldownRefundMs: runtime.mobilityDashCooldownRefundMs + (bonus.mobilityDashCooldownRefundMs ?? 0),
        mobilityDashAttackBonus: Math.max(runtime.mobilityDashAttackBonus, bonus.mobilityDashAttackBonus ?? 0),
        defenseThornsDamage: Math.max(runtime.defenseThornsDamage, bonus.defenseThornsDamage ?? 0),
        defenseThornsPoiseDamage: Math.max(runtime.defenseThornsPoiseDamage, bonus.defenseThornsPoiseDamage ?? 0),
        sustainRescueHealRatio: Math.max(runtime.sustainRescueHealRatio, bonus.sustainRescueHealRatio ?? 0),
        specialEchoDamageRatio: Math.max(runtime.specialEchoDamageRatio, bonus.specialEchoDamageRatio ?? 0),
      };
    },
    { ...EmptySkillSynergyRuntime },
  );
}

export function getSkillSynergyTier(
  skillBar: readonly SkillSlot[],
  category: SkillSynergyCategory,
): SkillSynergyTier | null {
  return createSkillSynergyState(skillBar).active.find((synergy) => synergy.category === category)?.tier ?? null;
}

export function getSkillSynergyActivationChange(
  previous: SkillSynergyState,
  next: SkillSynergyState,
): ActiveSkillSynergy | null {
  const previousByCategory = new Map(previous.active.map((synergy) => [synergy.category, synergy]));
  return (
    next.active.find((synergy) => {
      const previousSynergy = previousByCategory.get(synergy.category);
      return !previousSynergy || previousSynergy.tier !== synergy.tier;
    }) ?? null
  );
}

export function formatSkillSynergyHudLabels(state: SkillSynergyState): string[] {
  return state.active.map((synergy) => `${synergy.name}: ${synergy.effect}`);
}

export function getSkillSynergyCandidateHint(category: SkillRewardCategory, currentCount: number): string {
  if (!isSkillSynergyCategory(category)) return "\u4e0d\u53c2\u4e0e\u6d41\u6d3e\u7f81\u7eca";
  const config = SkillSynergyConfigs[category];
  if (currentCount <= 0) return `${config.label}\u6d41\u6d3e\u8d77\u70b9`;
  if (currentCount === 1) return `\u518d\u62ff\u4e00\u672c\u6fc0\u6d3b${config.minorName}`;
  if (currentCount === 2) return `\u518d\u62ff\u4e00\u672c\u6fc0\u6d3b${config.majorName}`;
  return `${config.majorName}\u5df2\u6210\u578b`;
}

function getRandomSkillCategoryCounts(skillBar: readonly SkillSlot[]): Partial<Record<SkillSynergyCategory, number>> {
  const counts: Partial<Record<SkillSynergyCategory, number>> = {};
  for (const entry of getRandomSkillSlots(skillBar)) {
    const category = getSkillRewardMetadata(entry.skillId).category;
    if (!isSkillSynergyCategory(category)) continue;
    counts[category] = (counts[category] ?? 0) + 1;
  }
  return counts;
}

function createNextSynergyHints(counts: Partial<Record<SkillSynergyCategory, number>>): string[] {
  return SkillSynergyCategoryOrder.flatMap((category) => {
    const count = counts[category] ?? 0;
    if (count <= 0 || count >= 3) return [];
    return [getSkillSynergyCandidateHint(category, count)];
  });
}

function isSkillSynergyCategory(category: SkillRewardCategory): category is SkillSynergyCategory {
  return category !== "stat";
}
