import { EnemyConfigs, GuardConfig, type EnemyKind } from "../config/GameConfig";

export function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function shouldSnapAttackFacingToTarget(
  attackArcDegrees: number,
  fallbackFacing: number,
  targetFacing: number,
  toleranceDegrees = 8,
): boolean {
  if (attackArcDegrees >= 360) return false;
  const halfArcRadians = ((attackArcDegrees / 2 + toleranceDegrees) * Math.PI) / 180;
  return Math.abs(wrapAngle(targetFacing - fallbackFacing)) <= halfArcRadians;
}

export function isAttackGuarded(
  playerFacing: number,
  attackerDirectionFromPlayer: number,
  guardArcDegrees = GuardConfig.arc,
): boolean {
  const guardAngle = Math.abs(wrapAngle(attackerDirectionFromPlayer - playerFacing));
  return guardAngle <= ((guardArcDegrees / 2) * Math.PI) / 180;
}

export function getEnemyAttackDamage(kind: EnemyKind): number {
  return EnemyConfigs[kind].attackDamage;
}
