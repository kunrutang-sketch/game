import type { PlayerArtVariantId } from "../assets/PlayerArt";
import { SkillConfigs, type SkillId, type SkillSlot } from "../config/GameConfig";
import type { EncounterRewardKind } from "../game/EncounterConfig";
import { getCharacterManualRewardPreference } from "../game/CharacterIdentity";
import { DefaultSectId, type SectId } from "../progression/SectBuilds";

export const SkillBarSlotCount = 6;
export const FixedSkillSlotCount = 3;
export const RandomSkillSlotCount = SkillBarSlotCount - FixedSkillSlotCount;
export const MaxSkillUpgradeLevel = 3;

export type SkillLevels = Partial<Record<SkillId, number>>;

export type SkillStatRewardId =
  | "maxHealth"
  | "maxQi"
  | "damage"
  | "speed"
  | "weaponDamage"
  | "weaponPoise"
  | "weaponTempo";
export type SkillRewardCategory = "attack" | "defense" | "mobility" | "control" | "sustain" | "special" | "stat";

export interface SkillRewardMetadata {
  category: SkillRewardCategory;
  categoryLabel: string;
  recommendation: string;
}

export interface SkillUpgradeRuntime {
  attackDamageMultiplier: number;
  attackPoiseMultiplier: number;
  attackRangeMultiplier: number;
  cooldownReduction: number;
}

interface SkillUpgradeStep extends Partial<SkillUpgradeRuntime> {
  description: string;
}

export interface SkillRewardStats {
  skillMaxHealthBonus: number;
  skillMaxQiBonus: number;
  skillDamageBonus: number;
  skillMoveSpeedBonus: number;
  skillWeaponDamageBonus: number;
  skillWeaponPoiseDamageBonus: number;
  skillWeaponCooldownReduction: number;
}

export const EmptySkillRewardStats: SkillRewardStats = {
  skillMaxHealthBonus: 0,
  skillMaxQiBonus: 0,
  skillDamageBonus: 0,
  skillMoveSpeedBonus: 0,
  skillWeaponDamageBonus: 0,
  skillWeaponPoiseDamageBonus: 0,
  skillWeaponCooldownReduction: 0,
};

export interface SkillRewardOfferHistory {
  offersWithoutDefense: number;
  offersWithoutMobility: number;
}

export const EmptySkillRewardOfferHistory: SkillRewardOfferHistory = {
  offersWithoutDefense: 0,
  offersWithoutMobility: 0,
};

export interface SkillRewardState {
  skillBar: SkillSlot[];
  skillLevels: SkillLevels;
  skillRewardStats: SkillRewardStats;
  playerVariantId?: PlayerArtVariantId;
  healthRatio?: number;
  offerHistory?: SkillRewardOfferHistory;
}

export type SkillRewardOption =
  | {
      kind: "newSkill";
      skillId: SkillId;
      label: string;
      description: string;
      category: SkillRewardCategory;
      categoryLabel: string;
      recommendation: string;
    }
  | {
      kind: "upgradeSkill";
      skillId: SkillId;
      nextLevel: number;
      label: string;
      description: string;
      category: SkillRewardCategory;
      categoryLabel: string;
      recommendation: string;
    }
  | {
      kind: "stat";
      statId: SkillStatRewardId;
      label: string;
      description: string;
      category: SkillRewardCategory;
      categoryLabel: string;
      recommendation: string;
    };

export const RandomSkillPool: readonly SkillId[] = [
  "inkBurst",
  "shadowStep",
  "inkRain",
  "ironWall",
  "bladeStorm",
  "phantomBlade",
  "rejuvenation",
  "soulDart",
  "silkBind",
  "bloodBlade",
  "windStep",
  "shockPalm",
];

export const SectSkillLoadouts: Record<SectId, readonly [SkillId, SkillId, SkillId]> = {
  wanderingSword: ["swordDash", "swordBreak", "swordRain"],
  ironTemple: ["vajraStep", "arhatQuake", "demonSubdue"],
  cloudStep: ["flowerStep", "windPierce", "petalFlurry"],
  tangMechanism: ["boltVolley", "smokeTrap", "pearBlossom"],
  fiveVenom: ["guBell", "poisonMistStep", "guSwarm"],
  lotusHealer: ["lotusStep", "meridianSeal", "lotusSanctuary"],
};

