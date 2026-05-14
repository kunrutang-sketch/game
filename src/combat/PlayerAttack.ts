import { PlayerConfig, WeaponConfigs, type AttackSpec, type WeaponKind } from "../config/GameConfig";
import { getActiveDamageMultiplier, type PlayerEffectState } from "./PlayerEffects";

export type PlayerAttackKind = "light" | "heavy";

export interface PlayerAttackState extends PlayerEffectState {
  weapon: WeaponKind;
  comboCount: number;
  comboWindowUntil: number;
  counterUntil: number;
  nextLightAt: number;
  nextHeavyAt: number;
  insightHeavyPoiseBonus?: number;
  skillWeaponDamageBonus?: number;
  skillWeaponPoiseDamageBonus?: number;
  skillWeaponCooldownReduction?: number;
}

export interface PlayerAttackResult {
  comboCount: number;
  comboWindowUntil: number;
  nextLightAt: number;
  nextHeavyAt: number;
  counterBonus: number;
  comboBonus: number;
  activeDamageMultiplier: number;
  weaponDamageBonus: number;
  weaponPoiseBonus: number;
  weaponCooldownReduction: number;
  totalBonus: number;
  attackSpec: AttackSpec;
}

export function getWeaponCooldownMultiplier(reduction: number | undefined): number {
  return 1 - Math.max(0, Math.min(0.5, reduction ?? 0));
}

export function getNextComboCount(comboCount: number, comboWindowUntil: number, now: number): number {
  if (now < comboWindowUntil && comboCount < PlayerConfig.comboMaxCount) {
    return comboCount + 1;
  }
  return 1;
}

export function getComboDamageBonus(comboCount: number): number {
  const index = Math.max(0, Math.min(comboCount - 1, PlayerConfig.comboDamageBonus.length - 1));
  return PlayerConfig.comboDamageBonus[index];
}

export function getCounterDamageBonus(counterUntil: number, now: number): number {
  return now < counterUntil ? PlayerConfig.counterBonus : 1;
}

export function buildPlayerAttack(state: PlayerAttackState, kind: PlayerAttackKind, now: number): PlayerAttackResult {
  const weaponConfig = WeaponConfigs[state.weapon];
  const baseSpec = kind === "light" ? weaponConfig.light : weaponConfig.heavy;
  const comboCount = getNextComboCount(state.comboCount, state.comboWindowUntil, now);
  const comboBonus = getComboDamageBonus(comboCount);
  const counterBonus = getCounterDamageBonus(state.counterUntil, now);
  const activeDamageMultiplier = getActiveDamageMultiplier(state, now);
  const weaponDamageBonus = 1 + (state.skillWeaponDamageBonus ?? 0);
  const weaponPoiseBonus = 1 + (state.skillWeaponPoiseDamageBonus ?? 0);
  const weaponCooldownMultiplier = getWeaponCooldownMultiplier(state.skillWeaponCooldownReduction);
  const weaponCooldownReduction = 1 - weaponCooldownMultiplier;
  const totalBonus = counterBonus * comboBonus * activeDamageMultiplier * weaponDamageBonus;
  const poiseBonus = kind === "heavy" ? 1 + (state.insightHeavyPoiseBonus ?? 0) : 1;
  const relicPoiseBonus = 1 + (state.relicPoiseDamageBonus ?? 0);
  const treasurePoiseBonus = 1 + (state.runTreasurePoiseDamageBonus ?? 0);

  return {
    comboCount,
    comboWindowUntil: now + baseSpec.duration + PlayerConfig.comboWindowMs,
    counterBonus,
    comboBonus,
    activeDamageMultiplier,
    weaponDamageBonus,
    weaponPoiseBonus,
    weaponCooldownReduction,
    totalBonus,
    attackSpec: {
      ...baseSpec,
      damage: Math.round(baseSpec.damage * totalBonus),
      poiseDamage: Math.round(
        baseSpec.poiseDamage * totalBonus * poiseBonus * weaponPoiseBonus * relicPoiseBonus * treasurePoiseBonus,
      ),
    },
    nextLightAt:
      kind === "light" ? now + Math.round(PlayerConfig.lightCooldownMs * weaponCooldownMultiplier) : state.nextLightAt,
    nextHeavyAt:
      kind === "heavy" ? now + Math.round(PlayerConfig.heavyCooldownMs * weaponCooldownMultiplier) : state.nextHeavyAt,
  };
}
