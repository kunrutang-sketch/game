import type { EnemyState } from "../entities/Enemy";
import {
  getEnemyEliteVariantConfig,
  getEnemyTacticalProfile,
  type EnemyKind,
  type EnemyTacticalFamily,
} from "../config/GameConfig";

export interface EnemyChaseMoveParams {
  kind: EnemyKind;
  facing: number;
  distance: number;
  attackRange: number;
  isFlanking: boolean;
  flankAngle: number;
}

export interface EnemyFamilyRuntime {
  chaseSpeedMultiplier: number;
  strikeSpeedMultiplier: number;
  windupMultiplier: number;
  attackRangeMultiplier: number;
  retreatRangeRatio: number;
  canFeint: boolean;
  postStrikeRetreatMs: number;
  stealthAlpha: number | null;
  incomingDamageMultiplier: number;
  summonCooldownMs: number;
}

export type BossPhase = 1 | 2 | 3 | 4;

export interface BossPhaseRuntime {
  label: string;
  shockwaveChance: number;
  attackDelayMultiplier: number;
  specialCooldownMultiplier: number;
  telegraphScale: number;
  summonKinds: readonly EnemyKind[];
  chaseSpeedMultiplier: number;
  strikeSpeedMultiplier: number;
  windupMultiplier: number;
  rageDurationMs: number;
  alphaPulse: boolean;
  repositionChance: number;
}

export type BossPhaseRuntimeOverrides = Partial<Record<BossPhase, Partial<BossPhaseRuntime>>>;

export type BossSpecialMoveId = "inkShadowStep" | "bloodMoonCleave" | "templePalmSeal";
export type BossSpecialCounterWindow = "parry" | "dodge" | "guard";
export type BossSpecialCounterMethod = "parry" | "dodge" | "guard";
export type BossSpecialFollowupId = "shadowChain" | "bloodAftershock" | "qiSealZone";

export interface BossSpecialFollowupRuntime {
  id: BossSpecialFollowupId;
  minPhase: BossPhase;
  label: string;
  statusLabel: string;
  delayMs: number;
  durationMs: number;
  radius: number;
  damage: number;
  poiseDamage: number;
  qiDrain: number;
  tickMs: number;
}

export interface BossSpecialCounterRewardRuntime {
  label: string;
  acceptedMethods: readonly BossSpecialCounterMethod[];
  bonusPunishMs: number;
  damageMultiplierBonus: number;
  poiseMultiplierBonus: number;
  qiRestore: number;
}

export interface BossSpecialMoveRuntime {
  id: BossSpecialMoveId;
  label: string;
  hitLabel: string;
  defeatLabel: string;
  counterWindow: BossSpecialCounterWindow;
  canBlock: boolean;
  canParry: boolean;
  guardChipDamageMultiplier: number;
  guardPoiseDamageMultiplier: number;
  qiDamage: number;
  guardQiDamage: number;
  cooldownMs: number;
  baseChance: number;
  phaseChanceBonus: number;
  minDistanceRatio: number;
  maxDistanceRatio: number;
  windupMultiplier: number;
  warningAlpha: number;
  warningRepeat: number;
  windupVolume: number;
  telegraphScaleMultiplier: number;
  rageDurationMs: number;
  strikeSpeedMultiplier: number;
  recoverMultiplier: number;
  nextAttackDelayMinMs: number;
  nextAttackDelayMaxMs: number;
  punishWindowMs: number;
  punishDamageMultiplier: number;
  punishPoiseMultiplier: number;
  followup: BossSpecialFollowupRuntime;
  counterReward: BossSpecialCounterRewardRuntime;
  attackVfxScale: number;
  damageMultiplier: number;
  poiseDamageMultiplier: number;
  hitRangeMultiplier: number;
  hitArcDegrees: number;
}

