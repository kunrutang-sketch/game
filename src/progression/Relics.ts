import type { ItemId } from "../config/GameConfig";
import {
  RunTreasureConfigs,
  RunTreasureList,
  type RunTreasureId,
  type RunTreasureRarity,
  type RunTreasureTag,
} from "./RunTreasures";

export type RelicId = "oldMedicineGourd" | "brokenSwordTassel" | "namelessManual" | "windBoots" | "tideLantern";
export type LegacyTreasureSlot = "outer" | "inner" | "movement" | "trick" | "poison" | "universal";
export type LegacyTreasureAffixId =
  | "sharpEdge"
  | "deepBreath"
  | "lightFoot"
  | "manualLoop"
  | "medicineWarmth"
  | "boneBreaker"
  | "wardSkin"
  | "openingFerocity"
  | "poisonNeedleKit"
  | "smokeReserve"
  | "thunderCache"
  | "trapSatchel";

export interface RelicStats {
  relicDamageBonus: number;
  relicQiRegenBonus: number;
  relicMoveSpeedBonus: number;
  relicSkillCooldownReduction: number;
  relicItemHealBonus: number;
  relicPoiseDamageBonus: number;
  relicDamageReduction: number;
}

export interface RelicItemGrant {
  id: ItemId;
  count: number;
}

export interface RelicConfig {
  id: RelicId;
  label: string;
  description: string;
  stats: Partial<RelicStats>;
  itemGrants?: readonly RelicItemGrant[];
}

export interface LegacyTreasure {
  uid: string;
  sourceTreasureId: RunTreasureId;
  label: string;
  slot: LegacyTreasureSlot;
  rarity: RunTreasureRarity;
  affixIds: LegacyTreasureAffixId[];
  power: number;
  foundAtRun: number;
}

export interface RelicSaveData {
  unlocked: RelicId[];
  equipped: RelicId[];
  fragments: number;
  highestClear: number;
  legacyTreasures: LegacyTreasure[];
  equippedLegacyTreasureUids: string[];
  lockedLegacyTreasureUids: string[];
  legacyDust: number;
  legacyLowRarityStreak: number;
}

export interface RelicAwardResult {
  save: RelicSaveData;
  gainedFragments: number;
  gainedLegacyDust: number;
  unlockedRelic: RelicConfig | null;
  legacyTreasures: LegacyTreasure[];
  summary: string;
}

export interface LegacyTreasureAwardInput {
  seed?: number;
  runTreasureIds?: readonly RunTreasureId[];
  routeDepth?: number;
}

interface LegacyTreasureDropInput extends LegacyTreasureAwardInput {
  save: RelicSaveData;
  cleared: boolean;
  clearTier: number;
  highestClear: number;
}

export interface LegacyTreasureAffixConfig {
  id: LegacyTreasureAffixId;
  label: string;
  description: string;
  tags: readonly LegacyTreasureSlot[];
  stats?: Partial<RelicStats>;
  itemGrants?: readonly RelicItemGrant[];
}

export interface LegacyTreasureResonanceConfig {
  slot: LegacyTreasureSlot;
  label: string;
  requirement: number;
  description: string;
  stats?: Partial<RelicStats>;
  itemGrants?: readonly RelicItemGrant[];
}

export interface LegacyTreasureReforgeOption {
  affixId: LegacyTreasureAffixId;
  replaceIndex: number;
  label: string;
  description: string;
}

export interface LegacyTreasureReforgeOffer {
  uid: string;
  replaceIndex: number;
  options: LegacyTreasureReforgeOption[];
}

export interface LegacyTreasureReforgeOfferResult {
  save: RelicSaveData;
  offer: LegacyTreasureReforgeOffer | null;
}

export type LegacyTreasureSortMode = "recommended" | "newest" | "rarity" | "slot";

export const RelicStorageKey = "ink-wuxia-relics-v1";

export const EmptyRelicStats: RelicStats = {
  relicDamageBonus: 0,
  relicQiRegenBonus: 0,
  relicMoveSpeedBonus: 0,
  relicSkillCooldownReduction: 0,
  relicItemHealBonus: 0,
  relicPoiseDamageBonus: 0,
  relicDamageReduction: 0,
};

export const LegacyTreasureSlotLabels: Record<LegacyTreasureSlot, string> = {
  outer: "外功",
  inner: "内功",
  movement: "身法",
  trick: "奇门",
  poison: "毒蛊",
  universal: "通用",
};

export const LegacyTreasureSortModeLabels: Record<LegacyTreasureSortMode, string> = {
  recommended: "推荐",
  newest: "新获",
  rarity: "品质",
  slot: "流派",
};

export const MaxLegacyTreasureCollectionSize = 42;
const LegacyTreasureEquipSlotCount = 3;
const LegacyTreasureReforgeCost = 12;

const LegacyTreasureRarityMultiplier: Record<RunTreasureRarity, number> = {
  common: 0.75,
  rare: 1,
  epic: 1.25,
  legendary: 1.6,
};

const LegacyTreasureDustValue: Record<RunTreasureRarity, number> = {
  common: 3,
  rare: 7,
  epic: 14,
  legendary: 28,
};

const LegacyTreasurePityThreshold = 2;

const RelicStatKeys = [
  "relicDamageBonus",
  "relicQiRegenBonus",
  "relicMoveSpeedBonus",
  "relicSkillCooldownReduction",
  "relicItemHealBonus",
  "relicPoiseDamageBonus",
  "relicDamageReduction",
] as const satisfies readonly (keyof RelicStats)[];

const LegacyTreasureRarityLabels: Record<RunTreasureRarity, string> = {
  common: "凡品",
  rare: "珍稀",
  epic: "绝品",
  legendary: "传说",
};

const LegacyTreasureRarityScore: Record<RunTreasureRarity, number> = {
  common: 10,
  rare: 25,
  epic: 48,
  legendary: 84,
};

