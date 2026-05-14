import type { SkillRewardCategory, SkillStatRewardId } from "../combat/SkillLoadout";
import type { EncounterRewardKind } from "../game/EncounterConfig";
import { getCharacterTreasureTagWeight } from "../game/CharacterIdentity";
import type { PlayerArtVariantId } from "../assets/PlayerArt";

export type RunTreasureRarity = "common" | "rare" | "epic" | "legendary";
export type RunTreasureDropTier = "standard" | "elite" | "highRisk" | "nightlord";
export type RunTreasurePerformanceGrade = "normal" | "clean" | "flawless";
export type RunTreasureTag =
  | "attack"
  | "skill"
  | "poise"
  | "defense"
  | "mobility"
  | "sustain"
  | "control"
  | "poison"
  | "qi"
  | "rare";

export interface RunTreasureRuntime {
  damageBonus: number;
  skillDamageBonus: number;
  poiseDamageBonus: number;
  damageReduction: number;
  moveSpeedBonus: number;
  itemHealBonus: number;
  lowHealthDamageBonus: number;
  lowHealthLifeStealRatio: number;
  skillCooldownReduction: number;
  dashSkillDamageBonus: number;
  poiseBreakCooldownRefundMs: number;
  flawlessDamageBonus: number;
  flawlessWindowMs: number;
}

export interface RunTreasureConfig {
  label: string;
  shortLabel: string;
  rarity: RunTreasureRarity;
  tags: readonly RunTreasureTag[];
  description: string;
  effectLabel: string;
  playstyleLabel?: string;
  routeAffinityLabels?: readonly string[];
  runtime: Partial<RunTreasureRuntime>;
}

export interface RunTreasureRarityPresentation {
  label: string;
  color: number;
  textColor: string;
}

export interface RunTreasureConversionReward {
  statId: SkillStatRewardId;
  label: string;
  description: string;
}

export interface RunTreasureRewardInput {
  rewardKind: EncounterRewardKind;
  seed: number;
  ownedTreasureIds?: readonly RunTreasureId[];
  healthRatio?: number;
  skillCategories?: readonly SkillRewardCategory[];
  playerVariantId?: PlayerArtVariantId;
  dropTier?: RunTreasureDropTier;
  performanceGrade?: RunTreasurePerformanceGrade;
}

export const EmptyRunTreasureRuntime: RunTreasureRuntime = {
  damageBonus: 0,
  skillDamageBonus: 0,
  poiseDamageBonus: 0,
  damageReduction: 0,
  moveSpeedBonus: 0,
  itemHealBonus: 0,
  lowHealthDamageBonus: 0,
  lowHealthLifeStealRatio: 0,
  skillCooldownReduction: 0,
  dashSkillDamageBonus: 0,
  poiseBreakCooldownRefundMs: 0,
  flawlessDamageBonus: 0,
  flawlessWindowMs: 0,
};

export const RunTreasureLowHealthRatio = 0.42;
export const MaxRunTreasureSlots = 6;

const RunTreasureDropTierRarityScores: Record<RunTreasureDropTier, Record<RunTreasureRarity, number>> = {
  standard: { common: 8, rare: 4, epic: -16, legendary: -36 },
  elite: { common: -2, rare: 14, epic: 20, legendary: -14 },
  highRisk: { common: -8, rare: 10, epic: 34, legendary: 14 },
  nightlord: { common: -16, rare: 4, epic: 34, legendary: 42 },
};

const RunTreasurePerformanceRarityScores: Record<RunTreasurePerformanceGrade, Record<RunTreasureRarity, number>> = {
  normal: { common: 0, rare: 0, epic: 0, legendary: 0 },
  clean: { common: -4, rare: 3, epic: 8, legendary: 8 },
  flawless: { common: -8, rare: 4, epic: 14, legendary: 20 },
};