export interface BossSpecialMoveDecisionParams {
  kind: EnemyKind;
  isBoss: boolean;
  bossPhase: BossPhase;
  distance: number;
  attackRange: number;
  now: number;
  nextSpecialAt: number;
  randomValue: number;
}

const DefaultBossPhaseThresholds: readonly number[] = [0.6, 0.3];

const BaseEnemyFamilyRuntimes: Record<EnemyTacticalFamily, EnemyFamilyRuntime> = {
  charger: {
    chaseSpeedMultiplier: 1.08,
    strikeSpeedMultiplier: 1.06,
    windupMultiplier: 0.94,
    attackRangeMultiplier: 1,
    retreatRangeRatio: 0,
    canFeint: true,
    postStrikeRetreatMs: 0,
    stealthAlpha: null,
    incomingDamageMultiplier: 1,
    summonCooldownMs: 0,
  },
  guard: {
    chaseSpeedMultiplier: 0.9,
    strikeSpeedMultiplier: 0.96,
    windupMultiplier: 1.08,
    attackRangeMultiplier: 1.04,
    retreatRangeRatio: 0,
    canFeint: false,
    postStrikeRetreatMs: 0,
    stealthAlpha: null,
    incomingDamageMultiplier: 0.94,
    summonCooldownMs: 0,
  },
  ranged: {
    chaseSpeedMultiplier: 0.92,
    strikeSpeedMultiplier: 1.08,
    windupMultiplier: 0.98,
    attackRangeMultiplier: 1.08,
    retreatRangeRatio: 0.6,
    canFeint: false,
    postStrikeRetreatMs: 320,
    stealthAlpha: null,
    incomingDamageMultiplier: 1,
    summonCooldownMs: 0,
  },
  disruptor: {
    chaseSpeedMultiplier: 1.02,
    strikeSpeedMultiplier: 1.1,
    windupMultiplier: 0.9,
    attackRangeMultiplier: 1,
    retreatRangeRatio: 0,
    canFeint: true,
    postStrikeRetreatMs: 420,
    stealthAlpha: null,
    incomingDamageMultiplier: 1,
    summonCooldownMs: 0,
  },
  summoner: {
    chaseSpeedMultiplier: 0.88,
    strikeSpeedMultiplier: 0.98,
    windupMultiplier: 1.08,
    attackRangeMultiplier: 1.06,
    retreatRangeRatio: 0.62,
    canFeint: false,
    postStrikeRetreatMs: 0,
    stealthAlpha: null,
    incomingDamageMultiplier: 1,
    summonCooldownMs: 5600,
  },
  elite: {
    chaseSpeedMultiplier: 1,
    strikeSpeedMultiplier: 1,
    windupMultiplier: 1,
    attackRangeMultiplier: 1,
    retreatRangeRatio: 0,
    canFeint: false,
    postStrikeRetreatMs: 0,
    stealthAlpha: null,
    incomingDamageMultiplier: 1,
    summonCooldownMs: 0,
  },
};

const BossPhaseRuntimes: Record<BossPhase, BossPhaseRuntime> = {
  1: {
    label: "试探",
    shockwaveChance: 0.1,
    attackDelayMultiplier: 1,
    specialCooldownMultiplier: 1,
    telegraphScale: 1,
    summonKinds: [],
    chaseSpeedMultiplier: 1,
    strikeSpeedMultiplier: 1,
    windupMultiplier: 1,
    rageDurationMs: 200,
    alphaPulse: false,
    repositionChance: 0,
  },
  2: {
    label: "召援",
    shockwaveChance: 0.16,
    attackDelayMultiplier: 0.9,
    specialCooldownMultiplier: 0.92,
    telegraphScale: 1.14,
    summonKinds: ["raider", "assassin"],
    chaseSpeedMultiplier: 1.04,
    strikeSpeedMultiplier: 1.06,
    windupMultiplier: 0.96,
    rageDurationMs: 260,
    alphaPulse: false,
    repositionChance: 0.04,
  },
  3: {
    label: "狂怒",
    shockwaveChance: 0.3,
    attackDelayMultiplier: 0.74,
    specialCooldownMultiplier: 0.8,
    telegraphScale: 1.32,
    summonKinds: [],
    chaseSpeedMultiplier: 1.1,
    strikeSpeedMultiplier: 1.14,
    windupMultiplier: 0.9,
    rageDurationMs: 420,
    alphaPulse: true,
    repositionChance: 0.08,
  },
  4: {
    label: "终局",
    shockwaveChance: 0.38,
    attackDelayMultiplier: 0.68,
    specialCooldownMultiplier: 0.72,
    telegraphScale: 1.44,
    summonKinds: [],
    chaseSpeedMultiplier: 1.14,
    strikeSpeedMultiplier: 1.2,
    windupMultiplier: 0.86,
    rageDurationMs: 560,
    alphaPulse: true,
    repositionChance: 0.12,
  },
};