export const LegacyTreasureResonanceConfigs: Record<LegacyTreasureSlot, LegacyTreasureResonanceConfig> = {
  outer: {
    slot: "outer",
    label: "外功共鸣",
    requirement: 2,
    description: "携带 2 件外功遗宝：伤害和破势提高。",
    stats: { relicDamageBonus: 0.04, relicPoiseDamageBonus: 0.06 },
  },
  inner: {
    slot: "inner",
    label: "内功共鸣",
    requirement: 2,
    description: "携带 2 件内功遗宝：内力恢复和回复收益提高。",
    stats: { relicQiRegenBonus: 0.08, relicItemHealBonus: 0.08 },
  },
  movement: {
    slot: "movement",
    label: "身法共鸣",
    requirement: 2,
    description: "携带 2 件身法遗宝：移速提高，技能循环更快。",
    stats: { relicMoveSpeedBonus: 0.04, relicSkillCooldownReduction: 0.025 },
  },
  trick: {
    slot: "trick",
    label: "奇门共鸣",
    requirement: 2,
    description: "携带 2 件奇门遗宝：控制和破势路线更顺。",
    stats: { relicSkillCooldownReduction: 0.03, relicPoiseDamageBonus: 0.04 },
    itemGrants: [{ id: "caltrops", count: 1 }],
  },
  poison: {
    slot: "poison",
    label: "毒蛊共鸣",
    requirement: 2,
    description: "携带 2 件毒蛊遗宝：开局补充暗器，持续压血更稳。",
    stats: { relicDamageBonus: 0.025, relicItemHealBonus: 0.04 },
    itemGrants: [{ id: "poisonDart", count: 1 }],
  },
  universal: {
    slot: "universal",
    label: "通用共鸣",
    requirement: 2,
    description: "携带 2 件通用遗宝：小幅提高全局稳定性。",
    stats: { relicDamageBonus: 0.02, relicDamageReduction: 0.012, relicQiRegenBonus: 0.04 },
  },
};

export const LegacyTreasureAffixConfigs: Record<LegacyTreasureAffixId, LegacyTreasureAffixConfig> = {
  sharpEdge: {
    id: "sharpEdge",
    label: "锋芒",
    description: "全伤害提高",
    tags: ["outer", "universal"],
    stats: { relicDamageBonus: 0.025 },
  },
  deepBreath: {
    id: "deepBreath",
    label: "纳息",
    description: "内力恢复提高",
    tags: ["inner", "universal"],
    stats: { relicQiRegenBonus: 0.055 },
  },
  lightFoot: {
    id: "lightFoot",
    label: "轻身",
    description: "移动速度提高",
    tags: ["movement", "universal"],
    stats: { relicMoveSpeedBonus: 0.03 },
  },
  manualLoop: {
    id: "manualLoop",
    label: "回诀",
    description: "技能冷却缩短",
    tags: ["inner", "trick", "universal"],
    stats: { relicSkillCooldownReduction: 0.018 },
  },
  medicineWarmth: {
    id: "medicineWarmth",
    label: "温养",
    description: "药品和调息回复提高",
    tags: ["inner", "universal"],
    stats: { relicItemHealBonus: 0.06 },
  },
  boneBreaker: {
    id: "boneBreaker",
    label: "碎骨",
    description: "破势提高",
    tags: ["outer", "trick", "universal"],
    stats: { relicPoiseDamageBonus: 0.05 },
  },
  wardSkin: {
    id: "wardSkin",
    label: "护体",
    description: "常驻减伤提高",
    tags: ["outer", "inner", "universal"],
    stats: { relicDamageReduction: 0.018 },
  },
  openingFerocity: {
    id: "openingFerocity",
    label: "开锋",
    description: "开局攻势更强",
    tags: ["outer", "universal"],
    stats: { relicDamageBonus: 0.018, relicPoiseDamageBonus: 0.025 },
  },
  poisonNeedleKit: {
    id: "poisonNeedleKit",
    label: "毒针匣",
    description: "开局补一枚淬毒飞镖",
    tags: ["poison", "trick", "universal"],
    itemGrants: [{ id: "poisonDart", count: 1 }],
  },
  smokeReserve: {
    id: "smokeReserve",
    label: "烟囊",
    description: "开局补一枚烟遁弹",
    tags: ["movement", "trick", "universal"],
    itemGrants: [{ id: "smokeBomb", count: 1 }],
  },
  thunderCache: {
    id: "thunderCache",
    label: "雷火藏",
    description: "开局补一枚雷火丸",
    tags: ["outer", "trick", "universal"],
    itemGrants: [{ id: "thunderPellet", count: 1 }],
  },
  trapSatchel: {
    id: "trapSatchel",
    label: "暗袋",
    description: "开局补一份铁蒺藜",
    tags: ["trick", "poison", "universal"],
    itemGrants: [{ id: "caltrops", count: 1 }],
  },
};

export const RelicConfigs: Record<RelicId, RelicConfig> = {
  oldMedicineGourd: {
    id: "oldMedicineGourd",
    label: "老药葫芦",
    description: "开局金创药 +1",
    stats: {},
    itemGrants: [{ id: "healthPotion", count: 1 }],
  },
  brokenSwordTassel: {
    id: "brokenSwordTassel",
    label: "断剑穗",
    description: "攻击伤害 +6%",
    stats: { relicDamageBonus: 0.06 },
  },
  namelessManual: {
    id: "namelessManual",
    label: "无名心法",
    description: "内力恢复 +10%",
    stats: { relicQiRegenBonus: 0.1 },
  },
  windBoots: {
    id: "windBoots",
    label: "踏风履",
    description: "移动速度 +6%",
    stats: { relicMoveSpeedBonus: 0.06 },
  },
  tideLantern: {
    id: "tideLantern",
    label: "照夜灯",
    description: "攻击 +4%，内力恢复 +6%",
    stats: { relicDamageBonus: 0.04, relicQiRegenBonus: 0.06 },
  },
};

export const RelicUnlockOrder: readonly RelicId[] = [
  "oldMedicineGourd",
  "brokenSwordTassel",
  "namelessManual",
  "windBoots",
  "tideLantern",
];

export function createDefaultRelicSave(): RelicSaveData {
  return {
    unlocked: ["oldMedicineGourd"],
    equipped: ["oldMedicineGourd"],
    fragments: 0,
    highestClear: 0,
    legacyTreasures: [],
    equippedLegacyTreasureUids: [],
    lockedLegacyTreasureUids: [],
    legacyDust: 0,
    legacyLowRarityStreak: 0,
  };
}