const RewardKindSkillWeights: Record<EncounterRewardKind, readonly SkillId[]> = {
  attack: ["bladeStorm", "inkBurst", "inkRain", "soulDart", "bloodBlade", "phantomBlade", "shockPalm", "windStep"],
  defense: ["ironWall", "rejuvenation", "shockPalm", "silkBind", "shadowStep", "phantomBlade", "inkBurst"],
  supply: ["rejuvenation", "ironWall", "windStep", "shadowStep", "silkBind", "inkBurst", "phantomBlade"],
  mobility: ["shadowStep", "windStep", "soulDart", "bladeStorm", "phantomBlade", "inkRain", "silkBind"],
  qi: ["inkRain", "phantomBlade", "windStep", "rejuvenation", "inkBurst", "soulDart", "shockPalm"],
  rare: ["phantomBlade", "bloodBlade", "soulDart", "shockPalm", "windStep", "silkBind", "rejuvenation", "bladeStorm"],
};

const SkillRewardPityThreshold = 2;
const LowHealthRewardRatio = 0.42;

const StatRewards: Record<SkillStatRewardId, { label: string; description: string; recommendation?: string }> = {
  maxHealth: { label: "\u6c14\u8840\u4e0a\u9650", description: "+18 \u6c14\u8840\u4e0a\u9650" },
  maxQi: { label: "\u5185\u529b\u4e0a\u9650", description: "+12 \u5185\u529b\u4e0a\u9650" },
  damage: { label: "\u653b\u52bf", description: "+5% \u5168\u4f24\u5bb3" },
  speed: { label: "\u8eab\u6cd5", description: "+4% \u79fb\u52a8\u901f\u5ea6" },
  weaponDamage: {
    label: "\u4e3b\u6b66\u5668\u7cbe\u4fee",
    description: "+8% \u4e3b\u6b66\u5668\u666e\u653b\u4f24\u5bb3",
    recommendation:
      "\u4e0d\u6362\u5175\u5668\uff0c\u628a\u5f53\u524d\u95e8\u6d3e\u4e3b\u6b66\u5668\u7684\u7a33\u5b9a\u8f93\u51fa\u62c9\u9ad8",
  },
  weaponPoise: {
    label: "\u7834\u52bf\u624b\u6cd5",
    description: "+12% \u4e3b\u6b66\u5668\u666e\u653b\u7834\u52bf",
    recommendation: "\u9002\u5408\u56f4\u7ed5\u672c\u95e8\u6b66\u5668\u6253\u7cbe\u82f1\u3001\u7834\u9738\u4f53",
  },
  weaponTempo: {
    label: "\u8d77\u843d\u8eab\u6cd5",
    description: "\u4e3b\u6b66\u5668\u8f7b/\u91cd\u51fb\u51b7\u5374 -6%",
    recommendation:
      "\u4e0d\u6539\u53d8\u6b66\u5668\u7c7b\u578b\uff0c\u8ba9\u672c\u95e8\u62db\u5f0f\u5faa\u73af\u66f4\u987a",
  },
};

const StatRewardOrder: readonly SkillStatRewardId[] = [
  "maxHealth",
  "maxQi",
  "damage",
  "speed",
  "weaponDamage",
  "weaponPoise",
  "weaponTempo",
];

const CategoryLabels: Record<SkillRewardCategory, string> = {
  attack: "\u653b\u51fb",
  defense: "\u9632\u5fa1",
  mobility: "\u8eab\u6cd5",
  control: "\u63a7\u5236",
  sustain: "\u7eed\u822a",
  special: "\u5947\u672f",
  stat: "\u5c5e\u6027",
};

const SkillRewardMetadataBySkill: Partial<Record<SkillId, Omit<SkillRewardMetadata, "categoryLabel">>> = {
  inkBurst: { category: "attack", recommendation: "\u6e05\u7fa4\u901a\u7528\uff0c\u63a7\u4f4f\u540e\u6536\u5272" },
  shadowStep: { category: "mobility", recommendation: "\u9002\u5408\u8fdc\u7a0b\u548c\u8106\u76ae\u8131\u56f0" },
  inkRain: { category: "control", recommendation: "\u9002\u5408\u6b63\u9762\u6247\u5f62\u538b\u5236" },
  ironWall: { category: "defense", recommendation: "\u9002\u5408\u8fd1\u6218\u548c\u7cbe\u82f1\u538b\u529b" },
  bladeStorm: { category: "attack", recommendation: "\u9002\u5408\u8fd1\u8eab\u6e05\u573a\u548c\u56f4\u6218" },
  phantomBlade: {
    category: "special",
    recommendation: "\u9002\u5408\u6301\u7eed\u8f93\u51fa\u548c\u5206\u6563\u538b\u529b",
  },
  rejuvenation: {
    category: "sustain",
    recommendation: "\u9002\u5408\u5c3c\u59d1\u3001\u5510\u95e8\u7b49\u7eed\u822a\u7ebf",
  },
  soulDart: { category: "attack", recommendation: "\u9002\u5408\u5510\u95e8\u548c\u8fdc\u7a0b\u8865\u5200" },
  silkBind: { category: "control", recommendation: "\u9002\u5408\u6b66\u50e7\u3001\u5510\u95e8\u63a7\u573a" },
  bloodBlade: {
    category: "sustain",
    recommendation: "\u9002\u5408\u5251\u5ba2\u3001\u5973\u4fa0\u7684\u5438\u8840\u7206\u53d1",
  },
  windStep: {
    category: "mobility",
    recommendation: "\u9002\u5408\u5973\u4fa0\u3001\u5510\u95e8\u62c9\u626f\u51cf\u51b7\u5374",
  },
  shockPalm: {
    category: "defense",
    recommendation: "\u9002\u5408\u6253\u65ad\u7cbe\u82f1\u548c\u591c\u4e3b\u51fa\u624b",
  },
};

