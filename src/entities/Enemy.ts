import Phaser from "phaser";
import {
  getEnemyAttackAnimationKey,
  getEnemyDirectionFromAngle,
  getEnemyRunAnimationKey,
  getEnemySpriteScale,
  getEnemyTextureKey,
  loadEnemyAnimatedArt,
  type EnemyDirection,
} from "../assets/EnemyArt";
import {
  getEnemyAttackRangeMultiplier,
  isFeintEnemy,
  type BossPhase,
  type BossSpecialCounterMethod,
  type BossSpecialFollowupId,
  type BossSpecialMoveId,
} from "../combat/EnemyAI";
import { EnemyKind, EnemyConfigs, getEnemyEliteVariantConfig, getEnemyTacticalProfile } from "../config/GameConfig";
import { createEnemyTelegraphCue } from "../vfx/CombatClarity";

export type EnemyState = "chase" | "windup" | "strike" | "recover" | "stagger" | "dead" | "retreat";

export class Enemy {
  readonly body: Phaser.GameObjects.Container;
  readonly warning: Phaser.GameObjects.Arc;
  private readonly healthBarBack: Phaser.GameObjects.Rectangle;
  private readonly healthBarFill: Phaser.GameObjects.Rectangle;
  private readonly healthText: Phaser.GameObjects.Text;
  private readonly healthBarWidth: number;
  private readonly healthBarOffsetY: number;
  private readonly sprite?: Phaser.GameObjects.Sprite;
  private readonly hasDirectionalArt: boolean;
  private eliteStatusLabel = "";
  private visualScale = 1;
  private currentDirection?: EnemyDirection;
  private currentAnimationKey = "";
  readonly tacticalProfile: ReturnType<typeof getEnemyTacticalProfile>;
  readonly eliteVariant: ReturnType<typeof getEnemyEliteVariantConfig>;
  health: number;
  maxHealth: number;
  poise: number;
  maxPoise: number;
  state: EnemyState = "chase";
  facing = 0;
  nextAttackAt = 0;
  stateUntil = 0;
  hasHit = false;
  // AI 行为标记
  feintChance = 0; // 假动作概率
  isFlanking = false; // 是否侧翼包抄
  flankAngle = 0; // 包抄角度
  retreatUntil = 0; // 后撤截止时间
  alphaBase = 1; // 基础透明度（刺客隐身用）
  nextFamilySpecialAt = 0;
  familySpecialUntil = 0;
  familySpecialLabel = "";
  familySummonBursts = 0;
  // Boss AI
  isBoss = false;
  bossPhase: BossPhase = 1;
  bossRageUntil = 0; // 狂暴连续攻击截止
  bossSpecialMove: BossSpecialMoveId | null = null;
  nextBossSpecialAt = 0;
  bossPunishUntil = 0;
  bossPunishDamageMultiplier = 1;
  bossPunishPoiseMultiplier = 1;
  bossCounterRewardUntil = 0;
  bossCounterRewardMethod: BossSpecialCounterMethod | null = null;
  bossCounterRewardLabel = "";
  bossComboFollowup: BossSpecialFollowupId | null = null;
  bossComboLabel = "";
  bossComboStatusLabel = "";
  bossComboUntil = 0;
  bossComboX = 0;
  bossComboY = 0;
  bossComboRadius = 0;
  bossComboNextTickAt = 0;
  bossSummoned = false; // 是否已召唤小兵
  bossSummonedPhases = new Set<BossPhase>(); // 每个阶段独立召唤一次