const BossSpecialMovesByKind: Partial<Record<EnemyKind, BossSpecialMoveRuntime>> = {
  inkBladeNightlord: {
    id: "inkShadowStep",
    label: "墨影步",
    hitLabel: "影斩",
    defeatLabel: "墨刃影袭背刺",
    counterWindow: "parry",
    canBlock: true,
    canParry: true,
    guardChipDamageMultiplier: 0,
    guardPoiseDamageMultiplier: 0.82,
    qiDamage: 0,
    guardQiDamage: 0,
    cooldownMs: 2700,
    baseChance: 0.27,
    phaseChanceBonus: 0.08,
    minDistanceRatio: 0.45,
    maxDistanceRatio: 1.75,
    windupMultiplier: 0.52,
    warningAlpha: 0.5,
    warningRepeat: 1,
    windupVolume: 0.78,
    telegraphScaleMultiplier: 0.86,
    rageDurationMs: 0,
    strikeSpeedMultiplier: 1.42,
    recoverMultiplier: 1.06,
    nextAttackDelayMinMs: 720,
    nextAttackDelayMaxMs: 1180,
    punishWindowMs: 620,
    punishDamageMultiplier: 1.08,
    punishPoiseMultiplier: 1.18,
    followup: {
      id: "shadowChain",
      minPhase: 3,
      label: "影链",
      statusLabel: "影缠",
      delayMs: 180,
      durationMs: 560,
      radius: 142,
      damage: 9,
      poiseDamage: 14,
      qiDrain: 0,
      tickMs: 0,
    },
    counterReward: {
      label: "影袭弹反",
      acceptedMethods: ["parry"],
      bonusPunishMs: 360,
      damageMultiplierBonus: 0.08,
      poiseMultiplierBonus: 0.16,
      qiRestore: 0,
    },
    attackVfxScale: 1.34,
    damageMultiplier: 1,
    poiseDamageMultiplier: 0.95,
    hitRangeMultiplier: 1.1,
    hitArcDegrees: 92,
  },
  bloodMoonGeneral: {
    id: "bloodMoonCleave",
    label: "血月斩",
    hitLabel: "重斩",
    defeatLabel: "血月大斩",
    counterWindow: "dodge",
    canBlock: false,
    canParry: false,
    guardChipDamageMultiplier: 0.38,
    guardPoiseDamageMultiplier: 1.8,
    qiDamage: 0,
    guardQiDamage: 0,
    cooldownMs: 3900,
    baseChance: 0.34,
    phaseChanceBonus: 0.08,
    minDistanceRatio: 0,
    maxDistanceRatio: 1.25,
    windupMultiplier: 1.32,
    warningAlpha: 0.82,
    warningRepeat: 3,
    windupVolume: 0.96,
    telegraphScaleMultiplier: 1.42,
    rageDurationMs: 820,
    strikeSpeedMultiplier: 0.9,
    recoverMultiplier: 1.4,
    nextAttackDelayMinMs: 900,
    nextAttackDelayMaxMs: 1500,
    punishWindowMs: 1040,
    punishDamageMultiplier: 1.16,
    punishPoiseMultiplier: 1.34,
    followup: {
      id: "bloodAftershock",
      minPhase: 3,
      label: "血月余震",
      statusLabel: "血压",
      delayMs: 420,
      durationMs: 760,
      radius: 236,
      damage: 17,
      poiseDamage: 26,
      qiDrain: 0,
      tickMs: 0,
    },
    counterReward: {
      label: "闪出血月",
      acceptedMethods: ["dodge"],
      bonusPunishMs: 420,
      damageMultiplierBonus: 0.06,
      poiseMultiplierBonus: 0.16,
      qiRestore: 0,
    },
    attackVfxScale: 1.72,
    damageMultiplier: 1.28,
    poiseDamageMultiplier: 1.55,
    hitRangeMultiplier: 1.78,
    hitArcDegrees: 360,
  },
  emptyTempleAbbot: {
    id: "templePalmSeal",
    label: "无相掌印",
    hitLabel: "封脉",
    defeatLabel: "无相封息掌",
    counterWindow: "guard",
    canBlock: true,
    canParry: true,
    guardChipDamageMultiplier: 0,
    guardPoiseDamageMultiplier: 1.12,
    qiDamage: 18,
    guardQiDamage: 6,
    cooldownMs: 3600,
    baseChance: 0.3,
    phaseChanceBonus: 0.07,
    minDistanceRatio: 0.55,
    maxDistanceRatio: 1.7,
    windupMultiplier: 0.96,
    warningAlpha: 0.74,
    warningRepeat: 2,
    windupVolume: 0.86,
    telegraphScaleMultiplier: 1.24,
    rageDurationMs: 560,
    strikeSpeedMultiplier: 0.82,
    recoverMultiplier: 1.15,
    nextAttackDelayMinMs: 760,
    nextAttackDelayMaxMs: 1260,
    punishWindowMs: 760,
    punishDamageMultiplier: 1.1,
    punishPoiseMultiplier: 1.28,
    followup: {
      id: "qiSealZone",
      minPhase: 3,
      label: "内力封印",
      statusLabel: "封脉",
      delayMs: 180,
      durationMs: 1700,
      radius: 118,
      damage: 0,
      poiseDamage: 8,
      qiDrain: 6,
      tickMs: 500,
    },
    counterReward: {
      label: "守中回息",
      acceptedMethods: ["guard", "parry"],
      bonusPunishMs: 340,
      damageMultiplierBonus: 0.06,
      poiseMultiplierBonus: 0.12,
      qiRestore: 14,
    },
    attackVfxScale: 1.48,
    damageMultiplier: 0.96,
    poiseDamageMultiplier: 1.55,
    hitRangeMultiplier: 1.66,
    hitArcDegrees: 360,
  },
};