const DefaultSkillUpgradeRuntime: SkillUpgradeRuntime = {
  attackDamageMultiplier: 1,
  attackPoiseMultiplier: 1,
  attackRangeMultiplier: 1,
  cooldownReduction: 0,
};

const SkillUpgradeRoutes: Partial<Record<SkillId, readonly [SkillUpgradeStep, SkillUpgradeStep, SkillUpgradeStep]>> = {
  inkBurst: [
    {
      description: "\u8303\u56f4 +12%\uff0c\u7834\u52bf +10%",
      attackPoiseMultiplier: 1.1,
      attackRangeMultiplier: 1.12,
      cooldownReduction: 0.04,
    },
    {
      description: "\u547d\u4e2d\u540e\u8ffd\u52a0\u58a8\u6d6a\u4f59\u9707",
      attackDamageMultiplier: 1.04,
      attackPoiseMultiplier: 1.1,
      attackRangeMultiplier: 1.16,
      cooldownReduction: 0.06,
    },
    {
      description: "\u4f59\u9707\u6269\u5927\uff0c\u4e2d\u5fc3\u654c\u4eba\u989d\u5916\u53d7\u521b",
      attackDamageMultiplier: 1.08,
      attackPoiseMultiplier: 1.15,
      attackRangeMultiplier: 1.22,
      cooldownReduction: 0.08,
    },
  ],
  shadowStep: [
    {
      description: "\u8ddd\u79bb +25\uff0c\u65e0\u654c\u5ef6\u957f",
      cooldownReduction: 0.06,
    },
    {
      description: "\u843d\u70b9\u8ffd\u52a0\u5f71\u88ad",
      cooldownReduction: 0.08,
    },
    {
      description: "\u843d\u70b9\u5f71\u88ad\u51cf\u5c11\u5176\u4ed6\u6280\u80fd\u51b7\u5374",
      cooldownReduction: 0.1,
    },
  ],
  inkRain: [
    {
      description: "\u591a\u4e00\u6bb5\u58a8\u96e8",
      attackRangeMultiplier: 1.05,
      cooldownReduction: 0.04,
    },
    {
      description: "\u6247\u5f62\u66f4\u5bbd\uff0c\u538b\u5236\u9762\u66f4\u7a33",
      attackDamageMultiplier: 1.05,
      attackRangeMultiplier: 1.15,
      cooldownReduction: 0.06,
    },
    {
      description: "\u672b\u6bb5\u7275\u5f15\u7834\u52bf",
      attackDamageMultiplier: 1.08,
      attackPoiseMultiplier: 1.2,
      attackRangeMultiplier: 1.16,
      cooldownReduction: 0.08,
    },
  ],
  ironWall: [
    {
      description: "\u6301\u7eed\u65f6\u95f4 +0.4 \u79d2\uff0c\u51cf\u4f24\u63d0\u9ad8",
      cooldownReduction: 0.05,
    },
    {
      description: "\u5f00\u542f\u65f6\u53cd\u9707\u5468\u56f4\u654c\u4eba",
      cooldownReduction: 0.07,
    },
    {
      description: "\u7ed3\u675f\u524d\u518d\u9707\u4e00\u6b21\uff0c\u9738\u4f53\u66f4\u4e45",
      cooldownReduction: 0.09,
    },
  ],
  bladeStorm: [
    {
      description: "\u65cb\u8f6c +1 \u6bb5",
      attackPoiseMultiplier: 1.05,
      attackRangeMultiplier: 1.05,
      cooldownReduction: 0.04,
    },
    {
      description: "\u65cb\u8f6c\u7275\u5f15\u654c\u4eba",
      attackDamageMultiplier: 1.05,
      attackPoiseMultiplier: 1.08,
      attackRangeMultiplier: 1.1,
      cooldownReduction: 0.06,
    },
    {
      description: "\u6536\u62db\u8ffd\u52a0\u7206\u53d1\u65a9",
      attackDamageMultiplier: 1.08,
      attackPoiseMultiplier: 1.1,
      attackRangeMultiplier: 1.12,
      cooldownReduction: 0.08,
    },
  ],
  phantomBlade: [
    {
      description: "\u5206\u8eab\u653b\u51fb +2 \u6b21",
      cooldownReduction: 0.04,
    },
    {
      description: "\u5206\u8eab\u81ea\u52a8\u8ffd\u51fb\u9644\u8fd1\u654c\u4eba",
      attackDamageMultiplier: 1.05,
      attackRangeMultiplier: 1.12,
      cooldownReduction: 0.06,
    },
    {
      description: "\u5206\u8eab\u7ec8\u51fb\u53cc\u65a9",
      attackDamageMultiplier: 1.08,
      attackRangeMultiplier: 1.15,
      cooldownReduction: 0.08,
    },
  ],
  rejuvenation: [
    {
      description: "\u6cbb\u7597\u591a 1 \u8df3",
      cooldownReduction: 0.05,
    },
    {
      description: "\u6cbb\u7597\u671f\u95f4\u83b7\u5f97\u51cf\u4f24",
      cooldownReduction: 0.07,
    },
    {
      description: "\u4f4e\u8840\u91cf\u65f6\u989d\u5916\u6025\u6551",
      cooldownReduction: 0.1,
    },
  ],
  soulDart: [
    {
      description: "\u98de\u9556 +2 \u679a",
      attackRangeMultiplier: 1.05,
      cooldownReduction: 0.04,
    },
    {
      description: "\u6b8b\u8840\u65a9\u6740\u4f24\u5bb3\u63d0\u9ad8",
      attackDamageMultiplier: 1.05,
      attackRangeMultiplier: 1.08,
      cooldownReduction: 0.06,
    },
    {
      description: "\u547d\u4e2d\u540e\u5f39\u5c04\u4e00\u6b21",
      attackDamageMultiplier: 1.08,
      attackRangeMultiplier: 1.1,
      cooldownReduction: 0.08,
    },
  ],
  silkBind: [
    {
      description: "\u8303\u56f4 +15%\uff0c\u7275\u5f15\u589e\u5f3a",
      attackPoiseMultiplier: 1.1,
      attackRangeMultiplier: 1.15,
      cooldownReduction: 0.04,
    },
    {
      description: "\u5b9a\u8eab\u66f4\u4e45",
      attackPoiseMultiplier: 1.15,
      attackRangeMultiplier: 1.18,
      cooldownReduction: 0.06,
    },
    {
      description: "\u5ef6\u8fdf\u4e8c\u6b21\u6536\u675f",
      attackDamageMultiplier: 1.05,
      attackPoiseMultiplier: 1.2,
      attackRangeMultiplier: 1.22,
      cooldownReduction: 0.08,
    },
  ],
  bloodBlade: [
    {
      description: "\u81ea\u635f\u964d\u4f4e\uff0c\u5438\u8840\u63d0\u9ad8",
      attackDamageMultiplier: 1.05,
      cooldownReduction: 0.04,
    },
    {
      description: "\u4f4e\u8840\u91cf\u5438\u8840\u589e\u5f3a",
      attackDamageMultiplier: 1.1,
      cooldownReduction: 0.06,
    },
    {
      description: "\u7ec8\u51fb\u8ffd\u52a0\u8840\u6d6a",
      attackDamageMultiplier: 1.16,
      cooldownReduction: 0.08,
    },
  ],
  windStep: [
    {
      description: "\u8eab\u6cd5\u6301\u7eed\u66f4\u4e45",
      cooldownReduction: 0.04,
    },
    {
      description: "\u989d\u5916\u524a\u51cf\u5176\u4ed6\u6280\u80fd\u51b7\u5374",
      cooldownReduction: 0.06,
    },
    {
      description: "\u95ea\u907f\u540e\u77ed\u65f6\u52a0\u653b",
      cooldownReduction: 0.09,
    },
  ],
  shockPalm: [
    {
      description: "\u7834\u52bf\u548c\u6253\u65ad\u589e\u5f3a",
      attackPoiseMultiplier: 1.15,
      attackRangeMultiplier: 1.05,
      cooldownReduction: 0.04,
    },
    {
      description: "\u638c\u52b2\u8ffd\u52a0\u4f59\u6ce2",
      attackDamageMultiplier: 1.05,
      attackPoiseMultiplier: 1.18,
      attackRangeMultiplier: 1.08,
      cooldownReduction: 0.06,
    },
    {
      description: "\u6253\u65ad\u654c\u4eba\u8fd4\u8fd8\u5185\u529b",
      attackDamageMultiplier: 1.08,
      attackPoiseMultiplier: 1.25,
      attackRangeMultiplier: 1.1,
      cooldownReduction: 0.08,
    },
  ],
};