export const RunTreasureConfigs = {
  brokenSwordTassel: {
    label: "断剑穗",
    shortLabel: "剑穗",
    rarity: "common",
    tags: ["attack", "skill"],
    description: "残剑上取下的旧穗，招式更容易打出杀伤。",
    effectLabel: "技能伤害 +8%",
    runtime: { skillDamageBonus: 0.08 },
  },
  thunderSwordHeart: {
    label: "鸣雷剑胆",
    shortLabel: "雷胆",
    rarity: "epic",
    tags: ["attack", "skill", "poise", "rare"],
    description: "剑意如雷，适合把技能打成爆发和破势核心。",
    effectLabel: "技能伤害 +12%，破势 +10%",
    runtime: { skillDamageBonus: 0.12, poiseDamageBonus: 0.1, poiseBreakCooldownRefundMs: 1000 },
  },
  ironBuddhaBeads: {
    label: "铁佛珠",
    shortLabel: "佛珠",
    rarity: "common",
    tags: ["defense", "sustain"],
    description: "沉重佛珠压住气血，适合硬抗和稳扎稳打。",
    effectLabel: "常驻减伤 +5%，回复 +5%",
    runtime: { damageReduction: 0.05, itemHealBonus: 0.05 },
  },
  blackIronMirror: {
    label: "玄铁护心镜",
    shortLabel: "护心",
    rarity: "rare",
    tags: ["defense", "poise"],
    description: "贴身护心的玄铁片，越到精英战越稳定。",
    effectLabel: "常驻减伤 +8%，破势 +6%",
    runtime: { damageReduction: 0.08, poiseDamageBonus: 0.06 },
  },
  windBellPendant: {
    label: "风铃坠",
    shortLabel: "风铃",
    rarity: "common",
    tags: ["mobility", "skill"],
    description: "随步轻响，帮助频繁走位和轮转技能。",
    effectLabel: "移速 +7%，技能冷却 -2%",
    runtime: { moveSpeedBonus: 0.07, skillCooldownReduction: 0.02, dashSkillDamageBonus: 0.14 },
  },
  cloudTreadBoots: {
    label: "踏云履",
    shortLabel: "踏云",
    rarity: "rare",
    tags: ["mobility", "skill"],
    description: "靴底藏轻功暗纹，拉扯和追击都更顺。",
    effectLabel: "移速 +10%，技能冷却 -4%",
    runtime: { moveSpeedBonus: 0.1, skillCooldownReduction: 0.04, dashSkillDamageBonus: 0.22 },
  },
  bloodJadePendant: {
    label: "血玉佩",
    shortLabel: "血玉",
    rarity: "rare",
    tags: ["sustain", "attack", "rare"],
    description: "低血时玉色转赤，鼓励险中反杀。",
    effectLabel: "低血伤害 +18%，低血吸血 3.5%",
    runtime: { lowHealthDamageBonus: 0.18, lowHealthLifeStealRatio: 0.035 },
  },
  springJade: {
    label: "回春玉",
    shortLabel: "回春",
    rarity: "common",
    tags: ["sustain"],
    description: "温润小玉，能把每一口药和调息都变得更值。",
    effectLabel: "回复效果 +18%",
    runtime: { itemHealBonus: 0.18 },
  },
  hundredVenomSac: {
    label: "百毒囊",
    shortLabel: "毒囊",
    rarity: "common",
    tags: ["poison", "skill"],
    description: "暗器和毒功路线的底层宝物，适合持续压血。",
    effectLabel: "技能伤害 +6%，技能冷却 -2%",
    runtime: { skillDamageBonus: 0.06, skillCooldownReduction: 0.02 },
  },
  guMotherBell: {
    label: "蛊母铃",
    shortLabel: "蛊铃",
    rarity: "epic",
    tags: ["poison", "control", "skill", "rare"],
    description: "铃声扰心，适合异常、牵制和远程消耗。",
    effectLabel: "技能伤害 +9%，破势 +10%，冷却 -3%",
    runtime: { skillDamageBonus: 0.09, poiseDamageBonus: 0.1, skillCooldownReduction: 0.03 },
  },
  formationBreakingToken: {
    label: "破阵令",
    shortLabel: "破阵",
    rarity: "common",
    tags: ["poise", "attack"],
    description: "旧军令牌，专门提升打断精英出手的能力。",
    effectLabel: "破势 +16%",
    runtime: { poiseDamageBonus: 0.16, poiseBreakCooldownRefundMs: 800 },
  },
  mountainSealTalisman: {
    label: "镇岳符",
    shortLabel: "镇岳",
    rarity: "rare",
    tags: ["poise", "defense"],
    description: "符纸压身如山，正面硬破阵线更稳。",
    effectLabel: "破势 +12%，常驻减伤 +4%",
    runtime: { poiseDamageBonus: 0.12, damageReduction: 0.04 },
  },
  qiGatheringPendant: {
    label: "聚气坠",
    shortLabel: "聚气",
    rarity: "common",
    tags: ["qi", "skill"],
    description: "把散乱内息拢回经脉，适合频繁放招。",
    effectLabel: "技能冷却 -5%",
    runtime: { skillCooldownReduction: 0.05 },
  },
  moonShadowNeedleBox: {
    label: "月影针匣",
    shortLabel: "针匣",
    rarity: "rare",
    tags: ["control", "mobility", "skill"],
    description: "细针藏在月影里，远程牵制和走位同时成型。",
    effectLabel: "技能伤害 +8%，移速 +4%",
    runtime: { skillDamageBonus: 0.08, moveSpeedBonus: 0.04 },
  },
  lotusLifeLamp: {
    label: "莲生灯",
    shortLabel: "莲灯",
    rarity: "epic",
    tags: ["sustain", "defense", "rare"],
    description: "灯火护命，容错、回复和后期稳定性都很高。",
    effectLabel: "回复 +20%，常驻减伤 +5%",
    runtime: { itemHealBonus: 0.2, damageReduction: 0.05 },
  },
  ghostMarketCoin: {
    label: "鬼市钱",
    shortLabel: "鬼钱",
    rarity: "rare",
    tags: ["rare", "sustain", "mobility"],
    description: "暗市流通的旧钱，补给和身法路线都吃香。",
    effectLabel: "回复 +8%，移速 +6%，冷却 -2%",
    runtime: { itemHealBonus: 0.08, moveSpeedBonus: 0.06, skillCooldownReduction: 0.02 },
  },
  beaconWarToken: {
    label: "烽烟令",
    shortLabel: "烽烟",
    rarity: "common",
    tags: ["attack"],
    description: "号令一响，基础攻势更利落。",
    effectLabel: "全伤害 +5%",
    runtime: { damageBonus: 0.05, flawlessDamageBonus: 0.08, flawlessWindowMs: 5000 },
  },
  nightKingAsh: {
    label: "夜王灰",
    shortLabel: "夜灰",
    rarity: "legendary",
    tags: ["rare", "attack", "defense", "skill"],
    description: "夜中强敌遗灰，适合把冒险收益转成最终战强度。",
    effectLabel: "全伤害 +10%，技能伤害 +8%，减伤 +5%",
    runtime: {
      damageBonus: 0.1,
      skillDamageBonus: 0.08,
      damageReduction: 0.05,
      flawlessDamageBonus: 0.1,
      flawlessWindowMs: 4500,
    },
  },
  smugglerSmokeLedger: {
    label: "Smuggler Smoke Ledger",
    shortLabel: "Smoke Ledger",
    rarity: "rare",
    tags: ["mobility", "control", "skill", "rare"],
    description: "A canal black-market ledger that turns smoke exits and short dashes into skill windows.",
    effectLabel: "Move +6%, cooldown -3%, dash-skill burst +20%",
    playstyleLabel: "Smoke-step caster: dash through pressure, then cash the short skill burst window.",
    routeAffinityLabels: ["Canal Smuggler", "rain canal bridge", "Tangmen ranged"],
    runtime: { moveSpeedBonus: 0.06, skillCooldownReduction: 0.03, dashSkillDamageBonus: 0.2 },
  },
  rainBridgeHook: {
    label: "Rain Bridge Hook",
    shortLabel: "Bridge Hook",
    rarity: "common",
    tags: ["mobility", "control", "poise"],
    description: "A wet bridge hook for holding narrow lanes, clipping pursuit, and breaking poise while kiting.",
    effectLabel: "Move +4%, poise damage +7%",
    playstyleLabel: "Bridge kiter: hold a lane edge, drag elites through control, then break poise.",
    routeAffinityLabels: ["rain canal bridge", "narrow route fights"],
    runtime: { moveSpeedBonus: 0.04, poiseDamageBonus: 0.07 },
  },
  ferryLanternPass: {
    label: "Ferry Lantern Pass",
    shortLabel: "Ferry Pass",
    rarity: "epic",
    tags: ["mobility", "sustain", "rare"],
    description: "A ferry token for players who survive pursuit cleanly and turn escape routes into tempo.",
    effectLabel: "Move +8%, recovery +8%, flawless damage +6%",
    playstyleLabel: "Clean escape route: stay untouched long enough for flawless pressure to come online.",
    routeAffinityLabels: ["Canal Smuggler finale", "ferry crossing"],
    runtime: { moveSpeedBonus: 0.08, itemHealBonus: 0.08, flawlessDamageBonus: 0.06, flawlessWindowMs: 4200 },
  },
  sealedMeridianSlip: {
    label: "Sealed Meridian Slip",
    shortLabel: "Meridian Slip",
    rarity: "common",
    tags: ["qi", "defense"],
    description: "A temple seal note that rewards guarded casting under qi pressure instead of raw rushing.",
    effectLabel: "Cooldown -3.5%, damage reduction +2.5%",
    playstyleLabel: "Guarded caster: accept slower pressure, keep skills cycling, and avoid panic trades.",
    routeAffinityLabels: ["Temple Oath", "EmptyTemple counter"],
    runtime: { skillCooldownReduction: 0.035, damageReduction: 0.025 },
  },
  oathGraveBell: {
    label: "Oath Grave Bell",
    shortLabel: "Oath Bell",
    rarity: "epic",
    tags: ["defense", "sustain", "qi", "rare"],
    description: "A grave-field vow bell that turns defensive patience into low-health recovery pressure.",
    effectLabel: "Damage reduction +6%, recovery +12%, low-health lifesteal 1.8%",
    playstyleLabel: "Second-breath guard: defend until the vow turns chip damage into recovery.",
    routeAffinityLabels: ["Temple Oath finale", "Nun guard", "Monk poise"],
    runtime: { damageReduction: 0.06, itemHealBonus: 0.12, lowHealthLifeStealRatio: 0.018 },
  },
  monkCounterWraps: {
    label: "Monk Counter Wraps",
    shortLabel: "Counter Wraps",
    rarity: "rare",
    tags: ["defense", "poise"],
    description: "Heavy hand wraps for a stand-your-ground route built around stagger and cooldown return.",
    effectLabel: "Damage reduction +5%, poise damage +9%, poise-break refund 650ms",
    playstyleLabel: "Poise anchor: block the lane, break elites, and use each break to reopen skills.",
    routeAffinityLabels: ["old temple", "Monk poise"],
    runtime: { damageReduction: 0.05, poiseDamageBonus: 0.09, poiseBreakCooldownRefundMs: 650 },
  },
  oreForgeClamp: {
    label: "Ore Forge Clamp",
    shortLabel: "Forge Clamp",
    rarity: "rare",
    tags: ["attack", "control", "poise"],
    description: "A forge clamp from the iron trade route for weapon pressure that locks enemies down.",
    effectLabel: "Damage +4%, poise damage +11%, poise-break refund 900ms",
    playstyleLabel: "Weapon-control loop: break poise with weapon pressure, then spend refunded cooldowns.",
    routeAffinityLabels: ["Iron Trade finale", "mountain stronghold"],
    runtime: { damageBonus: 0.04, poiseDamageBonus: 0.11, poiseBreakCooldownRefundMs: 900 },
  },
  bannerbreakerHook: {
    label: "Bannerbreaker Hook",
    shortLabel: "Banner Hook",
    rarity: "common",
    tags: ["attack", "control"],
    description: "A hooked blade-head for cutting command lines before banner captains stabilize the fight.",
    effectLabel: "Damage +3%, cooldown -2.5%, poise damage +4%",
    playstyleLabel: "Anti-command skirmisher: interrupt support enemies early and keep pressure rotating.",
    routeAffinityLabels: ["Banner Captain", "Iron Trade"],
    runtime: { damageBonus: 0.03, skillCooldownReduction: 0.025, poiseDamageBonus: 0.04 },
  },
  hundredTradesLedger: {
    label: "Hundred Trades Ledger",
    shortLabel: "Trade Ledger",
    rarity: "epic",
    tags: ["attack", "skill", "rare"],
    description: "A broker ledger that pays off planned rotations more than flat button-mashing.",
    effectLabel: "Damage +5%, skill damage +10%, flawless damage +6%",
    playstyleLabel: "Planned burst economy: stay clean, sequence skills, and spend every trade window.",
    routeAffinityLabels: ["hundred trades", "Default burst"],
    runtime: { damageBonus: 0.05, skillDamageBonus: 0.1, flawlessDamageBonus: 0.06, flawlessWindowMs: 5000 },
  },
  inkBladeMirrorShard: {
    label: "InkBlade Mirror Shard",
    shortLabel: "Ink Shard",
    rarity: "legendary",
    tags: ["rare", "skill", "mobility", "control"],
    description: "A nightlord shard for slipping through boss pressure and answering with skill counters.",
    effectLabel: "Skill damage +10%, move +5%, dash-skill burst +26%",
    playstyleLabel: "Boss-counter duelist: dodge the signature beat, then convert the dash into a skill punish.",
    routeAffinityLabels: ["InkBlade", "Female mobility", "Tangmen ranged"],
    runtime: {
      skillDamageBonus: 0.1,
      moveSpeedBonus: 0.05,
      dashSkillDamageBonus: 0.26,
      poiseBreakCooldownRefundMs: 800,
    },
  },
  bloodMoonWarDrum: {
    label: "BloodMoon War Drum",
    shortLabel: "Moon Drum",
    rarity: "legendary",
    tags: ["rare", "attack", "sustain", "poise"],
    description: "A red war drum for players who ride the danger line instead of backing out.",
    effectLabel: "Damage +8%, low-health damage +22%, low-health lifesteal 2.5%",
    playstyleLabel: "Bloodline brawler: deliberately stabilize at low health and win with poise pressure.",
    routeAffinityLabels: ["BloodMoon", "Monk poise", "Wudu poison"],
    runtime: {
      damageBonus: 0.08,
      lowHealthDamageBonus: 0.22,
      lowHealthLifeStealRatio: 0.025,
      poiseDamageBonus: 0.08,
    },
  },
  emptyTempleSilentBell: {
    label: "EmptyTemple Silent Bell",
    shortLabel: "Silent Bell",
    rarity: "legendary",
    tags: ["rare", "defense", "qi", "control"],
    description: "A bell without sound that rewards calm qi routes against seal pressure.",
    effectLabel: "Damage reduction +7%, cooldown -5%, recovery +8%",
    playstyleLabel: "Seal-pressure answer: keep qi routes cycling while damage reduction buys reading time.",
    routeAffinityLabels: ["EmptyTemple", "Temple Oath", "Nun guard"],
    runtime: {
      damageReduction: 0.07,
      skillCooldownReduction: 0.05,
      itemHealBonus: 0.08,
      flawlessDamageBonus: 0.06,
      flawlessWindowMs: 4200,
    },
  },
} as const satisfies Record<string, RunTreasureConfig>;