export function normalizeRelicSave(input: unknown): RelicSaveData {
  const defaults = createDefaultRelicSave();
  if (!isRecord(input)) return defaults;

  const unlocked = normalizeRelicIds(input.unlocked);
  const withDefault: RelicId[] = unlocked.includes("oldMedicineGourd")
    ? [...unlocked]
    : ["oldMedicineGourd", ...unlocked];
  const fragments = typeof input.fragments === "number" && Number.isFinite(input.fragments) ? input.fragments : 0;
  const highestClear =
    typeof input.highestClear === "number" && Number.isFinite(input.highestClear) ? Math.max(0, input.highestClear) : 0;
  const legacyTreasures = normalizeLegacyTreasures(input.legacyTreasures);
  const equipped = autoEquipRelics(
    normalizeRelicIds(input.equipped).filter((id) => withDefault.includes(id)),
    withDefault,
    getRelicSlotCount({ highestClear }),
  );
  const legacyDust =
    typeof input.legacyDust === "number" && Number.isFinite(input.legacyDust) ? Math.max(0, input.legacyDust) : 0;
  const equippedLegacyTreasureUids = normalizeLegacyTreasureEquipment(
    legacyTreasures,
    normalizeStringIds(input.equippedLegacyTreasureUids),
  );
  const lockedLegacyTreasureUids = normalizeLegacyTreasureLocks(
    legacyTreasures,
    normalizeStringIds(input.lockedLegacyTreasureUids),
  );
  const legacyLowRarityStreak =
    typeof input.legacyLowRarityStreak === "number" && Number.isFinite(input.legacyLowRarityStreak)
      ? Math.max(0, Math.round(input.legacyLowRarityStreak))
      : 0;

  return {
    unlocked: withDefault,
    equipped,
    fragments: Math.max(0, Math.round(fragments)),
    highestClear,
    legacyTreasures,
    equippedLegacyTreasureUids,
    lockedLegacyTreasureUids,
    legacyDust: Math.round(legacyDust),
    legacyLowRarityStreak,
  };
}

export function awardRelicProgress(
  save: RelicSaveData,
  cleared: boolean,
  clearTier = 0,
  legacyInput: LegacyTreasureAwardInput = {},
): RelicAwardResult {
  const tier = Math.max(0, Math.floor(Number.isFinite(clearTier) ? clearTier : 0));
  const gainedFragments = cleared ? 8 + tier * 2 : 3 + Math.floor(tier / 2);
  const gainedLegacyDust = cleared ? 5 + tier * 2 : 2 + Math.floor(tier / 2);
  const highestClear = cleared ? Math.max(save.highestClear, tier + 1) : save.highestClear;
  const unlocked: RelicId[] = [...save.unlocked];
  let unlockedRelic: RelicConfig | null = null;
  const legacyTreasures = createLegacyTreasureDrops({
    ...legacyInput,
    save,
    cleared,
    clearTier: tier,
    highestClear,
  });

  if (cleared) {
    const nextRelicId = RelicUnlockOrder.find((id) => !unlocked.includes(id));
    if (nextRelicId) {
      unlocked.push(nextRelicId);
      unlockedRelic = RelicConfigs[nextRelicId];
    }
  }

  const fragments = save.fragments + gainedFragments;
  const slotCount = getRelicSlotCount({ highestClear });
  const equipped = autoEquipRelics(save.equipped, unlocked, slotCount);
  const nextSave = autoEquipLegacyTreasures(
    normalizeRelicSave({
      ...save,
      unlocked,
      equipped,
      fragments,
      highestClear,
      legacyDust: save.legacyDust + gainedLegacyDust,
      legacyTreasures: trimLegacyTreasureCollection(
        [...save.legacyTreasures, ...legacyTreasures],
        save.lockedLegacyTreasureUids,
      ),
      legacyLowRarityStreak: getNextLegacyLowRarityStreak(save.legacyLowRarityStreak, legacyTreasures),
    }),
  );
  const legacySummary =
    legacyTreasures.length > 0
      ? `，带出遗宝：${legacyTreasures
          .slice(0, 3)
          .map((treasure) => treasure.label)
          .join(" / ")}${legacyTreasures.length > 3 ? ` +${legacyTreasures.length - 3}` : ""}`
      : "";
  const dustSummary = `，玄尘 +${gainedLegacyDust}`;
  const summary = unlockedRelic
    ? `残页 +${gainedFragments}${dustSummary}，解锁信物：${unlockedRelic.label}${legacySummary}`
    : `残页 +${gainedFragments}${dustSummary}${legacySummary}`;

  return {
    save: nextSave,
    gainedFragments,
    gainedLegacyDust,
    unlockedRelic,
    legacyTreasures,
    summary,
  };
}

export function equipRelicSelection(save: RelicSaveData, selectedRelicIds: readonly RelicId[]): RelicSaveData {
  const slotCount = getRelicSlotCount(save);
  const equipped = selectedRelicIds
    .filter((id) => save.unlocked.includes(id))
    .filter((id, index, ids) => ids.indexOf(id) === index)
    .slice(0, slotCount);

  return normalizeRelicSave({
    ...save,
    equipped,
  });
}

export function toggleEquippedRelic(save: RelicSaveData, relicId: RelicId): RelicSaveData {
  if (!save.unlocked.includes(relicId)) return save;

  const slotCount = getRelicSlotCount(save);
  if (save.equipped.includes(relicId)) {
    if (save.equipped.length <= 1) return save;
    return equipRelicSelection(
      save,
      save.equipped.filter((id) => id !== relicId),
    );
  }

  const next = save.equipped.length >= slotCount ? [...save.equipped.slice(1), relicId] : [...save.equipped, relicId];
  return equipRelicSelection(save, next);
}

export function getRelicSlotCount(save: Pick<RelicSaveData, "highestClear">): number {
  return save.highestClear > 0 ? 2 : 1;
}

export function getLegacyTreasureSlotCount(_save: Pick<RelicSaveData, "highestClear">): number {
  return LegacyTreasureEquipSlotCount;
}

export function getRelicStats(relicIds: readonly RelicId[]): RelicStats {
  const stats = { ...EmptyRelicStats };

  for (const id of relicIds) {
    const config = RelicConfigs[id];
    addScaledRelicStats(stats, config.stats, 1);
  }

  return stats;
}

export function getLegacyTreasureStats(treasures: readonly LegacyTreasure[]): RelicStats {
  const stats = { ...EmptyRelicStats };

  for (const treasure of treasures) {
    const multiplier = getLegacyTreasurePowerMultiplier(treasure);
    for (const affixId of treasure.affixIds) {
      const affixStats = LegacyTreasureAffixConfigs[affixId]?.stats ?? {};
      addScaledRelicStats(stats, affixStats, multiplier);
    }
  }

  return stats;
}

