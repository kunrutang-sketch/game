import type { BossSpecialCounterWindow } from "../combat/EnemyAI";
import type { CombatDamageSource } from "../combat/CombatResolver";
import type { EnemyTacticalFamily, WeaponKind } from "../config/GameConfig";

export interface CombatClarityState {
  rangedEnemyGlow: boolean;
  showAttackArc: boolean;
  attackArcConfig: AttackArcConfig | null;
  skillPreview: SkillPreviewConfig | null;
  hitFlashQueue: HitFlashEntry[];
}

export interface AttackArcConfig {
  x: number;
  y: number;
  facing: number;
  range: number;
  arc: number;
  color: number;
  alpha: number;
  durationMs: number;
  createdAt: number;
}

export interface SkillPreviewConfig {
  x: number;
  y: number;
  facing: number;
  range: number;
  arc: number;
  color: number;
  valid: boolean;
  label: string;
}

export interface HitFlashEntry {
  enemyId: string;
  flashColor: number;
  flashDurationMs: number;
  createdAt: number;
}

export type EnemyTelegraphKind =
  | "quick"
  | "heavy"
  | "charger"
  | "guard"
  | "ranged"
  | "disruptor"
  | "summoner"
  | "area"
  | "elite"
  | "bossSpecial";
export type EnemyTelegraphShape = "fan" | "lane" | "area";
export type DamageTextIntent = "normal" | "heavy" | "poiseBreak" | "bossPunish" | "player" | "playerHeavy";
export type WeaponPrimitiveCue = "slash" | "cleave" | "thrust" | "shot" | "pulse" | "thread";

export interface EnemyTelegraphInput {
  attackRange: number;
  attackDamage: number;
  attackArc: number;
  windupMs: number;
  poise: number;
  isBoss?: boolean;
  isElite?: boolean;
  tacticalFamily?: EnemyTacticalFamily;
  familyLabel?: string;
  eliteVariantLabel?: string;
  eliteArchetype?: Exclude<EnemyTacticalFamily, "elite">;
  bossPhase?: number;
  bossSpecial?: {
    counterWindow: BossSpecialCounterWindow;
    canBlock: boolean;
    hitRangeMultiplier: number;
    hitArcDegrees: number;
    damageMultiplier: number;
  } | null;
}

export interface EnemyTelegraphCue {
  kind: EnemyTelegraphKind;
  shape: EnemyTelegraphShape;
  dangerRank: 1 | 2 | 3 | 4;
  color: number;
  textColor: string;
  label: string;
  marker: string;
  warningAlpha: number;
  fillAlpha: number;
  lineAlpha: number;
  pulseRepeats: number;
  pulseDurationMs: number;
  rangeMultiplier: number;
  laneWidth: number;
  strikeScale: number;
  cameraShakeMs: number;
  cameraShakeIntensity: number;
}

export interface HitConfirmationInput {
  target: "enemy" | "player";
  damage: number;
  source?: CombatDamageSource;
  isBoss?: boolean;
  isBossSpecial?: boolean;
  willBreakPoise?: boolean;
  inBossPunishWindow?: boolean;
}

export interface HitConfirmationCue {
  severity: 0 | 1 | 2 | 3 | 4;
  damageIntent: DamageTextIntent;
  sparkScale: number;
  hitStopMs: number;
  hitStopScale: number;
  shakeDurationMs: number;
  shakeIntensity: number;
}

export interface WeaponAttackReadabilityCue {
  weapon: WeaponKind;
  attackKind: "light" | "heavy";
  primitive: WeaponPrimitiveCue;
  color: number;
  secondaryColor: number;
  scaleMultiplier: number;
  accentAlpha: number;
  soundId: "whoosh-light" | "whoosh-heavy";
  soundVolume: number;
  playbackRate: number;
}

export interface NearMissDodgeInput {
  isPlayerDodging: boolean;
  distance: number;
  attackRange: number;
  attackArc: number;
  angleDeltaRadians: number;
  isBoss?: boolean;
  isBossSpecial?: boolean;
  rangeMultiplier?: number;
}

export interface NearMissDodgeCue {
  label: string;
  color: number;
  radius: number;
  hitStopMs: number;
  hitStopScale: number;
}

export interface ClarityRenderContext {
  addArc: (x: number, y: number, radius: number, angle: number, arcDeg: number, color: number, alpha: number) => void;
  addRangeRing: (x: number, y: number, radius: number, color: number, alpha: number) => void;
  addGroundHighlight: (x: number, y: number, radius: number, color: number, alpha: number) => void;
  setEnemyHighlight: (enemyId: string, inRange: boolean, color: number) => void;
}

export function createCombatClarityState(): CombatClarityState {
  return {
    rangedEnemyGlow: true,
    showAttackArc: true,
    attackArcConfig: null,
    skillPreview: null,
    hitFlashQueue: [],
  };
}

