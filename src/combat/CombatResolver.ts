/**
 * 战斗解析器 — 处理伤害计算、格挡、弹反逻辑
 * 从 GameScene 提取，降低主场景复杂度。
 */
import Phaser from "phaser";
import { Player } from "../entities/Player";
import { Enemy } from "../entities/Enemy";
import { VFXManager } from "../vfx/VFXManager";
import { audio, type AudioPlayOptions, type SoundId } from "../audio/AudioManager";
import { InputManager } from "../input/InputManager";
import {
  EnemyConfigs,
  GuardConfig,
  HurtConfig,
  PlayerConfig,
  StaggerConfig,
  type AttackSpec,
  getEnemyEliteVariantConfig,
  getEnemyTacticalProfile,
  isEliteEnemyKind,
  type EnemyEliteVariantId,
} from "../config/GameConfig";
import { getActiveDamageReduction, hasSuperArmor } from "./PlayerEffects";
import { getEnemyAttackDamage, isAttackGuarded } from "./CombatMath";
import { getSkillSynergyRuntime, type SkillSynergyRuntime } from "./SkillSynergies";
import {
  getBossSpecialMoveById,
  getEnemyAttackRangeMultiplier,
  getEnemyIncomingDamageMultiplier,
  getEnemyPlayerHitEffect,
  type BossSpecialCounterMethod,
  type BossSpecialMoveRuntime,
} from "./EnemyAI";
import { createHitConfirmationCue, shouldTriggerNearMissDodge } from "../vfx/CombatClarity";

export type CombatDamageSource = "weapon" | "skill" | "item" | "ultimate" | "counter" | "status";

export interface DefeatedEnemyEvent {
  kind: keyof typeof EnemyConfigs;
  x: number;
  y: number;
  isBoss: boolean;
  wasElite: boolean;
  family: ReturnType<typeof getEnemyTacticalProfile>["family"];
  familyLabel: string;
  eliteVariantId: EnemyEliteVariantId | null;
  eliteVariantLabel: string | null;
  maxHealth: number;
  maxPoise: number;
  source: CombatDamageSource;
}

export interface CombatDeps {
  scene: Phaser.Scene;
  player: Player;
  enemies: Enemy[];
  enemyGroup: Phaser.Physics.Arcade.Group;
  vfx: VFXManager;
  inputMgr: InputManager;
  markHudDirty: () => void;
  onPlayerDeath: (reason?: string) => void;
  getPlayerHurtCrySoundId: () => SoundId;
  onBossSpecialCounter: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime, method: BossSpecialCounterMethod) => void;
  onPlayerHit: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null, appliedDamage: number) => void;
  onEnemyDamaged?: (
    enemy: Enemy,
    appliedDamage: number,
    inBossPunishWindow: boolean,
    source: CombatDamageSource,
  ) => void;
  onEnemyStaggered?: (enemy: Enemy, source: CombatDamageSource) => void;
  onPlayerPerfectParry?: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) => void;
  onPlayerPerfectDodge?: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) => void;
  onPlayerNearMissDodge?: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) => void;
  onPlayerBlock?: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null, perfect: boolean) => void;
  getPlayerDamageMultiplier?: (enemy: Enemy, source: CombatDamageSource) => number;
  getPlayerPoiseDamageMultiplier?: (enemy: Enemy, source: CombatDamageSource) => number;
  getParryWindowMs?: () => number;
  shouldSpendGuardPoise?: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) => boolean;
}