const StatRewardMetadata: SkillRewardMetadata = {
  category: "stat",
  categoryLabel: CategoryLabels.stat,
  recommendation:
    "\u4e0d\u5360\u6280\u80fd\u683c\uff0c\u9002\u5408\u968f\u673a\u683c\u5df2\u6210\u578b\u540e\u8865\u5f3a",
};

export function createInitialSkillBar(sectId: SectId = DefaultSectId): SkillSlot[] {
  const fixed = SectSkillLoadouts[sectId] ?? SectSkillLoadouts[DefaultSectId];
  return [...fixed, ...Array<SkillSlot>(RandomSkillSlotCount).fill(null)];
}

export function applySectSkillLoadout(skillBar: readonly SkillSlot[], sectId: SectId): SkillSlot[] {
  const fixed = SectSkillLoadouts[sectId] ?? SectSkillLoadouts[DefaultSectId];
  const next = normalizeSkillBar(skillBar);
  for (let slot = 0; slot < FixedSkillSlotCount; slot++) {
    next[slot] = fixed[slot];
  }
  return next;
}

export function isFixedSkillSlot(slot: number): boolean {
  return slot >= 0 && slot < FixedSkillSlotCount;
}

export function isRandomSkillSlot(slot: number): boolean {
  return slot >= FixedSkillSlotCount && slot < SkillBarSlotCount;
}