const BossSpecialMovesById = Object.values(BossSpecialMovesByKind).reduce(
  (moves, move) => {
    if (move) moves[move.id] = move;
    return moves;
  },
  {} as Record<BossSpecialMoveId, BossSpecialMoveRuntime>,
);

export function getBossPhase(
  health: number,
  maxHealth: number,
  phaseThresholds: readonly number[] = DefaultBossPhaseThresholds,
): BossPhase {
  const ratio = maxHealth > 0 ? health / maxHealth : 0;
  const thresholds = normalizePhaseThresholds(phaseThresholds);
  for (let index = 0; index < thresholds.length; index++) {
    if (ratio > thresholds[index]) return clampBossPhase(index + 1);
  }
  return clampBossPhase(thresholds.length + 1);
}

export function getBossPhaseRuntime(bossPhase: BossPhase, overrides: BossPhaseRuntimeOverrides = {}): BossPhaseRuntime {
  const phase = clampBossPhase(bossPhase);
  return {
    ...BossPhaseRuntimes[phase],
    ...(overrides[phase] ?? {}),
  };
}

export function getBossPhaseLabel(bossPhase: BossPhase, overrides: BossPhaseRuntimeOverrides = {}): string {
  return getBossPhaseRuntime(bossPhase, overrides).label;
}