export class CombatResolver {
  private s: Phaser.Scene;
  private player: Player;
  private enemies: Enemy[];
  private enemyGroup: Phaser.Physics.Arcade.Group;
  private vfx: VFXManager;
  private inputMgr: InputManager;
  private markHudDirty: () => void;
  private onPlayerDeath: (reason?: string) => void;
  private getPlayerHurtCrySoundId: () => SoundId;
  private onBossSpecialCounter: (
    enemy: Enemy,
    bossSpecial: BossSpecialMoveRuntime,
    method: BossSpecialCounterMethod,
  ) => void;
  private onPlayerHit: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null, appliedDamage: number) => void;
  private onEnemyDamaged: (
    enemy: Enemy,
    appliedDamage: number,
    inBossPunishWindow: boolean,
    source: CombatDamageSource,
  ) => void;
  private onEnemyStaggered: (enemy: Enemy, source: CombatDamageSource) => void;
  private onPlayerPerfectParry: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) => void;
  private onPlayerPerfectDodge: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) => void;
  private onPlayerNearMissDodge: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) => void;
  private onPlayerBlock: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null, perfect: boolean) => void;
  private getPlayerDamageMultiplier: (enemy: Enemy, source: CombatDamageSource) => number;
  private getPlayerPoiseDamageMultiplier: (enemy: Enemy, source: CombatDamageSource) => number;
  private getParryWindowMs: () => number;
  private shouldSpendGuardPoise: (enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null) => boolean;

  constructor(deps: CombatDeps) {
    this.s = deps.scene;
    this.player = deps.player;
    this.enemies = deps.enemies;
    this.enemyGroup = deps.enemyGroup;
    this.vfx = deps.vfx;
    this.inputMgr = deps.inputMgr;
    this.markHudDirty = deps.markHudDirty;
    this.onPlayerDeath = deps.onPlayerDeath;
    this.getPlayerHurtCrySoundId = deps.getPlayerHurtCrySoundId;
    this.onBossSpecialCounter = deps.onBossSpecialCounter;
    this.onPlayerHit = deps.onPlayerHit;
    this.onEnemyDamaged = deps.onEnemyDamaged ?? (() => undefined);
    this.onEnemyStaggered = deps.onEnemyStaggered ?? (() => undefined);
    this.onPlayerPerfectParry = deps.onPlayerPerfectParry ?? (() => undefined);
    this.onPlayerPerfectDodge = deps.onPlayerPerfectDodge ?? (() => undefined);
    this.onPlayerNearMissDodge = deps.onPlayerNearMissDodge ?? (() => undefined);
    this.onPlayerBlock = deps.onPlayerBlock ?? (() => undefined);
    this.getPlayerDamageMultiplier = deps.getPlayerDamageMultiplier ?? (() => 1);
    this.getPlayerPoiseDamageMultiplier = deps.getPlayerPoiseDamageMultiplier ?? (() => 1);
    this.getParryWindowMs = deps.getParryWindowMs ?? (() => GuardConfig.parryWindowMs);
    this.shouldSpendGuardPoise = deps.shouldSpendGuardPoise ?? (() => true);
  }

  /** 更新 enemies 引用（WaveManager 会修改数组） */
  setEnemies(enemies: Enemy[]) {
    this.enemies = enemies;
  }

  /** 玩家攻击命中判定 */
  resolvePlayerHit(spec: AttackSpec, source: CombatDamageSource = "weapon"): number {
    let hits = 0;
    const enemiesToDamage: Array<{ enemy: Enemy; angle: number }> = [];

    for (const enemy of this.enemies) {
      if (enemy.state === "dead") continue;
      const distance = Phaser.Math.Distance.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y);
      const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, enemy.body.x, enemy.body.y);
      const inArc =
        spec.arc >= 360 ||
        Math.abs(Phaser.Math.Angle.Wrap(angle - this.player.facing)) <= Phaser.Math.DegToRad(spec.arc / 2);
      if (distance <= spec.range && inArc) {
        hits += 1;
        enemiesToDamage.push({ enemy, angle });
      }
    }

    // Apply damage after iteration to avoid modifying array during iteration
    for (const { enemy, angle } of enemiesToDamage) {
      this.damageEnemy(enemy, spec.damage, spec.poiseDamage, spec.knockback, angle, source);
    }

    return hits;
  }

  /** 对敌人造成伤害 */
  damageEnemy(
    enemy: Enemy,
    damage: number,
    poiseDamage: number,
    knockback: number,
    angle: number,
    source: CombatDamageSource = "status",
  ) {
    const inBossPunishWindow = enemy.isBoss && enemy.bossPunishUntil > this.s.time.now;
    const sceneDamageMultiplier = this.getPlayerDamageMultiplier(enemy, source);
    const scenePoiseMultiplier = this.getPlayerPoiseDamageMultiplier(enemy, source);
    const enemyIncomingDamageMultiplier = getEnemyIncomingDamageMultiplier(enemy.kind, enemy.state);
    const effectiveDamage =
      (inBossPunishWindow ? damage * enemy.bossPunishDamageMultiplier : damage) *
      sceneDamageMultiplier *
      enemyIncomingDamageMultiplier;
    const effectivePoiseDamage =
      (inBossPunishWindow ? poiseDamage * enemy.bossPunishPoiseMultiplier : poiseDamage) * scenePoiseMultiplier;
    const previousHealth = Math.max(0, enemy.health);
    const appliedDamage = Math.round(Math.min(previousHealth, Math.max(0, effectiveDamage)));
    const willBreakPoise = enemy.poise > 0 && enemy.poise - effectivePoiseDamage <= 0;
    const hitCue = createHitConfirmationCue({
      target: "enemy",
      damage: appliedDamage,
      source,
      isBoss: enemy.isBoss,
      willBreakPoise,
      inBossPunishWindow,
    });
    enemy.health = Math.max(0, enemy.health - effectiveDamage);
    enemy.poise = Math.max(0, enemy.poise - effectivePoiseDamage);
    this.onEnemyDamaged(enemy, appliedDamage, inBossPunishWindow, source);
    this.applyRunTreasureLifeSteal(appliedDamage);
    this.markHudDirty();
    this.vfx.showDamageText(enemy.body.x, enemy.body.y, appliedDamage, "enemy", hitCue.damageIntent);
    this.vfx.showHitSpark(enemy.body.x, enemy.body.y, angle, "enemy", hitCue.sparkScale);
    enemy.updateOverheadUi();
    enemy.warning.setVisible(false);
    enemy.body.setAlpha(0.72);
    this.s.time.delayedCall(80, () => enemy.body.setAlpha(1));
    enemy.setVelocity(Math.cos(angle) * knockback, Math.sin(angle) * knockback);
    this.vfx.addInkDrop(enemy.body.x, enemy.body.y);
    if (hitCue.shakeDurationMs > 0 && hitCue.shakeIntensity > 0) {
      this.s.cameras.main.shake(hitCue.shakeDurationMs, hitCue.shakeIntensity);
    }
    audio.play("impact-flesh", this.soundAt(enemy.body.x));
    if (enemy.health <= 0) {
      const tacticalProfile = getEnemyTacticalProfile(enemy.kind);
      const eliteVariant = getEnemyEliteVariantConfig(enemy.kind);
      const defeatedEnemy: DefeatedEnemyEvent = {
        kind: enemy.kind,
        x: enemy.body.x,
        y: enemy.body.y,
        isBoss: enemy.isBoss,
        wasElite: !enemy.isBoss && (isEliteEnemyKind(enemy.kind) || enemy.maxHealth >= 70 || enemy.maxPoise >= 65),
        family: tacticalProfile.family,
        familyLabel: tacticalProfile.familyLabel,
        eliteVariantId: eliteVariant?.id ?? null,
        eliteVariantLabel: eliteVariant?.label ?? null,
        maxHealth: enemy.maxHealth,
        maxPoise: enemy.maxPoise,
        source,
      };
      enemy.state = "dead";
      enemy.bossSpecialMove = null;
      enemy.bossPunishUntil = 0;
      enemy.bossPunishDamageMultiplier = 1;
      enemy.bossPunishPoiseMultiplier = 1;
      enemy.bossCounterRewardUntil = 0;
      enemy.bossCounterRewardMethod = null;
      enemy.bossCounterRewardLabel = "";
      enemy.bossComboFollowup = null;
      enemy.bossComboUntil = 0;
      enemy.hideOverheadUi();
      enemy.body.setAlpha(0.36);
      audio.play("enemy-death", this.soundAt(enemy.body.x));
      audio.play("enemy-death-cry", this.soundAt(enemy.body.x, 0.82));
      this.vfx.hitStop(150, 0.1);
      this.s.tweens.add({
        targets: enemy.body,
        scale: 0.2,
        alpha: 0,
        duration: 420,
        onComplete: () => {
          this.enemyGroup.remove(enemy.body);
          enemy.destroy();
          const idx = this.enemies.indexOf(enemy);
          if (idx >= 0) this.enemies.splice(idx, 1);
          this.s.events.emit("enemy:dead", defeatedEnemy);
        },
      });
      return;
    }
    if (enemy.poise <= 0) {
      enemy.state = "stagger";
      enemy.bossSpecialMove = null;
      enemy.bossRageUntil = 0;
      enemy.bossPunishUntil = 0;
      enemy.bossPunishDamageMultiplier = 1;
      enemy.bossPunishPoiseMultiplier = 1;
      enemy.bossCounterRewardUntil = 0;
      enemy.bossCounterRewardMethod = null;
      enemy.bossCounterRewardLabel = "";
      enemy.bossComboFollowup = null;
      enemy.bossComboUntil = 0;
      enemy.bossComboNextTickAt = 0;
      enemy.poise = enemy.maxPoise * 0.5;
      enemy.stateUntil = this.s.time.now + 780;
      this.onEnemyStaggered(enemy, source);
      this.vfx.addStaggerMark(enemy);
      this.vfx.addPoiseBreakBurst(enemy.body.x, enemy.body.y, enemy.isBoss);
      this.vfx.showStatusText(enemy.body.x, enemy.body.y, "破势", "#ffb08a");
      this.triggerRunTreasurePoiseBreakRefund(willBreakPoise);
      audio.play("poise-break", this.soundAt(enemy.body.x));
      if (hitCue.hitStopMs > 0) this.vfx.hitStop(hitCue.hitStopMs, hitCue.hitStopScale);
      return;
    }
    if (hitCue.hitStopMs > 0) this.vfx.hitStop(hitCue.hitStopMs, hitCue.hitStopScale);
  }

  /** 敌人攻击命中判定（含格挡/弹反） */
  resolveEnemyHit(enemy: Enemy) {
    const cfg = EnemyConfigs[enemy.kind];
    const distance = Phaser.Math.Distance.Between(enemy.body.x, enemy.body.y, this.player.body.x, this.player.body.y);
    const angle = Phaser.Math.Angle.Between(enemy.body.x, enemy.body.y, this.player.body.x, this.player.body.y);
    const now = this.s.time.now;
    const bossSpecial = getBossSpecialMoveById(enemy.bossSpecialMove);
    const isShockwave = enemy.isBoss && (enemy.bossRageUntil > now || bossSpecial?.hitArcDegrees === 360);
    const attackArc = bossSpecial?.hitArcDegrees ?? cfg.attackArc;
    const tacticalRangeMultiplier = enemy.isBoss ? 1 : getEnemyAttackRangeMultiplier(enemy.kind);
    const attackRangeMultiplier =
      (bossSpecial?.hitRangeMultiplier ?? (isShockwave ? 1.5 : 1)) * tacticalRangeMultiplier;
    const angleDelta = Phaser.Math.Angle.Wrap(angle - enemy.facing);
    const inArc = attackArc >= 360 || Math.abs(angleDelta) <= Phaser.Math.DegToRad(attackArc);
    const inRange = distance <= cfg.attackRange * attackRangeMultiplier + (isShockwave || bossSpecial ? 0 : 18);
    if (!inRange || !inArc) {
      if (
        shouldTriggerNearMissDodge({
          isPlayerDodging: this.player.state === "dash" || now < this.player.invulnerableUntil,
          distance,
          attackRange: cfg.attackRange,
          attackArc,
          angleDeltaRadians: angleDelta,
          isBoss: enemy.isBoss,
          isBossSpecial: Boolean(bossSpecial),
          rangeMultiplier: attackRangeMultiplier,
        })
      ) {
        enemy.hasHit = true;
        this.onPlayerNearMissDodge(enemy, bossSpecial);
      }
      return;
    }

    enemy.hasHit = true;
    if (now < this.player.invulnerableUntil) {
      this.player.counterUntil = now + 850;
      if (bossSpecial?.counterWindow === "dodge") {
        this.onBossSpecialCounter(enemy, bossSpecial, "dodge");
      }
      this.onPlayerPerfectDodge(enemy, bossSpecial);
      this.vfx.showCounterText(this.player.body.x, this.player.body.y, "踏雪避锋");
      audio.play("counter", this.soundAt(this.player.body.x));
      this.markHudDirty();
      return;
    }

    if (this.player.isGuarding) {
      const attackDirection = Phaser.Math.Angle.Between(
        this.player.body.x,
        this.player.body.y,
        enemy.body.x,
        enemy.body.y,
      );
      const guarded = isAttackGuarded(this.player.facing, attackDirection);
      if (guarded) {
        const guardHeldMs = this.inputMgr.getDuration("guard");
        const parryWindowMs = this.getParryWindowMs();
        const isFreshGuardPress = this.inputMgr.justDown("guard") && guardHeldMs <= parryWindowMs;
        const isParry = now < this.player.parryWindowUntil && isFreshGuardPress;
        if (bossSpecial && !bossSpecial.canBlock) {
          this.applyBossSpecialGuardBreak(enemy, bossSpecial, now);
          return;
        }
        if (isParry && (!bossSpecial || bossSpecial.canParry)) {
          this.player.counterUntil = now + GuardConfig.parryWindowMs;
          this.player.parryFlashUntil = now + 200;
          const baseCounterDmg = enemy.isBoss
            ? GuardConfig.bruteCounterDamage * 2
            : enemy.kind === "brute"
              ? GuardConfig.bruteCounterDamage
              : GuardConfig.raiderCounterDamage;
          const baseCounterPoise = enemy.isBoss
            ? GuardConfig.bruteCounterPoise * 2
            : enemy.kind === "brute"
              ? GuardConfig.bruteCounterPoise
              : GuardConfig.raiderCounterPoise;
          const counterDmg =
            baseCounterDmg *
            GuardConfig.parryCounterDamageMultiplier *
            (1 + this.player.insightGuardCounterDamageBonus);
          const counterPoise = baseCounterPoise * GuardConfig.parryPoiseDamageMultiplier;
          this.onPlayerPerfectParry(enemy, bossSpecial);
          this.onPlayerBlock(enemy, bossSpecial, true);
          this.damageEnemy(
            enemy,
            counterDmg,
            counterPoise,
            GuardConfig.counterKnockback * 1.5,
            enemy.facing,
            "counter",
          );
          if (bossSpecial) this.onBossSpecialCounter(enemy, bossSpecial, "parry");
          this.applyBossSpecialQiDamage(bossSpecial, bossSpecial?.guardQiDamage ?? 0);
          this.vfx.showCounterText(this.player.body.x, this.player.body.y, "弹反");
          this.vfx.addParryFlash(this.player.body.x, this.player.body.y, this.player.facing);
          audio.play("impact-parry", this.soundAt((enemy.body.x + this.player.body.x) / 2));
          this.markHudDirty();
          return;
        }
        this.onPlayerBlock(enemy, bossSpecial, false);
        if (this.shouldSpendGuardPoise(enemy, bossSpecial)) {
          this.player.poise -= this.getGuardPoiseDamage(enemy, bossSpecial);
        }
        this.player.counterUntil = now + GuardConfig.parryWindowMs;
        const counterDmg =
          (enemy.isBoss
            ? GuardConfig.bruteCounterDamage * 2
            : enemy.kind === "brute"
              ? GuardConfig.bruteCounterDamage
              : GuardConfig.raiderCounterDamage) *
          (1 + this.player.insightGuardCounterDamageBonus);
        const counterPoise = enemy.isBoss
          ? GuardConfig.bruteCounterPoise * 2
          : enemy.kind === "brute"
            ? GuardConfig.bruteCounterPoise
            : GuardConfig.raiderCounterPoise;
        this.damageEnemy(enemy, counterDmg, counterPoise, GuardConfig.counterKnockback, enemy.facing, "counter");
        if (bossSpecial?.counterWindow === "guard") {
          this.onBossSpecialCounter(enemy, bossSpecial, "guard");
        }
        this.applyBossSpecialQiDamage(bossSpecial, bossSpecial?.guardQiDamage ?? 0);
        this.vfx.showCounterText(this.player.body.x, this.player.body.y, "格挡破势");
        this.vfx.addGuardBlockFlash(this.player.body.x, this.player.body.y, this.player.facing, enemy.isBoss);
        audio.play("impact-guard", this.soundAt((enemy.body.x + this.player.body.x) / 2));
        this.markHudDirty();
        this.applyPlayerPoiseBreak();
        return;
      }
    }

    const damage = getEnemyAttackDamage(enemy.kind);
    const staggerBonus = this.player.state === "stagger" ? StaggerConfig.damageBonus : 1;
    const bossBonus = enemy.isBoss && enemy.bossPhase >= 3 ? 1.3 : 1;
    const damageReduction = getActiveDamageReduction(this.player, now);
    const superArmor = hasSuperArmor(this.player, now);
    const specialDamageBonus = bossSpecial?.damageMultiplier ?? 1;
    const finalDamage = Math.round(damage * staggerBonus * bossBonus * specialDamageBonus * (1 - damageReduction));
    const skillSynergyRuntime = getSkillSynergyRuntime(this.player.skillBar);
    const poiseDamage =
      (enemy.isBoss
        ? cfg.attackDamage * 0.8
        : enemy.kind === "brute"
          ? HurtConfig.brutePoiseDamage
          : HurtConfig.raiderPoiseDamage) * (bossSpecial?.poiseDamageMultiplier ?? 1);
    const previousHealth = Math.max(0, this.player.health);
    const appliedDamage = Math.min(previousHealth, Math.max(0, finalDamage));
    const hitCue = createHitConfirmationCue({
      target: "player",
      damage: appliedDamage,
      isBoss: enemy.isBoss,
      isBossSpecial: Boolean(bossSpecial),
    });
    this.player.health = Math.max(0, this.player.health - finalDamage);
    if (appliedDamage > 0) this.player.lastDamageTakenAt = now;
    this.onPlayerHit(enemy, bossSpecial, appliedDamage);
    this.player.poise -= poiseDamage;
    this.applyBossSpecialQiDamage(bossSpecial, bossSpecial?.qiDamage ?? 0);
    this.applyEnemyPlayerHitEffect(enemy, appliedDamage);
    if (superArmor) {
      this.player.poise = Math.max(this.player.poise, 1);
    }
    this.markHudDirty();
    this.vfx.showDamageText(this.player.body.x, this.player.body.y, appliedDamage, "player", hitCue.damageIntent);
    this.vfx.showHitSpark(this.player.body.x, this.player.body.y, angle, "player", hitCue.sparkScale);
    this.vfx.showStatusText(
      this.player.body.x,
      this.player.body.y,
      bossSpecial?.hitLabel ?? (isShockwave ? "震击" : "命中"),
      "#ff765f",
    );
    this.player.tint(0x6b2320, 120);
    if (hitCue.shakeDurationMs > 0 && hitCue.shakeIntensity > 0) {
      this.s.cameras.main.shake(hitCue.shakeDurationMs, hitCue.shakeIntensity);
    }
    if (appliedDamage > 0 && hitCue.hitStopMs > 0) this.vfx.hitStop(hitCue.hitStopMs, hitCue.hitStopScale);
    if (!superArmor) {
      this.player.setVelocity(Math.cos(angle) * HurtConfig.knockback, Math.sin(angle) * HurtConfig.knockback);
    }

    if (appliedDamage > 0 && skillSynergyRuntime.defenseThornsDamage > 0) {
      this.triggerDefenseThorns(skillSynergyRuntime);
    }

    if (this.player.health <= 0) {
      if (skillSynergyRuntime.sustainRescueHealRatio > 0 && !this.player.skillSynergyRescueUsed) {
        this.triggerSustainRescue(skillSynergyRuntime, now);
      } else {
        this.player.state = "dead";
        this.player.setVelocity(0, 0);
        this.onPlayerDeath(this.getPlayerDeathReason(enemy, bossSpecial));
        return;
      }
    }

    if (superArmor) {
      this.vfx.addGuardBlockFlash(this.player.body.x, this.player.body.y, this.player.facing, true);
      audio.play("impact-guard", this.soundAt(this.player.body.x));
      return;
    }

    if (this.applyPlayerPoiseBreak()) return;

    this.player.state = "hurt";
    this.player.comboCount = 0;
    this.player.comboWindowUntil = 0;
    audio.play("player-hurt", this.soundAt(this.player.body.x));
    audio.play(this.getPlayerHurtCrySoundId(), this.soundAt(this.player.body.x, 0.58));
    this.s.time.delayedCall(HurtConfig.durationMs, () => {
      if (this.player.state === "hurt") this.player.state = "idle";
    });
  }

  private applyEnemyPlayerHitEffect(enemy: Enemy, appliedDamage: number) {
    if (appliedDamage <= 0) return;
    const effect = getEnemyPlayerHitEffect(enemy.kind);
    if (!effect) return;

    const qiDamage = Math.min(this.player.qi, Math.max(0, Math.round(effect.qiDamage)));
    const poiseDamage = Math.max(0, Math.round(effect.poiseDamage));
    if (qiDamage > 0) this.player.qi = Math.max(0, this.player.qi - qiDamage);
    if (poiseDamage > 0) this.player.poise -= poiseDamage;
    this.vfx.showStatusText(
      this.player.body.x,
      this.player.body.y - 48,
      `${effect.label}${qiDamage > 0 ? ` Qi-${qiDamage}` : ""}${poiseDamage > 0 ? ` Poise-${poiseDamage}` : ""}`,
      "#9bcf52",
    );
  }

  private applyBossSpecialGuardBreak(enemy: Enemy, bossSpecial: BossSpecialMoveRuntime, now: number) {
    const damageReduction = getActiveDamageReduction(this.player, now);
    const bossBonus = enemy.isBoss && enemy.bossPhase >= 3 ? 1.3 : 1;
    const chipDamage = Math.round(
      getEnemyAttackDamage(enemy.kind) *
        bossBonus *
        bossSpecial.damageMultiplier *
        bossSpecial.guardChipDamageMultiplier *
        (1 - damageReduction),
    );
    const previousHealth = Math.max(0, this.player.health);
    const appliedDamage = Math.min(previousHealth, Math.max(0, chipDamage));
    const hitCue = createHitConfirmationCue({
      target: "player",
      damage: appliedDamage,
      isBoss: enemy.isBoss,
      isBossSpecial: true,
    });

    this.player.health = Math.max(0, this.player.health - chipDamage);
    this.player.poise -= this.getGuardPoiseDamage(enemy, bossSpecial);
    if (appliedDamage > 0) this.player.lastDamageTakenAt = now;
    this.onPlayerHit(enemy, bossSpecial, appliedDamage);
    this.applyBossSpecialQiDamage(bossSpecial, bossSpecial.guardQiDamage);
    this.vfx.showDamageText(this.player.body.x, this.player.body.y, appliedDamage, "player", hitCue.damageIntent);
    this.vfx.showStatusText(this.player.body.x, this.player.body.y, "破防", "#ffb08a");
    this.vfx.addGuardBlockFlash(this.player.body.x, this.player.body.y, this.player.facing, true);
    if (hitCue.shakeDurationMs > 0 && hitCue.shakeIntensity > 0) {
      this.s.cameras.main.shake(Math.max(110, hitCue.shakeDurationMs), Math.max(0.004, hitCue.shakeIntensity));
    }
    if (appliedDamage > 0 && hitCue.hitStopMs > 0) this.vfx.hitStop(hitCue.hitStopMs, hitCue.hitStopScale);
    audio.play("impact-guard", this.soundAt((enemy.body.x + this.player.body.x) / 2));
    this.markHudDirty();

    if (this.player.health <= 0) {
      this.player.state = "dead";
      this.player.setVelocity(0, 0);
      this.onPlayerDeath(this.getPlayerDeathReason(enemy, bossSpecial));
      return;
    }

    this.applyPlayerPoiseBreak();
  }

  private getGuardPoiseDamage(enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null): number {
    const basePoiseDamage = enemy.isBoss
      ? GuardConfig.brutePoiseDamage * 1.5
      : enemy.kind === "brute"
        ? GuardConfig.brutePoiseDamage
        : GuardConfig.raiderPoiseDamage;
    return basePoiseDamage * (bossSpecial?.guardPoiseDamageMultiplier ?? 1);
  }

  private applyBossSpecialQiDamage(bossSpecial: BossSpecialMoveRuntime | null, rawDamage: number): number {
    if (!bossSpecial || rawDamage <= 0 || this.player.qi <= 0) return 0;
    const qiDamage = Math.min(
      this.player.qi,
      Math.max(0, Math.round(rawDamage * this.getBossSpecialQiDamageMultiplier(bossSpecial))),
    );
    if (qiDamage <= 0) return 0;

    this.player.qi = Math.max(0, this.player.qi - qiDamage);
    this.vfx.showStatusText(this.player.body.x, this.player.body.y - 48, `内力-${qiDamage}`, "#d8bd83");
    return qiDamage;
  }

  private getBossSpecialQiDamageMultiplier(bossSpecial: BossSpecialMoveRuntime): number {
    if (bossSpecial.id !== "templePalmSeal") return 1;

    const synergyRuntime = getSkillSynergyRuntime(this.player.skillBar);
    let multiplier = 1;
    if (synergyRuntime.sustainRescueHealRatio >= 0.28) multiplier *= 0.78;
    else if (synergyRuntime.sustainRescueHealRatio > 0) multiplier *= 0.88;
    if (synergyRuntime.controlQiRestore >= 4) multiplier *= 0.86;
    else if (synergyRuntime.controlQiRestore > 0) multiplier *= 0.92;
    if (this.player.maxQi > PlayerConfig.maxQi) multiplier *= 0.92;
    if (this.player.insightQiRegenBonus > 0) multiplier *= 0.94;

    return Math.max(0.62, multiplier);
  }

  private applyPlayerPoiseBreak(): boolean {
    if (this.player.poise > 0 || this.player.state === "stagger") return false;

    this.player.state = "stagger";
    this.player.poise = 0;
    this.player.comboCount = 0;
    this.player.comboWindowUntil = 0;
    this.player.setVelocity(0, 0);
    audio.play("poise-break", this.soundAt(this.player.body.x));
    this.vfx.addStaggerMarkPlayer(this.player);
    this.vfx.addPoiseBreakBurst(this.player.body.x, this.player.body.y, false);
    this.s.time.delayedCall(StaggerConfig.durationMs, () => {
      if (this.player.state === "stagger") {
        this.player.state = "idle";
        this.player.poise = this.player.maxPoise * StaggerConfig.poiseRecoverRatio;
      }
    });
    this.markHudDirty();
    return true;
  }

  private getPlayerDeathReason(enemy: Enemy, bossSpecial: BossSpecialMoveRuntime | null): string {
    if (bossSpecial) return `倒在${bossSpecial.defeatLabel}`;
    if (enemy.isBoss) return "败于夜主追击";
    return "败于乱刃";
  }

  private triggerDefenseThorns(runtime: SkillSynergyRuntime) {
    const radius = 116;
    let triggered = false;
    for (const target of [...this.enemies]) {
      if (target.state === "dead" || target.health <= 0) continue;
      const distance = Phaser.Math.Distance.Between(
        this.player.body.x,
        this.player.body.y,
        target.body.x,
        target.body.y,
      );
      if (distance > radius) continue;

      const angle = Phaser.Math.Angle.Between(this.player.body.x, this.player.body.y, target.body.x, target.body.y);
      this.damageEnemy(target, runtime.defenseThornsDamage, runtime.defenseThornsPoiseDamage, 72, angle, "counter");
      triggered = true;
    }

    if (!triggered) return;
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "\u94c1\u8863\u53cd\u9707");
    this.vfx.showStatusText(this.player.body.x, this.player.body.y, "反震", "#a8d28d");
    audio.play("counter", this.soundAt(this.player.body.x, 0.48));
    this.markHudDirty();
  }

  private triggerSustainRescue(runtime: SkillSynergyRuntime, now: number) {
    this.player.skillSynergyRescueUsed = true;
    this.player.health = Math.max(1, Math.round(this.player.maxHealth * runtime.sustainRescueHealRatio));
    this.player.poise = Math.max(this.player.poise, Math.round(this.player.maxPoise * 0.45));
    this.player.invulnerableUntil = Math.max(this.player.invulnerableUntil, now + 720);
    this.player.state = "hurt";
    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "\u56de\u751f\u6025\u6551");
    this.vfx.showStatusText(this.player.body.x, this.player.body.y, "急救", "#9ed38b");
    audio.play("counter", this.soundAt(this.player.body.x, 0.62));
    this.markHudDirty();
  }

  private applyRunTreasureLifeSteal(appliedDamage: number) {
    const ratio = this.player.runTreasureLowHealthLifeStealRatio;
    if (ratio <= 0 || appliedDamage <= 0 || this.player.maxHealth <= 0) return;
    if (this.player.health / this.player.maxHealth > 0.42) return;

    const heal = Math.max(1, Math.round(appliedDamage * ratio));
    this.player.health = Math.min(this.player.maxHealth, this.player.health + heal);
  }

  private triggerRunTreasurePoiseBreakRefund(willBreakPoise: boolean) {
    const refundMs = this.player.runTreasurePoiseBreakCooldownRefundMs;
    if (!willBreakPoise || refundMs <= 0) return;

    const now = this.s.time.now;
    let changed = false;
    this.player.skillCooldowns = this.player.skillCooldowns.map((cooldownUntil) => {
      if (cooldownUntil <= now) return cooldownUntil;
      changed = true;
      return Math.max(now, cooldownUntil - refundMs);
    });
    if (!changed) return;

    this.vfx.showCounterText(this.player.body.x, this.player.body.y, "\u7834\u52bf\u56de\u606f");
    this.vfx.showStatusText(this.player.body.x, this.player.body.y, "回息", "#f3dfab");
    this.markHudDirty();
  }

  private soundAt(x: number, volume = 1): AudioPlayOptions {
    const camera = this.s.cameras.main;
    const viewWidth = camera.width;
    return {
      x,
      listenerX: camera.scrollX + viewWidth / 2,
      maxPanDistance: Math.max(240, viewWidth * 0.45),
      volume,
    };
  }
}