export type RunTreasureId = keyof typeof RunTreasureConfigs;

export const RunTreasureList = Object.keys(RunTreasureConfigs) as RunTreasureId[];

export const Round9PlaystyleTreasureIds = [
  "smugglerSmokeLedger",
  "rainBridgeHook",
  "ferryLanternPass",
  "sealedMeridianSlip",
  "oathGraveBell",
  "monkCounterWraps",
  "oreForgeClamp",
  "bannerbreakerHook",
  "hundredTradesLedger",
  "inkBladeMirrorShard",
  "bloodMoonWarDrum",
  "emptyTempleSilentBell",
] as const satisfies readonly RunTreasureId[];

export type Round9PlaystyleTreasureId = (typeof Round9PlaystyleTreasureIds)[number];

export interface RunTreasureSetBonusConfig {
  tag: RunTreasureTag;
  label: string;
  requirement: number;
  description: string;
  routeHint: string;
  runtime: Partial<RunTreasureRuntime>;
  masteryRequirement?: number;
  masteryDescription?: string;
  masteryRuntime?: Partial<RunTreasureRuntime>;
}

export interface RunTreasurePairSynergyConfig {
  id: string;
  treasures: readonly [RunTreasureId, RunTreasureId];
  label: string;
  shortLabel: string;
  description: string;
  runtime: Partial<RunTreasureRuntime>;
}

const RunTreasureRarityLabels: Record<RunTreasureRarity, string> = {
  common: "凡",
  rare: "珍",
  epic: "绝",
  legendary: "奇",
};

const RunTreasureRarityPresentations: Record<RunTreasureRarity, RunTreasureRarityPresentation> = {
  common: { label: "凡品", color: 0xb9c9a6, textColor: "#b9c9a6" },
  rare: { label: "珍稀", color: 0x7fc7d9, textColor: "#7fc7d9" },
  epic: { label: "绝品", color: 0xd8a4d6, textColor: "#d8a4d6" },
  legendary: { label: "传说", color: 0xf3df8f, textColor: "#f3df8f" },
};

const RewardKindTagWeights: Record<EncounterRewardKind, Partial<Record<RunTreasureTag, number>>> = {
  attack: { attack: 34, skill: 24, poise: 16 },
  defense: { defense: 34, sustain: 24, poise: 18 },
  qi: { qi: 34, skill: 24, sustain: 12 },
  mobility: { mobility: 34, control: 18, skill: 14 },
  supply: { sustain: 34, defense: 22, mobility: 12 },
  rare: { rare: 32, skill: 20, attack: 16, poison: 14, control: 14 },
};

const SkillCategoryTagWeights: Partial<Record<SkillRewardCategory, readonly RunTreasureTag[]>> = {
  attack: ["attack", "skill"],
  defense: ["defense", "poise"],
  mobility: ["mobility", "skill"],
  control: ["control", "poise"],
  sustain: ["sustain", "defense"],
  special: ["poison", "skill", "rare"],
};