export function getLegacyTreasureResonanceStats(treasures: readonly LegacyTreasure[]): RelicStats {
  const stats = { ...EmptyRelicStats };

  for (const resonance of getActiveLegacyTreasureResonances(treasures)) {
    addScaledRelicStats(stats, resonance.stats ?? {}, 1);
  }

  return stats;
}

export function getCombinedRelicStats(
  relicIds: readonly RelicId[],
  legacyTreasures: readonly LegacyTreasure[] = [],
): RelicStats {
  const stats = getRelicStats(relicIds);
  addScaledRelicStats(stats, getLegacyTreasureStats(legacyTreasures), 1);
  addScaledRelicStats(stats, getLegacyTreasureResonanceStats(legacyTreasures), 1);
  return stats;
}

export function getRelicItemGrants(
  relicIds: readonly RelicId[],
  legacyTreasures: readonly LegacyTreasure[] = [],
): RelicItemGrant[] {
  return [
    ...relicIds.flatMap((id) => RelicConfigs[id].itemGrants ?? []),
    ...legacyTreasures.flatMap((treasure) =>
      treasure.affixIds.flatMap((affixId) => LegacyTreasureAffixConfigs[affixId]?.itemGrants ?? []),
    ),
    ...getActiveLegacyTreasureResonances(legacyTreasures).flatMap((resonance) => resonance.itemGrants ?? []),
  ].map((grant) => ({ ...grant }));
}

export function getRelicLabel(id: RelicId): string {
  return RelicConfigs[id].label;
}

export function parseRelicSave(raw: string | null): RelicSaveData {
  if (!raw) return createDefaultRelicSave();
  try {
    return normalizeRelicSave(JSON.parse(raw));
  } catch {
    return createDefaultRelicSave();
  }
}

export function serializeRelicSave(save: RelicSaveData): string {
  return JSON.stringify(normalizeRelicSave(save));
}

export function getEquippedLegacyTreasures(save: RelicSaveData): LegacyTreasure[] {
  const byUid = new Map(save.legacyTreasures.map((treasure) => [treasure.uid, treasure]));
  return save.equippedLegacyTreasureUids.flatMap((uid) => {
    const treasure = byUid.get(uid);
    return treasure ? [treasure] : [];
  });
}

export function getLegacyTreasureLabel(treasure: LegacyTreasure): string {
  const affixText = treasure.affixIds
    .map((affixId) => LegacyTreasureAffixConfigs[affixId]?.label)
    .filter(Boolean)
    .join("/");
  return `${treasure.label}(${LegacyTreasureSlotLabels[treasure.slot]} · ${getLegacyTreasureRarityLabel(
    treasure.rarity,
  )}${affixText ? ` · ${affixText}` : ""})`;
}

export function getLegacyTreasureRarityLabel(rarity: RunTreasureRarity): string {
  return LegacyTreasureRarityLabels[rarity];
}

export function getLegacyTreasureDismantleDustValue(treasure: Pick<LegacyTreasure, "rarity">): number {
  return LegacyTreasureDustValue[treasure.rarity];
}

export function getLegacyTreasureReforgeCost(): number {
  return LegacyTreasureReforgeCost;
}

export function canReforgeLegacyTreasure(save: RelicSaveData, treasure: LegacyTreasure): boolean {
  if (save.legacyDust < LegacyTreasureReforgeCost) return false;
  if (save.lockedLegacyTreasureUids.includes(treasure.uid)) return false;
  return getLegacyAffixCandidates(treasure).some((affixId) => !treasure.affixIds.includes(affixId));
}

export function getLegacyTreasureAffixLabels(treasure: Pick<LegacyTreasure, "affixIds">): string[] {
  return treasure.affixIds.flatMap((affixId) => {
    const affix = LegacyTreasureAffixConfigs[affixId];
    return affix ? [`${affix.label}: ${affix.description}`] : [];
  });
}

export function getLegacyTreasureEquippedLabels(save: RelicSaveData): string[] {
  return getEquippedLegacyTreasures(save).map(getLegacyTreasureLabel);
}

export function getActiveLegacyTreasureResonances(
  treasures: readonly LegacyTreasure[],
): LegacyTreasureResonanceConfig[] {
  const counts: Partial<Record<LegacyTreasureSlot, number>> = {};
  for (const treasure of treasures) {
    counts[treasure.slot] = (counts[treasure.slot] ?? 0) + 1;
  }
  return Object.values(LegacyTreasureResonanceConfigs).filter(
    (resonance) => (counts[resonance.slot] ?? 0) >= resonance.requirement,
  );
}

export function getLegacyTreasureResonanceLabels(treasures: readonly LegacyTreasure[]): string[] {
  return getActiveLegacyTreasureResonances(treasures).map(
    (resonance) => `${resonance.label}: ${resonance.description}`,
  );
}

export function getLegacyTreasureDropRuleLines(save: RelicSaveData, clearTier = 0, routeDepth = 0): string[] {
  const tier = Math.max(0, Math.floor(clearTier));
  const depth = Math.max(0, Math.floor(routeDepth));
  const lines = [
    "结算至少带出 1 件遗宝，通关会带出更多。",
    "本局宝物会成为遗宝来源，遗宝槽位和词缀更容易贴近本局路线。",
    "劫数越高、路线越深，遗宝强度越高，并更容易获得品质提升。",
  ];
  if (tier >= 2) lines.push("当前劫数已触发高阶掉落加权：首件遗宝至少提升一档品质。");
  if (depth >= 4) lines.push("本局路线深度已触发远征奖励：额外掉落并提升首件品质。");
  if (save.legacyLowRarityStreak >= LegacyTreasurePityThreshold) {
    lines.push("保底已触发：连续低品质后，下一次首件遗宝至少提升一档品质。");
  } else {
    lines.push(`保底进度：${save.legacyLowRarityStreak}/${LegacyTreasurePityThreshold}。`);
  }
  return lines;
}

export function getLegacyTreasureScoreValue(treasure: LegacyTreasure): number {
  return Math.max(1, Math.round(getLegacyTreasureScore(treasure)));
}