export function getRandomSkillSlots(skillBar: readonly SkillSlot[]): Array<{ slot: number; skillId: SkillId }> {
  const slots: Array<{ slot: number; skillId: SkillId }> = [];
  for (let slot = FixedSkillSlotCount; slot < SkillBarSlotCount; slot++) {
    const skillId = skillBar[slot];
    if (skillId) slots.push({ slot, skillId });
  }
  return slots;
}

export function getFirstEmptyRandomSkillSlot(skillBar: readonly SkillSlot[]): number | null {
  for (let slot = FixedSkillSlotCount; slot < SkillBarSlotCount; slot++) {
    if (!skillBar[slot]) return slot;
  }
  return null;
}

export function equipRandomSkill(skillBar: readonly SkillSlot[], skillId: SkillId): SkillSlot[] | null {
  const slot = getFirstEmptyRandomSkillSlot(skillBar);
  if (slot === null) return null;
  const next = normalizeSkillBar(skillBar);
  next[slot] = skillId;
  return next;
}

export function replaceRandomSkill(skillBar: readonly SkillSlot[], slot: number, skillId: SkillId): SkillSlot[] {
  if (!isRandomSkillSlot(slot)) return normalizeSkillBar(skillBar);
  const next = normalizeSkillBar(skillBar);
  next[slot] = skillId;
  return next;
}

export function getSkillUpgradeLevel(skillLevels: SkillLevels, skillId: SkillId): number {
  return Math.max(0, Math.min(MaxSkillUpgradeLevel, skillLevels[skillId] ?? 0));
}

export function getSkillUpgradeDescription(skillId: SkillId, level: number): string {
  const step = getSkillUpgradeStep(skillId, level);
  return step?.description ?? "\u4f24\u5bb3\u548c\u51b7\u5374\u5c0f\u5e45\u63d0\u5347";
}

export function getSkillUpgradeRuntime(skillId: SkillId, level: number): SkillUpgradeRuntime {
  const step = getSkillUpgradeStep(skillId, level);
  return {
    attackDamageMultiplier: step?.attackDamageMultiplier ?? DefaultSkillUpgradeRuntime.attackDamageMultiplier,
    attackPoiseMultiplier: step?.attackPoiseMultiplier ?? DefaultSkillUpgradeRuntime.attackPoiseMultiplier,
    attackRangeMultiplier: step?.attackRangeMultiplier ?? DefaultSkillUpgradeRuntime.attackRangeMultiplier,
    cooldownReduction: step?.cooldownReduction ?? DefaultSkillUpgradeRuntime.cooldownReduction,
  };
}

function getSkillUpgradeStep(skillId: SkillId, level: number): SkillUpgradeStep | null {
  const normalizedLevel = Math.max(0, Math.min(MaxSkillUpgradeLevel, Math.floor(level)));
  if (normalizedLevel <= 0) return null;
  return SkillUpgradeRoutes[skillId]?.[normalizedLevel - 1] ?? null;
}

