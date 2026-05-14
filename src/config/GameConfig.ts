/** 游戏配置 — 所有数值参数集中管理 */

import type { ArenaBackgroundId } from "../assets/BackgroundArt";

export type EnemyKind =
  | "raider"
  | "brute"
  | "archer"
  | "assassin"
  | "fallenMonk"
  | "rogueSwordsman"
  | "flowerThief"
  | "wuxingAcolyte"
  | "tombTraitor"
  | "shaolinTraitor"
  | "wudangOutcast"
  | "emeiRenegade"
  | "tangmenDefector"
  | "beggarGangRogue"
  | "ironUmbrellaGuest"
  | "operaMaskAssassin"
  | "miaoBellGushi"
  | "boatHookRogue"
  | "escortBoxBrute"
  | "whiteLotusEnvoy"
  | "jinyiGuard"
  | "xiyuBladeNomad"
  | "mechanismBoxAgent"
  | "qinStringKiller"
  | "saltPoleFighter"
  | "talismanDaoist"
  | "eliteIronGuard"
  | "eliteRedArcher"
  | "eliteShadowAssassin"
  | "eliteBellCultist"
  | "elitePoisonHermit"
  | "eliteBannerCaptain"
  | "inkBladeNightlord"
  | "bloodMoonGeneral"
  | "emptyTempleAbbot"
  | "boss";

export type EnemyTacticalFamily = "charger" | "guard" | "ranged" | "disruptor" | "summoner" | "elite";
export type EnemyThreatTier = "rankAndFile" | "veteran" | "elite" | "boss";
export type EnemyEliteVariantId =
  | "ironGuard"
  | "redArcher"
  | "shadowAssassin"
  | "bellCultist"
  | "poisonHermit"
  | "bannerCaptain";

export interface EnemyTacticalProfile {
  readonly family: EnemyTacticalFamily;
  readonly familyLabel: string;
  readonly roleLabel: string;
  readonly debugLabel: string;
  readonly telegraphLabel: string;
  readonly counterplayLabel: string;
  readonly tier: EnemyThreatTier;
  readonly behaviorTags: readonly string[];
  readonly eliteVariantId?: EnemyEliteVariantId;
}

export interface EnemyEliteVariantConfig {
  readonly id: EnemyEliteVariantId;
  readonly kind: EnemyKind;
  readonly label: string;
  readonly shortLabel: string;
  readonly archetype: Exclude<EnemyTacticalFamily, "elite">;
  readonly behaviorLabel: string;
  readonly telegraphLabel: string;
  readonly payoffLabel: string;
  readonly poiseBreakPayoffLabel: string;
  readonly artTargetPath: string;
  readonly tint: number;
  readonly chaseSpeedMultiplier?: number;
  readonly strikeSpeedMultiplier?: number;
  readonly windupMultiplier?: number;
  readonly attackRangeMultiplier?: number;
  readonly incomingDamageMultiplier?: number;
  readonly postStrikeRetreatMs?: number;
  readonly stealthAlpha?: number;
  readonly summonKinds?: readonly EnemyKind[];
  readonly summonCount?: number;
  readonly summonCooldownMs?: number;
  readonly maxSummonBursts?: number;
  readonly auraRadius?: number;
  readonly auraAttackDelayReductionMs?: number;
  readonly auraPoiseRestore?: number;
  readonly playerQiDamage?: number;
  readonly playerPoiseDamage?: number;
  readonly deathBurstRadius: number;
  readonly deathBurstDamage: number;
  readonly deathBurstPoiseDamage: number;
  readonly poiseBreakBurstRadius: number;
  readonly poiseBreakBurstDamage: number;
  readonly poiseBreakBurstPoiseDamage: number;
}

export const EnemyTacticalFamilies: readonly EnemyTacticalFamily[] = [
  "charger",
  "guard",
  "ranged",
  "disruptor",
  "summoner",
  "elite",
];

export const EnemyTacticalFamilyLabels: Record<EnemyTacticalFamily, string> = {
  charger: "Charger",
  guard: "Guard",
  ranged: "Ranged",
  disruptor: "Disruptor",
  summoner: "Summoner",
  elite: "Elite",
};

export type AttackSpec = {
  range: number;
  arc: number;
  damage: number;
  poiseDamage: number;
  knockback: number;
  duration: number;
};

/** 武器类型 */
export type WeaponKind = "sword" | "saber" | "spear" | "crossbow" | "bell" | "whisk";

export const WeaponKinds: readonly WeaponKind[] = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];

/** 武器配置 — 每种武器有不同的攻击参数和特效颜色 */
export const WeaponConfigs: Record<
  WeaponKind,
  {
    light: AttackSpec;
    heavy: AttackSpec;
    inkColor: number; // 水墨特效颜色
    bladeColor: number; // 刀刃颜色
    label: string; // 显示名称
  }
> = {
  sword: {
    light: { range: 78, arc: 78, damage: 15, poiseDamage: 17, knockback: 150, duration: 145 },
    heavy: { range: 96, arc: 96, damage: 26, poiseDamage: 36, knockback: 230, duration: 260 },
    inkColor: 0x11100e,
    bladeColor: 0xe6dcc2,
    label: "剑",
  },
  saber: {
    light: { range: 88, arc: 90, damage: 20, poiseDamage: 22, knockback: 180, duration: 180 },
    heavy: { range: 108, arc: 110, damage: 34, poiseDamage: 44, knockback: 280, duration: 320 },
    inkColor: 0x3a1515,
    bladeColor: 0xd4a0a0,
    label: "刀",
  },
  spear: {
    light: { range: 110, arc: 40, damage: 12, poiseDamage: 14, knockback: 120, duration: 130 },
    heavy: { range: 140, arc: 50, damage: 22, poiseDamage: 30, knockback: 200, duration: 240 },
    inkColor: 0x2a3a3a,
    bladeColor: 0xb8c4c4,
    label: "枪",
  },
  crossbow: {
    light: { range: 155, arc: 20, damage: 10, poiseDamage: 9, knockback: 80, duration: 140 },
    heavy: { range: 225, arc: 32, damage: 24, poiseDamage: 18, knockback: 125, duration: 300 },
    inkColor: 0x1f3c44,
    bladeColor: 0xc8a24d,
    label: "\u5f29",
  },
  bell: {
    light: { range: 104, arc: 110, damage: 12, poiseDamage: 16, knockback: 95, duration: 170 },
    heavy: { range: 148, arc: 360, damage: 20, poiseDamage: 24, knockback: 150, duration: 310 },
    inkColor: 0x345124,
    bladeColor: 0x9bcf52,
    label: "\u86ca\u94c3",
  },
  whisk: {
    light: { range: 112, arc: 64, damage: 11, poiseDamage: 19, knockback: 100, duration: 155 },
    heavy: { range: 160, arc: 72, damage: 20, poiseDamage: 40, knockback: 155, duration: 300 },
    inkColor: 0x5d746f,
    bladeColor: 0xb8ded6,
    label: "\u62c2\u5c18",
  },
};

export const PlayerConfig = {
  health: 150,
  qi: 120,
  maxQi: 120,
  poise: 90,
  maxPoise: 90,
  speed: 210,
  dashSpeed: 540,
  dashDuration: 200,
  invulnerableMs: 360,
  counterWindowMs: 760,
  qiCost: 55,
  qiCooldownMs: 3200,
  qiRegenRate: 0.032,
  poiseRegenRate: 0.038,
  killQiRestore: 10,
  lightCooldownMs: 250,
  heavyCooldownMs: 680,
  counterBonus: 1.45,
  // 连招系统
  comboWindowMs: 320,
  comboMaxCount: 3,
  comboDamageBonus: [1.0, 1.1, 1.2],
} as const;