export function getLegacyTreasureScoreGrade(treasure: LegacyTreasure): string {
  const score = getLegacyTreasureScoreValue(treasure);
  if (score >= 125) return "甲";
  if (score >= 95) return "乙";
  if (score >= 68) return "丙";
  return "丁";
}

export function getLegacyTreasureRecommendationLabel(save: RelicSaveData, treasure: LegacyTreasure): string {
  const equipped = save.equippedLegacyTreasureUids.includes(treasure.uid);
  const locked = save.lockedLegacyTreasureUids.includes(treasure.uid);
  if (equipped && locked) return "核心已保护";
  if (equipped) return "已携带";
  if (locked) return "收藏保护";
  if (autoEquipLegacyTreasures(save).equippedLegacyTreasureUids.includes(treasure.uid)) return "推荐装备";

  const equippedSameSlotCount = getEquippedLegacyTreasures(save).filter((entry) => entry.slot === treasure.slot).length;
  if (equippedSameSlotCount === 1) return "共鸣候选";
  if (getLegacyTreasureScoreValue(treasure) < 58) return "可拆换玄尘";
  return "备选收藏";
}

export function isLatestLegacyTreasure(save: RelicSaveData, treasure: LegacyTreasure): boolean {
  const latestFoundAtRun = Math.max(0, ...save.legacyTreasures.map((entry) => entry.foundAtRun));
  return latestFoundAtRun > 0 && treasure.foundAtRun === latestFoundAtRun;
}

export function getLegacyTreasureSortModeLabel(mode: LegacyTreasureSortMode): string {
  return LegacyTreasureSortModeLabels[mode];
}

export function getNextLegacyTreasureSortMode(mode: LegacyTreasureSortMode): LegacyTreasureSortMode {
  const modes: LegacyTreasureSortMode[] = ["recommended", "newest", "rarity", "slot"];
  return modes[(modes.indexOf(mode) + 1) % modes.length] ?? "recommended";
}

export function sortLegacyTreasuresForCollection(
  save: RelicSaveData,
  mode: LegacyTreasureSortMode = "recommended",
): LegacyTreasure[] {
  const equippedUids = new Set(save.equippedLegacyTreasureUids);
  const lockedUids = new Set(save.lockedLegacyTreasureUids);
  const autoSelectedUids = new Set(autoEquipLegacyTreasures(save).equippedLegacyTreasureUids);
  const rarityRank = (treasure: LegacyTreasure) => LegacyTreasureRarityScore[treasure.rarity] ?? 0;

  return [...save.legacyTreasures].sort((a, b) => {
    if (mode === "newest") {
      return (
        b.foundAtRun - a.foundAtRun ||
        getLegacyTreasureScore(b) - getLegacyTreasureScore(a) ||
        a.uid.localeCompare(b.uid)
      );
    }
    if (mode === "rarity") {
      return (
        rarityRank(b) - rarityRank(a) ||
        getLegacyTreasureScore(b) - getLegacyTreasureScore(a) ||
        b.foundAtRun - a.foundAtRun ||
        a.uid.localeCompare(b.uid)
      );
    }
    if (mode === "slot") {
      return (
        getLegacyTreasureSlotSortRank(a.slot) - getLegacyTreasureSlotSortRank(b.slot) ||
        getLegacyTreasureScore(b) - getLegacyTreasureScore(a) ||
        b.foundAtRun - a.foundAtRun ||
        a.uid.localeCompare(b.uid)
      );
    }

    return (
      Number(lockedUids.has(b.uid)) - Number(lockedUids.has(a.uid)) ||
      Number(equippedUids.has(b.uid)) - Number(equippedUids.has(a.uid)) ||
      Number(autoSelectedUids.has(b.uid)) - Number(autoSelectedUids.has(a.uid)) ||
      getLegacyTreasureScore(b) - getLegacyTreasureScore(a) ||
      b.foundAtRun - a.foundAtRun ||
      a.uid.localeCompare(b.uid)
    );
  });
}

export function equipLegacyTreasureSelection(save: RelicSaveData, selectedUids: readonly string[]): RelicSaveData {
  return normalizeRelicSave({
    ...save,
    equippedLegacyTreasureUids: normalizeLegacyTreasureEquipment(save.legacyTreasures, selectedUids),
  });
}

export function toggleLegacyTreasureLock(save: RelicSaveData, uid: string): RelicSaveData {
  if (!save.legacyTreasures.some((treasure) => treasure.uid === uid)) return save;
  const locked = save.lockedLegacyTreasureUids.includes(uid);
  return normalizeRelicSave({
    ...save,
    lockedLegacyTreasureUids: locked
      ? save.lockedLegacyTreasureUids.filter((entry) => entry !== uid)
      : [...save.lockedLegacyTreasureUids, uid],
  });
}

export function autoEquipLegacyTreasures(save: RelicSaveData): RelicSaveData {
  const selected = [...save.legacyTreasures]
    .sort((a, b) => getLegacyTreasureScore(b) - getLegacyTreasureScore(a) || a.uid.localeCompare(b.uid))
    .slice(0, getLegacyTreasureSlotCount(save))
    .map((treasure) => treasure.uid);
  return equipLegacyTreasureSelection(save, selected);
}

export function dismantleLegacyTreasure(save: RelicSaveData, uid: string): RelicSaveData {
  const treasure = save.legacyTreasures.find((entry) => entry.uid === uid);
  if (!treasure) return save;
  if (save.lockedLegacyTreasureUids.includes(uid)) return save;
  return autoEquipLegacyTreasures(
    normalizeRelicSave({
      ...save,
      legacyTreasures: save.legacyTreasures.filter((entry) => entry.uid !== uid),
      equippedLegacyTreasureUids: save.equippedLegacyTreasureUids.filter((entry) => entry !== uid),
      lockedLegacyTreasureUids: save.lockedLegacyTreasureUids.filter((entry) => entry !== uid),
      legacyDust: save.legacyDust + LegacyTreasureDustValue[treasure.rarity],
    }),
  );
}

export function reforgeLegacyTreasure(save: RelicSaveData, uid: string, seed = 0): RelicSaveData {
  const result = createLegacyTreasureReforgeOffer(save, uid, seed);
  const firstOption = result.offer?.options[0];
  return result.offer && firstOption
    ? applyLegacyTreasureReforgeOffer(result.save, result.offer, firstOption.affixId)
    : save;
}