export function getBossSpecialMoveForKind(kind: EnemyKind): BossSpecialMoveRuntime | null {
  return BossSpecialMovesByKind[kind] ?? null;
}

export function getBossSpecialMoveById(id: BossSpecialMoveId | null): BossSpecialMoveRuntime | null {
  return id ? (BossSpecialMovesById[id] ?? null) : null;
}

export function getBossSpecialMoveChance(move: BossSpecialMoveRuntime, bossPhase: BossPhase): number {
  return Math.min(0.72, move.baseChance + (clampBossPhase(bossPhase) - 1) * move.phaseChanceBonus);
}

export function getBossSpecialFollowupForPhase(
  move: BossSpecialMoveRuntime,
  bossPhase: BossPhase,
): BossSpecialFollowupRuntime | null {
  return clampBossPhase(bossPhase) >= move.followup.minPhase ? move.followup : null;
}

export function getBossSpecialCounterReward(
  move: BossSpecialMoveRuntime,
  method: BossSpecialCounterMethod,
): BossSpecialCounterRewardRuntime | null {
  return move.counterReward.acceptedMethods.includes(method) ? move.counterReward : null;
}

export function isBossSpecialMoveInDistance(
  move: BossSpecialMoveRuntime,
  distance: number,
  attackRange: number,
): boolean {
  const normalizedAttackRange = Math.max(1, attackRange);
  return (
    distance >= normalizedAttackRange * move.minDistanceRatio &&
    distance <= normalizedAttackRange * move.maxDistanceRatio
  );
}

export function getBossSpecialMoveDecision(params: BossSpecialMoveDecisionParams): BossSpecialMoveRuntime | null {
  if (!params.isBoss || params.now < params.nextSpecialAt) return null;

  const move = getBossSpecialMoveForKind(params.kind);
  if (!move || !isBossSpecialMoveInDistance(move, params.distance, params.attackRange)) return null;

  return params.randomValue < getBossSpecialMoveChance(move, params.bossPhase) ? move : null;
}

export function getBossAttackDelayMultiplier(
  isBoss: boolean,
  bossPhase: BossPhase,
  overrides: BossPhaseRuntimeOverrides = {},
): number {
  return isBoss ? getBossPhaseRuntime(bossPhase, overrides).attackDelayMultiplier : 1;
}

export function getBossTelegraphScale(
  isBoss: boolean,
  bossPhase: BossPhase,
  overrides: BossPhaseRuntimeOverrides = {},
): number {
  return isBoss ? getBossPhaseRuntime(bossPhase, overrides).telegraphScale : 1;
}

export function getBossPhaseSummonKinds(
  isBoss: boolean,
  bossPhase: BossPhase,
  bossSummoned: boolean,
  overrides: BossPhaseRuntimeOverrides = {},
): readonly EnemyKind[] {
  return shouldBossSummonRaider(isBoss, bossPhase, bossSummoned, overrides)
    ? getBossPhaseRuntime(bossPhase, overrides).summonKinds
    : [];
}

export function shouldBossSummonRaider(
  isBoss: boolean,
  bossPhase: BossPhase,
  bossSummoned: boolean,
  overrides: BossPhaseRuntimeOverrides = {},
): boolean {
  return isBoss && !bossSummoned && getBossPhaseRuntime(bossPhase, overrides).summonKinds.length > 0;
}