/** 内力技攻击参数（轻击/重击已由 WeaponConfigs 管理） */
export const QiAttack = {
  range: 148,
  arc: 360,
  damage: 30,
  poiseDamage: 44,
  knockback: 320,
  duration: 360,
} as const satisfies AttackSpec;

// ─── 技能系统 ─────────────────────────────────────

/** 技能标识 */
export type SkillId =
  | "swordDash"
  | "swordBreak"
  | "swordRain"
  | "flowerStep"
  | "windPierce"
  | "petalFlurry"
  | "vajraStep"
  | "arhatQuake"
  | "demonSubdue"
  | "lotusStep"
  | "meridianSeal"
  | "lotusSanctuary"
  | "boltVolley"
  | "smokeTrap"
  | "pearBlossom"
  | "guBell"
  | "poisonMistStep"
  | "guSwarm"
  | "rejuvenation"
  | "soulDart"
  | "silkBind"
  | "bloodBlade"
  | "windStep"
  | "shockPalm"
  | "inkBurst" // 墨爆：360度范围伤害（原内力技）
  | "shadowStep" // 影步：瞬移至目标位置
  | "inkRain" // 墨雨：前方扇形多段伤害
  | "ironWall" // 铁壁：短时减伤+霸体
  | "bladeStorm" // 刀岚：旋转多段攻击
  | "phantomBlade"; // 幽刃：召唤墨影分身协同攻击

export type SkillSlot = SkillId | null;

/** 技能配置 */
export interface SkillConfig {
  id: SkillId;
  label: string; // 显示名称
  desc: string; // 描述
  qiCost: number; // 内力消耗
  cooldownMs: number; // 冷却时间
  duration: number; // 技能持续时间(ms)
  color: number; // 图标颜色
  /** 攻击参数（可选，非伤害技能无此字段） */
  attack?: AttackSpec;
  damageReduction?: number;
  superArmor?: boolean;
}