export function updateAttackArc(state: CombatClarityState, config: AttackArcConfig | null): CombatClarityState {
  return { ...state, attackArcConfig: config };
}

export function updateSkillPreview(state: CombatClarityState, config: SkillPreviewConfig | null): CombatClarityState {
  return { ...state, skillPreview: config };
}

export function queueHitFlash(
  state: CombatClarityState,
  enemyId: string,
  flashColor: number,
  now: number,
): CombatClarityState {
  return {
    ...state,
    hitFlashQueue: [
      ...state.hitFlashQueue.filter((entry) => now - entry.createdAt < entry.flashDurationMs),
      { enemyId, flashColor, flashDurationMs: 120, createdAt: now },
    ],
  };
}

export function getEnemyInRangeColor(): number {
  return 0xf3dfab;
}

export function getAttackArcColor(isHeavy: boolean): { color: number; alpha: number } {
  return isHeavy ? { color: 0xe8874b, alpha: 0.28 } : { color: 0xf3eee2, alpha: 0.18 };
}

export function getSkillPreviewColor(valid: boolean): { color: number; alpha: number } {
  return valid ? { color: 0xa8d8bd, alpha: 0.22 } : { color: 0xd44a2e, alpha: 0.16 };
}

export function getWeaponRangeRingColor(): { color: number; alpha: number } {
  return { color: 0xf3eee2, alpha: 0.06 };
}

export function createEnemyTelegraphCue(input: EnemyTelegraphInput): EnemyTelegraphCue {
  const bossSpecial = input.bossSpecial ?? null;
  const effectiveRange = input.attackRange * (bossSpecial?.hitRangeMultiplier ?? 1);
  const effectiveArc = bossSpecial?.hitArcDegrees ?? input.attackArc;
  const isBoss = input.isBoss ?? false;
  const isElite = input.isElite ?? false;
  const tacticalFamily = input.tacticalFamily ?? null;
  const eliteArchetype = input.eliteArchetype ?? null;
  const isRanged = effectiveRange >= 160 && effectiveArc <= 64;
  const isArea = effectiveArc >= 300;
  const familyKind = tacticalFamily === "elite" ? eliteArchetype : tacticalFamily;
  const isHeavy =
    input.attackDamage >= 22 ||
    input.windupMs >= 650 ||
    input.poise >= 68 ||
    (bossSpecial?.damageMultiplier ?? 1) >= 1.2;
  const dangerRank = clampRank(bossSpecial || isBoss ? 4 : isElite || isArea ? 3 : isHeavy || isRanged ? 2 : 1);
  const kind: EnemyTelegraphKind = bossSpecial
    ? "bossSpecial"
    : isElite
      ? "elite"
      : familyKind === "summoner"
        ? "summoner"
        : familyKind === "ranged" || isRanged
          ? "ranged"
          : familyKind === "guard"
            ? "guard"
            : familyKind === "disruptor"
              ? "disruptor"
              : familyKind === "charger"
                ? "charger"
                : isArea
                  ? "area"
                  : isHeavy
                    ? "heavy"
                    : "quick";
  const shape: EnemyTelegraphShape =
    kind === "summoner" || (kind === "elite" && eliteArchetype === "summoner") || isArea
      ? "area"
      : kind === "ranged" || (kind === "elite" && eliteArchetype === "ranged")
        ? "lane"
        : "fan";
  const color = chooseTelegraphColor(kind, bossSpecial?.counterWindow);
  const warningAlpha = clamp(0.22 + dangerRank * 0.13 + (isBoss ? 0.08 : 0), 0.32, 0.86);
  const label = input.eliteVariantLabel ?? input.familyLabel ?? getTelegraphLabel(kind, bossSpecial?.counterWindow);

  return {
    kind,
    shape,
    dangerRank,
    color,
    textColor: kind === "ranged" ? "#f3dfab" : kind === "bossSpecial" ? "#f1b8ef" : "#ffb08a",
    label,
    marker: dangerRank >= 4 ? "!!!" : dangerRank >= 3 ? "!!" : "!",
    warningAlpha,
    fillAlpha: clamp(0.035 + dangerRank * 0.018, 0.045, 0.11),
    lineAlpha: clamp(0.22 + dangerRank * 0.11, 0.28, 0.72),
    pulseRepeats: Math.max(1, dangerRank + (bossSpecial ? 1 : 0)),
    pulseDurationMs: dangerRank >= 3 ? 92 : 118,
    rangeMultiplier: bossSpecial?.hitRangeMultiplier ?? (isBoss ? 1.08 : 1),
    laneWidth: dangerRank >= 4 ? 38 : dangerRank >= 3 ? 30 : isRanged ? 22 : 18,
    strikeScale: 0.9 + dangerRank * 0.16,
    cameraShakeMs: dangerRank >= 4 ? 86 : dangerRank >= 3 ? 58 : 0,
    cameraShakeIntensity: dangerRank >= 4 ? 0.0024 : dangerRank >= 3 ? 0.0016 : 0,
  };
}

