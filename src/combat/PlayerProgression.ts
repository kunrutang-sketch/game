import { GrowthConfig, ItemConfigs, ItemEffects, PlayerConfig, type BuffKind, type ItemId } from "../config/GameConfig";

export interface PlayerItemEffectState {
  health: number;
  maxHealth: number;
  qi: number;
  maxQi: number;
  poise: number;
  maxPoise: number;
  attackBonusUntil: number;
  attackBonusValue: number;
  speedBonusUntil: number;
  speedBonusValue: number;
  shieldReductionUntil: number;
  shieldReductionValue: number;
  invulnerableUntil?: number;
  insightItemHealBonus?: number;
  relicItemHealBonus?: number;
  runTreasureItemHealBonus?: number;
}

export interface PlayerBuffState {
  buffs: BuffKind[];
  damageMultiplier: number;
  poiseMultiplier: number;
  qiRegenMultiplier: number;
  poise: number;
  maxPoise: number;
  sectMaxPoiseBonus?: number;
}

export function getRestedHealth(
  health: number,
  maxHealth: number,
  restHealRatio: number = GrowthConfig.restHealRatio,
): number {
  return Math.min(maxHealth, health + Math.round(maxHealth * restHealRatio));
}

export function applyBuffState(
  state: PlayerBuffState,
  buff: BuffKind,
  baseMaxPoise = PlayerConfig.maxPoise,
): PlayerBuffState {
  const buffs = [...state.buffs, buff];
  const poiseRatio = state.maxPoise > 0 ? state.poise / state.maxPoise : 1;
  let damageMultiplier = 1;
  let poiseMultiplier = 1;
  let qiRegenMultiplier = 1;

  for (const activeBuff of buffs) {
    if (activeBuff === "blade") damageMultiplier += GrowthConfig.bladeDamageBonus;
    if (activeBuff === "iron") poiseMultiplier += GrowthConfig.ironPoiseBonus;
    if (activeBuff === "qiSea") qiRegenMultiplier += GrowthConfig.qiSeaRegenBonus;
  }

  const maxPoise = Math.round(baseMaxPoise * (1 + (state.sectMaxPoiseBonus ?? 0)) * poiseMultiplier);
  const poise = Math.min(maxPoise, Math.max(state.poise, maxPoise * poiseRatio));

  return {
    buffs,
    damageMultiplier,
    poiseMultiplier,
    qiRegenMultiplier,
    poise,
    maxPoise,
  };
}

export function applyItemEffectState(state: PlayerItemEffectState, id: ItemId, now: number): PlayerItemEffectState {
  const next = { ...state };
  const healMultiplier =
    1 + (state.insightItemHealBonus ?? 0) + (state.relicItemHealBonus ?? 0) + (state.runTreasureItemHealBonus ?? 0);

  switch (id) {
    case "healthPotion":
      next.health = Math.min(
        next.maxHealth,
        next.health + Math.round(ItemEffects.healthPotion.healHealth * healMultiplier),
      );
      break;
    case "qiPotion":
      next.qi = Math.min(next.maxQi, next.qi + Math.round(ItemEffects.qiPotion.healQi * healMultiplier));
      break;
    case "poisePotion":
      next.poise = Math.min(next.maxPoise, next.poise + Math.round(ItemEffects.poisePotion.healPoise * healMultiplier));
      break;
    case "attackScroll":
      next.attackBonusUntil = now + ItemConfigs.attackScroll.durationMs;
      next.attackBonusValue = ItemEffects.attackScroll.damageBonus;
      break;
    case "speedScroll":
      next.speedBonusUntil = now + ItemConfigs.speedScroll.durationMs;
      next.speedBonusValue = ItemEffects.speedScroll.speedBonus;
      break;
    case "shieldScroll":
      next.shieldReductionUntil = now + ItemConfigs.shieldScroll.durationMs;
      next.shieldReductionValue = ItemEffects.shieldScroll.damageReduction;
      break;
    case "smokeBomb":
      next.invulnerableUntil = Math.max(next.invulnerableUntil ?? 0, now + ItemEffects.smokeBomb.invulnerableMs);
      next.speedBonusUntil = Math.max(next.speedBonusUntil, now + ItemConfigs.smokeBomb.durationMs);
      next.speedBonusValue = Math.max(next.speedBonusValue, ItemEffects.smokeBomb.speedBonus);
      break;
  }

  return next;
}