export function getEnemyFamilyRuntime(kind: EnemyKind): EnemyFamilyRuntime {
  const profile = getEnemyTacticalProfile(kind);
  const elite = getEnemyEliteVariantConfig(kind);
  const archetype = elite?.archetype ?? profile.family;
  const base = BaseEnemyFamilyRuntimes[archetype] ?? BaseEnemyFamilyRuntimes[profile.family];
  return {
    ...base,
    chaseSpeedMultiplier: base.chaseSpeedMultiplier * (elite?.chaseSpeedMultiplier ?? 1),
    strikeSpeedMultiplier: base.strikeSpeedMultiplier * (elite?.strikeSpeedMultiplier ?? 1),
    windupMultiplier: base.windupMultiplier * (elite?.windupMultiplier ?? 1),
    attackRangeMultiplier: base.attackRangeMultiplier * (elite?.attackRangeMultiplier ?? 1),
    postStrikeRetreatMs: elite?.postStrikeRetreatMs ?? base.postStrikeRetreatMs,
    stealthAlpha: elite?.stealthAlpha ?? base.stealthAlpha,
    incomingDamageMultiplier: elite?.incomingDamageMultiplier ?? base.incomingDamageMultiplier,
    summonCooldownMs: elite?.summonCooldownMs ?? base.summonCooldownMs,
  };
}

export function getEnemyFamilyDebugLabel(kind: EnemyKind): string {
  const profile = getEnemyTacticalProfile(kind);
  const elite = getEnemyEliteVariantConfig(kind);
  return elite ? `${profile.familyLabel}: ${elite.label}` : `${profile.familyLabel}: ${profile.roleLabel}`;
}

export function getEnemyAttackRangeMultiplier(kind: EnemyKind): number {
  return getEnemyFamilyRuntime(kind).attackRangeMultiplier;
}

export function getEnemyChaseSpeedMultiplier(kind: EnemyKind): number {
  return getEnemyFamilyRuntime(kind).chaseSpeedMultiplier;
}

export function getEnemyStrikeSpeedMultiplier(kind: EnemyKind): number {
  return getEnemyFamilyRuntime(kind).strikeSpeedMultiplier;
}

export function getEnemyWindupMultiplier(kind: EnemyKind): number {
  return getEnemyFamilyRuntime(kind).windupMultiplier;
}

export function getEnemyPostStrikeRetreatMs(kind: EnemyKind): number {
  return getEnemyFamilyRuntime(kind).postStrikeRetreatMs;
}

export function getEnemyIncomingDamageMultiplier(kind: EnemyKind, state: EnemyState): number {
  if (state === "stagger" || state === "dead") return 1;
  return getEnemyFamilyRuntime(kind).incomingDamageMultiplier;
}

export function getEnemyPlayerHitEffect(kind: EnemyKind): {
  label: string;
  qiDamage: number;
  poiseDamage: number;
} | null {
  const elite = getEnemyEliteVariantConfig(kind);
  const qiDamage = elite?.playerQiDamage ?? 0;
  const poiseDamage = elite?.playerPoiseDamage ?? 0;
  if (qiDamage <= 0 && poiseDamage <= 0) return null;
  return {
    label: elite?.label ?? getEnemyTacticalProfile(kind).roleLabel,
    qiDamage,
    poiseDamage,
  };
}

export function getEnemySummonPlan(kind: EnemyKind): {
  label: string;
  kinds: readonly EnemyKind[];
  count: number;
  cooldownMs: number;
  maxBursts: number;
} | null {
  const elite = getEnemyEliteVariantConfig(kind);
  if (!elite) return null;
  const kinds = elite?.summonKinds ?? [];
  const count = elite?.summonCount ?? 0;
  if (kinds.length === 0 || count <= 0) return null;
  return {
    label: elite.label,
    kinds,
    count,
    cooldownMs: elite.summonCooldownMs ?? getEnemyFamilyRuntime(kind).summonCooldownMs,
    maxBursts: elite.maxSummonBursts ?? 1,
  };
}