export function createHitConfirmationCue(input: HitConfirmationInput): HitConfirmationCue {
  const damage = Math.max(0, input.damage);
  if (damage <= 0) {
    return {
      severity: 0,
      damageIntent: input.target === "player" ? "player" : "normal",
      sparkScale: 0,
      hitStopMs: 0,
      hitStopScale: 1,
      shakeDurationMs: 0,
      shakeIntensity: 0,
    };
  }

  const severity = clampRank(
    input.willBreakPoise
      ? 4
      : input.target === "player" && (input.isBoss || input.isBossSpecial || damage >= 24)
        ? 3
        : input.isBoss || damage >= 30
          ? 3
          : damage >= 20 || input.source === "ultimate"
            ? 2
            : 1,
  );
  const damageIntent: DamageTextIntent =
    input.willBreakPoise && input.target === "enemy"
      ? "poiseBreak"
      : input.target === "player"
        ? severity >= 3
          ? "playerHeavy"
          : "player"
        : input.inBossPunishWindow
          ? "bossPunish"
          : severity >= 3
            ? "heavy"
            : "normal";

  return {
    severity,
    damageIntent,
    sparkScale: 0.82 + severity * 0.18 + (input.isBoss ? 0.12 : 0),
    hitStopMs: getHitStopMsForSeverity(input.target, severity, Boolean(input.willBreakPoise)),
    hitStopScale: input.willBreakPoise ? 0.34 : input.target === "player" ? 0.22 : severity >= 3 ? 0.18 : 0.32,
    shakeDurationMs: input.willBreakPoise
      ? 82
      : input.target === "player"
        ? 72 + severity * 14
        : severity >= 3
          ? 42
          : 0,
    shakeIntensity: input.willBreakPoise
      ? 0.0024
      : input.target === "player"
        ? 0.0022 + severity * 0.00055
        : severity >= 3
          ? 0.0014
          : 0,
  };
}

export function getWeaponAttackReadabilityCue(
  weapon: WeaponKind,
  attackKind: "light" | "heavy",
): WeaponAttackReadabilityCue {
  const heavy = attackKind === "heavy";
  const base = WeaponPrimitiveCues[weapon];
  return {
    weapon,
    attackKind,
    primitive: base.primitive,
    color: base.color,
    secondaryColor: base.secondaryColor,
    scaleMultiplier: base.scaleMultiplier * (heavy ? 1.18 : 1),
    accentAlpha: base.accentAlpha * (heavy ? 1.16 : 1),
    soundId: heavy ? "whoosh-heavy" : "whoosh-light",
    soundVolume: clamp((heavy ? 0.92 : 0.76) * base.soundVolumeMultiplier, 0.52, 1),
    playbackRate: base.playbackRate + (heavy ? -0.04 : 0.035),
  };
}

export function shouldTriggerNearMissDodge(input: NearMissDodgeInput): boolean {
  if (!input.isPlayerDodging) return false;

  const effectiveRange = input.attackRange * (input.rangeMultiplier ?? 1);
  const rangeMargin = input.isBossSpecial ? 48 : input.isBoss ? 42 : 34;
  const nearRange = input.distance > effectiveRange && input.distance <= effectiveRange + rangeMargin;
  const arcMargin = ((input.isBossSpecial ? 24 : 16) * Math.PI) / 180;
  const nearArc =
    input.attackArc >= 360 || Math.abs(input.angleDeltaRadians) <= (input.attackArc * Math.PI) / 180 + arcMargin;
  return nearRange && nearArc;
}

export function createNearMissDodgeCue(input: { isBoss?: boolean; isBossSpecial?: boolean } = {}): NearMissDodgeCue {
  return {
    label: input.isBossSpecial ? "险避破招" : input.isBoss ? "擦身闪避" : "擦身",
    color: input.isBossSpecial ? 0xd8a4d6 : 0x8fc7d8,
    radius: input.isBossSpecial ? 76 : input.isBoss ? 68 : 54,
    hitStopMs: input.isBossSpecial ? 58 : 34,
    hitStopScale: input.isBossSpecial ? 0.42 : 0.56,
  };
}

export function isEnemyInWeaponRange(
  playerX: number,
  playerY: number,
  enemyX: number,
  enemyY: number,
  weaponRange: number,
  margin = 20,
): boolean {
  const dx = enemyX - playerX;
  const dy = enemyY - playerY;
  return dx * dx + dy * dy <= (weaponRange + margin) * (weaponRange + margin);
}