export function upgradeSkillLevel(skillLevels: SkillLevels, skillId: SkillId): SkillLevels {
  const nextLevel = Math.min(MaxSkillUpgradeLevel, getSkillUpgradeLevel(skillLevels, skillId) + 1);
  return { ...skillLevels, [skillId]: nextLevel };
}

export function applySkillStatReward(stats: SkillRewardStats, statId: SkillStatRewardId): SkillRewardStats {
  switch (statId) {
    case "maxHealth":
      return { ...stats, skillMaxHealthBonus: stats.skillMaxHealthBonus + 18 };
    case "maxQi":
      return { ...stats, skillMaxQiBonus: stats.skillMaxQiBonus + 12 };
    case "damage":
      return { ...stats, skillDamageBonus: stats.skillDamageBonus + 0.05 };
    case "speed":
      return { ...stats, skillMoveSpeedBonus: stats.skillMoveSpeedBonus + 0.04 };
    case "weaponDamage":
      return { ...stats, skillWeaponDamageBonus: stats.skillWeaponDamageBonus + 0.08 };
    case "weaponPoise":
      return { ...stats, skillWeaponPoiseDamageBonus: stats.skillWeaponPoiseDamageBonus + 0.12 };
    case "weaponTempo":
      return { ...stats, skillWeaponCooldownReduction: stats.skillWeaponCooldownReduction + 0.06 };
  }
}

export function getSkillRewardMetadata(skillId: SkillId): SkillRewardMetadata {
  const metadata = SkillRewardMetadataBySkill[skillId] ?? {
    category: "special" as const,
    recommendation: "\u901a\u7528\u79d8\u7c4d",
  };
  return {
    ...metadata,
    categoryLabel: CategoryLabels[metadata.category],
  };
}

export function getSkillRewardOptions(
  state: SkillRewardState,
  rewardKind: EncounterRewardKind,
  seed: number,
): SkillRewardOption[] {
  const ownedRandom = getRandomSkillSlots(state.skillBar).map((entry) => entry.skillId);
  const hasEmptySlot = getFirstEmptyRandomSkillSlot(state.skillBar) !== null;
  const newSkillOptions = getRecommendedNewSkillIds(state, rewardKind, seed, hasEmptySlot ? 3 : 1).map((skillId) =>
    createNewSkillOption(skillId, state),
  );
  const upgradeOptions = rotateBySeed(
    ownedRandom.filter((skillId) => getSkillUpgradeLevel(state.skillLevels, skillId) < MaxSkillUpgradeLevel),
    seed + 3,
  ).map((skillId) => createUpgradeSkillOption(skillId, getSkillUpgradeLevel(state.skillLevels, skillId) + 1));
  const statOptions = rotateBySeed([...StatRewardOrder], seed + 9).map(createStatOption);

  const result: SkillRewardOption[] = [];
  if (hasEmptySlot) {
    result.push(...newSkillOptions.slice(0, 2));
    if (upgradeOptions[0]) result.push(upgradeOptions[0]);
    result.push(...newSkillOptions.slice(2));
  } else {
    if (newSkillOptions[0]) result.push(newSkillOptions[0]);
    if (upgradeOptions[0]) result.push(upgradeOptions[0]);
    result.push(statOptions[0]);
  }

  for (const option of [...newSkillOptions, ...upgradeOptions, ...statOptions]) {
    if (result.length >= 3) break;
    if (!hasEquivalentOption(result, option)) result.push(option);
  }

  return result.slice(0, 3);
}

export function getNextSkillRewardOfferHistory(
  history: SkillRewardOfferHistory = EmptySkillRewardOfferHistory,
  options: readonly SkillRewardOption[],
): SkillRewardOfferHistory {
  const offeredCategories = new Set(
    options.filter((option) => option.kind !== "stat").map((option) => option.category),
  );
  return {
    offersWithoutDefense: offeredCategories.has("defense") ? 0 : history.offersWithoutDefense + 1,
    offersWithoutMobility: offeredCategories.has("mobility") ? 0 : history.offersWithoutMobility + 1,
  };
}

function normalizeSkillBar(skillBar: readonly SkillSlot[]): SkillSlot[] {
  return Array.from({ length: SkillBarSlotCount }, (_, slot) => skillBar[slot] ?? null);
}