const RunTreasureSynergyRuntime: Record<RunTreasureTag, Partial<RunTreasureRuntime>> = {
  attack: { damageBonus: 0.04 },
  skill: { skillDamageBonus: 0.05 },
  poise: { poiseDamageBonus: 0.08 },
  defense: { damageReduction: 0.04 },
  mobility: { moveSpeedBonus: 0.04 },
  sustain: { itemHealBonus: 0.08 },
  control: { skillCooldownReduction: 0.03 },
  poison: { skillDamageBonus: 0.04 },
  qi: { skillCooldownReduction: 0.04 },
  rare: { damageBonus: 0.03, skillDamageBonus: 0.03 },
};

const RunTreasureTagLabels: Record<RunTreasureTag, string> = {
  attack: "攻势",
  skill: "招式",
  poise: "破势",
  defense: "护身",
  mobility: "身法",
  sustain: "回生",
  control: "控场",
  poison: "毒蛊",
  qi: "内功",
  rare: "奇遇",
};

const RunTreasureTagSynergyDescriptions: Record<RunTreasureTag, string> = {
  attack: "攻势套装：全伤提高",
  skill: "招式套装：技能伤害提高",
  poise: "破势套装：更快打断精英",
  defense: "护身套装：常驻减伤提高",
  mobility: "身法套装：移速提高",
  sustain: "回生套装：药品和调息更值钱",
  control: "控场套装：技能冷却缩短",
  poison: "毒蛊套装：异常路线伤害提高",
  qi: "内功套装：技能循环更快",
  rare: "奇遇套装：攻势和招式同时提高",
};

const RunTreasureTagStatRewards: Record<RunTreasureTag, SkillStatRewardId> = {
  attack: "damage",
  skill: "damage",
  poise: "damage",
  defense: "maxHealth",
  mobility: "speed",
  sustain: "maxHealth",
  control: "maxQi",
  poison: "maxQi",
  qi: "maxQi",
  rare: "damage",
};

export const RunTreasureSetBonusConfigs: Record<RunTreasureTag, RunTreasureSetBonusConfig> = {
  attack: {
    tag: "attack",
    label: "攻势套装",
    requirement: 2,
    description: "2件启动全伤增幅，适合抢节奏和收割。",
    routeHint: "继续拿攻势宝物会把清怪速度推高。",
    runtime: RunTreasureSynergyRuntime.attack,
    masteryRequirement: 3,
    masteryDescription: "3件深化：额外提高低血反打伤害。",
    masteryRuntime: { lowHealthDamageBonus: 0.08 },
  },
  skill: {
    tag: "skill",
    label: "招式套装",
    requirement: 2,
    description: "2件启动技能伤害，适合围绕随机秘籍爆发。",
    routeHint: "优先找冷却、位移和爆发类宝物。",
    runtime: RunTreasureSynergyRuntime.skill,
    masteryRequirement: 3,
    masteryDescription: "3件深化：额外缩短技能冷却。",
    masteryRuntime: { skillCooldownReduction: 0.03 },
  },
  poise: {
    tag: "poise",
    label: "破势套装",
    requirement: 2,
    description: "2件启动破势增幅，更容易打断精英和夜主。",
    routeHint: "和高伤技能、精英路线收益最高。",
    runtime: RunTreasureSynergyRuntime.poise,
    masteryRequirement: 3,
    masteryDescription: "3件深化：破势后返还更多冷却。",
    masteryRuntime: { poiseBreakCooldownRefundMs: 500 },
  },
  defense: {
    tag: "defense",
    label: "护身套装",
    requirement: 2,
    description: "2件启动常驻减伤，适合高险路线和近战硬拼。",
    routeHint: "血量偏低或要打高风险时优先补齐。",
    runtime: RunTreasureSynergyRuntime.defense,
    masteryRequirement: 3,
    masteryDescription: "3件深化：药品和调息收益提高。",
    masteryRuntime: { itemHealBonus: 0.06 },
  },
  mobility: {
    tag: "mobility",
    label: "身法套装",
    requirement: 2,
    description: "2件启动移速，适合拉扯、走位和抢事件。",
    routeHint: "和冲刺后强化技能的宝物联动明显。",
    runtime: RunTreasureSynergyRuntime.mobility,
    masteryRequirement: 3,
    masteryDescription: "3件深化：冲刺后技能伤害窗口更强。",
    masteryRuntime: { dashSkillDamageBonus: 0.28 },
  },
  sustain: {
    tag: "sustain",
    label: "回生套装",
    requirement: 2,
    description: "2件启动回复强化，容错和续航更稳。",
    routeHint: "低血、长线推进和夜主战都很吃香。",
    runtime: RunTreasureSynergyRuntime.sustain,
    masteryRequirement: 3,
    masteryDescription: "3件深化：低血吸血增强。",
    masteryRuntime: { lowHealthLifeStealRatio: 0.012 },
  },
  control: {
    tag: "control",
    label: "控场套装",
    requirement: 2,
    description: "2件启动冷却缩短，适合牵制和风筝。",
    routeHint: "和毒、暗器、远程秘籍更容易成型。",
    runtime: RunTreasureSynergyRuntime.control,
    masteryRequirement: 3,
    masteryDescription: "3件深化：破势效率小幅提高。",
    masteryRuntime: { poiseDamageBonus: 0.05 },
  },
  poison: {
    tag: "poison",
    label: "毒蛊套装",
    requirement: 2,
    description: "2件启动异常路线伤害，适合持续压血。",
    routeHint: "找控制和冷却宝物，伤害会越拖越高。",
    runtime: RunTreasureSynergyRuntime.poison,
    masteryRequirement: 3,
    masteryDescription: "3件深化：技能循环更快。",
    masteryRuntime: { skillCooldownReduction: 0.025 },
  },
  qi: {
    tag: "qi",
    label: "内功套装",
    requirement: 2,
    description: "2件启动冷却缩短，适合频繁放招。",
    routeHint: "和招式宝物一起拿，随机秘籍会更顺。",
    runtime: RunTreasureSynergyRuntime.qi,
    masteryRequirement: 3,
    masteryDescription: "3件深化：技能伤害补强。",
    masteryRuntime: { skillDamageBonus: 0.05 },
  },
  rare: {
    tag: "rare",
    label: "奇遇套装",
    requirement: 2,
    description: "2件启动攻势和招式双增幅，适合高险贪奖。",
    routeHint: "高风险、无伤和夜封战利更容易推高上限。",
    runtime: RunTreasureSynergyRuntime.rare,
    masteryRequirement: 3,
    masteryDescription: "3件深化：额外提高全伤。",
    masteryRuntime: { damageBonus: 0.03 },
  },
};

