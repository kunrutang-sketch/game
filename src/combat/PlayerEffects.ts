import { PlayerConfig, SkillConfigs, type SkillSlot } from "../config/GameConfig";
import { getSkillSynergyRuntime } from "./SkillSynergies";

export interface PlayerEffectState {
  health?: number;
  maxHealth?: number;
  lastDamageTakenAt?: number;
  damageMultiplier: number;
  sectDamageBonus?: number;
  relicDamageBonus?: number;
  runTreasureDamageBonus?: number;
  runTreasureLowHealthDamageBonus?: number;
  runTreasureFlawlessDamageBonus?: number;
  runTreasureFlawlessWindowMs?: number;
  insightDamageBonus?: number;
  skillDamageBonus?: number;
  sectMoveSpeedBonus?: number;
  relicMoveSpeedBonus?: number;
  runTreasureMoveSpeedBonus?: number;
  insightMoveSpeedBonus?: number;
  skillMoveSpeedBonus?: number;
  skillBar?: readonly SkillSlot[];
  insightDamageReduction?: number;
  relicDamageReduction?: number;
  relicPoiseDamageBonus?: number;
  runTreasureDamageReduction?: number;
  runTreasurePoiseDamageBonus?: number;
  attackBonusUntil: number;
  attackBonusValue: number;
  speedBonusUntil: number;
  speedBonusValue: number;
  shieldReductionUntil: number;
  shieldReductionValue: number;
  ironWallUntil: number;
}

export function getActiveDamageMultiplier(player: PlayerEffectState, now: number): number {
  const attackBonus = now < player.attackBonusUntil ? 1 + player.attackBonusValue : 1;
  const sectBonus = 1 + (player.sectDamageBonus ?? 0);
  const relicBonus = 1 + (player.relicDamageBonus ?? 0);
  const treasureBonus = 1 + (player.runTreasureDamageBonus ?? 0);
  const lowHealthTreasureBonus = isLowHealth(player) ? 1 + (player.runTreasureLowHealthDamageBonus ?? 0) : 1;
  const flawlessTreasureBonus = isFlawless(player, now) ? 1 + (player.runTreasureFlawlessDamageBonus ?? 0) : 1;
  const insightBonus = 1 + (player.insightDamageBonus ?? 0);
  const skillBonus = 1 + (player.skillDamageBonus ?? 0);
  const synergyBonus = 1 + getOptionalSkillSynergyRuntime(player).skillDamageBonus;
  return (
    player.damageMultiplier *
    sectBonus *
    relicBonus *
    treasureBonus *
    lowHealthTreasureBonus *
    flawlessTreasureBonus *
    insightBonus *
    skillBonus *
    synergyBonus *
    attackBonus
  );
}

export function getActiveMoveSpeed(player: PlayerEffectState, now: number): number {
  const speedBonus = now < player.speedBonusUntil ? 1 + player.speedBonusValue : 1;
  const sectBonus = 1 + (player.sectMoveSpeedBonus ?? 0);
  const relicBonus = 1 + (player.relicMoveSpeedBonus ?? 0);
  const treasureBonus = 1 + (player.runTreasureMoveSpeedBonus ?? 0);
  const insightBonus = 1 + (player.insightMoveSpeedBonus ?? 0);
  const skillBonus = 1 + (player.skillMoveSpeedBonus ?? 0);
  const synergyBonus = 1 + getOptionalSkillSynergyRuntime(player).skillMoveSpeedBonus;
  return (
    PlayerConfig.speed * sectBonus * relicBonus * treasureBonus * insightBonus * skillBonus * synergyBonus * speedBonus
  );
}

export function getActiveDamageReduction(player: PlayerEffectState, now: number): number {
  const insightReduction = player.insightDamageReduction ?? 0;
  const relicReduction = player.relicDamageReduction ?? 0;
  const treasureReduction = player.runTreasureDamageReduction ?? 0;
  const shieldReduction = now < player.shieldReductionUntil ? player.shieldReductionValue : 0;
  const ironWallReduction = now < player.ironWallUntil ? (SkillConfigs.ironWall.damageReduction ?? 0) : 0;
  const synergyReduction = getOptionalSkillSynergyRuntime(player).skillDamageReduction;
  return Math.max(
    0,
    Math.min(
      0.9,
      Math.max(
        insightReduction,
        relicReduction,
        treasureReduction,
        shieldReduction,
        ironWallReduction,
        synergyReduction,
      ),
    ),
  );
}

export function hasSuperArmor(player: PlayerEffectState, now: number): boolean {
  return now < player.ironWallUntil && Boolean(SkillConfigs.ironWall.superArmor);
}

function getOptionalSkillSynergyRuntime(player: PlayerEffectState) {
  return getSkillSynergyRuntime(player.skillBar ?? []);
}

function isLowHealth(player: PlayerEffectState): boolean {
  return typeof player.health === "number" && typeof player.maxHealth === "number" && player.maxHealth > 0
    ? player.health / player.maxHealth <= 0.42
    : false;
}

function isFlawless(player: PlayerEffectState, now: number): boolean {
  const bonus = player.runTreasureFlawlessDamageBonus ?? 0;
  const windowMs = player.runTreasureFlawlessWindowMs ?? 0;
  if (bonus <= 0 || windowMs <= 0 || typeof player.lastDamageTakenAt !== "number") return false;
  return now - player.lastDamageTakenAt >= windowMs;
}