function rotateBySeed<T>(items: readonly T[], seed: number): T[] {
  if (items.length <= 1) return [...items];
  const offset = positiveModulo(seed, items.length);
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

interface RewardCandidate {
  skillId: SkillId;
  category: SkillRewardCategory;
  score: number;
  tieBreaker: number;
}

function getRecommendedNewSkillIds(
  state: SkillRewardState,
  rewardKind: EncounterRewardKind,
  seed: number,
  count: number,
): SkillId[] {
  const ownedSet = new Set(getRandomSkillSlots(state.skillBar).map((entry) => entry.skillId));
  const candidates = RandomSkillPool.filter((skillId) => !ownedSet.has(skillId));
  if (count <= 0 || candidates.length === 0) return [];

  const ranked = candidates
    .map((skillId) => createRewardCandidate(skillId, state, rewardKind, seed))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.tieBreaker - a.tieBreaker ||
        RandomSkillPool.indexOf(a.skillId) - RandomSkillPool.indexOf(b.skillId),
    );
  const selected: RewardCandidate[] = [];

  for (const category of getForcedRewardCategories(state)) {
    const forced = ranked.find(
      (candidate) => candidate.category === category && !selected.some((item) => item.skillId === candidate.skillId),
    );
    if (forced && selected.length < count) selected.push(forced);
  }

  while (selected.length < count) {
    const next = chooseNextRewardCandidate(ranked, selected, count);
    if (!next) break;
    selected.push(next);
  }

  return selected.map((candidate) => candidate.skillId);
}

function createRewardCandidate(
  skillId: SkillId,
  state: SkillRewardState,
  rewardKind: EncounterRewardKind,
  seed: number,
): RewardCandidate {
  const metadata = getSkillRewardMetadata(skillId);
  return {
    skillId,
    category: metadata.category,
    score: getNewSkillScore(skillId, metadata.category, state, rewardKind),
    tieBreaker: getSeededSkillJitter(skillId, seed),
  };
}

function getNewSkillScore(
  skillId: SkillId,
  category: SkillRewardCategory,
  state: SkillRewardState,
  rewardKind: EncounterRewardKind,
): number {
  const preference = getCharacterManualRewardPreference(state.playerVariantId ?? "default");
  const categoryCounts = getOwnedRandomCategoryCounts(state.skillBar);
  const ownedCategoryCount = categoryCounts[category] ?? 0;
  let score = 100;

  score += getRewardKindSkillBonus(skillId, rewardKind);
  score += (preference.categories[category] ?? 0) * 18;
  score += (preference.skills[skillId] ?? 0) * 16;
  score -= ownedCategoryCount * 24;
  if (ownedCategoryCount >= 2) score -= 36;

  if (isLowHealthRewardState(state)) {
    if (category === "sustain") score += 44;
    if (category === "defense") score += 38;
    if (category === "mobility") score += 26;
    if (category === "control") score += 10;
    if (skillId === "rejuvenation") score += 16;
    if (skillId === "ironWall") score += 14;
    if (skillId === "windStep" || skillId === "shadowStep") score += 10;
  }

  if (!hasOwnedRandomCategory(state.skillBar, "defense") && category === "defense") score += 18;
  if (!hasOwnedRandomCategory(state.skillBar, "mobility") && category === "mobility") score += 18;
  if (!hasOwnedRandomCategory(state.skillBar, "control") && category === "control") score += 10;

  const history = state.offerHistory ?? EmptySkillRewardOfferHistory;
  if (history.offersWithoutDefense >= SkillRewardPityThreshold && category === "defense") score += 120;
  if (history.offersWithoutMobility >= SkillRewardPityThreshold && category === "mobility") score += 120;

  return score;
}

function getRewardKindSkillBonus(skillId: SkillId, rewardKind: EncounterRewardKind): number {
  const weighted = RewardKindSkillWeights[rewardKind] ?? RandomSkillPool;
  const index = weighted.indexOf(skillId);
  return index >= 0 ? Math.max(4, 34 - index * 4) : 0;
}

function isLowHealthRewardState(state: SkillRewardState): boolean {
  return typeof state.healthRatio === "number" && state.healthRatio > 0 && state.healthRatio <= LowHealthRewardRatio;
}

function getForcedRewardCategories(state: SkillRewardState): SkillRewardCategory[] {
  const history = state.offerHistory ?? EmptySkillRewardOfferHistory;
  const forced: SkillRewardCategory[] = [];
  if (history.offersWithoutDefense >= SkillRewardPityThreshold) forced.push("defense");
  if (history.offersWithoutMobility >= SkillRewardPityThreshold) forced.push("mobility");
  return forced;
}