export const SkillConfigs: Record<SkillId, SkillConfig> = {
  swordDash: {
    id: "swordDash",
    label: "\u8e0f\u58a8\u65a9",
    desc: "\u7a81\u8fdb\u540e\u83b7\u5f97\u5251\u5fc3",
    qiCost: 20,
    cooldownMs: 3200,
    duration: 180,
    color: 0xb64638,
    attack: { range: 92, arc: 72, damage: 20, poiseDamage: 24, knockback: 160, duration: 180 },
  },
  swordBreak: {
    id: "swordBreak",
    label: "\u7834\u52bf\u5251",
    desc: "\u5bf9\u7834\u52bf\u654c\u4eba\u7206\u53d1",
    qiCost: 35,
    cooldownMs: 5600,
    duration: 260,
    color: 0x9d2822,
    attack: { range: 118, arc: 86, damage: 28, poiseDamage: 54, knockback: 240, duration: 260 },
  },
  swordRain: {
    id: "swordRain",
    label: "\u4e07\u5251\u5f52\u58a8",
    desc: "\u5927\u8303\u56f4\u5251\u6c14\u6e05\u573a",
    qiCost: 60,
    cooldownMs: 15000,
    duration: 900,
    color: 0xe6dcc2,
    attack: { range: 176, arc: 360, damage: 18, poiseDamage: 22, knockback: 145, duration: 220 },
  },
  flowerStep: {
    id: "flowerStep",
    label: "\u7a7f\u4e91\u6b65",
    desc: "\u67aa\u52bf\u7a81\u8fdb\u81f3\u654c\u540e",
    qiCost: 22,
    cooldownMs: 3000,
    duration: 150,
    color: 0xd47a96,
    attack: { range: 84, arc: 76, damage: 16, poiseDamage: 16, knockback: 105, duration: 150 },
  },
  windPierce: {
    id: "windPierce",
    label: "\u56de\u98ce\u67aa",
    desc: "\u9501\u5b9a\u76ee\u6807\u4e09\u8fde\u67aa\u523a",
    qiCost: 34,
    cooldownMs: 5200,
    duration: 460,
    color: 0xf0a7bf,
    attack: { range: 126, arc: 48, damage: 13, poiseDamage: 15, knockback: 90, duration: 160 },
  },
  petalFlurry: {
    id: "petalFlurry",
    label: "\u6d41\u4e91\u4e71\u523a",
    desc: "\u65e0\u654c\u7a7f\u68ad\u9ad8\u901f\u67aa\u523a",
    qiCost: 58,
    cooldownMs: 14000,
    duration: 1100,
    color: 0xf3b3c7,
    attack: { range: 142, arc: 360, damage: 12, poiseDamage: 13, knockback: 86, duration: 160 },
  },
  vajraStep: {
    id: "vajraStep",
    label: "\u94c1\u5203\u51b2\u9635",
    desc: "\u9738\u4f53\u6301\u5200\u51b2\u649e\u7834\u9635",
    qiCost: 24,
    cooldownMs: 3600,
    duration: 220,
    color: 0xb97a34,
    attack: { range: 98, arc: 82, damage: 18, poiseDamage: 34, knockback: 230, duration: 220 },
  },
  arhatQuake: {
    id: "arhatQuake",
    label: "\u5288\u5c71\u9707",
    desc: "\u91cd\u5200\u9707\u5730\u6253\u65ad\u5e76\u805a\u63a7",
    qiCost: 38,
    cooldownMs: 6400,
    duration: 360,
    color: 0xd2a24a,
    attack: { range: 132, arc: 360, damage: 22, poiseDamage: 52, knockback: 260, duration: 260 },
  },
  demonSubdue: {
    id: "demonSubdue",
    label: "\u9547\u5cb3\u5200\u52bf",
    desc: "\u957f\u65f6\u9738\u4f53\u6301\u5200\u9547\u538b",
    qiCost: 62,
    cooldownMs: 16000,
    duration: 2800,
    color: 0xd8bd83,
    attack: { range: 118, arc: 360, damage: 14, poiseDamage: 28, knockback: 170, duration: 260 },
    damageReduction: 0.4,
    superArmor: true,
  },
  lotusStep: {
    id: "lotusStep",
    label: "\u51c0\u83b2\u6b65",
    desc: "\u540e\u64a4\u56de\u590d\u5e76\u77ed\u62a4\u8eab",
    qiCost: 20,
    cooldownMs: 3400,
    duration: 160,
    color: 0x8aa7a1,
  },
  meridianSeal: {
    id: "meridianSeal",
    label: "\u62c2\u5c18\u5c01\u8109",
    desc: "\u76f4\u7ebf\u5c01\u8109\u5ef6\u7f13\u51fa\u624b",
    qiCost: 32,
    cooldownMs: 5400,
    duration: 360,
    color: 0x9fc8c0,
    attack: { range: 136, arc: 42, damage: 16, poiseDamage: 42, knockback: 70, duration: 200 },
  },
  lotusSanctuary: {
    id: "lotusSanctuary",
    label: "\u6148\u822a\u7ed3\u754c",
    desc: "\u7ed3\u754c\u6301\u7eed\u6cbb\u7597\u51cf\u4f24",
    qiCost: 56,
    cooldownMs: 15000,
    duration: 3200,
    color: 0xb8ded6,
    attack: { range: 150, arc: 360, damage: 10, poiseDamage: 22, knockback: 120, duration: 280 },
    damageReduction: 0.3,
  },
  boltVolley: {
    id: "boltVolley",
    label: "\u673a\u7c27\u8fde\u5f29",
    desc: "\u8fdc\u8ddd\u9501\u654c\u8fde\u5c04",
    qiCost: 28,
    cooldownMs: 4200,
    duration: 460,
    color: 0x3f8793,
    attack: { range: 270, arc: 24, damage: 11, poiseDamage: 10, knockback: 70, duration: 100 },
  },
  smokeTrap: {
    id: "smokeTrap",
    label: "\u8ff7\u70df\u9489\u9635",
    desc: "\u5e03\u9635\u51cf\u901f\u5ef6\u7f13\u51fa\u624b",
    qiCost: 34,
    cooldownMs: 6800,
    duration: 1700,
    color: 0x6d7680,
    attack: { range: 118, arc: 360, damage: 8, poiseDamage: 14, knockback: 45, duration: 180 },
  },
  pearBlossom: {
    id: "pearBlossom",
    label: "\u66b4\u96e8\u68a8\u82b1",
    desc: "\u524d\u65b9\u6247\u5f62\u6697\u5668\u7206\u53d1",
    qiCost: 62,
    cooldownMs: 15000,
    duration: 1000,
    color: 0xc8a24d,
    attack: { range: 260, arc: 54, damage: 10, poiseDamage: 9, knockback: 82, duration: 110 },
  },
  guBell: {
    id: "guBell",
    label: "\u86ca\u94c3\u5f15",
    desc: "\u6302\u86ca\u5e76\u7275\u5f15\u654c\u7fa4",
    qiCost: 30,
    cooldownMs: 5200,
    duration: 420,
    color: 0x82a832,
    attack: { range: 190, arc: 64, damage: 12, poiseDamage: 18, knockback: 50, duration: 180 },
  },
  poisonMistStep: {
    id: "poisonMistStep",
    label: "\u6bd2\u96fe\u6b65",
    desc: "\u540e\u64a4\u7559\u96fe\u6301\u7eed\u4e0b\u86ca",
    qiCost: 24,
    cooldownMs: 3800,
    duration: 180,
    color: 0x6fa64e,
    attack: { range: 110, arc: 360, damage: 7, poiseDamage: 10, knockback: 35, duration: 180 },
  },
  guSwarm: {
    id: "guSwarm",
    label: "\u4e07\u86ca\u566c\u5fc3",
    desc: "\u5f15\u7206\u4e2d\u86ca\u654c\u4eba",
    qiCost: 58,
    cooldownMs: 14500,
    duration: 900,
    color: 0x9bcf52,
    attack: { range: 180, arc: 360, damage: 26, poiseDamage: 28, knockback: 110, duration: 220 },
  },
  rejuvenation: {
    id: "rejuvenation",
    label: "\u56de\u6625\u8bc0",
    desc: "\u6301\u7eed\u56de\u590d\u6c14\u8840",
    qiCost: 38,
    cooldownMs: 11000,
    duration: 3200,
    color: 0x78b86a,
  },
  soulDart: {
    id: "soulDart",
    label: "\u8ffd\u9b42\u9556",
    desc: "\u81ea\u52a8\u8ffd\u51fb\u6700\u8fd1\u654c\u4eba",
    qiCost: 32,
    cooldownMs: 5200,
    duration: 520,
    color: 0x7788d8,
    attack: { range: 245, arc: 28, damage: 12, poiseDamage: 12, knockback: 80, duration: 100 },
  },
  silkBind: {
    id: "silkBind",
    label: "\u7f20\u4e1d\u624b",
    desc: "\u5c0f\u8303\u56f4\u51cf\u901f\u805a\u63a7",
    qiCost: 36,
    cooldownMs: 6500,
    duration: 620,
    color: 0xc7ccd6,
    attack: { range: 132, arc: 360, damage: 10, poiseDamage: 28, knockback: 42, duration: 180 },
  },
  bloodBlade: {
    id: "bloodBlade",
    label: "\u8840\u5203\u8bc0",
    desc: "\u8017\u8840\u6599\u654c\u5e76\u5438\u8840",
    qiCost: 42,
    cooldownMs: 7600,
    duration: 720,
    color: 0xa83232,
    attack: { range: 112, arc: 110, damage: 18, poiseDamage: 18, knockback: 118, duration: 160 },
  },
  windStep: {
    id: "windStep",
    label: "\u8e0f\u98ce\u8bc0",
    desc: "\u52a0\u901f\u5e76\u7f29\u77ed\u5f53\u524d\u51b7\u5374",
    qiCost: 26,
    cooldownMs: 6500,
    duration: 2400,
    color: 0x8fc7d8,
  },
  shockPalm: {
    id: "shockPalm",
    label: "\u9707\u8109\u638c",
    desc: "\u6253\u65ad\u654c\u4eba\u51fa\u624b",
    qiCost: 40,
    cooldownMs: 7000,
    duration: 320,
    color: 0xd6b15f,
    attack: { range: 124, arc: 92, damage: 18, poiseDamage: 46, knockback: 150, duration: 200 },
  },
  inkBurst: {
    id: "inkBurst",
    label: "墨爆",
    desc: "360°范围伤害",
    qiCost: 40,
    cooldownMs: 4000,
    duration: 360,
    color: 0x11100e,
    attack: { range: 148, arc: 360, damage: 30, poiseDamage: 44, knockback: 320, duration: 360 },
  },
  shadowStep: {
    id: "shadowStep",
    label: "影步",
    desc: "瞬移至目标位置",
    qiCost: 25,
    cooldownMs: 3000,
    duration: 100,
    color: 0x4a3a6a,
  },
  inkRain: {
    id: "inkRain",
    label: "墨雨",
    desc: "前方扇形多段伤害",
    qiCost: 35,
    cooldownMs: 5000,
    duration: 600,
    color: 0x2a3a3a,
    attack: { range: 130, arc: 120, damage: 12, poiseDamage: 15, knockback: 100, duration: 200 },
  },
  ironWall: {
    id: "ironWall",
    label: "铁壁",
    desc: "短时减伤+霸体",
    qiCost: 30,
    cooldownMs: 8000,
    duration: 2000,
    color: 0x8a6d2e,
    damageReduction: 0.4,
    superArmor: true,
  },
  bladeStorm: {
    id: "bladeStorm",
    label: "刀岚",
    desc: "旋转多段攻击",
    qiCost: 45,
    cooldownMs: 6000,
    duration: 800,
    color: 0x9d2822,
    attack: { range: 100, arc: 360, damage: 10, poiseDamage: 12, knockback: 80, duration: 150 },
  },
  phantomBlade: {
    id: "phantomBlade",
    label: "幽刃",
    desc: "召唤墨影分身",
    qiCost: 50,
    cooldownMs: 10000,
    duration: 3000,
    color: 0x6a4a2a,
    attack: { range: 90, arc: 90, damage: 18, poiseDamage: 20, knockback: 120, duration: 200 },
  },
};

/** 默认技能栏配置（6格） */
export const DefaultSkillBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", null, null, null];

// ─── 物品系统 ─────────────────────────────────────