export function getLegacyTreasureReforgeOptions(
  save: RelicSaveData,
  uid: string,
  seed = 0,
  count = 3,
): LegacyTreasureReforgeOffer | null {
  const target = save.legacyTreasures.find((treasure) => treasure.uid === uid);
  if (!target) return null;
  const replaceIndex = positiveModulo(Math.round(seed), Math.max(1, target.affixIds.length));
  const candidates = getLegacyAffixCandidates(target)
    .filter((affixId) => !target.affixIds.includes(affixId))
    .map((affixId) => ({
      affixId,
      score: getLegacyAffixScore(affixId, target) + getSeededScore(`${affixId}-${replaceIndex}`, seed),
    }))
    .sort((a, b) => b.score - a.score || a.affixId.localeCompare(b.affixId))
    .slice(0, Math.max(1, count));

  if (candidates.length === 0) return null;
  return {
    uid,
    replaceIndex,
    options: candidates.map(({ affixId }) => {
      const affix = LegacyTreasureAffixConfigs[affixId];
      return {
        affixId,
        replaceIndex,
        label: affix.label,
        description: affix.description,
      };
    }),
  };
}

export function createLegacyTreasureReforgeOffer(
  save: RelicSaveData,
  uid: string,
  seed = 0,
): LegacyTreasureReforgeOfferResult {
  if (save.lockedLegacyTreasureUids.includes(uid)) return { save, offer: null };
  if (save.legacyDust < LegacyTreasureReforgeCost) return { save, offer: null };
  const offer = getLegacyTreasureReforgeOptions(save, uid, seed);
  if (!offer) return { save, offer: null };
  return {
    save: normalizeRelicSave({ ...save, legacyDust: save.legacyDust - LegacyTreasureReforgeCost }),
    offer,
  };
}

export function applyLegacyTreasureReforgeOffer(
  save: RelicSaveData,
  offer: LegacyTreasureReforgeOffer,
  selectedAffixId: LegacyTreasureAffixId | null,
): RelicSaveData {
  if (!selectedAffixId) return normalizeRelicSave(save);
  if (!offer.options.some((option) => option.affixId === selectedAffixId)) return normalizeRelicSave(save);
  return normalizeRelicSave({
    ...save,
    legacyTreasures: save.legacyTreasures.map((treasure) =>
      treasure.uid === offer.uid
        ? {
            ...treasure,
            affixIds: treasure.affixIds.map((affixId, index) =>
              index === offer.replaceIndex ? selectedAffixId : affixId,
            ),
          }
        : treasure,
    ),
  });
}

function autoEquipRelics(equipped: readonly RelicId[], unlocked: readonly RelicId[], slotCount: number): RelicId[] {
  const next: RelicId[] = [];

  for (const id of equipped) {
    if (next.length >= slotCount) break;
    if (unlocked.includes(id) && !next.includes(id)) next.push(id);
  }

  for (const id of RelicUnlockOrder) {
    if (next.length >= slotCount) break;
    if (unlocked.includes(id) && !next.includes(id)) next.push(id);
  }

  return next;
}

function normalizeRelicIds(value: unknown): RelicId[] {
  if (!Array.isArray(value)) return [];
  const ids: RelicId[] = [];

  for (const id of value) {
    if (isRelicId(id) && !ids.includes(id)) ids.push(id);
  }

  return ids;
}

function createLegacyTreasureDrops(input: LegacyTreasureDropInput): LegacyTreasure[] {
  const seed = Math.round(input.seed ?? input.save.fragments + input.save.legacyTreasures.length * 97);
  const routeDepth = Math.max(0, Math.floor(input.routeDepth ?? 0));
  const tierBonusDrops = input.cleared ? Math.min(2, Math.floor(input.clearTier / 2)) : 0;
  const routeBonusDrops = input.cleared && routeDepth >= 4 ? 1 : 0;
  const dropCount = Math.max(1, Math.min(5, (input.cleared ? 2 : 1) + tierBonusDrops + routeBonusDrops));
  const sourcePool = getLegacyTreasureSourcePool(input.runTreasureIds, seed, dropCount);
  const foundAtRun = Math.max(
    1,
    Math.floor(input.highestClear),
    Math.floor(input.save.fragments / 8) + input.save.legacyTreasures.length + 1,
  );
  const guaranteedUpgradeIndex =
    input.save.legacyLowRarityStreak >= LegacyTreasurePityThreshold || input.clearTier >= 2 || routeDepth >= 4 ? 0 : -1;

  const sourceOffset = positiveModulo(seed + routeDepth * 5, sourcePool.length);
  return Array.from({ length: dropCount }, (_, index) => {
    const sourceTreasureId = sourcePool[(sourceOffset + index) % sourcePool.length];
    return createLegacyTreasure(sourceTreasureId, {
      seed,
      index,
      routeDepth,
      foundAtRun,
      clearTier: input.clearTier,
      cleared: input.cleared,
      forceRarityUpgrade: index === guaranteedUpgradeIndex,
    });
  });
}

function createLegacyTreasure(
  sourceTreasureId: RunTreasureId,
  input: {
    seed: number;
    index: number;
    routeDepth: number;
    foundAtRun: number;
    clearTier: number;
    cleared: boolean;
    forceRarityUpgrade: boolean;
  },
): LegacyTreasure {
  const sourceConfig = RunTreasureConfigs[sourceTreasureId];
  const slot = getLegacyTreasureSlot(sourceConfig.tags);
  const rarity = input.forceRarityUpgrade ? getNextLegacyTreasureRarity(sourceConfig.rarity) : sourceConfig.rarity;
  const power = getLegacyTreasureBasePower(rarity, input.clearTier, input.routeDepth, input.cleared);
  const treasureSeed =
    input.seed + sourceTreasureId.length * 31 + input.index * 997 + input.clearTier * 53 + input.routeDepth * 19;
  const baseTreasure: LegacyTreasure = {
    uid: `legacy-${input.foundAtRun}-${sourceTreasureId}-${input.index}-${positiveModulo(treasureSeed, 100003)}`,
    sourceTreasureId,
    label: `${sourceConfig.shortLabel}遗宝`,
    slot,
    rarity,
    affixIds: [],
    power,
    foundAtRun: input.foundAtRun,
  };
  const affixCount = getLegacyTreasureAffixCount(rarity);
  const affixIds = chooseLegacyTreasureAffixes(baseTreasure, treasureSeed, affixCount);

  return {
    ...baseTreasure,
    affixIds,
  };
}