export function isEnemyInAttackArc(
  playerX: number,
  playerY: number,
  playerFacing: number,
  enemyX: number,
  enemyY: number,
  range: number,
  arcDeg: number,
): boolean {
  const dx = enemyX - playerX;
  const dy = enemyY - playerY;
  const distSq = dx * dx + dy * dy;
  if (distSq > range * range) return false;
  if (arcDeg >= 360) return true;

  const angleToEnemy = Math.atan2(dy, dx);
  const halfArc = ((arcDeg / 2) * Math.PI) / 180;
  const diff = Math.abs(normalizeAngle(angleToEnemy - playerFacing));
  return diff <= halfArc;
}

function normalizeAngle(angle: number): number {
  const pi2 = Math.PI * 2;
  let normalized = angle % pi2;
  if (normalized > Math.PI) normalized -= pi2;
  if (normalized < -Math.PI) normalized += pi2;
  return Math.abs(normalized);
}

const WeaponPrimitiveCues: Record<
  WeaponKind,
  {
    primitive: WeaponPrimitiveCue;
    color: number;
    secondaryColor: number;
    scaleMultiplier: number;
    accentAlpha: number;
    soundVolumeMultiplier: number;
    playbackRate: number;
  }
> = {
  sword: {
    primitive: "slash",
    color: 0xf3eee2,
    secondaryColor: 0x11100e,
    scaleMultiplier: 1,
    accentAlpha: 0.34,
    soundVolumeMultiplier: 1,
    playbackRate: 1,
  },
  saber: {
    primitive: "cleave",
    color: 0xff9b78,
    secondaryColor: 0x3a1515,
    scaleMultiplier: 1.08,
    accentAlpha: 0.38,
    soundVolumeMultiplier: 1.06,
    playbackRate: 0.96,
  },
  spear: {
    primitive: "thrust",
    color: 0xb8e4e0,
    secondaryColor: 0x2a3a3a,
    scaleMultiplier: 1.04,
    accentAlpha: 0.32,
    soundVolumeMultiplier: 0.9,
    playbackRate: 1.08,
  },
  crossbow: {
    primitive: "shot",
    color: 0xf0c15f,
    secondaryColor: 0x1f3c44,
    scaleMultiplier: 0.96,
    accentAlpha: 0.34,
    soundVolumeMultiplier: 0.84,
    playbackRate: 1.12,
  },
  bell: {
    primitive: "pulse",
    color: 0xa8d36f,
    secondaryColor: 0x345124,
    scaleMultiplier: 1.02,
    accentAlpha: 0.28,
    soundVolumeMultiplier: 0.88,
    playbackRate: 0.98,
  },
  whisk: {
    primitive: "thread",
    color: 0xb8ded6,
    secondaryColor: 0x5d746f,
    scaleMultiplier: 1.03,
    accentAlpha: 0.3,
    soundVolumeMultiplier: 0.86,
    playbackRate: 1.06,
  },
};

function chooseTelegraphColor(kind: EnemyTelegraphKind, counterWindow?: BossSpecialCounterWindow): number {
  if (kind === "bossSpecial") {
    if (counterWindow === "dodge") return 0xd44a2e;
    if (counterWindow === "guard") return 0xd8bd83;
    return 0xd8a4d6;
  }
  if (kind === "charger") return 0xff765f;
  if (kind === "guard") return 0xd8bd83;
  if (kind === "ranged") return 0xd8bd83;
  if (kind === "disruptor") return 0xd8a4d6;
  if (kind === "summoner") return 0x9bcf52;
  if (kind === "area") return 0xd44a2e;
  if (kind === "elite") return 0xe8874b;
  if (kind === "heavy") return 0xff765f;
  return 0xc83326;
}

function getTelegraphLabel(kind: EnemyTelegraphKind, counterWindow?: BossSpecialCounterWindow): string {
  if (kind === "bossSpecial") {
    if (counterWindow === "dodge") return "闪避窗口";
    if (counterWindow === "guard") return "格挡窗口";
    return "弹反窗口";
  }
  if (kind === "charger") return "Charge";
  if (kind === "guard") return "Guard break";
  if (kind === "ranged") return "远程";
  if (kind === "disruptor") return "Disrupt";
  if (kind === "summoner") return "Summon";
  if (kind === "area") return "范围";
  if (kind === "elite") return "精英重击";
  if (kind === "heavy") return "重击";
  return "出招";
}

function getHitStopMsForSeverity(target: "enemy" | "player", severity: 0 | 1 | 2 | 3 | 4, poiseBreak: boolean): number {
  if (severity <= 0) return 0;
  if (poiseBreak) return 94;
  if (target === "player") return [0, 46, 62, 86, 104][severity] ?? 62;
  return [0, 0, 42, 66, 82][severity] ?? 42;
}

function clampRank(value: number): 1 | 2 | 3 | 4 {
  return Math.max(1, Math.min(4, Math.round(value))) as 1 | 2 | 3 | 4;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