/** 物品标识 */
export type ItemId =
  | "healthPotion" // 金创药：恢复气血
  | "qiPotion" // 聚气丹：恢复内力
  | "poisePotion" // 铁骨散：恢复架势
  | "attackScroll" // 破军符：短时攻击提升
  | "speedScroll" // 疾风符：短时移速提升
  | "shieldScroll" // 护身符：短时减伤
  | "poisonDart" // 淬毒飞镖：点杀最近敌人
  | "thunderPellet" // 雷火丸：范围爆发
  | "smokeBomb" // 烟遁弹：短时闪避机动
  | "caltrops"; // 铁蒺藜：控场破势

/** 物品配置 */
export interface ItemConfig {
  id: ItemId;
  label: string;
  desc: string;
  color: number;
  stackMax: number; // 最大堆叠
  instant: boolean; // 是否即时使用
  durationMs: number; // 持续时间(0=即时)
}

export const ItemConfigs: Record<ItemId, ItemConfig> = {
  healthPotion: {
    id: "healthPotion",
    label: "金创药",
    desc: "恢复40气血",
    color: 0x8d1f1f,
    stackMax: 5,
    instant: true,
    durationMs: 0,
  },
  qiPotion: {
    id: "qiPotion",
    label: "聚气丹",
    desc: "恢复35内力",
    color: 0x2b6d78,
    stackMax: 5,
    instant: true,
    durationMs: 0,
  },
  poisePotion: {
    id: "poisePotion",
    label: "铁骨散",
    desc: "恢复30架势",
    color: 0x8a6d2e,
    stackMax: 5,
    instant: true,
    durationMs: 0,
  },
  attackScroll: {
    id: "attackScroll",
    label: "破军符",
    desc: "攻击+30% 8秒",
    color: 0x9d2822,
    stackMax: 3,
    instant: false,
    durationMs: 8000,
  },
  speedScroll: {
    id: "speedScroll",
    label: "疾风符",
    desc: "移速+40% 6秒",
    color: 0x4a6a3a,
    stackMax: 3,
    instant: false,
    durationMs: 6000,
  },
  shieldScroll: {
    id: "shieldScroll",
    label: "护身符",
    desc: "减伤50% 5秒",
    color: 0x6a6a6a,
    stackMax: 3,
    instant: false,
    durationMs: 5000,
  },
  poisonDart: {
    id: "poisonDart",
    label: "淬毒飞镖",
    desc: "掷向最近敌人，造成毒伤并延缓出招",
    color: 0x4f8f46,
    stackMax: 3,
    instant: true,
    durationMs: 0,
  },
  thunderPellet: {
    id: "thunderPellet",
    label: "雷火丸",
    desc: "轰击身前目标点，范围伤害并重创架势",
    color: 0xb65a2a,
    stackMax: 2,
    instant: true,
    durationMs: 0,
  },
  smokeBomb: {
    id: "smokeBomb",
    label: "烟遁弹",
    desc: "短时闪避加速，脱离围攻",
    color: 0x4b7180,
    stackMax: 2,
    instant: false,
    durationMs: 2600,
  },
  caltrops: {
    id: "caltrops",
    label: "铁蒺藜",
    desc: "撒出陷阱，近身敌人破势并推迟攻击",
    color: 0x8c7a55,
    stackMax: 3,
    instant: true,
    durationMs: 0,
  },
};

/** 物品效果数值 */
export const ItemEffects = {
  healthPotion: { healHealth: 40 },
  qiPotion: { healQi: 35 },
  poisePotion: { healPoise: 30 },
  attackScroll: { damageBonus: 0.3 },
  speedScroll: { speedBonus: 0.4 },
  shieldScroll: { damageReduction: 0.5 },
  poisonDart: { damage: 30, poiseDamage: 18, attackDelayMs: 900 },
  thunderPellet: { damage: 24, poiseDamage: 34, range: 132 },
  smokeBomb: { invulnerableMs: 900, speedBonus: 0.22 },
  caltrops: { damage: 10, poiseDamage: 42, range: 118, attackDelayMs: 1200, staggerMs: 420 },
} as const;

export const ItemUseCooldownMs = 650;

export const CoreSupplyItemIds = ["healthPotion", "qiPotion", "poisePotion"] as const satisfies readonly ItemId[];

export const TacticalItemIds = [
  "attackScroll",
  "speedScroll",
  "shieldScroll",
  "poisonDart",
  "thunderPellet",
  "smokeBomb",
  "caltrops",
] as const satisfies readonly ItemId[];

export function isCoreSupplyItem(id: ItemId): boolean {
  return (CoreSupplyItemIds as readonly ItemId[]).includes(id);
}

export function isTacticalItem(id: ItemId): boolean {
  return (TacticalItemIds as readonly ItemId[]).includes(id);
}

/** 默认物品栏初始物品 */
export const DefaultItemBar: Array<{ id: ItemId; count: number }> = [
  { id: "healthPotion", count: 3 },
  { id: "qiPotion", count: 2 },
  { id: "poisePotion", count: 2 },
  { id: "attackScroll", count: 0 },
  { id: "speedScroll", count: 0 },
  { id: "shieldScroll", count: 0 },
];