  constructor(
    private scene: Phaser.Scene,
    public kind: EnemyKind,
    x: number,
    y: number,
  ) {
    const cfg = EnemyConfigs[kind];
    this.tacticalProfile = getEnemyTacticalProfile(kind);
    this.eliteVariant = getEnemyEliteVariantConfig(kind);
    this.maxHealth = cfg.health;
    this.health = this.maxHealth;
    this.maxPoise = cfg.poise;
    this.poise = this.maxPoise;
    this.eliteStatusLabel = this.eliteVariant?.shortLabel ?? (this.tacticalProfile.tier === "elite" ? "ELITE" : "");

    // 根据类型设置 AI 行为
    if (isFeintEnemy(kind)) {
      this.feintChance =
        kind === "flowerThief" ||
        kind === "tombTraitor" ||
        kind === "emeiRenegade" ||
        kind === "operaMaskAssassin" ||
        kind === "xiyuBladeNomad"
          ? 0.22
          : kind === "rogueSwordsman" ||
              kind === "wudangOutcast" ||
              kind === "ironUmbrellaGuest" ||
              kind === "boatHookRogue" ||
              kind === "jinyiGuard"
            ? 0.18
            : 0.15;
      this.isFlanking = Math.random() > 0.5;
      this.flankAngle = Math.random() > 0.5 ? Math.PI / 3 : -Math.PI / 3;
    }
    if (kind === "boss") {
      this.isBoss = true;
    }
    if (kind === "inkBladeNightlord" || kind === "bloodMoonGeneral" || kind === "emptyTempleAbbot") {
      this.isBoss = true;
    }

    // 视觉参数
    const isBrute = kind === "brute";
    const isArcher = kind === "archer";
    const isAssassin = kind === "assassin";
    const isFallenMonk = kind === "fallenMonk";
    const isFlowerThief = kind === "flowerThief";
    const isWuxingAcolyte = kind === "wuxingAcolyte";
    const isHeavySect =
      kind === "shaolinTraitor" ||
      kind === "beggarGangRogue" ||
      kind === "escortBoxBrute" ||
      kind === "saltPoleFighter";
    const isRangedSect =
      kind === "tangmenDefector" ||
      kind === "miaoBellGushi" ||
      kind === "whiteLotusEnvoy" ||
      kind === "mechanismBoxAgent" ||
      kind === "qinStringKiller" ||
      kind === "talismanDaoist";
    const isLightSect = kind === "tombTraitor" || kind === "emeiRenegade" || kind === "operaMaskAssassin";
    const isToolSkirmisher =
      kind === "ironUmbrellaGuest" || kind === "boatHookRogue" || kind === "jinyiGuard" || kind === "xiyuBladeNomad";
    const isEliteGuard = kind === "eliteIronGuard" || kind === "eliteBannerCaptain";
    const isEliteRanged = kind === "eliteRedArcher" || kind === "elitePoisonHermit" || kind === "eliteBellCultist";
    const isEliteLight = kind === "eliteShadowAssassin";
    const isBoss =
      kind === "boss" || kind === "inkBladeNightlord" || kind === "bloodMoonGeneral" || kind === "emptyTempleAbbot";
    const bodyW =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? 28
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? 18
          : isAssassin || isLightSect || isToolSkirmisher || isEliteLight
            ? 20
            : isBoss
              ? 36
              : 22;
    const bodyH =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? 36
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? 26
          : isAssassin || isLightSect || isToolSkirmisher || isEliteLight
            ? 28
            : isBoss
              ? 44
              : 29;
    const headR = isBrute || isFallenMonk ? 9 : isArcher || isWuxingAcolyte ? 6 : isAssassin ? 7 : isBoss ? 12 : 7;
    const headY =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? -24
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? -18
          : isAssassin || isLightSect || isEliteLight
            ? -19
            : isBoss
              ? -30
              : -20;
    const shadowW =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? 38
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? 26
          : isAssassin || isLightSect || isToolSkirmisher || isEliteLight
            ? 28
            : isBoss
              ? 50
              : 30;
    const weaponX =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? 18
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? 16
          : isAssassin || isLightSect || isToolSkirmisher || isEliteLight
            ? 14
            : isBoss
              ? 22
              : 15;
    const weaponW =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? 32
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? 28
          : isAssassin || isFlowerThief || isLightSect || isEliteLight
            ? 22
            : isToolSkirmisher
              ? 32
              : isBoss
                ? 40
                : 25;
    const weaponH =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? 6
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? 2
          : isAssassin || isLightSect || isToolSkirmisher || isEliteLight
            ? 3
            : isBoss
              ? 8
              : 4;
    const weaponColor =
      isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged ? 0x5a4a3a : isBoss ? 0x8b1a1a : 0x433a31;
    const bodyColor = isBoss ? 0x3a1515 : 0x2a241f;
    const headColor = isBoss ? 0x3a1515 : 0x2a241f;
    const warnR =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? 46
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? 40
          : isAssassin || isLightSect || isEliteLight
            ? 34
            : isToolSkirmisher
              ? 42
              : isBoss
                ? 60
                : 36;
    const physR =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? 16
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? 10
          : isAssassin || isLightSect || isToolSkirmisher || isEliteLight
            ? 12
            : isBoss
              ? 22
              : 13;
    const physY =
      isBrute || isFallenMonk || isHeavySect || isEliteGuard
        ? -12
        : isArcher || isWuxingAcolyte || isRangedSect || isEliteRanged
          ? -7
          : isAssassin || isLightSect || isToolSkirmisher || isEliteLight
            ? -8
            : isBoss
              ? -16
              : -9;

    const shadow = scene.add.ellipse(0, 16, shadowW, 12, 0x000000, 0.18);
    const textureKey = getEnemyTextureKey(kind, "down");
    loadEnemyAnimatedArt(scene, [kind]);
    this.hasDirectionalArt = scene.textures.exists(textureKey);
    const visual: Phaser.GameObjects.GameObject[] = [shadow];
    if (this.hasDirectionalArt) {
      this.sprite = scene.add.sprite(0, -2, textureKey).setOrigin(0.5).setScale(getEnemySpriteScale(kind));
      this.currentDirection = "down";
      visual.push(this.sprite);
    } else {
      const torso = scene.add.ellipse(0, 0, bodyW, bodyH, bodyColor);
      const head = scene.add.circle(0, headY, headR, headColor);
      const weapon = scene.add.rectangle(weaponX, -1, weaponW, weaponH, weaponColor).setOrigin(0, 0.5);
      visual.push(weapon, torso, head);
    }
    const telegraphCue = createEnemyTelegraphCue({
      attackRange: isBoss ? cfg.attackRange : cfg.attackRange * getEnemyAttackRangeMultiplier(kind),
      attackDamage: cfg.attackDamage,
      attackArc: cfg.attackArc,
      windupMs: cfg.windupMs,
      poise: cfg.poise,
      isBoss,
      isElite: !isBoss && this.tacticalProfile.tier === "elite",
      tacticalFamily: this.tacticalProfile.family,
      familyLabel: this.tacticalProfile.telegraphLabel,
      eliteVariantLabel: this.eliteVariant?.telegraphLabel,
      eliteArchetype: this.eliteVariant?.archetype,
    });
    this.warning = scene.add.arc(0, 0, warnR, -38, 38, false, telegraphCue.color, 0.18);
    this.warning.setStrokeStyle(telegraphCue.dangerRank >= 3 ? 3 : 2, telegraphCue.color, telegraphCue.lineAlpha);
    this.warning.setVisible(false);
    this.body = scene.add.container(x, y, [...visual, this.warning]);
    scene.physics.add.existing(this.body);
    const arcadeBody = this.body.body as Phaser.Physics.Arcade.Body;
    arcadeBody.setCircle(physR, -physR, physY);
    arcadeBody.setCollideWorldBounds(true);
    // Boss 放大
    if (isBoss) {
      this.visualScale = this.hasDirectionalArt ? 1.35 : 1.8;
      this.body.setScale(this.visualScale);
    }

    this.healthBarWidth = isBoss ? 88 : isBrute || isFallenMonk || isHeavySect ? 64 : 56;
    this.healthBarOffsetY = isBoss ? -86 : isBrute || isFallenMonk || isHeavySect ? -60 : -52;
    this.healthBarBack = scene.add
      .rectangle(x, y + this.healthBarOffsetY, this.healthBarWidth, 7, 0x120c0b, 0.72)
      .setOrigin(0.5)
      .setStrokeStyle(1, 0xe5dcc6, 0.35)
      .setDepth(45);
    this.healthBarFill = scene.add
      .rectangle(x - this.healthBarWidth / 2 + 1, y + this.healthBarOffsetY, this.healthBarWidth - 2, 5, 0x7aa05b, 0.92)
      .setOrigin(0, 0.5)
      .setDepth(46);
    this.healthText = scene.add
      .text(x, y + this.healthBarOffsetY - 11, "", {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: "10px",
        color: "#f3ead6",
        stroke: "#17110f",
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(47);
    this.updateOverheadUi();
  }

  setFacing(angle: number) {
    this.facing = angle;
    if (!this.hasDirectionalArt || !this.sprite) {
      this.body.setRotation(angle);
      this.warning.setRotation(0);
      return;
    }

    this.body.setRotation(0);
    this.warning.setRotation(angle);
    const direction = getEnemyDirectionFromAngle(angle);
    if (direction === this.currentDirection) return;
    this.currentDirection = direction;
    this.updateAnimation();
  }

  updateAnimation() {
    if (!this.hasDirectionalArt || !this.sprite || !this.currentDirection) return;

    const body = this.body.body as Phaser.Physics.Arcade.Body;
    const moving = body.velocity.x * body.velocity.x + body.velocity.y * body.velocity.y > 16;
    const attackAnimationKey = getEnemyAttackAnimationKey(this.kind, this.currentDirection);
    const runAnimationKey = getEnemyRunAnimationKey(this.kind, this.currentDirection);
    const shouldAttack = this.scene.anims.exists(attackAnimationKey) && ["windup", "strike"].includes(this.state);
    const shouldRun =
      this.scene.anims.exists(runAnimationKey) && moving && ["chase", "retreat", "strike"].includes(this.state);

    if (shouldAttack) {
      if (attackAnimationKey !== this.currentAnimationKey) {
        this.sprite.play(attackAnimationKey, true);
        this.currentAnimationKey = attackAnimationKey;
      }
      return;
    }

    if (shouldRun) {
      if (runAnimationKey !== this.currentAnimationKey) {
        this.sprite.play(runAnimationKey, true);
        this.currentAnimationKey = runAnimationKey;
      }
      return;
    }

    if (this.currentAnimationKey) {
      this.sprite.stop();
      this.currentAnimationKey = "";
    }
    this.sprite.setTexture(getEnemyTextureKey(this.kind, this.currentDirection));
  }

  playAttackPose(intensity = 1) {
    const baseScale = this.visualScale;
    const stretch = this.isBoss ? 0.16 : 0.12;
    const squash = this.isBoss ? 0.08 : 0.06;
    this.scene.tweens.add({
      targets: this.body,
      scaleX: baseScale * (1 + stretch * intensity),
      scaleY: baseScale * (1 - squash * intensity),
      duration: this.isBoss ? 96 : 72,
      yoyo: true,
      onComplete: () => {
        if (this.state !== "dead") this.body.setScale(baseScale);
      },
    });
  }

  setVelocity(x: number, y: number) {
    (this.body.body as Phaser.Physics.Arcade.Body).setVelocity(x, y);
    this.updateAnimation();
  }

  updateOverheadUi() {
    const visible = this.state !== "dead" && this.health > 0;
    this.healthBarBack.setVisible(visible);
    this.healthBarFill.setVisible(visible);
    this.healthText.setVisible(visible);
    if (!visible) return;

    const ratio = Phaser.Math.Clamp(this.health / Math.max(1, this.maxHealth), 0, 1);
    const fillColor = ratio <= 0.25 ? 0xd44a2e : ratio <= 0.5 ? 0xd7a84c : 0x7aa05b;
    const alpha = Math.max(0.58, Math.min(1, this.body.alpha));
    const x = this.body.x;
    const y = this.body.y + this.healthBarOffsetY;

    this.healthBarBack.setPosition(x, y).setAlpha(alpha * 0.78);
    this.healthBarFill
      .setPosition(x - this.healthBarWidth / 2 + 1, y)
      .setFillStyle(fillColor, alpha)
      .setAlpha(alpha);
    this.healthBarFill.width = Math.max(1, (this.healthBarWidth - 2) * ratio);
    this.healthBarFill.height = 5;
    const status = this.getOverheadStatus();
    this.healthText
      .setPosition(x, y - 11)
      .setText(`${Math.ceil(Math.max(0, this.health))}/${Math.ceil(this.maxHealth)}${status}`)
      .setAlpha(alpha);
  }

  getAnimationDebug() {
    return {
      direction: this.currentDirection ?? null,
      animationKey: this.currentAnimationKey || null,
      hasSprite: Boolean(this.sprite),
    };
  }

  getTacticalDebug() {
    return {
      family: this.tacticalProfile.family,
      familyLabel: this.tacticalProfile.familyLabel,
      roleLabel: this.tacticalProfile.roleLabel,
      debugLabel: this.tacticalProfile.debugLabel,
      tier: this.tacticalProfile.tier,
      behaviorTags: [...this.tacticalProfile.behaviorTags],
      eliteVariantId: this.eliteVariant?.id ?? null,
      eliteVariantLabel: this.eliteVariant?.label ?? null,
      eliteArchetype: this.eliteVariant?.archetype ?? null,
      specialLabel: this.familySpecialLabel || null,
    };
  }

  private getOverheadStatus(): string {
    if (this.state === "windup") return " !";
    if (this.state === "stagger") return " 破势";
    if (this.isBoss && this.bossPunishUntil > this.scene.time.now) return ` ${this.bossPhase}阶 破绽`;
    if (this.isBoss && this.bossCounterRewardUntil > this.scene.time.now) return ` ${this.bossPhase}阶 反制`;
    if (this.isBoss && this.bossComboUntil > this.scene.time.now && this.bossComboStatusLabel) {
      return ` ${this.bossPhase}阶 ${this.bossComboStatusLabel}`;
    }
    if (this.isBoss) return ` ${this.bossPhase}阶`;
    if (this.familySpecialUntil > this.scene.time.now && this.familySpecialLabel) return ` ${this.familySpecialLabel}`;
    if (this.eliteStatusLabel) return ` ${this.eliteStatusLabel}/${this.tacticalProfile.debugLabel}`;
    return ` ${this.tacticalProfile.debugLabel}`;
  }

  applyEliteTuning(options: {
    healthMultiplier?: number;
    poiseMultiplier?: number;
    scaleMultiplier?: number;
    tint?: number;
    statusLabel?: string;
  }) {
    if (options.healthMultiplier && Number.isFinite(options.healthMultiplier)) {
      this.maxHealth = Math.max(1, Math.round(this.maxHealth * options.healthMultiplier));
      this.health = this.maxHealth;
    }
    if (options.poiseMultiplier && Number.isFinite(options.poiseMultiplier)) {
      this.maxPoise = Math.max(1, Math.round(this.maxPoise * options.poiseMultiplier));
      this.poise = this.maxPoise;
    }
    if (options.scaleMultiplier && Number.isFinite(options.scaleMultiplier)) {
      this.visualScale *= options.scaleMultiplier;
      this.body.setScale(this.visualScale);
    }
    if (this.sprite && options.tint !== undefined) {
      this.sprite.setTint(options.tint);
    }
    if (options.statusLabel !== undefined) {
      this.eliteStatusLabel = options.statusLabel;
    }
    this.updateOverheadUi();
  }

  hideOverheadUi() {
    this.healthBarBack.setVisible(false);
    this.healthBarFill.setVisible(false);
    this.healthText.setVisible(false);
  }

  destroy() {
    this.healthBarBack.destroy();
    this.healthBarFill.destroy();
    this.healthText.destroy();
    this.body.destroy();
  }
}