export const RunTreasurePairSynergyConfigs = [
  {
    id: "bloodLotus",
    treasures: ["bloodJadePendant", "lotusLifeLamp"],
    label: "血莲续命",
    shortLabel: "血莲",
    description: "血玉低血反打，莲灯兜底回复，低血吸血和药效同时提高。",
    runtime: { lowHealthDamageBonus: 0.08, lowHealthLifeStealRatio: 0.02, itemHealBonus: 0.08 },
  },
  {
    id: "windCloud",
    treasures: ["windBellPendant", "cloudTreadBoots"],
    label: "风云步",
    shortLabel: "风云",
    description: "风铃和踏云连成身法核心，位移后技能爆发和冷却循环都更强。",
    runtime: { moveSpeedBonus: 0.04, skillCooldownReduction: 0.03, dashSkillDamageBonus: 0.3 },
  },
  {
    id: "venomBell",
    treasures: ["hundredVenomSac", "guMotherBell"],
    label: "百蛊鸣",
    shortLabel: "蛊鸣",
    description: "毒囊铺伤害，蛊铃做控制，异常流的技能伤害、破势和冷却一起成型。",
    runtime: { skillDamageBonus: 0.06, poiseDamageBonus: 0.04, skillCooldownReduction: 0.02 },
  },
  {
    id: "thunderFormation",
    treasures: ["thunderSwordHeart", "formationBreakingToken"],
    label: "雷破军",
    shortLabel: "雷破",
    description: "雷胆负责爆发，破阵令负责打断，破势后返还更多冷却。",
    runtime: { skillDamageBonus: 0.03, poiseDamageBonus: 0.1, poiseBreakCooldownRefundMs: 700 },
  },
  {
    id: "swordBeacon",
    treasures: ["brokenSwordTassel", "beaconWarToken"],
    label: "残锋烽令",
    shortLabel: "残锋",
    description: "残剑穗补招式，烽烟令补全伤，前中期清场更稳定。",
    runtime: { damageBonus: 0.04, skillDamageBonus: 0.04, flawlessDamageBonus: 0.04 },
  },
  {
    id: "ironMirror",
    treasures: ["ironBuddhaBeads", "blackIronMirror"],
    label: "铁佛玄镜",
    shortLabel: "铁镜",
    description: "佛珠撑回复，玄镜撑减伤，近战硬拼和高险路线容错更高。",
    runtime: { damageReduction: 0.04, itemHealBonus: 0.05 },
  },
  {
    id: "qiNeedle",
    treasures: ["qiGatheringPendant", "moonShadowNeedleBox"],
    label: "聚气月针",
    shortLabel: "气针",
    description: "聚气坠保循环，月影针做牵制，远程技能流更顺。",
    runtime: { skillDamageBonus: 0.04, skillCooldownReduction: 0.04 },
  },
  {
    id: "ashCoin",
    treasures: ["ghostMarketCoin", "nightKingAsh"],
    label: "鬼市夜契",
    shortLabel: "夜契",
    description: "鬼市钱把补给和机动转成贪奖资本，夜王灰把高险收益兑现成终局上限。",
    runtime: { damageBonus: 0.04, skillDamageBonus: 0.04, itemHealBonus: 0.06 },
  },
  {
    id: "smokeFerry",
    treasures: ["smugglerSmokeLedger", "ferryLanternPass"],
    label: "Smoke-Ferry Route",
    shortLabel: "Smoke Ferry",
    description: "Smuggler smoke opens the dash window; the ferry pass rewards staying clean while escaping.",
    runtime: { moveSpeedBonus: 0.04, skillCooldownReduction: 0.02, dashSkillDamageBonus: 0.28 },
  },
  {
    id: "oathSecondBreath",
    treasures: ["sealedMeridianSlip", "oathGraveBell"],
    label: "Oath Second Breath",
    shortLabel: "Oath Breath",
    description: "The meridian seal slows the fight down; the grave bell turns that patience into recovery.",
    runtime: { damageReduction: 0.04, itemHealBonus: 0.06, lowHealthLifeStealRatio: 0.012 },
  },
  {
    id: "ironContract",
    treasures: ["oreForgeClamp", "hundredTradesLedger"],
    label: "Iron Contract",
    shortLabel: "Iron Pact",
    description: "The forge clamp locks enemies in place while the trade ledger pays off planned burst rotations.",
    runtime: { damageBonus: 0.04, skillDamageBonus: 0.04, poiseDamageBonus: 0.08 },
  },
  {
    id: "bloodBannerbreaker",
    treasures: ["bloodMoonWarDrum", "bannerbreakerHook"],
    label: "Blood Bannerbreaker",
    shortLabel: "Blood Hook",
    description: "A low-health brawler line that cuts command enemies before the red-moon trade collapses.",
    runtime: { lowHealthDamageBonus: 0.08, poiseDamageBonus: 0.06, poiseBreakCooldownRefundMs: 600 },
  },
  {
    id: "silentMirror",
    treasures: ["inkBladeMirrorShard", "emptyTempleSilentBell"],
    label: "Silent Mirror Counter",
    shortLabel: "Silent Mirror",
    description: "A boss-counter route: read the signature beat, dodge through it, and answer with a skill punish.",
    runtime: {
      skillDamageBonus: 0.05,
      damageReduction: 0.03,
      skillCooldownReduction: 0.03,
      dashSkillDamageBonus: 0.32,
    },
  },
] as const satisfies readonly RunTreasurePairSynergyConfig[];

export function getRunTreasureConfig(id: RunTreasureId): RunTreasureConfig {
  return RunTreasureConfigs[id];
}

export function getRunTreasureLabel(id: RunTreasureId): string {
  return RunTreasureConfigs[id].label;
}

export function getRunTreasureRarityLabel(id: RunTreasureId): string {
  return RunTreasureRarityLabels[RunTreasureConfigs[id].rarity];
}

export function getRunTreasureRarityPresentation(id: RunTreasureId): RunTreasureRarityPresentation {
  return RunTreasureRarityPresentations[RunTreasureConfigs[id].rarity];
}

export function getRunTreasurePlaystyleLabel(id: RunTreasureId): string {
  const config: RunTreasureConfig = RunTreasureConfigs[id];
  return config.playstyleLabel ?? "";
}

export function getRunTreasureRouteAffinityLabels(id: RunTreasureId): string[] {
  const config: RunTreasureConfig = RunTreasureConfigs[id];
  return [...(config.routeAffinityLabels ?? [])];
}

export function isRound9PlaystyleTreasureId(id: RunTreasureId): id is Round9PlaystyleTreasureId {
  return (Round9PlaystyleTreasureIds as readonly RunTreasureId[]).includes(id);
}

export function getRunTreasureRewardKinds(id: RunTreasureId): EncounterRewardKind[] {
  const tags = getTreasureTags(id);
  const rewardKinds = new Set<EncounterRewardKind>();
  if (tags.includes("attack") || tags.includes("skill") || tags.includes("poise")) rewardKinds.add("attack");
  if (tags.includes("defense") || tags.includes("sustain")) rewardKinds.add("defense");
  if (tags.includes("qi") || tags.includes("skill")) rewardKinds.add("qi");
  if (tags.includes("mobility") || tags.includes("control")) rewardKinds.add("mobility");
  if (tags.includes("sustain")) rewardKinds.add("supply");
  if (tags.includes("rare") || RunTreasureConfigs[id].rarity !== "common") rewardKinds.add("rare");
  return [...rewardKinds];
}

export function addRunTreasureToLoadout(
  ids: readonly RunTreasureId[],
  treasureId: RunTreasureId,
): RunTreasureId[] | null {
  if (ids.includes(treasureId) || ids.length >= MaxRunTreasureSlots) return null;
  return [...ids, treasureId];
}

export function replaceRunTreasureInLoadout(
  ids: readonly RunTreasureId[],
  slotIndex: number,
  treasureId: RunTreasureId,
): RunTreasureId[] | null {
  if (ids.includes(treasureId)) return null;
  if (slotIndex < 0 || slotIndex >= Math.min(ids.length, MaxRunTreasureSlots)) return null;
  const next = ids.slice(0, MaxRunTreasureSlots);
  next[slotIndex] = treasureId;
  return next;
}