export const EnemyEliteVariantConfigs: Record<EnemyEliteVariantId, EnemyEliteVariantConfig> = {
  ironGuard: {
    id: "ironGuard",
    kind: "eliteIronGuard",
    label: "Iron Guard",
    shortLabel: "IRON",
    archetype: "guard",
    behaviorLabel: "braces through damage until poise is broken",
    telegraphLabel: "Iron Guard brace",
    payoffLabel: "Guard shatter",
    poiseBreakPayoffLabel: "Armor crack",
    artTargetPath: "public/assets/inbox/image2/enemy-elite-iron-guard-sheet.png",
    tint: 0xd8bd83,
    chaseSpeedMultiplier: 0.82,
    strikeSpeedMultiplier: 0.94,
    windupMultiplier: 1.08,
    incomingDamageMultiplier: 0.82,
    deathBurstRadius: 292,
    deathBurstDamage: 26,
    deathBurstPoiseDamage: 42,
    poiseBreakBurstRadius: 252,
    poiseBreakBurstDamage: 18,
    poiseBreakBurstPoiseDamage: 42,
  },
  redArcher: {
    id: "redArcher",
    kind: "eliteRedArcher",
    label: "Red Archer",
    shortLabel: "ARCH",
    archetype: "ranged",
    behaviorLabel: "keeps distance and draws a longer lane shot",
    telegraphLabel: "Red Archer lane",
    payoffLabel: "Quiver burst",
    poiseBreakPayoffLabel: "Bowstring snap",
    artTargetPath: "public/assets/inbox/image2/enemy-elite-red-archer-sheet.png",
    tint: 0xd44a2e,
    chaseSpeedMultiplier: 0.92,
    strikeSpeedMultiplier: 1.12,
    windupMultiplier: 0.94,
    attackRangeMultiplier: 1.16,
    postStrikeRetreatMs: 420,
    deathBurstRadius: 260,
    deathBurstDamage: 24,
    deathBurstPoiseDamage: 32,
    poiseBreakBurstRadius: 220,
    poiseBreakBurstDamage: 14,
    poiseBreakBurstPoiseDamage: 30,
  },
  shadowAssassin: {
    id: "shadowAssassin",
    kind: "eliteShadowAssassin",
    label: "Shadow Assassin",
    shortLabel: "SHDW",
    archetype: "charger",
    behaviorLabel: "semi-stealth flanker with fast strike retreat",
    telegraphLabel: "Shadow dash",
    payoffLabel: "Shadow collapse",
    poiseBreakPayoffLabel: "Afterimage break",
    artTargetPath: "public/assets/inbox/image2/enemy-elite-shadow-assassin-sheet.png",
    tint: 0x8f6cc9,
    chaseSpeedMultiplier: 1.18,
    strikeSpeedMultiplier: 1.2,
    windupMultiplier: 0.82,
    postStrikeRetreatMs: 560,
    stealthAlpha: 0.28,
    deathBurstRadius: 248,
    deathBurstDamage: 22,
    deathBurstPoiseDamage: 34,
    poiseBreakBurstRadius: 214,
    poiseBreakBurstDamage: 15,
    poiseBreakBurstPoiseDamage: 32,
  },
  bellCultist: {
    id: "bellCultist",
    kind: "eliteBellCultist",
    label: "Bell Cultist",
    shortLabel: "BELL",
    archetype: "summoner",
    behaviorLabel: "rings in a small escort if ignored",
    telegraphLabel: "Bell summon",
    payoffLabel: "Bell silence",
    poiseBreakPayoffLabel: "Ritual interrupt",
    artTargetPath: "public/assets/inbox/image2/enemy-elite-bell-cultist-sheet.png",
    tint: 0x9bcf52,
    chaseSpeedMultiplier: 0.86,
    windupMultiplier: 1.08,
    summonKinds: ["raider", "flowerThief"],
    summonCount: 2,
    summonCooldownMs: 5200,
    maxSummonBursts: 2,
    deathBurstRadius: 286,
    deathBurstDamage: 20,
    deathBurstPoiseDamage: 36,
    poiseBreakBurstRadius: 246,
    poiseBreakBurstDamage: 13,
    poiseBreakBurstPoiseDamage: 38,
  },
  poisonHermit: {
    id: "poisonHermit",
    kind: "elitePoisonHermit",
    label: "Poison Hermit",
    shortLabel: "TOX",
    archetype: "disruptor",
    behaviorLabel: "drains qi and poise on a clean hit",
    telegraphLabel: "Poison palm",
    payoffLabel: "Poison purge",
    poiseBreakPayoffLabel: "Venom vent",
    artTargetPath: "public/assets/inbox/image2/enemy-elite-poison-hermit-sheet.png",
    tint: 0x6fa64e,
    chaseSpeedMultiplier: 0.9,
    strikeSpeedMultiplier: 1.04,
    windupMultiplier: 0.98,
    playerQiDamage: 10,
    playerPoiseDamage: 8,
    postStrikeRetreatMs: 360,
    deathBurstRadius: 272,
    deathBurstDamage: 18,
    deathBurstPoiseDamage: 40,
    poiseBreakBurstRadius: 236,
    poiseBreakBurstDamage: 12,
    poiseBreakBurstPoiseDamage: 36,
  },
  bannerCaptain: {
    id: "bannerCaptain",
    kind: "eliteBannerCaptain",
    label: "Banner Captain",
    shortLabel: "BNR",
    archetype: "summoner",
    behaviorLabel: "rallies nearby enemies into faster attacks",
    telegraphLabel: "Banner rally",
    payoffLabel: "Banner drop",
    poiseBreakPayoffLabel: "Command break",
    artTargetPath: "public/assets/inbox/image2/enemy-elite-banner-captain-sheet.png",
    tint: 0xf0a66a,
    chaseSpeedMultiplier: 0.96,
    windupMultiplier: 1,
    auraRadius: 270,
    auraAttackDelayReductionMs: 720,
    auraPoiseRestore: 14,
    summonCooldownMs: 4700,
    deathBurstRadius: 304,
    deathBurstDamage: 24,
    deathBurstPoiseDamage: 38,
    poiseBreakBurstRadius: 250,
    poiseBreakBurstDamage: 16,
    poiseBreakBurstPoiseDamage: 34,
  },
};

export const EnemyTacticalProfiles: Record<EnemyKind, EnemyTacticalProfile> = {
  raider: enemyProfile("charger", "Raider rush", "CHG", "Cut the flank angle", "rankAndFile", ["feint"]),
  brute: enemyProfile("guard", "Heavy bruiser", "GRD", "Break poise before trading", "elite", ["heavy"]),
  archer: enemyProfile("ranged", "Bow lane", "RNG", "Close distance or sidestep the lane", "rankAndFile", ["kite"]),
  assassin: enemyProfile("disruptor", "Backline stab", "DIS", "Watch the fade and punish recovery", "veteran", [
    "stealth",
    "strikeRetreat",
  ]),
  fallenMonk: enemyProfile("guard", "Monk wall", "GRD", "Use poise damage and do not face-tank", "elite", ["heavy"]),
  rogueSwordsman: enemyProfile("charger", "Sword feint", "CHG", "Wait out the feint then counter", "veteran", [
    "feint",
  ]),
  flowerThief: enemyProfile("charger", "Fast skirmisher", "CHG", "Catch the retreat path", "rankAndFile", [
    "feint",
    "strikeRetreat",
  ]),
  wuxingAcolyte: enemyProfile(
    "summoner",
    "Five-element caster",
    "SUM",
    "Interrupt the cast before the area fills",
    "elite",
    ["kite"],
  ),
  tombTraitor: enemyProfile("disruptor", "Tomb ambusher", "DIS", "Track the fade and punish the stab", "elite", [
    "feint",
    "stealth",
    "strikeRetreat",
  ]),
  shaolinTraitor: enemyProfile("guard", "Iron staff wall", "GRD", "Break stance before committing", "elite", ["heavy"]),
  wudangOutcast: enemyProfile("disruptor", "Palm feint", "DIS", "Do not chase into the angle change", "veteran", [
    "feint",
  ]),
  emeiRenegade: enemyProfile("charger", "Needle step", "CHG", "Guard the first dash then punish", "veteran", [
    "feint",
    "strikeRetreat",
  ]),
  tangmenDefector: enemyProfile("ranged", "Hidden weapon lane", "RNG", "Pressure the shooter", "elite", ["kite"]),
  beggarGangRogue: enemyProfile("guard", "Pole guard", "GRD", "Circle behind the long guard", "elite", ["heavy"]),
  ironUmbrellaGuest: enemyProfile("guard", "Umbrella hook", "GRD", "Bait hook range then break poise", "veteran", [
    "feint",
  ]),
  operaMaskAssassin: enemyProfile("disruptor", "Mask vanish", "DIS", "Keep movement after the tell", "elite", [
    "feint",
    "strikeRetreat",
  ]),
  miaoBellGushi: enemyProfile("summoner", "Bell curse", "SUM", "Interrupt the bell channel", "veteran", ["kite"]),
  boatHookRogue: enemyProfile("charger", "Hook rush", "CHG", "Dodge through the hook line", "veteran", [
    "feint",
    "strikeRetreat",
  ]),
  escortBoxBrute: enemyProfile("guard", "Escort box wall", "GRD", "Spend skills on the wall first", "elite", ["heavy"]),
  whiteLotusEnvoy: enemyProfile("summoner", "Lotus envoy", "SUM", "Clear the escort before the chant", "elite", [
    "kite",
  ]),
  jinyiGuard: enemyProfile("guard", "Imperial guard", "GRD", "Break the guard line", "elite", ["feint"]),
  xiyuBladeNomad: enemyProfile("charger", "Curved blade rush", "CHG", "Respect the wide dash arc", "veteran", [
    "feint",
    "strikeRetreat",
  ]),
  mechanismBoxAgent: enemyProfile("ranged", "Mechanism shot", "RNG", "Use diagonal approach", "elite", ["kite"]),
  qinStringKiller: enemyProfile("ranged", "String lane", "RNG", "Step out of the narrow lane", "elite", [
    "kite",
    "strikeRetreat",
  ]),
  saltPoleFighter: enemyProfile("guard", "Salt pole wall", "GRD", "Break the long pole guard", "elite", [
    "feint",
    "heavy",
  ]),
  talismanDaoist: enemyProfile("summoner", "Talisman caster", "SUM", "Interrupt the talisman windup", "elite", [
    "kite",
  ]),
  eliteIronGuard: eliteProfile("ironGuard", "Hold damage, crack armor with poise"),
  eliteRedArcher: eliteProfile("redArcher", "Sidestep the long red lane"),
  eliteShadowAssassin: eliteProfile("shadowAssassin", "Track the fade and punish the retreat"),
  eliteBellCultist: eliteProfile("bellCultist", "Stop the bell before escorts arrive"),
  elitePoisonHermit: eliteProfile("poisonHermit", "Avoid poison palm qi drain"),
  eliteBannerCaptain: eliteProfile("bannerCaptain", "Drop the banner to slow the squad"),
  inkBladeNightlord: enemyProfile("elite", "Nightlord duelist", "BOSS", "Learn phase tells", "boss", ["boss"]),
  bloodMoonGeneral: enemyProfile("elite", "Nightlord cleaver", "BOSS", "Dodge the moon cleave", "boss", ["boss"]),
  emptyTempleAbbot: enemyProfile("elite", "Nightlord sealer", "BOSS", "Guard the seal palm", "boss", ["boss"]),
  boss: enemyProfile("elite", "Legacy boss", "BOSS", "Read the heavy windup", "boss", ["boss"]),
};