function chooseNextRewardCandidate(
  ranked: readonly RewardCandidate[],
  selected: readonly RewardCandidate[],
  targetCount: number,
): RewardCandidate | null {
  const selectedIds = new Set(selected.map((candidate) => candidate.skillId));
  const remaining = ranked.filter((candidate) => !selectedIds.has(candidate.skillId));
  if (remaining.length === 0) return null;

  const categoryCounts = getCandidateCategoryCounts(selected);
  if (targetCount >= 3 && selected.length > 0) {
    const diversityPick = remaining.find((candidate) => !categoryCounts.has(candidate.category));
    if (diversityPick) return diversityPick;
  }

  const sameCategoryLimit = targetCount >= 3 ? 2 : targetCount;
  return (
    remaining.find((candidate) => (categoryCounts.get(candidate.category) ?? 0) < sameCategoryLimit) ?? remaining[0]
  );
}

function getCandidateCategoryCounts(candidates: readonly RewardCandidate[]): Map<SkillRewardCategory, number> {
  const counts = new Map<SkillRewardCategory, number>();
  for (const candidate of candidates) {
    counts.set(candidate.category, (counts.get(candidate.category) ?? 0) + 1);
  }
  return counts;
}

function getOwnedRandomCategoryCounts(skillBar: readonly SkillSlot[]): Partial<Record<SkillRewardCategory, number>> {
  const counts: Partial<Record<SkillRewardCategory, number>> = {};
  for (const entry of getRandomSkillSlots(skillBar)) {
    const category = getSkillRewardMetadata(entry.skillId).category;
    counts[category] = (counts[category] ?? 0) + 1;
  }
  return counts;
}

function hasOwnedRandomCategory(skillBar: readonly SkillSlot[], category: SkillRewardCategory): boolean {
  return getRandomSkillSlots(skillBar).some((entry) => getSkillRewardMetadata(entry.skillId).category === category);
}

function getSeededSkillJitter(skillId: SkillId, seed: number): number {
  let hash = positiveModulo(seed, 9973);
  for (let i = 0; i < skillId.length; i++) {
    hash = positiveModulo(hash * 31 + skillId.charCodeAt(i), 9973);
  }
  return (hash / 9973) * 12;
}

function createNewSkillOption(skillId: SkillId, state: SkillRewardState): SkillRewardOption {
  const config = SkillConfigs[skillId];
  const metadata = getSkillRewardMetadata(skillId);
  return {
    kind: "newSkill",
    skillId,
    label: config.label,
    description: config.desc,
    ...metadata,
    recommendation: `${metadata.recommendation}\uff1b${getBuildSynergyHint(metadata.category, state.skillBar)}`,
  };
}

function createUpgradeSkillOption(skillId: SkillId, nextLevel: number): SkillRewardOption {
  const config = SkillConfigs[skillId];
  const metadata = getSkillRewardMetadata(skillId);
  return {
    kind: "upgradeSkill",
    skillId,
    nextLevel,
    label: `${config.label}+${nextLevel}`,
    description: getSkillUpgradeDescription(skillId, nextLevel),
    ...metadata,
  };
}

function createStatOption(statId: SkillStatRewardId): Extract<SkillRewardOption, { kind: "stat" }> {
  const reward = StatRewards[statId];
  return {
    kind: "stat",
    statId,
    label: reward.label,
    description: reward.description,
    ...StatRewardMetadata,
    recommendation: reward.recommendation ?? StatRewardMetadata.recommendation,
  };
}

export function getSkillStatRewardOption(statId: SkillStatRewardId): Extract<SkillRewardOption, { kind: "stat" }> {
  return createStatOption(statId);
}

function hasEquivalentOption(options: readonly SkillRewardOption[], option: SkillRewardOption): boolean {
  return options.some((existing) => {
    if (existing.kind !== option.kind) return false;
    if (existing.kind === "stat" && option.kind === "stat") return existing.statId === option.statId;
    if (existing.kind !== "stat" && option.kind !== "stat") return existing.skillId === option.skillId;
    return false;
  });
}

function getBuildSynergyHint(category: SkillRewardCategory, skillBar: readonly SkillSlot[]): string {
  if (category === "stat") return "\u4e0d\u53c2\u4e0e\u6d41\u6d3e\u7f81\u7eca";
  const count = getOwnedRandomCategoryCounts(skillBar)[category] ?? 0;
  const label = CategoryLabels[category];
  if (count <= 0) return `${label}\u6d41\u6d3e\u8d77\u70b9`;
  if (count === 1) return `\u518d\u62ff\u4e00\u672c\u6fc0\u6d3b${label}\u5c0f\u6210`;
  if (count === 2) return `\u518d\u62ff\u4e00\u672c\u6fc0\u6d3b${label}\u5927\u6210`;
  return `${label}\u5927\u6210\u5df2\u6210\u578b`;
}