export function getRunTreasureRuntime(ids: readonly RunTreasureId[]): RunTreasureRuntime {
  const runtime = { ...EmptyRunTreasureRuntime };
  const uniqueIds = [...new Set(ids)];
  for (const id of uniqueIds) {
    addRuntime(runtime, getTreasureRuntime(id));
  }

  for (const activeSet of getActiveRunTreasureSetBonuses(uniqueIds)) {
    addRuntime(runtime, activeSet.config.runtime);
    if (activeSet.mastered && activeSet.config.masteryRuntime) addRuntime(runtime, activeSet.config.masteryRuntime);
  }

  for (const pair of getActiveRunTreasurePairSynergies(uniqueIds)) {
    addRuntime(runtime, pair.runtime);
  }

  return runtime;
}

export function getRunTreasureSynergyLabels(ids: readonly RunTreasureId[]): string[] {
  const setLabels = getActiveRunTreasureSetBonuses(ids).map(
    ({ config, count }) => `${RunTreasureTagLabels[config.tag]} x${count}`,
  );
  const pairLabels = getRunTreasurePairSynergyLabels(ids);
  return [...setLabels, ...pairLabels];
}

export function getRunTreasureSynergyDescriptions(ids: readonly RunTreasureId[]): string[] {
  const pairDescriptions = getRunTreasurePairSynergyDescriptions(ids);
  const setDescriptions = getActiveRunTreasureSetBonuses(ids).map(({ config, count, mastered }) => {
    const mastery = mastered && config.masteryDescription ? `；${config.masteryDescription}` : "";
    return `${config.label} x${count}：${config.description || RunTreasureTagSynergyDescriptions[config.tag]}${mastery}`;
  });
  return [...pairDescriptions, ...setDescriptions];
}

export function getRunTreasureSetProgressLabels(ids: readonly RunTreasureId[]): string[] {
  const owned = new Set(ids);
  const tagCounts = getRunTreasureTagCounts(ids);
  const labels: string[] = [];
  for (const config of Object.values(RunTreasureSetBonusConfigs)) {
    const count = tagCounts[config.tag] ?? 0;
    if (count >= config.requirement) {
      const mastery =
        config.masteryRequirement && count < config.masteryRequirement
          ? `，再拿${config.masteryRequirement - count}件深化`
          : "";
      labels.push(`${config.label} ${count}/${config.requirement}${mastery}：${config.routeHint}`);
    } else if (count === config.requirement - 1 && hasAvailableTreasureWithTag(config.tag, owned)) {
      labels.push(`${config.label}差1件成套：${config.routeHint}`);
    }
  }
  return labels;
}

export function getRunTreasureBuildDescriptions(ids: readonly RunTreasureId[]): string[] {
  return uniqueStrings([...getRunTreasureSynergyDescriptions(ids), ...getRunTreasureSetProgressLabels(ids)]);
}

export function getRunTreasurePairSynergyLabels(ids: readonly RunTreasureId[]): string[] {
  return getActiveRunTreasurePairSynergies(ids).map((pair) => `${pair.shortLabel}联动`);
}

export function getRunTreasurePairSynergyDescriptions(ids: readonly RunTreasureId[]): string[] {
  return getActiveRunTreasurePairSynergies(ids).map((pair) => `联动·${pair.label}：${pair.description}`);
}

export function getRunTreasureLinkedTreasureLabels(
  treasureId: RunTreasureId,
  ownedTreasureIds: readonly RunTreasureId[] = [],
): string[] {
  const owned = new Set(ownedTreasureIds);
  return RunTreasurePairSynergyConfigs.filter((pair) => pairIncludesTreasure(pair, treasureId)).map((pair) => {
    const partner = getPairPartner(pair, treasureId);
    const prefix = owned.has(partner) ? "已可联动" : "可联动";
    return `${prefix}：${getRunTreasureLabel(partner)} -> ${pair.label}`;
  });
}

export function getRunTreasureIncomingBuildHints(
  treasureId: RunTreasureId,
  ownedTreasureIds: readonly RunTreasureId[] = [],
): string[] {
  const owned = new Set(ownedTreasureIds);
  if (owned.has(treasureId)) return [];

  const hints: string[] = [];
  const playstyleLabel = getRunTreasurePlaystyleLabel(treasureId);
  if (playstyleLabel) hints.push(`Playstyle: ${playstyleLabel}`);

  for (const pair of RunTreasurePairSynergyConfigs) {
    if (!pairIncludesTreasure(pair, treasureId)) continue;
    const partner = getPairPartner(pair, treasureId);
    if (owned.has(partner)) hints.push(`激活联动：${pair.label}（${getRunTreasureLabel(partner)}）`);
  }

  const tagCounts = getRunTreasureTagCounts(ownedTreasureIds);
  for (const tag of getTreasureTags(treasureId)) {
    const config = RunTreasureSetBonusConfigs[tag];
    const before = tagCounts[tag] ?? 0;
    const after = before + 1;
    if (before < config.requirement && after >= config.requirement) {
      hints.push(`补齐套装：${config.label} x${after}`);
    } else if (config.masteryRequirement && before < config.masteryRequirement && after >= config.masteryRequirement) {
      hints.push(`套装深化：${config.label} x${after}`);
    }
  }

  if (hints.length === 0) {
    const pairPreview = RunTreasurePairSynergyConfigs.find((pair) => pairIncludesTreasure(pair, treasureId));
    if (pairPreview) {
      const partner = getPairPartner(pairPreview, treasureId);
      hints.push(`路线预览：再找${getRunTreasureLabel(partner)}可开${pairPreview.label}`);
    } else {
      const primaryTag = getPrimaryConversionTag(treasureId);
      hints.push(`路线预览：${RunTreasureSetBonusConfigs[primaryTag].label}`);
    }
  }

  return uniqueStrings(hints).slice(0, 4);
}

export function getRunTreasureCompendiumHintLabels(
  treasureId: RunTreasureId,
  ownedTreasureIds: readonly RunTreasureId[] = [],
): string[] {
  const tags = getTreasureTags(treasureId).filter((tag) => tag !== "rare");
  const routeLine = `路线：${(tags.length > 0 ? tags : getTreasureTags(treasureId))
    .map((tag) => RunTreasureTagLabels[tag])
    .join(" / ")}`;
  const playstyleLabel = getRunTreasurePlaystyleLabel(treasureId);
  const affinityLabels = getRunTreasureRouteAffinityLabels(treasureId);
  return uniqueStrings([
    routeLine,
    ...(playstyleLabel ? [`Playstyle: ${playstyleLabel}`] : []),
    ...affinityLabels.map((label) => `Affinity: ${label}`),
    ...getRunTreasureLinkedTreasureLabels(treasureId, ownedTreasureIds),
    ...getRunTreasureIncomingBuildHints(treasureId, ownedTreasureIds),
  ]);
}

export function getRunTreasureDropSourceHint(
  dropTier: RunTreasureDropTier = "standard",
  performanceGrade: RunTreasurePerformanceGrade = "normal",
): string {
  if (dropTier === "nightlord") return "掉落：夜主/夜封战利，传说和绝品权重最高";
  if (dropTier === "highRisk") return "掉落：高风险、异变或雾边重赏，偏珍稀以上";
  if (dropTier === "elite") return "掉落：精英路线，珍品和绝品更常见";
  if (performanceGrade === "flawless") return "掉落：无伤收官会抬高高阶宝物权重";
  if (performanceGrade === "clean") return "掉落：状态收官会小幅抬高珍稀宝物";
  return "掉落：普通宝箱和事件，偏基础成套宝物";
}