export function getEnemyTacticalProfile(kind: EnemyKind): EnemyTacticalProfile {
  return EnemyTacticalProfiles[kind];
}

export function getEnemyEliteVariantConfig(kind: EnemyKind): EnemyEliteVariantConfig | null {
  const variantId = EnemyTacticalProfiles[kind]?.eliteVariantId;
  return variantId ? EnemyEliteVariantConfigs[variantId] : null;
}

export function isEliteEnemyKind(kind: EnemyKind): boolean {
  return EnemyTacticalProfiles[kind]?.tier === "elite";
}

export function getEnemyTacticalFamilyLabel(kind: EnemyKind): string {
  const profile = getEnemyTacticalProfile(kind);
  const variant = getEnemyEliteVariantConfig(kind);
  return variant ? `${profile.familyLabel}: ${variant.label}` : profile.familyLabel;
}

function enemyProfile(
  family: EnemyTacticalFamily,
  roleLabel: string,
  debugLabel: string,
  counterplayLabel: string,
  tier: EnemyThreatTier,
  behaviorTags: readonly string[] = [],
): EnemyTacticalProfile {
  const familyLabel = EnemyTacticalFamilyLabels[family];
  return {
    family,
    familyLabel,
    roleLabel,
    debugLabel,
    telegraphLabel: `${familyLabel}: ${roleLabel}`,
    counterplayLabel,
    tier,
    behaviorTags,
  };
}

function eliteProfile(variantId: EnemyEliteVariantId, counterplayLabel: string): EnemyTacticalProfile {
  const variant = EnemyEliteVariantConfigs[variantId];
  return {
    family: "elite",
    familyLabel: EnemyTacticalFamilyLabels.elite,
    roleLabel: variant.label,
    debugLabel: variant.shortLabel,
    telegraphLabel: variant.telegraphLabel,
    counterplayLabel,
    tier: "elite",
    behaviorTags: ["elite", variant.archetype, variant.id],
    eliteVariantId: variant.id,
  };
}

export const EnemyConfigs: Record<
  EnemyKind,
  {
    health: number;
    poise: number;
    speed: number;
    attackRange: number;
    attackDamage: number;
    attackArc: number;
    strikeSpeed: number;
    windupMs: number;
    recoverMs: number;
  }