function getLegacyTreasureSourcePool(
  runTreasureIds: readonly RunTreasureId[] | undefined,
  seed: number,
  desiredCount: number,
): RunTreasureId[] {
  const owned = (runTreasureIds ?? []).filter(isRunTreasureId).filter(uniqueByIndex);
  const pool = owned.length > 0 ? owned : RunTreasureList;
  return [...pool]
    .sort((a, b) => getSeededScore(b, seed) - getSeededScore(a, seed) || a.localeCompare(b))
    .slice(0, Math.max(desiredCount, Math.min(pool.length, desiredCount + 3)));
}

function getLegacyTreasureSlot(tags: readonly RunTreasureTag[]): LegacyTreasureSlot {
  if (tags.includes("poison")) return "poison";
  if (tags.includes("mobility")) return "movement";
  if (tags.includes("control")) return "trick";
  if (tags.includes("qi") || tags.includes("sustain") || tags.includes("defense")) return "inner";
  if (tags.includes("attack") || tags.includes("poise") || tags.includes("skill")) return "outer";
  return "universal";
}

function getLegacyTreasureBasePower(
  rarity: RunTreasureRarity,
  clearTier: number,
  routeDepth: number,
  cleared: boolean,
): number {
  const rarityBonus = rarity === "legendary" ? 0.16 : rarity === "epic" ? 0.1 : rarity === "rare" ? 0.05 : 0;
  const clearBonus = cleared ? 0.08 : -0.04;
  const tierBonus = Math.max(0, clearTier) * 0.045;
  const routeBonus = Math.min(0.12, Math.max(0, routeDepth) * 0.012);
  return clampNumber(1 + clearBonus + rarityBonus + tierBonus + routeBonus, 0.82, 1.55);
}

function getLegacyTreasureAffixCount(rarity: RunTreasureRarity): number {
  if (rarity === "legendary" || rarity === "epic") return 3;
  if (rarity === "rare") return 2;
  return 1;
}

function getNextLegacyTreasureRarity(rarity: RunTreasureRarity): RunTreasureRarity {
  switch (rarity) {
    case "common":
      return "rare";
    case "rare":
      return "epic";
    case "epic":
    case "legendary":
      return rarity;
  }
}

function getNextLegacyLowRarityStreak(previousStreak: number, treasures: readonly LegacyTreasure[]): number {
  if (treasures.length === 0) return previousStreak;
  return treasures.some((treasure) => treasure.rarity !== "common") ? 0 : previousStreak + 1;
}

function chooseLegacyTreasureAffixes(
  treasure: LegacyTreasure,
  seed: number,
  affixCount: number,
): LegacyTreasureAffixId[] {
  const selected: LegacyTreasureAffixId[] = [];
  const candidates = getLegacyAffixCandidates(treasure)
    .map((affixId) => ({
      affixId,
      score: getLegacyAffixScore(affixId, treasure) + getSeededScore(affixId, seed),
    }))
    .sort((a, b) => b.score - a.score || a.affixId.localeCompare(b.affixId));

  for (const candidate of candidates) {
    if (selected.length >= affixCount) break;
    if (!selected.includes(candidate.affixId)) selected.push(candidate.affixId);
  }

  return selected;
}

function getLegacyAffixScore(affixId: LegacyTreasureAffixId, treasure: LegacyTreasure): number {
  const affix = LegacyTreasureAffixConfigs[affixId];
  const sourceTags = RunTreasureConfigs[treasure.sourceTreasureId].tags as readonly RunTreasureTag[];
  let score = affix.tags.includes(treasure.slot) ? 24 : 6;

  if (sourceTags.includes("attack") && (affixId === "sharpEdge" || affixId === "openingFerocity")) score += 16;
  if (sourceTags.includes("poise") && affixId === "boneBreaker") score += 18;
  if (sourceTags.includes("skill") && affixId === "manualLoop") score += 12;
  if (sourceTags.includes("qi") && affixId === "deepBreath") score += 18;
  if (sourceTags.includes("mobility") && (affixId === "lightFoot" || affixId === "smokeReserve")) score += 18;
  if (sourceTags.includes("sustain") && affixId === "medicineWarmth") score += 18;
  if (sourceTags.includes("defense") && affixId === "wardSkin") score += 18;
  if (sourceTags.includes("control") && (affixId === "trapSatchel" || affixId === "boneBreaker")) score += 14;
  if (sourceTags.includes("poison") && (affixId === "poisonNeedleKit" || affixId === "trapSatchel")) score += 20;
  if (sourceTags.includes("rare")) score += 4;

  return score;
}

function trimLegacyTreasureCollection(
  treasures: readonly LegacyTreasure[],
  lockedUids: readonly string[] = [],
): LegacyTreasure[] {
  const byUid = new Map<string, LegacyTreasure>();
  for (const treasure of treasures) {
    byUid.set(treasure.uid, treasure);
  }

  const locked = [...byUid.values()].filter((treasure) => lockedUids.includes(treasure.uid));
  const unlocked = [...byUid.values()].filter((treasure) => !lockedUids.includes(treasure.uid));
  return [...locked, ...unlocked]
    .sort((a, b) => {
      const lockDelta = Number(lockedUids.includes(b.uid)) - Number(lockedUids.includes(a.uid));
      return lockDelta || getLegacyTreasureScore(b) - getLegacyTreasureScore(a) || b.foundAtRun - a.foundAtRun;
    })
    .slice(0, MaxLegacyTreasureCollectionSize);
}