export function getRunTreasureDistillReward(treasureId: RunTreasureId): RunTreasureConversionReward {
  const tag = getPrimaryConversionTag(treasureId);
  return {
    statId: RunTreasureTagStatRewards[tag],
    label: `${RunTreasureTagLabels[tag]}熔炼`,
    description: `${RunTreasureConfigs[treasureId].shortLabel}转成永久属性`,
  };
}

export function getRunTreasureResonanceReward(
  treasureId: RunTreasureId,
  ownedTreasureIds: readonly RunTreasureId[],
): RunTreasureConversionReward | null {
  const ownedTagCounts = getRunTreasureTagCounts(ownedTreasureIds);
  const tag = getTreasureTags(treasureId).find((candidate) => (ownedTagCounts[candidate] ?? 0) > 0);
  if (!tag) return null;
  return {
    statId: RunTreasureTagStatRewards[tag],
    label: `${RunTreasureTagLabels[tag]}共鸣`,
    description: `${RunTreasureConfigs[treasureId].shortLabel}强化已有${RunTreasureTagLabels[tag]}套装`,
  };
}

export function getRunTreasureRewardCandidates(input: RunTreasureRewardInput, count = 3): RunTreasureId[] {
  const owned = new Set(input.ownedTreasureIds ?? []);
  const candidates = RunTreasureList.filter((id) => !owned.has(id))
    .map((id) => ({
      id,
      score: scoreRunTreasureReward(id, input),
      jitter: getSeededJitter(id, input.seed),
    }))
    .sort((a, b) => b.score - a.score || b.jitter - a.jitter || a.id.localeCompare(b.id));

  const selected: RunTreasureId[] = [];
  for (const candidate of candidates) {
    if (selected.length >= count) break;
    if (shouldKeepTreasureDiverse(candidate.id, selected)) selected.push(candidate.id);
  }
  for (const candidate of candidates) {
    if (selected.length >= count) break;
    if (!selected.includes(candidate.id)) selected.push(candidate.id);
  }
  return selected;
}

export function getRunTreasureRecommendation(id: RunTreasureId, input: RunTreasureRewardInput): string {
  const config = RunTreasureConfigs[id];
  const tags = getTreasureTags(id);
  const ownedTagCounts = getRunTreasureTagCounts(input.ownedTreasureIds ?? []);
  const pairCompletion = getRunTreasurePairCompletedBy(id, input.ownedTreasureIds ?? []);
  if (pairCompletion) {
    const primaryTag = getPrimaryConversionTag(id);
    return `联动成型：${pairCompletion.label}（${RunTreasureTagLabels[primaryTag]} x2）`;
  }

  const setCompletion = getRunTreasureSetsCompletedBy(id, input.ownedTreasureIds ?? [])[0];
  if (setCompletion) {
    return `补齐套装：${setCompletion.label} x${(ownedTagCounts[setCompletion.tag] ?? 0) + 1}`;
  }

  const synergyTag = tags.find((tag) => (ownedTagCounts[tag] ?? 0) > 0);
  if (synergyTag) {
    return `与已有宝物形成${RunTreasureTagLabels[synergyTag]} x${(ownedTagCounts[synergyTag] ?? 0) + 1}`;
  }

  if (input.performanceGrade === "flawless" && config.rarity !== "common") {
    return "\u65e0\u4f24\u6536\u5b98\uff0c\u7a00\u6709\u5b9d\u7269\u6743\u91cd\u63d0\u5347";
  }

  if (input.performanceGrade === "clean" && (config.rarity === "epic" || config.rarity === "legendary")) {
    return "\u72b6\u6001\u6536\u5b98\uff0c\u9ad8\u9636\u5b9d\u7269\u6743\u91cd\u63d0\u5347";
  }

  if (input.dropTier === "nightlord" && config.rarity !== "common") {
    return "\u591c\u5c01\u6218\u5229\uff0c\u66f4\u504f\u5947\u7269\u548c\u9ad8\u9636\u5b9d\u7269";
  }

  if (input.dropTier === "highRisk" && config.rarity !== "common") {
    return "\u9ad8\u98ce\u9669\u8def\u7ebf\uff0c\u7a00\u6709\u5b9d\u7269\u6743\u91cd\u63d0\u5347";
  }

  if (input.dropTier === "elite" && config.rarity !== "common") {
    return "\u7cbe\u82f1\u6218\u5229\uff0c\u66f4\u5bb9\u6613\u51fa\u73b0\u73cd\u7a00\u5b9d\u7269";
  }

  if ((input.healthRatio ?? 1) <= RunTreasureLowHealthRatio) {
    if (tags.includes("sustain")) return "血量偏低，优先补续航";
    if (tags.includes("defense")) return "血量偏低，优先补护身";
    if (tags.includes("mobility")) return "血量偏低，优先补身法脱险";
  }

  for (const category of input.skillCategories ?? []) {
    const matchingTags = SkillCategoryTagWeights[category] ?? [];
    const matchedTag = matchingTags.find((tag) => tags.includes(tag));
    if (matchedTag) return `契合已拿秘籍：${RunTreasureTagLabels[matchedTag]}`;
  }

  if (input.playerVariantId) {
    const characterTag = tags
      .map((tag) => ({ tag, weight: getCharacterTreasureTagWeight(input.playerVariantId, tag) }))
      .sort((a, b) => b.weight - a.weight)[0];
    if (characterTag && characterTag.weight > 0) {
      return `契合角色打法：${RunTreasureTagLabels[characterTag.tag]}`;
    }
  }

  const routeWeightedTag = Object.entries(RewardKindTagWeights[input.rewardKind] ?? {})
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .find(([tag]) => tags.includes(tag as RunTreasureTag))?.[0] as RunTreasureTag | undefined;
  if (routeWeightedTag) return `契合本路线：${RunTreasureTagLabels[routeWeightedTag]}`;

  if (RunTreasureConfigs[id].rarity === "epic" || RunTreasureConfigs[id].rarity === "legendary") {
    return "稀有质变，适合冲上限";
  }

  const primaryTag = tags[0] ?? "rare";
  return `补强${RunTreasureTagLabels[primaryTag]}路线`;
}

export function scoreRunTreasureReward(id: RunTreasureId, input: RunTreasureRewardInput): number {
  const config = RunTreasureConfigs[id];
  const tags = getTreasureTags(id);
  const runtime = getTreasureRuntime(id);
  const ownedTreasureIds = input.ownedTreasureIds ?? [];
  const ownedTagCounts = getRunTreasureTagCounts(ownedTreasureIds);
  const rewardWeights = RewardKindTagWeights[input.rewardKind] ?? {};
  let score = 0;

  for (const tag of tags) {
    score += rewardWeights[tag] ?? 0;
    score += getCharacterTreasureTagWeight(input.playerVariantId, tag) * 18;
    score -= (ownedTagCounts[tag] ?? 0) * 10;
  }

  for (const category of input.skillCategories ?? []) {
    for (const tag of SkillCategoryTagWeights[category] ?? []) {
      if (tags.includes(tag)) score += 8;
    }
  }

  if (!ownedTreasureIds.includes(id)) {
    if (getRunTreasurePairCompletedBy(id, ownedTreasureIds)) score += 42;
    for (const setConfig of getRunTreasureSetsCompletedBy(id, ownedTreasureIds)) {
      const currentCount = ownedTagCounts[setConfig.tag] ?? 0;
      score += currentCount + 1 >= (setConfig.masteryRequirement ?? 99) ? 18 : 28;
    }
  }

  score += getRunTreasureRarityBias(config.rarity, input.dropTier, input.performanceGrade);

  if ((input.healthRatio ?? 1) <= RunTreasureLowHealthRatio) {
    if (tags.includes("sustain")) score += 28;
    if (tags.includes("defense")) score += 24;
    if (tags.includes("mobility")) score += 14;
    if (runtime.lowHealthDamageBonus || runtime.lowHealthLifeStealRatio) score += 16;
  }

  if (input.rewardKind === "rare") {
    score += getRarityScore(config.rarity);
  } else if (config.rarity === "legendary") {
    score -= 18;
  } else if (config.rarity === "epic") {
    score -= 6;
  }

  const ownedSameRarity = ownedTreasureIds.filter(
    (ownedId) => RunTreasureConfigs[ownedId].rarity === config.rarity,
  ).length;
  score -= ownedSameRarity * 4;

  return score;
}