export function getEnemyRallyPlan(kind: EnemyKind): {
  label: string;
  radius: number;
  cooldownMs: number;
  attackDelayReductionMs: number;
  poiseRestore: number;
} | null {
  const elite = getEnemyEliteVariantConfig(kind);
  if (!elite?.auraRadius || elite.auraRadius <= 0) return null;
  return {
    label: elite.label,
    radius: elite.auraRadius,
    cooldownMs: elite.summonCooldownMs ?? getEnemyFamilyRuntime(kind).summonCooldownMs,
    attackDelayReductionMs: elite.auraAttackDelayReductionMs ?? 0,
    poiseRestore: elite.auraPoiseRestore ?? 0,
  };
}

export function getAssassinAlpha(
  kind: EnemyKind,
  state: EnemyState,
  distance: number,
  attackRange: number,
): number | null {
  const runtime = getEnemyFamilyRuntime(kind);
  if (!isStealthEnemy(kind) && runtime.stealthAlpha === null) return null;
  return state === "chase" && distance > attackRange * 2 ? (runtime.stealthAlpha ?? 0.3) : 1;
}

export function shouldArcherRetreat(kind: EnemyKind, distance: number, attackRange: number): boolean {
  const runtime = getEnemyFamilyRuntime(kind);
  return runtime.retreatRangeRatio > 0 && distance < attackRange * runtime.retreatRangeRatio;
}

export function getEnemyChaseMoveAngle(params: EnemyChaseMoveParams): number {
  let moveAngle = params.facing;
  const runtime = getEnemyFamilyRuntime(params.kind);

  if (isFeintEnemy(params.kind) && params.isFlanking) {
    moveAngle = params.facing + params.flankAngle;
    if (params.distance < params.attackRange * 1.5) {
      moveAngle = params.facing;
    }
  }

  if (
    runtime.retreatRangeRatio > 0 &&
    params.distance < params.attackRange * Math.max(0.8, runtime.retreatRangeRatio)
  ) {
    moveAngle = params.facing + Math.PI;
  }

  return moveAngle;
}

export function getEnemyPoiseAfterRegen(poise: number, maxPoise: number, deltaMs: number): number {
  return Math.min(maxPoise, Math.max(0, poise + Math.max(0, deltaMs) * 0.008));
}

export function shouldRaiderFeint(kind: EnemyKind, randomValue: number, feintChance: number): boolean {
  return isFeintEnemy(kind) && randomValue < feintChance;
}

export function shouldBossUseShockwave(
  isBoss: boolean,
  bossPhase: BossPhase,
  randomValue: number,
  overrides: BossPhaseRuntimeOverrides = {},
): boolean {
  if (!isBoss) return false;
  return randomValue < getBossPhaseRuntime(bossPhase, overrides).shockwaveChance;
}

function normalizePhaseThresholds(phaseThresholds: readonly number[]): number[] {
  return phaseThresholds
    .filter((threshold) => Number.isFinite(threshold) && threshold > 0 && threshold < 1)
    .sort((a, b) => b - a)
    .slice(0, 3);
}

function clampBossPhase(phase: number): BossPhase {
  if (phase <= 1) return 1;
  if (phase === 2) return 2;
  if (phase === 3) return 3;
  return 4;
}

export function isFeintEnemy(kind: EnemyKind): boolean {
  return getEnemyFamilyRuntime(kind).canFeint || hasBehaviorTag(kind, "feint");
}

export function isStrikeRetreatEnemy(kind: EnemyKind): boolean {
  return getEnemyPostStrikeRetreatMs(kind) > 0 || hasBehaviorTag(kind, "strikeRetreat");
}

function isStealthEnemy(kind: EnemyKind): boolean {
  return hasBehaviorTag(kind, "stealth");
}

function hasBehaviorTag(kind: EnemyKind, tag: string): boolean {
  return getEnemyTacticalProfile(kind).behaviorTags.includes(tag);
}