function normalizeLegacyTreasures(value: unknown): LegacyTreasure[] {
  if (!Array.isArray(value)) return [];
  const treasures: LegacyTreasure[] = [];

  for (const entry of value) {
    if (!isRecord(entry) || !isRunTreasureId(entry.sourceTreasureId)) continue;
    const sourceConfig = RunTreasureConfigs[entry.sourceTreasureId];
    const slot = isLegacyTreasureSlot(entry.slot) ? entry.slot : getLegacyTreasureSlot(sourceConfig.tags);
    const rarity = isRunTreasureRarity(entry.rarity) ? entry.rarity : sourceConfig.rarity;
    const foundAtRun =
      typeof entry.foundAtRun === "number" && Number.isFinite(entry.foundAtRun) ? Math.max(1, entry.foundAtRun) : 1;
    const power =
      typeof entry.power === "number" && Number.isFinite(entry.power) ? clampNumber(entry.power, 0.65, 2.1) : 1;
    const uid =
      typeof entry.uid === "string" && entry.uid.trim().length > 0
        ? entry.uid.trim()
        : `legacy-${Math.round(foundAtRun)}-${entry.sourceTreasureId}-${treasures.length}`;
    const label =
      typeof entry.label === "string" && entry.label.trim().length > 0
        ? entry.label.trim()
        : `${sourceConfig.shortLabel}遗宝`;
    const baseTreasure: LegacyTreasure = {
      uid,
      sourceTreasureId: entry.sourceTreasureId,
      label,
      slot,
      rarity,
      affixIds: [],
      power,
      foundAtRun: Math.round(foundAtRun),
    };
    const affixIds = normalizeLegacyAffixIds(entry.affixIds, baseTreasure);

    treasures.push({
      ...baseTreasure,
      affixIds,
    });
  }

  return trimLegacyTreasureCollection(treasures);
}

function normalizeLegacyAffixIds(value: unknown, treasure: LegacyTreasure): LegacyTreasureAffixId[] {
  const candidates = getLegacyAffixCandidates(treasure);
  const maxCount = getLegacyTreasureAffixCount(treasure.rarity);
  const ids: LegacyTreasureAffixId[] = [];

  if (Array.isArray(value)) {
    for (const affixId of value) {
      if (!isLegacyTreasureAffixId(affixId)) continue;
      if (!candidates.includes(affixId) || ids.includes(affixId)) continue;
      ids.push(affixId);
      if (ids.length >= maxCount) break;
    }
  }

  for (const candidate of candidates) {
    if (ids.length >= maxCount) break;
    if (!ids.includes(candidate)) ids.push(candidate);
  }

  return ids;
}

function normalizeLegacyTreasureEquipment(
  treasures: readonly LegacyTreasure[],
  selectedUids: readonly string[],
): string[] {
  const uidSet = new Set(treasures.map((treasure) => treasure.uid));
  const selected = selectedUids.filter((uid) => uidSet.has(uid)).filter(uniqueByIndex);
  const next = selected.slice(0, LegacyTreasureEquipSlotCount);

  for (const treasure of [...treasures].sort((a, b) => getLegacyTreasureScore(b) - getLegacyTreasureScore(a))) {
    if (next.length >= LegacyTreasureEquipSlotCount) break;
    if (!next.includes(treasure.uid)) next.push(treasure.uid);
  }

  return next;
}

function normalizeLegacyTreasureLocks(treasures: readonly LegacyTreasure[], lockedUids: readonly string[]): string[] {
  const uidSet = new Set(treasures.map((treasure) => treasure.uid));
  return lockedUids.filter((uid) => uidSet.has(uid)).filter(uniqueByIndex);
}

function normalizeStringIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
    .map((entry) => entry.trim())
    .filter(uniqueByIndex);
}

function getLegacyTreasurePowerMultiplier(treasure: LegacyTreasure): number {
  const rarityMultiplier = LegacyTreasureRarityMultiplier[treasure.rarity] ?? 1;
  const power = Number.isFinite(treasure.power) ? treasure.power : 1;
  return clampNumber(power, 0.65, 2.1) * rarityMultiplier;
}

function addScaledRelicStats(stats: RelicStats, bonus: Partial<RelicStats>, scale: number) {
  for (const key of RelicStatKeys) {
    stats[key] += (bonus[key] ?? 0) * scale;
  }
}

function getLegacyTreasureScore(treasure: LegacyTreasure): number {
  const stats = getLegacyTreasureStats([treasure]);
  const itemGrantScore = treasure.affixIds.reduce(
    (total, affixId) => total + (LegacyTreasureAffixConfigs[affixId]?.itemGrants?.length ?? 0) * 8,
    0,
  );
  return (
    LegacyTreasureRarityScore[treasure.rarity] +
    treasure.power * 20 +
    treasure.affixIds.length * 7 +
    stats.relicDamageBonus * 320 +
    stats.relicPoiseDamageBonus * 220 +
    stats.relicSkillCooldownReduction * 280 +
    stats.relicDamageReduction * 360 +
    stats.relicMoveSpeedBonus * 180 +
    stats.relicQiRegenBonus * 120 +
    stats.relicItemHealBonus * 90 +
    itemGrantScore
  );
}

function getLegacyTreasureSlotSortRank(slot: LegacyTreasureSlot): number {
  switch (slot) {
    case "outer":
      return 0;
    case "inner":
      return 1;
    case "movement":
      return 2;
    case "trick":
      return 3;
    case "poison":
      return 4;
    case "universal":
      return 5;
  }
}

function getLegacyAffixCandidates(treasure: Pick<LegacyTreasure, "slot">): LegacyTreasureAffixId[] {
  return (Object.keys(LegacyTreasureAffixConfigs) as LegacyTreasureAffixId[]).filter((affixId) => {
    const tags = LegacyTreasureAffixConfigs[affixId].tags;
    return treasure.slot === "universal" || tags.includes(treasure.slot) || tags.includes("universal");
  });
}

function isRunTreasureId(value: unknown): value is RunTreasureId {
  return typeof value === "string" && value in RunTreasureConfigs;
}

function isRunTreasureRarity(value: unknown): value is RunTreasureRarity {
  return value === "common" || value === "rare" || value === "epic" || value === "legendary";
}

function isLegacyTreasureSlot(value: unknown): value is LegacyTreasureSlot {
  return (
    value === "outer" ||
    value === "inner" ||
    value === "movement" ||
    value === "trick" ||
    value === "poison" ||
    value === "universal"
  );
}

function isLegacyTreasureAffixId(value: unknown): value is LegacyTreasureAffixId {
  return typeof value === "string" && value in LegacyTreasureAffixConfigs;
}

function isRelicId(value: unknown): value is RelicId {
  return typeof value === "string" && value in RelicConfigs;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getSeededScore(id: string, seed: number): number {
  let hash = positiveModulo(seed, 10007);
  for (let i = 0; i < id.length; i++) {
    hash = positiveModulo(hash * 37 + id.charCodeAt(i), 10007);
  }
  return hash / 10007;
}

function uniqueByIndex<T>(value: T, index: number, array: readonly T[]): boolean {
  return array.indexOf(value) === index;
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