> = {
  raider: {
    health: 46,
    poise: 42,
    speed: 122,
    attackRange: 64,
    attackDamage: 14,
    attackArc: 36,
    strikeSpeed: 150,
    windupMs: 440,
    recoverMs: 420,
  },
  brute: {
    health: 80,
    poise: 70,
    speed: 82,
    attackRange: 86,
    attackDamage: 24,
    attackArc: 42,
    strikeSpeed: 180,
    windupMs: 760,
    recoverMs: 680,
  },
  archer: {
    health: 32,
    poise: 28,
    speed: 90,
    attackRange: 200,
    attackDamage: 10,
    attackArc: 30,
    strikeSpeed: 280,
    windupMs: 600,
    recoverMs: 500,
  },
  assassin: {
    health: 38,
    poise: 30,
    speed: 160,
    attackRange: 52,
    attackDamage: 18,
    attackArc: 40,
    strikeSpeed: 220,
    windupMs: 280,
    recoverMs: 350,
  },
  fallenMonk: {
    health: 74,
    poise: 68,
    speed: 92,
    attackRange: 82,
    attackDamage: 22,
    attackArc: 46,
    strikeSpeed: 170,
    windupMs: 680,
    recoverMs: 620,
  },
  rogueSwordsman: {
    health: 54,
    poise: 44,
    speed: 132,
    attackRange: 70,
    attackDamage: 17,
    attackArc: 42,
    strikeSpeed: 190,
    windupMs: 360,
    recoverMs: 390,
  },
  flowerThief: {
    health: 34,
    poise: 26,
    speed: 172,
    attackRange: 58,
    attackDamage: 16,
    attackArc: 46,
    strikeSpeed: 235,
    windupMs: 260,
    recoverMs: 330,
  },
  wuxingAcolyte: {
    health: 36,
    poise: 30,
    speed: 98,
    attackRange: 182,
    attackDamage: 13,
    attackArc: 36,
    strikeSpeed: 260,
    windupMs: 620,
    recoverMs: 520,
  },
  tombTraitor: {
    health: 42,
    poise: 32,
    speed: 150,
    attackRange: 62,
    attackDamage: 17,
    attackArc: 42,
    strikeSpeed: 230,
    windupMs: 300,
    recoverMs: 360,
  },
  shaolinTraitor: {
    health: 86,
    poise: 76,
    speed: 86,
    attackRange: 88,
    attackDamage: 25,
    attackArc: 48,
    strikeSpeed: 170,
    windupMs: 720,
    recoverMs: 660,
  },
  wudangOutcast: {
    health: 56,
    poise: 42,
    speed: 126,
    attackRange: 76,
    attackDamage: 18,
    attackArc: 44,
    strikeSpeed: 190,
    windupMs: 380,
    recoverMs: 420,
  },
  emeiRenegade: {
    health: 44,
    poise: 34,
    speed: 148,
    attackRange: 68,
    attackDamage: 17,
    attackArc: 42,
    strikeSpeed: 220,
    windupMs: 320,
    recoverMs: 360,
  },
  tangmenDefector: {
    health: 34,
    poise: 28,
    speed: 108,
    attackRange: 190,
    attackDamage: 12,
    attackArc: 34,
    strikeSpeed: 270,
    windupMs: 560,
    recoverMs: 480,
  },
  beggarGangRogue: {
    health: 62,
    poise: 54,
    speed: 112,
    attackRange: 84,
    attackDamage: 19,
    attackArc: 50,
    strikeSpeed: 180,
    windupMs: 500,
    recoverMs: 460,
  },
  ironUmbrellaGuest: {
    health: 50,
    poise: 38,
    speed: 136,
    attackRange: 82,
    attackDamage: 18,
    attackArc: 42,
    strikeSpeed: 210,
    windupMs: 380,
    recoverMs: 420,
  },
  operaMaskAssassin: {
    health: 36,
    poise: 28,
    speed: 178,
    attackRange: 58,
    attackDamage: 17,
    attackArc: 48,
    strikeSpeed: 240,
    windupMs: 250,
    recoverMs: 320,
  },
  miaoBellGushi: {
    health: 40,
    poise: 30,
    speed: 96,
    attackRange: 176,
    attackDamage: 13,
    attackArc: 42,
    strikeSpeed: 260,
    windupMs: 620,
    recoverMs: 520,
  },
  boatHookRogue: {
    health: 52,
    poise: 42,
    speed: 122,
    attackRange: 118,
    attackDamage: 16,
    attackArc: 38,
    strikeSpeed: 220,
    windupMs: 460,
    recoverMs: 440,
  },
  escortBoxBrute: {
    health: 96,
    poise: 86,
    speed: 72,
    attackRange: 92,
    attackDamage: 26,
    attackArc: 54,
    strikeSpeed: 160,
    windupMs: 780,
    recoverMs: 700,
  },
  whiteLotusEnvoy: {
    health: 42,
    poise: 32,
    speed: 92,
    attackRange: 172,
    attackDamage: 14,
    attackArc: 50,
    strikeSpeed: 250,
    windupMs: 650,
    recoverMs: 560,
  },
  jinyiGuard: {
    health: 58,
    poise: 46,
    speed: 128,
    attackRange: 76,
    attackDamage: 19,
    attackArc: 44,
    strikeSpeed: 200,
    windupMs: 400,
    recoverMs: 420,
  },
  xiyuBladeNomad: {
    health: 50,
    poise: 38,
    speed: 152,
    attackRange: 86,
    attackDamage: 18,
    attackArc: 58,
    strikeSpeed: 220,
    windupMs: 330,
    recoverMs: 380,
  },
  mechanismBoxAgent: {
    health: 42,
    poise: 34,
    speed: 112,
    attackRange: 184,
    attackDamage: 13,
    attackArc: 34,
    strikeSpeed: 270,
    windupMs: 580,
    recoverMs: 500,
  },
  qinStringKiller: {
    health: 38,
    poise: 30,
    speed: 138,
    attackRange: 174,
    attackDamage: 14,
    attackArc: 46,
    strikeSpeed: 250,
    windupMs: 520,
    recoverMs: 440,
  },
  saltPoleFighter: {
    health: 68,
    poise: 58,
    speed: 106,
    attackRange: 104,
    attackDamage: 20,
    attackArc: 56,
    strikeSpeed: 180,
    windupMs: 540,
    recoverMs: 500,
  },
  talismanDaoist: {
    health: 40,
    poise: 30,
    speed: 94,
    attackRange: 170,
    attackDamage: 14,
    attackArc: 52,
    strikeSpeed: 250,
    windupMs: 640,
    recoverMs: 540,
  },
  eliteIronGuard: {
    health: 118,
    poise: 124,
    speed: 74,
    attackRange: 94,
    attackDamage: 25,
    attackArc: 72,
    strikeSpeed: 158,
    windupMs: 780,
    recoverMs: 720,
  },
  eliteRedArcher: {
    health: 74,
    poise: 52,
    speed: 106,
    attackRange: 238,
    attackDamage: 16,
    attackArc: 26,
    strikeSpeed: 315,
    windupMs: 620,
    recoverMs: 540,
  },
  eliteShadowAssassin: {
    health: 78,
    poise: 54,
    speed: 184,
    attackRange: 64,
    attackDamage: 22,
    attackArc: 54,
    strikeSpeed: 285,
    windupMs: 260,
    recoverMs: 320,
  },
  eliteBellCultist: {
    health: 88,
    poise: 66,
    speed: 88,
    attackRange: 168,
    attackDamage: 13,
    attackArc: 360,
    strikeSpeed: 215,
    windupMs: 700,
    recoverMs: 620,
  },
  elitePoisonHermit: {
    health: 84,
    poise: 58,
    speed: 98,
    attackRange: 172,
    attackDamage: 15,
    attackArc: 58,
    strikeSpeed: 245,
    windupMs: 560,
    recoverMs: 500,
  },
  eliteBannerCaptain: {
    health: 108,
    poise: 94,
    speed: 108,
    attackRange: 98,
    attackDamage: 21,
    attackArc: 82,
    strikeSpeed: 205,
    windupMs: 520,
    recoverMs: 480,
  },
  inkBladeNightlord: {
    health: 260,
    poise: 120,
    speed: 82,
    attackRange: 112,
    attackDamage: 28,
    attackArc: 70,
    strikeSpeed: 260,
    windupMs: 520,
    recoverMs: 420,
  },
  bloodMoonGeneral: {
    health: 340,
    poise: 180,
    speed: 56,
    attackRange: 118,
    attackDamage: 34,
    attackArc: 84,
    strikeSpeed: 190,
    windupMs: 760,
    recoverMs: 560,
  },
  emptyTempleAbbot: {
    health: 300,
    poise: 150,
    speed: 64,
    attackRange: 150,
    attackDamage: 26,
    attackArc: 110,
    strikeSpeed: 220,
    windupMs: 680,
    recoverMs: 520,
  },
  boss: {
    health: 380,
    poise: 200,
    speed: 60,
    attackRange: 100,
    attackDamage: 30,
    attackArc: 60,
    strikeSpeed: 200,
    windupMs: 800,
    recoverMs: 500,
  },
};

export const GuardConfig = {
  arc: 130,
  raiderPoiseDamage: 15,
  brutePoiseDamage: 24,
  raiderCounterDamage: 4,
  bruteCounterDamage: 4,
  raiderCounterPoise: 24,
  bruteCounterPoise: 18,
  counterKnockback: 80,
  // 弹反系统
  parryWindowMs: 150,
  parryCounterDamageMultiplier: 2,
  parryPoiseDamageMultiplier: 2,
} as const;

export const HurtConfig = {
  raiderDamage: 14,
  bruteDamage: 24,
  raiderPoiseDamage: 18,
  brutePoiseDamage: 28,
  knockback: 260,
  durationMs: 180,
  poiseDeathThreshold: -24,
} as const;

export const StaggerConfig = {
  durationMs: 600,
  poiseRecoverRatio: 0.3,
  damageBonus: 1.3,
} as const;

/** 成长系统配置 */
export type BuffKind = "blade" | "iron" | "qiSea";

export const GrowthConfig = {
  restHealRatio: 0.3, // 休息阶段恢复30%气血
  bladeDamageBonus: 0.15, // 锋刃：+15%攻击伤害
  ironPoiseBonus: 0.2, // 铁骨：+20%架势上限
  qiSeaRegenBonus: 0.3, // 气海：+30%内力恢复速度
} as const;

export const SurvivalMapWorldBounds = {
  x: -6144,
  y: -6144,
  width: 12288,
  height: 12288,
} as const;

export const ArenaConfig = SurvivalMapWorldBounds;

export const SurvivalMapConfig = {
  playerSpawnPoints: [
    { x: 0, y: 120 },
    { x: -2240, y: -1760 },
    { x: 2180, y: -1680 },
    { x: -2060, y: 1900 },
    { x: 2320, y: 1780 },
    { x: 0, y: -2380 },
  ],
} as const;