export function getRunTreasureRarityBias(
  rarity: RunTreasureRarity,
  dropTier: RunTreasureDropTier = "standard",
  performanceGrade: RunTreasurePerformanceGrade = "normal",
): number {
  return (
    RunTreasureDropTierRarityScores[dropTier][rarity] + RunTreasurePerformanceRarityScores[performanceGrade][rarity]
  );
}

function getPrimaryConversionTag(treasureId: RunTreasureId): RunTreasureTag {
  const tags = getTreasureTags(treasureId);
  return (
    tags.find((tag) => tag !== "rare" && tag !== "skill") ?? tags.find((tag) => tag !== "rare") ?? tags[0] ?? "attack"
  );
}

function getActiveRunTreasureSetBonuses(ids: readonly RunTreasureId[]): Array<{
  config: RunTreasureSetBonusConfig;
  count: number;
  mastered: boolean;
}> {
  const tagCounts = getRunTreasureTagCounts(ids);
  return Object.values(RunTreasureSetBonusConfigs)
    .map((config) => ({
      config,
      count: tagCounts[config.tag] ?? 0,
      mastered: Boolean(config.masteryRequirement && (tagCounts[config.tag] ?? 0) >= config.masteryRequirement),
    }))
    .filter(({ config, count }) => count >= config.requirement);
}

function getActiveRunTreasurePairSynergies(ids: readonly RunTreasureId[]): RunTreasurePairSynergyConfig[] {
  const owned = new Set(ids);
  return RunTreasurePairSynergyConfigs.filter((pair) => pair.treasures.every((treasureId) => owned.has(treasureId)));
}

function getRunTreasurePairCompletedBy(
  treasureId: RunTreasureId,
  ownedTreasureIds: readonly RunTreasureId[],
): RunTreasurePairSynergyConfig | null {
  const owned = new Set(ownedTreasureIds);
  return (
    RunTreasurePairSynergyConfigs.find((pair) => {
      if (!pairIncludesTreasure(pair, treasureId)) return false;
      return owned.has(getPairPartner(pair, treasureId));
    }) ?? null
  );
}

function getRunTreasureSetsCompletedBy(
  treasureId: RunTreasureId,
  ownedTreasureIds: readonly RunTreasureId[],
): RunTreasureSetBonusConfig[] {
  const tagCounts = getRunTreasureTagCounts(ownedTreasureIds);
  return getTreasureTags(treasureId).flatMap((tag) => {
    const config = RunTreasureSetBonusConfigs[tag];
    const before = tagCounts[tag] ?? 0;
    const after = before + 1;
    const completesBase = before < config.requirement && after >= config.requirement;
    const completesMastery = Boolean(
      config.masteryRequirement && before < config.masteryRequirement && after >= config.masteryRequirement,
    );
    return completesBase || completesMastery ? [config] : [];
  });
}

function getPairPartner(pair: RunTreasurePairSynergyConfig, treasureId: RunTreasureId): RunTreasureId {
  return pair.treasures[0] === treasureId ? pair.treasures[1] : pair.treasures[0];
}

function pairIncludesTreasure(pair: RunTreasurePairSynergyConfig, treasureId: RunTreasureId): boolean {
  return (pair.treasures as readonly RunTreasureId[]).includes(treasureId);
}

function hasAvailableTreasureWithTag(tag: RunTreasureTag, owned: ReadonlySet<RunTreasureId>): boolean {
  return RunTreasureList.some((treasureId) => !owned.has(treasureId) && getTreasureTags(treasureId).includes(tag));
}

function uniqueStrings(lines: readonly string[]): string[] {
  return [...new Set(lines.filter((line) => line.trim().length > 0))];
}

function shouldKeepTreasureDiverse(id: RunTreasureId, selected: readonly RunTreasureId[]): boolean {
  if (selected.length === 0) return true;
  const selectedTags = new Set(selected.flatMap((selectedId) => [...getTreasureTags(selectedId)]));
  return getTreasureTags(id).some((tag) => !selectedTags.has(tag));
}

function getRunTreasureTagCounts(ids: readonly RunTreasureId[]): Partial<Record<RunTreasureTag, number>> {
  const counts: Partial<Record<RunTreasureTag, number>> = {};
  for (const id of new Set(ids)) {
    for (const tag of getTreasureTags(id)) {
      counts[tag] = (counts[tag] ?? 0) + 1;
    }
  }
  return counts;
}

function getTreasureTags(id: RunTreasureId): readonly RunTreasureTag[] {
  return RunTreasureConfigs[id].tags;
}

function getTreasureRuntime(id: RunTreasureId): Partial<RunTreasureRuntime> {
  return RunTreasureConfigs[id].runtime;
}

function getRarityScore(rarity: RunTreasureRarity): number {
  switch (rarity) {
    case "common":
      return 0;
    case "rare":
      return 10;
    case "epic":
      return 20;
    case "legendary":
      return 32;
  }
}

function addRuntime(runtime: RunTreasureRuntime, bonus: Partial<RunTreasureRuntime>) {
  runtime.damageBonus += bonus.damageBonus ?? 0;
  runtime.skillDamageBonus += bonus.skillDamageBonus ?? 0;
  runtime.poiseDamageBonus += bonus.poiseDamageBonus ?? 0;
  runtime.damageReduction += bonus.damageReduction ?? 0;
  runtime.moveSpeedBonus += bonus.moveSpeedBonus ?? 0;
  runtime.itemHealBonus += bonus.itemHealBonus ?? 0;
  runtime.lowHealthDamageBonus += bonus.lowHealthDamageBonus ?? 0;
  runtime.lowHealthLifeStealRatio += bonus.lowHealthLifeStealRatio ?? 0;
  runtime.skillCooldownReduction += bonus.skillCooldownReduction ?? 0;
  runtime.dashSkillDamageBonus = Math.max(runtime.dashSkillDamageBonus, bonus.dashSkillDamageBonus ?? 0);
  runtime.poiseBreakCooldownRefundMs += bonus.poiseBreakCooldownRefundMs ?? 0;
  runtime.flawlessDamageBonus += bonus.flawlessDamageBonus ?? 0;
  runtime.flawlessWindowMs =
    runtime.flawlessWindowMs > 0 && bonus.flawlessWindowMs
      ? Math.min(runtime.flawlessWindowMs, bonus.flawlessWindowMs)
      : Math.max(runtime.flawlessWindowMs, bonus.flawlessWindowMs ?? 0);
}

function getSeededJitter(id: string, seed: number): number {
  let hash = positiveModulo(seed, 10007);
  for (let i = 0; i < id.length; i++) {
    hash = positiveModulo(hash * 37 + id.charCodeAt(i), 10007);
  }
  return hash / 10007;
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