/** 关卡配置 */
export type ArenaKind = "bamboo" | "frost";

export interface LevelConfig {
  arena: ArenaKind;
  background: ArenaBackgroundId;
  name: string;
  waves: Array<Array<[EnemyKind, number, number]>>;
}

export const Levels: LevelConfig[] = [
  {
    arena: "bamboo",
    background: "karstRiverbank",
    name: "墨影江湖",
    waves: [
      [
        ["raider", -330, -120],
        ["raider", 280, -90],
        ["rogueSwordsman", 0, -260],
      ],
      [
        ["raider", -420, 80],
        ["flowerThief", 380, 115],
        ["brute", 40, -280],
        ["rogueSwordsman", -60, 260],
      ],
      [
        ["fallenMonk", -280, -160],
        ["brute", 300, -140],
        ["raider", -380, 160],
        ["flowerThief", 390, 170],
        ["rogueSwordsman", 40, -330],
      ],
    ],
  },
  {
    arena: "bamboo",
    background: "desertBorderPass",
    name: "叛门风波",
    waves: [
      [
        ["tombTraitor", -320, -150],
        ["wudangOutcast", 280, -130],
        ["beggarGangRogue", 0, 240],
      ],
      [
        ["shaolinTraitor", -280, -120],
        ["emeiRenegade", 300, -100],
        ["tangmenDefector", -360, 180],
        ["beggarGangRogue", 330, 200],
      ],
      [
        ["tombTraitor", -360, -180],
        ["wudangOutcast", 340, -170],
        ["emeiRenegade", -260, 210],
        ["tangmenDefector", 280, 230],
        ["shaolinTraitor", 0, -320],
      ],
      [
        ["shaolinTraitor", -220, -180],
        ["tombTraitor", 220, -180],
        ["wudangOutcast", -320, 120],
        ["emeiRenegade", 320, 120],
        ["tangmenDefector", 0, 280],
        ["beggarGangRogue", 0, -340],
      ],
    ],
  },
  {
    arena: "bamboo",
    background: "snowMoonLake",
    name: "云崖道观",
    waves: [
      [
        ["ironUmbrellaGuest", -320, -150],
        ["boatHookRogue", 280, -120],
        ["operaMaskAssassin", 0, 230],
      ],
      [
        ["miaoBellGushi", -340, -150],
        ["escortBoxBrute", 250, -130],
        ["whiteLotusEnvoy", 0, 240],
        ["boatHookRogue", 340, 190],
      ],
      [
        ["operaMaskAssassin", -330, -150],
        ["ironUmbrellaGuest", 330, -140],
        ["miaoBellGushi", -260, 220],
        ["whiteLotusEnvoy", 280, 220],
        ["escortBoxBrute", 0, -300],
      ],
      [
        ["escortBoxBrute", -260, -180],
        ["ironUmbrellaGuest", 260, -180],
        ["operaMaskAssassin", -330, 150],
        ["boatHookRogue", 330, 150],
        ["miaoBellGushi", -120, 290],
        ["whiteLotusEnvoy", 120, 290],
      ],
    ],
  },
  {
    arena: "bamboo",
    background: "rainyCanalTown",
    name: "雨巷运河镇",
    waves: [
      [
        ["xiyuBladeNomad", -320, -150],
        ["saltPoleFighter", 280, -120],
        ["qinStringKiller", 0, 230],
      ],
      [
        ["mechanismBoxAgent", -340, -150],
        ["talismanDaoist", 250, -130],
        ["xiyuBladeNomad", 0, 240],
        ["saltPoleFighter", 340, 190],
      ],
      [
        ["qinStringKiller", -330, -150],
        ["jinyiGuard", 330, -140],
        ["mechanismBoxAgent", -260, 220],
        ["talismanDaoist", 280, 220],
        ["xiyuBladeNomad", 0, -300],
      ],
      [
        ["saltPoleFighter", -260, -180],
        ["jinyiGuard", 260, -180],
        ["xiyuBladeNomad", -330, 150],
        ["qinStringKiller", 330, 150],
        ["mechanismBoxAgent", -120, 290],
        ["talismanDaoist", 120, 290],
      ],
    ],
  },
  {
    arena: "bamboo",
    background: "cloudMonastery",
    name: "百业追杀",
    waves: [
      [
        ["jinyiGuard", -320, -150],
        ["saltPoleFighter", 280, -120],
        ["qinStringKiller", 0, 230],
      ],
      [
        ["xiyuBladeNomad", -330, -150],
        ["mechanismBoxAgent", 300, -130],
        ["talismanDaoist", -110, 240],
        ["saltPoleFighter", 300, 220],
      ],
      [
        ["jinyiGuard", -340, -170],
        ["xiyuBladeNomad", 320, -150],
        ["mechanismBoxAgent", -270, 210],
        ["qinStringKiller", 280, 220],
        ["talismanDaoist", 0, -320],
      ],
      [
        ["saltPoleFighter", -260, -180],
        ["jinyiGuard", 260, -180],
        ["xiyuBladeNomad", -330, 150],
        ["qinStringKiller", 330, 150],
        ["mechanismBoxAgent", -120, 290],
        ["talismanDaoist", 120, 290],
      ],
    ],
  },
  {
    arena: "bamboo",
    background: "ancientTombCavern",
    name: "古墓庭园",
    waves: [
      [
        ["raider", -350, -200],
        ["raider", 350, -180],
        ["brute", 0, -300],
        ["archer", -400, 200],
        ["archer", 400, 200],
        ["wuxingAcolyte", 0, 260],
      ],
      [
        ["brute", -300, -100],
        ["fallenMonk", 300, -100],
        ["assassin", -200, 250],
        ["flowerThief", 200, 250],
        ["wuxingAcolyte", 0, -350],
      ],
      [
        ["fallenMonk", -200, -200],
        ["brute", 200, -200],
        ["assassin", -350, 0],
        ["flowerThief", 350, 0],
        ["rogueSwordsman", -100, -350],
        ["wuxingAcolyte", 100, -350],
      ],
      [["boss", 0, -200]],
    ],
  },
  {
    arena: "bamboo",
    background: "poisonMiasmaSwamp",
    name: "苗疆瘴泽",
    waves: [
      [
        ["miaoBellGushi", -340, -150],
        ["whiteLotusEnvoy", 280, -120],
        ["flowerThief", 0, 230],
      ],
      [
        ["miaoBellGushi", -340, -150],
        ["tangmenDefector", 250, -130],
        ["whiteLotusEnvoy", 0, 240],
        ["boatHookRogue", 340, 190],
      ],
      [
        ["whiteLotusEnvoy", -330, -150],
        ["miaoBellGushi", 330, -140],
        ["tangmenDefector", -260, 220],
        ["flowerThief", 280, 220],
        ["escortBoxBrute", 0, -300],
      ],
      [
        ["escortBoxBrute", -260, -180],
        ["miaoBellGushi", 260, -180],
        ["whiteLotusEnvoy", -330, 150],
        ["tangmenDefector", 330, 150],
        ["flowerThief", -120, 290],
        ["boatHookRogue", 120, 290],
      ],
      [["boss", 0, -220]],
    ],
  },
];

export function normalizeLevelIndex(value: unknown): number {
  const raw = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(raw)) return 0;
  return Math.min(Math.max(Math.round(raw), 0), Math.max(0, Levels.length - 1));
}

export function getLevelConfig(value: unknown): LevelConfig {
  return Levels[normalizeLevelIndex(value)] ?? Levels[0];
}
