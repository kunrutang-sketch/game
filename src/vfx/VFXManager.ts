/** 特效管理器 — 集中管理所有视觉特效 */
import Phaser from "phaser";
import { GameObjectPool } from "../utils/GameObjectPool";
import { isSceneLoaderBusy } from "../utils/SceneLoaderState";
import { audio, type AudioPlayOptions } from "../audio/AudioManager";
import { Enemy } from "../entities/Enemy";
import { Player } from "../entities/Player";
import {
  DeferredCombatTaskSpritesheets,
  TaskImages,
  TaskSpritesheets,
  type TaskSpritesheetConfig,
} from "../assets/ArtAudioTaskAssets";
import {
  AllVfxSpritesheetConfigs,
  EnemyAttackVfxByKind,
  EnemyAttackVfxConfigs,
  SkillVfxConfigs,
  WeaponAttackVfxConfigs,
  XianqiSlashVfx,
  recordCreatedVfxSpritesheetAnimations,
  recordCreatedVfxTaskSpritesheetAnimations,
  recordQueuedVfxSpritesheetLoads,
  recordQueuedVfxTaskSpritesheetLoads,
  resolveVfxSpritesheetUrl,
  resolveVfxTaskSpritesheetUrl,
  shouldLoadVfxSpritesheet,
  shouldLoadVfxTaskSpritesheet,
  type VfxSpritesheetConfig,
} from "../assets/VfxArt";
import { EnemyConfigs, type EnemyKind, type SkillId, type WeaponKind } from "../config/GameConfig";
import type { NightlordId } from "../game/NightlordConfig";
import { ParticlePresets, type ParticlePreset, type ParticlePresetId } from "./ParticlePresets";
import { getHitStopRestoreTimerScale, normalizeHitStopTimeScale } from "./HitStop";
import {
  createEnemyTelegraphCue,
  createNearMissDodgeCue,
  getWeaponAttackReadabilityCue,
  type DamageTextIntent,
  type EnemyTelegraphCue,
  type NearMissDodgeCue,
  type WeaponAttackReadabilityCue,
} from "./CombatClarity";

export type SkillPreviewVfx = Phaser.GameObjects.Graphics | Phaser.GameObjects.Sprite;

export class VFXManager {
  private scene: Phaser.Scene;
  private inkDotPool: GameObjectPool<Phaser.GameObjects.Image>;
  private inkSlashPool: GameObjectPool<Phaser.GameObjects.Image>;
  private vfxSpritePools = new Map<string, GameObjectPool<Phaser.GameObjects.Sprite>>();
  private queuedVfxSpritesheets = new Map<string, VfxSpritesheetConfig>();
  private queuedTaskSpritesheets = new Map<string, TaskSpritesheetConfig>();
  private deferredArtLoading = false;
  private deferredArtRetryScheduled = false;
  private afterImagePool: GameObjectPool<Phaser.GameObjects.Ellipse>;
  private guardInkPool: GameObjectPool<Phaser.GameObjects.Arc>;
  private hitStopTimer: Phaser.Time.TimerEvent | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.inkDotPool = new GameObjectPool(scene, () => scene.add.image(0, 0, "ink-dot"), 24);
    this.inkSlashPool = new GameObjectPool(scene, () => scene.add.image(0, 0, "ink-slash"), 4);
    for (const vfx of AllVfxSpritesheetConfigs) {
      this.ensureVfxPool(vfx);
    }
    this.afterImagePool = new GameObjectPool(scene, () => scene.add.ellipse(0, 0, 26, 34, 0x11100e, 0.25), 4);
    this.guardInkPool = new GameObjectPool(scene, () => scene.add.arc(0, 0, 34, -70, 70, false, 0x11100e, 0.08), 8);
  }

  startDeferredCombatArtLoad() {
    for (const vfx of AllVfxSpritesheetConfigs) {
      this.queueVfxSpritesheet(vfx);
    }
    for (const sheet of DeferredCombatTaskSpritesheets) {
      this.queueTaskSpritesheet(sheet);
    }
    this.startQueuedDeferredArtLoad();
  }

  private queueVfxSpritesheet(vfx: VfxSpritesheetConfig) {
    if (!shouldLoadVfxSpritesheet(vfx)) return;
    if (this.scene.textures.exists(vfx.spritesheetKey)) {
      this.createVfxAnimation(vfx);
      this.ensureVfxPool(vfx);
      return;
    }
    this.queuedVfxSpritesheets.set(vfx.spritesheetKey, vfx);
  }

  private queueTaskSpritesheet(sheet: TaskSpritesheetConfig) {
    if (!shouldLoadVfxTaskSpritesheet(sheet)) return;
    if (this.scene.textures.exists(sheet.key)) {
      this.createTaskSpritesheetAnimation(sheet);
      return;
    }
    this.queuedTaskSpritesheets.set(sheet.key, sheet);
  }

  private startQueuedDeferredArtLoad() {
    if (this.deferredArtLoading) return;
    if (isSceneLoaderBusy(this.scene)) {
      this.scheduleDeferredArtRetry();
      return;
    }

    const vfxSpritesheets = [...this.queuedVfxSpritesheets.values()].filter(
      (vfx) => !this.scene.textures.exists(vfx.spritesheetKey),
    );
    const taskSpritesheets = [...this.queuedTaskSpritesheets.values()].filter(
      (sheet) => !this.scene.textures.exists(sheet.key),
    );
    if (vfxSpritesheets.length === 0 && taskSpritesheets.length === 0) {
      this.finishDeferredArtLoad();
      return;
    }

    this.deferredArtLoading = true;
    recordQueuedVfxSpritesheetLoads(vfxSpritesheets.length);
    recordQueuedVfxTaskSpritesheetLoads(
      taskSpritesheets.filter((sheet) => sheet.url.startsWith("/assets/vfx/")).length,
    );
    for (const vfx of vfxSpritesheets) {
      this.scene.load.spritesheet(vfx.spritesheetKey, resolveVfxSpritesheetUrl(vfx), {
        frameWidth: vfx.frameSize,
        frameHeight: vfx.frameSize,
      });
    }
    for (const sheet of taskSpritesheets) {
      this.scene.load.spritesheet(sheet.key, resolveVfxTaskSpritesheetUrl(sheet), {
        frameWidth: sheet.frameWidth,
        frameHeight: sheet.frameHeight,
      });
    }
    this.scene.load.once("complete", () => {
      this.deferredArtLoading = false;
      this.finishDeferredArtLoad();
      if (this.queuedVfxSpritesheets.size > 0 || this.queuedTaskSpritesheets.size > 0) {
        this.startQueuedDeferredArtLoad();
      }
    });
    this.scene.load.start();
  }

  private scheduleDeferredArtRetry() {
    if (this.deferredArtRetryScheduled) return;
    this.deferredArtRetryScheduled = true;
    this.scene.time.delayedCall(140, () => {
      this.deferredArtRetryScheduled = false;
      this.startQueuedDeferredArtLoad();
    });
  }

  private finishDeferredArtLoad() {
    for (const [key, vfx] of [...this.queuedVfxSpritesheets]) {
      if (!this.scene.textures.exists(key)) continue;
      this.createVfxAnimation(vfx);
      this.ensureVfxPool(vfx);
      this.queuedVfxSpritesheets.delete(key);
    }
    for (const [key, sheet] of [...this.queuedTaskSpritesheets]) {
      if (!this.scene.textures.exists(key)) continue;
      this.createTaskSpritesheetAnimation(sheet);
      this.queuedTaskSpritesheets.delete(key);
    }
  }

  private createVfxAnimation(vfx: VfxSpritesheetConfig) {
    if (this.scene.anims.exists(vfx.animationKey) || !this.scene.textures.exists(vfx.spritesheetKey)) return;
    this.scene.anims.create({
      key: vfx.animationKey,
      frames: this.scene.anims.generateFrameNumbers(vfx.spritesheetKey, {
        start: 0,
        end: vfx.frameCount - 1,
      }),
      frameRate: vfx.frameRate,
      repeat: 0,
    });
    recordCreatedVfxSpritesheetAnimations(1);
  }

  private createTaskSpritesheetAnimation(sheet: TaskSpritesheetConfig) {
    if (this.scene.anims.exists(sheet.animationKey) || !this.scene.textures.exists(sheet.key)) return;
    this.scene.anims.create({
      key: sheet.animationKey,
      frames: this.scene.anims.generateFrameNumbers(sheet.key, {
        start: 0,
        end: sheet.frameCount - 1,
      }),
      frameRate: sheet.frameRate,
      repeat: sheet.repeat,
    });
    if (sheet.url.startsWith("/assets/vfx/")) {
      recordCreatedVfxTaskSpritesheetAnimations(1);
    }
  }

  private ensureVfxPool(vfx: VfxSpritesheetConfig): boolean {
    if (this.vfxSpritePools.has(vfx.id)) return true;
    if (!this.scene.textures.exists(vfx.spritesheetKey) || !this.scene.anims.exists(vfx.animationKey)) return false;
    this.vfxSpritePools.set(
      vfx.id,
      new GameObjectPool(
        this.scene,
        () =>
          this.scene.add
            .sprite(0, 0, vfx.spritesheetKey, 0)
            .setOrigin(0.5)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(vfx.depth),
        vfx.id === XianqiSlashVfx.id ? 8 : 4,
      ),
    );
    return true;
  }

  showSlash(x: number, y: number, angle: number, scale = 1, inkColor = 0x11100e) {
    if (this.showSpriteVfx(XianqiSlashVfx, x, y, angle, scale)) {
      return;
    }

    const slash = this.inkSlashPool.acquire(x + Math.cos(angle) * 48, y + Math.sin(angle) * 48);
    slash.setRotation(angle).setScale(scale).setAlpha(0.82).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.scene.tweens.add({
      targets: slash,
      alpha: 0,
      scaleX: scale * 1.25,
      duration: 190,
      onComplete: () => this.inkSlashPool.release(slash),
    });
    // 刀刃拖尾光弧
    this.addBladeTrail(x, y, angle, scale, inkColor);
  }

  showSkillEffect(skillId: SkillId, x: number, y: number, angle = 0, scale = 1): boolean {
    const vfx = SkillVfxConfigs[skillId];
    if (!vfx) return false;
    return this.showSpriteVfx(vfx, x, y, angle, scale);
  }

  showSkillOrSlash(skillId: SkillId, x: number, y: number, angle: number, scale = 1, inkColor = 0x11100e): boolean {
    if (this.showSkillEffect(skillId, x, y, angle, scale)) return true;
    this.showSlash(x, y, angle, scale, inkColor);
    return false;
  }

  showWeaponAttackEffect(
    weapon: WeaponKind,
    x: number,
    y: number,
    angle: number,
    scale = 1,
    inkColor = 0x11100e,
    attackKind: "light" | "heavy" = "light",
  ): boolean {
    const cue = getWeaponAttackReadabilityCue(weapon, attackKind);
    const effectiveScale = scale * cue.scaleMultiplier;
    if (this.showSpriteVfx(WeaponAttackVfxConfigs[weapon], x, y, angle, effectiveScale)) {
      this.showWeaponAttackPrimitiveCue(x, y, angle, effectiveScale, cue);
      return true;
    }
    this.showWeaponAttackFallback(weapon, x, y, angle, effectiveScale, inkColor, cue);
    return false;
  }

  showEnemyAttackEffect(kind: EnemyKind, x: number, y: number, angle: number, scale = 1): boolean {
    const vfxId = EnemyAttackVfxByKind[kind];
    const vfx = EnemyAttackVfxConfigs[vfxId];
    if (!vfx) return false;
    return this.showSpriteVfx(vfx, x, y, angle, scale);
  }

  showEnemyStrikeCue(enemy: Enemy, scale = 1, telegraphCue?: EnemyTelegraphCue) {
    const cfg = EnemyConfigs[enemy.kind];
    const cue =
      telegraphCue ??
      createEnemyTelegraphCue({
        attackRange: cfg.attackRange,
        attackDamage: cfg.attackDamage,
        attackArc: cfg.attackArc,
        windupMs: cfg.windupMs,
        poise: enemy.maxPoise,
        isBoss: enemy.isBoss,
      });
    const range = Math.max(42, cfg.attackRange * scale * cue.rangeMultiplier);
    const isLane = cue.shape === "lane";
    const color = cue.color;
    const graphics = this.scene.add.graphics().setDepth(38).setBlendMode(Phaser.BlendModes.ADD);

    if (isLane) {
      this.drawAttackLane(
        graphics,
        enemy.body.x,
        enemy.body.y,
        enemy.facing,
        range,
        cue.laneWidth,
        color,
        cue.lineAlpha,
      );
    } else if (cue.shape === "area") {
      graphics.fillStyle(color, cue.fillAlpha * 1.18);
      graphics.fillCircle(enemy.body.x, enemy.body.y, range);
      graphics.lineStyle(enemy.isBoss ? 6 : 4, color, cue.lineAlpha);
      graphics.strokeCircle(enemy.body.x, enemy.body.y, range);
    } else {
      this.drawAttackFan(
        graphics,
        enemy.body.x,
        enemy.body.y,
        enemy.facing,
        range,
        cfg.attackArc,
        color,
        cue.lineAlpha * 0.58,
      );
    }

    const core = this.scene.add
      .circle(enemy.body.x, enemy.body.y, enemy.isBoss ? 18 : 11, color, 0.22 + cue.dangerRank * 0.06)
      .setStrokeStyle(enemy.isBoss ? 4 : 3, color, cue.lineAlpha)
      .setDepth(39)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.scene.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: enemy.isBoss ? 280 : 210,
      onComplete: () => graphics.destroy(),
    });
    this.scene.tweens.add({
      targets: core,
      radius: (enemy.isBoss ? 58 : 34) * cue.strikeScale,
      alpha: 0,
      duration: enemy.isBoss ? 280 : 210,
      onComplete: () => core.destroy(),
    });
  }

  private showWeaponAttackFallback(
    weapon: WeaponKind,
    x: number,
    y: number,
    angle: number,
    scale: number,
    inkColor: number,
    cue: WeaponAttackReadabilityCue,
  ) {
    switch (cue.primitive) {
      case "thrust":
      case "shot":
        this.showWeaponLanePrimitive(
          x,
          y,
          angle,
          cue.primitive === "shot" ? 104 : 82,
          cue.color,
          cue.accentAlpha,
          scale,
        );
        this.addBladeTrail(x, y, angle, scale * 0.72, inkColor);
        break;
      case "pulse":
        this.showWeaponPulsePrimitive(x, y, cue.color, cue.secondaryColor, cue.accentAlpha, scale);
        break;
      case "thread":
        this.showWeaponThreadPrimitive(x, y, angle, cue.color, cue.secondaryColor, cue.accentAlpha, scale);
        break;
      case "cleave":
        this.showSlash(x, y, angle, scale * 1.06, inkColor);
        this.showWeaponCleaveAccent(x, y, angle, cue.color, cue.accentAlpha, scale);
        break;
      case "slash":
      default:
        this.showSlash(x, y, angle, scale, inkColor);
        this.showWeaponAttackPrimitiveCue(x, y, angle, scale, cue);
        break;
    }

    if (weapon === "crossbow") {
      const bolt = this.scene.add
        .rectangle(x + Math.cos(angle) * 70, y + Math.sin(angle) * 70, 42 * scale, 3 * scale, cue.color, 0.62)
        .setRotation(angle)
        .setDepth(38)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({
        targets: bolt,
        x: bolt.x + Math.cos(angle) * 72,
        y: bolt.y + Math.sin(angle) * 72,
        alpha: 0,
        duration: 150,
        onComplete: () => bolt.destroy(),
      });
    }
  }

  private showWeaponAttackPrimitiveCue(
    x: number,
    y: number,
    angle: number,
    scale: number,
    cue: WeaponAttackReadabilityCue,
  ) {
    switch (cue.primitive) {
      case "cleave":
        this.showWeaponCleaveAccent(x, y, angle, cue.color, cue.accentAlpha, scale);
        break;
      case "thrust":
      case "shot":
        this.showWeaponLanePrimitive(
          x,
          y,
          angle,
          cue.primitive === "shot" ? 96 : 78,
          cue.color,
          cue.accentAlpha,
          scale,
        );
        break;
      case "pulse":
        this.showWeaponPulsePrimitive(x, y, cue.color, cue.secondaryColor, cue.accentAlpha, scale);
        break;
      case "thread":
        this.showWeaponThreadPrimitive(x, y, angle, cue.color, cue.secondaryColor, cue.accentAlpha, scale);
        break;
      case "slash":
        this.showWeaponCleaveAccent(x, y, angle, cue.color, cue.accentAlpha * 0.7, scale * 0.86);
        break;
    }
  }

  private showWeaponCleaveAccent(x: number, y: number, angle: number, color: number, alpha: number, scale: number) {
    const arc = this.scene.add
      .arc(x + Math.cos(angle) * 46, y + Math.sin(angle) * 46, 34 * scale, -68, 68, false, color, alpha)
      .setRotation(angle)
      .setStrokeStyle(3 * scale, color, alpha * 1.25)
      .setDepth(37)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: arc,
      alpha: 0,
      scaleX: 1.34,
      scaleY: 0.74,
      duration: 180,
      onComplete: () => arc.destroy(),
    });
  }

  private showWeaponLanePrimitive(
    x: number,
    y: number,
    angle: number,
    length: number,
    color: number,
    alpha: number,
    scale: number,
  ) {
    const graphics = this.scene.add.graphics().setDepth(37).setBlendMode(Phaser.BlendModes.ADD);
    graphics.lineStyle(Math.max(2, 3 * scale), color, alpha);
    graphics.lineBetween(
      x + Math.cos(angle) * 14,
      y + Math.sin(angle) * 14,
      x + Math.cos(angle) * length * scale,
      y + Math.sin(angle) * length * scale,
    );
    graphics.lineStyle(Math.max(1, 2 * scale), 0xf8efdc, alpha * 0.46);
    graphics.lineBetween(
      x + Math.cos(angle + 0.06) * 22,
      y + Math.sin(angle + 0.06) * 22,
      x + Math.cos(angle + 0.02) * length * scale,
      y + Math.sin(angle + 0.02) * length * scale,
    );
    this.scene.tweens.add({ targets: graphics, alpha: 0, duration: 170, onComplete: () => graphics.destroy() });
  }

  private showWeaponPulsePrimitive(
    x: number,
    y: number,
    color: number,
    secondaryColor: number,
    alpha: number,
    scale: number,
  ) {
    const ring = this.scene.add
      .circle(x, y, 28 * scale, color, alpha * 0.4)
      .setStrokeStyle(3 * scale, color, alpha)
      .setDepth(36)
      .setBlendMode(Phaser.BlendModes.ADD);
    const inner = this.scene.add
      .circle(x, y, 12 * scale, secondaryColor, alpha * 0.34)
      .setDepth(35)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ring,
      radius: 78 * scale,
      alpha: 0,
      duration: 230,
      onComplete: () => ring.destroy(),
    });
    this.scene.tweens.add({
      targets: inner,
      alpha: 0,
      scaleX: 1.8,
      scaleY: 1.8,
      duration: 180,
      onComplete: () => inner.destroy(),
    });
  }

  private showWeaponThreadPrimitive(
    x: number,
    y: number,
    angle: number,
    color: number,
    secondaryColor: number,
    alpha: number,
    scale: number,
  ) {
    const graphics = this.scene.add.graphics().setDepth(37).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = -1; i <= 1; i++) {
      const offset = i * 10 * scale;
      const sideX = Math.cos(angle + Math.PI / 2) * offset;
      const sideY = Math.sin(angle + Math.PI / 2) * offset;
      graphics.lineStyle(
        i === 0 ? 3 * scale : 2 * scale,
        i === 0 ? color : secondaryColor,
        i === 0 ? alpha : alpha * 0.7,
      );
      graphics.lineBetween(
        x + sideX + Math.cos(angle) * 18,
        y + sideY + Math.sin(angle) * 18,
        x + sideX + Math.cos(angle) * 92 * scale,
        y + sideY + Math.sin(angle) * 92 * scale,
      );
    }
    this.scene.tweens.add({ targets: graphics, alpha: 0, duration: 210, onComplete: () => graphics.destroy() });
  }

  private showSpriteVfx(vfx: VfxSpritesheetConfig, x: number, y: number, angle: number, scale: number): boolean {
    this.createVfxAnimation(vfx);
    this.ensureVfxPool(vfx);
    const pool = this.vfxSpritePools.get(vfx.id);
    if (!pool || !this.scene.textures.exists(vfx.spritesheetKey) || !this.scene.anims.exists(vfx.animationKey)) {
      this.queueVfxSpritesheet(vfx);
      this.startQueuedDeferredArtLoad();
      return false;
    }

    const sprite = pool.acquire(x + Math.cos(angle) * vfx.offsetDistance, y + Math.sin(angle) * vfx.offsetDistance);
    sprite
      .setTexture(vfx.spritesheetKey)
      .setFrame(0)
      .setOrigin(vfx.originX, vfx.originY)
      .setRotation(vfx.rotates ? angle + vfx.rotationOffset : vfx.rotationOffset)
      .setScale(scale * vfx.playbackScale)
      .setAlpha(0.98)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(vfx.depth);
    sprite.play(vfx.animationKey);

    this.scene.time.delayedCall((vfx.frameCount / vfx.frameRate) * 1000 + 36, () => {
      sprite.stop();
      pool.release(sprite);
    });
    return true;
  }

  private addImmortalTrail(x: number, y: number, angle: number, scale: number) {
    const cx = x + Math.cos(angle) * 72;
    const cy = y + Math.sin(angle) * 72;
    const arc = this.scene.add.arc(cx, cy, 26 * scale, -58, 58, false, 0xdff8ff, 0.16);
    arc
      .setStrokeStyle(3 * scale, 0xffedb0, 0.48)
      .setRotation(angle)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(34);
    this.scene.tweens.add({
      targets: arc,
      alpha: 0,
      scaleX: 1.45,
      scaleY: 0.62,
      duration: 260,
      onComplete: () => arc.destroy(),
    });

    const core = this.scene.add.circle(cx, cy, 6 * scale, 0xfff2bf, 0.34);
    core.setBlendMode(Phaser.BlendModes.ADD).setDepth(36);
    this.scene.tweens.add({
      targets: core,
      radius: 24 * scale,
      alpha: 0,
      duration: 220,
      onComplete: () => core.destroy(),
    });

    for (let i = 0; i < 6; i++) {
      const sparkAngle = angle + Phaser.Math.FloatBetween(-0.7, 0.7);
      const spark = this.scene.add.circle(
        cx + Phaser.Math.Between(-12, 12),
        cy + Phaser.Math.Between(-10, 10),
        Phaser.Math.FloatBetween(1.4, 2.8) * scale,
        i % 2 === 0 ? 0xfff0b7 : 0xbdefff,
        0.82,
      );
      spark.setBlendMode(Phaser.BlendModes.ADD).setDepth(37);
      this.scene.tweens.add({
        targets: spark,
        x: spark.x + Math.cos(sparkAngle) * Phaser.Math.Between(30, 70) * scale,
        y: spark.y + Math.sin(sparkAngle) * Phaser.Math.Between(18, 48) * scale,
        alpha: 0,
        duration: Phaser.Math.Between(180, 300),
        onComplete: () => spark.destroy(),
      });
    }
  }

  /** 刀刃拖尾光弧 — 攻击时在刀刃位置绘制渐变弧线 */
  private addBladeTrail(x: number, y: number, angle: number, scale: number, inkColor: number) {
    const trail = this.scene.add.arc(
      x + Math.cos(angle) * 30,
      y + Math.sin(angle) * 30,
      28 * scale,
      -50,
      50,
      false,
      inkColor,
      0.35,
    );
    trail.setRotation(angle);
    this.scene.tweens.add({
      targets: trail,
      alpha: 0,
      scaleX: scale * 1.4,
      scaleY: scale * 0.6,
      duration: 200,
      onComplete: () => trail.destroy(),
    });
  }

  addInkBurst(x: number, y: number) {
    const ring = this.scene.add.circle(x, y, 20, 0x11100e, 0.2).setStrokeStyle(4, 0x11100e, 0.58);
    this.scene.tweens.add({ targets: ring, radius: 150, alpha: 0, duration: 360, onComplete: () => ring.destroy() });
    for (let i = 0; i < 16; i++) {
      this.scene.time.delayedCall(i * 8, () =>
        this.addInkDrop(x + Phaser.Math.Between(-120, 120), y + Phaser.Math.Between(-120, 120)),
      );
    }
  }

  addInkDrop(x: number, y: number) {
    const drop = this.inkDotPool.acquire(x, y);
    drop.setScale(Phaser.Math.FloatBetween(0.16, 0.34)).setAlpha(0.34);
    drop.setRotation(Phaser.Math.FloatBetween(0, Math.PI));
    audio.play("ink-drop", this.soundAt(x));
    this.scene.tweens.add({
      targets: drop,
      alpha: 0,
      duration: 900,
      delay: 120,
      onComplete: () => this.inkDotPool.release(drop),
    });
  }

  addAfterImage(x: number, y: number, angle: number) {
    const ghost = this.afterImagePool.acquire(x, y);
    ghost.setRotation(angle).setAlpha(0.25);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: 1.45,
      scaleY: 1.15,
      duration: 260,
      onComplete: () => this.afterImagePool.release(ghost),
    });
  }

  addGuardInk(x: number, y: number, facing: number) {
    if (this.scene.time.now % 8 > 1) return;
    const guard = this.guardInkPool.acquire(x, y);
    guard.setRotation(facing).setAlpha(0.08);
    this.scene.tweens.add({
      targets: guard,
      alpha: 0,
      duration: 120,
      onComplete: () => this.guardInkPool.release(guard),
    });
  }

  /** 弹反闪光特效 — 格挡弧闪光 + 墨迹爆发 */
  addParryFlash(x: number, y: number, facing: number) {
    // 格挡弧闪光
    const flash = this.scene.add.arc(x, y, 46, -72, 72, false, 0xf8efdc, 0.82);
    flash.setRotation(facing).setStrokeStyle(5, 0xf3dfab, 0.94).setDepth(82).setBlendMode(Phaser.BlendModes.ADD);
    const ring = this.scene.add
      .circle(x, y, 24, 0xf3dfab, 0.16)
      .setStrokeStyle(3, 0xf8efdc, 0.62)
      .setDepth(81)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scaleX: 1.72,
      scaleY: 1.72,
      duration: 230,
      onComplete: () => flash.destroy(),
    });
    this.scene.tweens.add({
      targets: ring,
      radius: 68,
      alpha: 0,
      duration: 260,
      onComplete: () => ring.destroy(),
    });
    // 墨迹爆发
    for (let i = 0; i < 12; i++) {
      const angle = facing + Phaser.Math.FloatBetween(-Math.PI / 2, Math.PI / 2);
      const dist = Phaser.Math.Between(22, 74);
      this.scene.time.delayedCall(i * 5, () => this.addInkDrop(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist));
    }
  }

  addGuardBlockFlash(x: number, y: number, facing: number, heavy = false) {
    const color = heavy ? 0xf3dfab : 0xd8bd83;
    const flash = this.scene.add
      .arc(x, y, heavy ? 42 : 36, -64, 64, false, color, heavy ? 0.58 : 0.42)
      .setRotation(facing)
      .setStrokeStyle(heavy ? 4 : 3, color, heavy ? 0.72 : 0.56)
      .setDepth(80)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scaleX: heavy ? 1.44 : 1.28,
      scaleY: heavy ? 1.44 : 1.28,
      duration: heavy ? 220 : 160,
      onComplete: () => flash.destroy(),
    });
  }

  /** 弹反窗口内格挡弧视觉提示 — 亮色格挡弧闪烁 */
  addParryGuardHint(x: number, y: number, facing: number) {
    if (this.scene.time.now % 6 > 1) return;
    const hint = this.guardInkPool.acquire(x, y);
    hint.setRotation(facing).setAlpha(0.25);
    this.scene.tweens.add({ targets: hint, alpha: 0, duration: 80, onComplete: () => this.guardInkPool.release(hint) });
  }

  addStaggerMark(enemy: Enemy) {
    const mark = this.scene.add
      .text(enemy.body.x, enemy.body.y - 42, "破", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "28px",
        color: "#8d1f1f",
      })
      .setOrigin(0.5);
    this.scene.tweens.add({ targets: mark, y: mark.y - 20, alpha: 0, duration: 700, onComplete: () => mark.destroy() });
  }

  addPoiseBreakBurst(x: number, y: number, boss = false) {
    const radius = boss ? 62 : 42;
    const color = boss ? 0xffb08a : 0xd44a2e;
    const ring = this.scene.add
      .circle(x, y, radius * 0.36, color, boss ? 0.16 : 0.12)
      .setStrokeStyle(boss ? 6 : 4, color, boss ? 0.76 : 0.62)
      .setDepth(83)
      .setBlendMode(Phaser.BlendModes.ADD);
    const cross = this.scene.add.graphics().setDepth(84).setBlendMode(Phaser.BlendModes.ADD);
    cross.lineStyle(boss ? 5 : 4, color, boss ? 0.72 : 0.58);
    cross.lineBetween(x - radius * 0.72, y, x + radius * 0.72, y);
    cross.lineBetween(x, y - radius * 0.58, x, y + radius * 0.58);
    this.scene.tweens.add({
      targets: ring,
      radius,
      alpha: 0,
      duration: boss ? 420 : 320,
      onComplete: () => ring.destroy(),
    });
    this.scene.tweens.add({
      targets: cross,
      alpha: 0,
      duration: boss ? 380 : 280,
      onComplete: () => cross.destroy(),
    });
    const shardCount = boss ? 14 : 9;
    for (let i = 0; i < shardCount; i++) {
      const angle = (Math.PI * 2 * i) / shardCount + Phaser.Math.FloatBetween(-0.18, 0.18);
      const shard = this.scene.add
        .rectangle(x, y, boss ? 18 : 13, boss ? 3 : 2, i % 2 === 0 ? 0xffdfae : 0x11100e, boss ? 0.72 : 0.58)
        .setRotation(angle)
        .setDepth(84)
        .setBlendMode(i % 2 === 0 ? Phaser.BlendModes.ADD : Phaser.BlendModes.MULTIPLY);
      this.scene.tweens.add({
        targets: shard,
        x: x + Math.cos(angle) * radius * Phaser.Math.FloatBetween(0.72, 1.12),
        y: y + Math.sin(angle) * radius * Phaser.Math.FloatBetween(0.72, 1.12),
        alpha: 0,
        scaleX: boss ? 1.35 : 1.15,
        duration: boss ? 460 : 340,
        onComplete: () => shard.destroy(),
      });
    }
  }

  addStaggerMarkPlayer(player: Player) {
    const mark = this.scene.add
      .text(player.body.x, player.body.y - 42, "破", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "32px",
        color: "#8d1f1f",
        stroke: "#e5dcc6",
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.scene.tweens.add({ targets: mark, y: mark.y - 30, alpha: 0, duration: 900, onComplete: () => mark.destroy() });
  }

  showCounterText(x: number, y: number, text: string) {
    const mark = this.scene.add
      .text(x, y - 48, text, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "22px",
        color: "#1f3d43",
        stroke: "#e9dfc9",
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.scene.tweens.add({ targets: mark, y: mark.y - 24, alpha: 0, duration: 720, onComplete: () => mark.destroy() });
  }

  showDamageText(
    x: number,
    y: number,
    damage: number,
    target: "enemy" | "player" = "enemy",
    intent: DamageTextIntent = target === "player" ? "player" : "normal",
  ) {
    if (!Number.isFinite(damage) || damage <= 0) return;

    const amount = formatDamageAmount(damage);
    const isPlayerDamage = target === "player";
    const style = getDamageTextStyle(intent, isPlayerDamage);
    const mark = this.scene.add
      .text(x + Phaser.Math.Between(-8, 8), y - style.offsetY, `-${amount}`, {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: `${style.fontSize}px`,
        color: style.color,
        stroke: style.stroke,
        strokeThickness: style.strokeThickness,
      })
      .setOrigin(0.5)
      .setDepth(style.depth)
      .setScale(style.scale);
    this.scene.tweens.add({
      targets: mark,
      y: mark.y - style.floatDistance,
      x: mark.x + Phaser.Math.Between(-10, 10),
      alpha: 0,
      scaleX: style.scale * 1.08,
      scaleY: style.scale * 1.08,
      duration: style.durationMs,
      onComplete: () => mark.destroy(),
    });
  }

  showHitSpark(x: number, y: number, angle: number, target: "enemy" | "player" = "enemy", scale = 1) {
    const isPlayer = target === "player";
    const color = isPlayer ? 0xff765f : 0xf8df8f;
    const stroke = isPlayer ? 0xb94a3d : 0xe5dcc6;
    const burst = this.scene.add.graphics().setDepth(82).setBlendMode(Phaser.BlendModes.ADD);
    const length = (isPlayer ? 44 : 34) * scale;
    burst.lineStyle(isPlayer ? 5 : 4, color, isPlayer ? 0.72 : 0.62);
    burst.lineBetween(
      x - Math.cos(angle) * length * 0.35,
      y - Math.sin(angle) * length * 0.35,
      x + Math.cos(angle) * length,
      y + Math.sin(angle) * length,
    );
    burst.lineStyle(isPlayer ? 3 : 2, stroke, isPlayer ? 0.52 : 0.44);
    burst.strokeCircle(x, y, (isPlayer ? 18 : 14) * scale);
    this.scene.tweens.add({
      targets: burst,
      alpha: 0,
      duration: isPlayer ? 220 : 180,
      onComplete: () => burst.destroy(),
    });
  }

  /** Hit Stop — 短暂时间减速增强打击感 */
  showEnemyWindupTelegraph(enemy: Enemy, durationMs: number, scale = 1, telegraphCue?: EnemyTelegraphCue) {
    const cfg = EnemyConfigs[enemy.kind];
    const cue =
      telegraphCue ??
      createEnemyTelegraphCue({
        attackRange: cfg.attackRange,
        attackDamage: cfg.attackDamage,
        attackArc: cfg.attackArc,
        windupMs: cfg.windupMs,
        poise: enemy.maxPoise,
        isBoss: enemy.isBoss,
      });
    const radius = (enemy.isBoss ? 92 : 42) * scale * (1 + (cue.dangerRank - 1) * 0.08);
    const range = Math.max(radius, cfg.attackRange * scale * cue.rangeMultiplier);
    const color = cue.color;
    const attackGraphics = this.scene.add.graphics().setDepth(29).setBlendMode(Phaser.BlendModes.ADD);

    if (cue.shape === "area") {
      attackGraphics.fillStyle(color, cue.fillAlpha);
      attackGraphics.fillCircle(enemy.body.x, enemy.body.y, range);
      attackGraphics.lineStyle(enemy.isBoss ? 4 : 3, color, cue.lineAlpha);
      attackGraphics.strokeCircle(enemy.body.x, enemy.body.y, range);
      attackGraphics.lineStyle(enemy.isBoss ? 2 : 1, color, cue.lineAlpha * 0.62);
      attackGraphics.strokeCircle(enemy.body.x, enemy.body.y, range * 0.66);
    } else if (cue.shape === "lane") {
      this.drawAttackLane(
        attackGraphics,
        enemy.body.x,
        enemy.body.y,
        enemy.facing,
        range,
        cue.laneWidth,
        color,
        cue.lineAlpha,
      );
    } else {
      this.drawAttackFan(
        attackGraphics,
        enemy.body.x,
        enemy.body.y,
        enemy.facing,
        range,
        cfg.attackArc,
        color,
        cue.lineAlpha * 0.72,
      );
    }
    const ring = this.scene.add
      .circle(enemy.body.x, enemy.body.y, radius, color, cue.fillAlpha)
      .setStrokeStyle(enemy.isBoss ? 4 : 2, color, cue.lineAlpha)
      .setDepth(28)
      .setBlendMode(Phaser.BlendModes.ADD);
    const innerRing = this.scene.add
      .circle(enemy.body.x, enemy.body.y, Math.max(12, radius * 0.48), color, 0)
      .setStrokeStyle(Math.max(1, enemy.isBoss ? 3 : 2), color, cue.lineAlpha * 0.72)
      .setDepth(29)
      .setBlendMode(Phaser.BlendModes.ADD);
    const mark = this.scene.add
      .text(enemy.body.x, enemy.body.y - (enemy.isBoss ? 104 : 56), cue.marker, {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: enemy.isBoss ? "30px" : cue.dangerRank >= 3 ? "24px" : "20px",
        color: cue.textColor,
        stroke: "#2a0e0a",
        strokeThickness: enemy.isBoss ? 5 : 4,
      })
      .setOrigin(0.5)
      .setDepth(84);
    const label =
      cue.dangerRank >= 2
        ? this.scene.add
            .text(enemy.body.x, enemy.body.y - (enemy.isBoss ? 132 : 76), cue.label, {
              fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
              fontSize: enemy.isBoss ? "15px" : "12px",
              color: cue.textColor,
              stroke: "#17110f",
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(84)
        : null;

    this.scene.tweens.add({
      targets: attackGraphics,
      alpha: 0,
      duration: Math.max(160, durationMs),
      onComplete: () => attackGraphics.destroy(),
    });
    this.scene.tweens.add({
      targets: ring,
      alpha: 0,
      scaleX: 1.18,
      scaleY: 1.18,
      duration: Math.max(160, durationMs),
      onComplete: () => ring.destroy(),
    });
    this.scene.tweens.add({
      targets: innerRing,
      alpha: 0,
      scaleX: 0.62,
      scaleY: 0.62,
      duration: Math.max(160, durationMs),
      onComplete: () => innerRing.destroy(),
    });
    this.scene.tweens.add({
      targets: mark,
      y: mark.y - 12,
      alpha: 0,
      duration: Math.max(180, Math.min(620, durationMs)),
      onComplete: () => mark.destroy(),
    });
    if (label) {
      this.scene.tweens.add({
        targets: label,
        y: label.y - 10,
        alpha: 0,
        duration: Math.max(220, Math.min(700, durationMs)),
        onComplete: () => label.destroy(),
      });
    }
  }

  showNearMissDodge(x: number, y: number, facing: number, cue: NearMissDodgeCue = createNearMissDodgeCue()) {
    const crescent = this.scene.add
      .arc(x, y, cue.radius * 0.52, -58, 58, false, cue.color, 0.22)
      .setRotation(facing + Math.PI * 0.5)
      .setStrokeStyle(4, cue.color, 0.62)
      .setDepth(82)
      .setBlendMode(Phaser.BlendModes.ADD);
    const ring = this.scene.add
      .circle(x, y, cue.radius * 0.24, cue.color, 0.08)
      .setStrokeStyle(2, cue.color, 0.46)
      .setDepth(81)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.showStatusText(x, y - 32, cue.label, "#8fc7d8");
    this.scene.tweens.add({
      targets: crescent,
      alpha: 0,
      scaleX: 1.52,
      scaleY: 1.2,
      duration: 260,
      onComplete: () => crescent.destroy(),
    });
    this.scene.tweens.add({
      targets: ring,
      radius: cue.radius,
      alpha: 0,
      duration: 240,
      onComplete: () => ring.destroy(),
    });
  }

  showBossPhasePulse(enemy: Enemy) {
    const pulse = this.scene.add
      .circle(enemy.body.x, enemy.body.y, 96, 0x8b1a1a, 0.1)
      .setStrokeStyle(5, 0xf0a66a, 0.42)
      .setDepth(27);
    this.scene.tweens.add({
      targets: pulse,
      alpha: 0,
      scaleX: 1.8,
      scaleY: 1.8,
      duration: 640,
      onComplete: () => pulse.destroy(),
    });
  }

  showStatusText(x: number, y: number, text: string, color = "#f3dfab") {
    const mark = this.scene.add
      .text(x, y - 40, text, {
        fontFamily: "Consolas, Microsoft YaHei, PingFang SC, monospace",
        fontSize: text.length > 10 ? "16px" : "20px",
        color,
        stroke: "#17110f",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(86);
    this.scene.tweens.add({
      targets: mark,
      y: mark.y - 26,
      alpha: 0,
      duration: 820,
      onComplete: () => mark.destroy(),
    });
  }

  showUltimateEffect(ultimateId: string, x: number, y: number, facing: number, label: string) {
    this.showFullScreenInkTitle(label, "#f3dfab", "#f8efdc");
    switch (ultimateId) {
      case "tenThousandSwords":
        this.showSwordUltimate(x, y, facing);
        break;
      case "vajraShatter":
      case "diamondShatter":
        this.showDiamondShatterUltimate(x, y);
        break;
      case "dragonSevenStars":
      case "dragonPierce":
        this.showDragonPierceUltimate(x, y, facing);
        break;
      case "skyNet":
      case "skyNetTrap":
        this.showSkyNetTrapUltimate(x, y);
        break;
      case "tenThousandVenoms":
      case "venomBurst":
        this.showVenomBurstUltimate(x, y);
        break;
      case "universalCompassion":
      case "mercifulLight":
        this.showMercifulLightUltimate(x, y);
        break;
    }
  }

  showNightlordPhaseEffect(nightlordId: NightlordId, phase: number, title: string, subtitle: string) {
    const color = this.getNightlordColor(nightlordId);
    this.showFullScreenInkTitle(title, color, "#f8efdc", subtitle);
    const cam = this.scene.cameras.main;
    const centerX = cam.width / 2;
    const centerY = cam.height / 2;
    const overlayColor = Phaser.Display.Color.HexStringToColor(color).color;

    if (nightlordId === "inkBlade") {
      const vignette = this.scene.add
        .image(centerX, centerY, TaskImages.ClutchVignette.key)
        .setScrollFactor(0)
        .setDisplaySize(cam.width, cam.height)
        .setTint(0x141017)
        .setAlpha(0)
        .setDepth(198)
        .setBlendMode(Phaser.BlendModes.MULTIPLY);
      this.scene.tweens.add({
        targets: vignette,
        alpha: 0.5,
        duration: 260,
        yoyo: true,
        hold: 900,
        onComplete: () => vignette.destroy(),
      });
      return;
    }

    if (nightlordId === "bloodMoonGeneral") {
      const wash = this.scene.add
        .rectangle(0, 0, cam.width, cam.height, overlayColor, 0)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(198)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({
        targets: wash,
        alpha: phase >= 4 ? 0.24 : 0.16,
        duration: 240,
        yoyo: true,
        hold: 900,
        onComplete: () => wash.destroy(),
      });
      return;
    }

    if (nightlordId === "emptyTempleAbbot" && this.scene.textures.exists(TaskImages.EmptyTempleBell.key)) {
      const positions = [
        [58, 58],
        [cam.width - 58, 58],
        [58, cam.height - 58],
        [cam.width - 58, cam.height - 58],
      ];
      for (const [px, py] of positions) {
        const bell = this.scene.add
          .image(px, py, TaskImages.EmptyTempleBell.key)
          .setScrollFactor(0)
          .setScale(1.15)
          .setTint(0xd8bd83)
          .setAlpha(0)
          .setDepth(198)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.scene.tweens.add({
          targets: bell,
          alpha: phase >= 4 ? 0.52 : 0.34,
          scaleX: 1.35,
          scaleY: 1.35,
          duration: 280,
          yoyo: true,
          hold: 980,
          onComplete: () => bell.destroy(),
        });
      }
    }
  }

  attachBloodGuardVisual(enemy: Enemy) {
    if (!this.scene.textures.exists(TaskImages.BloodGuardRing.key)) return;
    const body = enemy.body as unknown as Phaser.GameObjects.Container & Record<string, unknown>;
    if (body.bloodGuardRing) return;
    const ring = this.scene.add
      .image(0, 16, TaskImages.BloodGuardRing.key)
      .setOrigin(0.5)
      .setScale(enemy.isBoss ? 1.25 : 0.9)
      .setAlpha(0.72)
      .setBlendMode(Phaser.BlendModes.ADD);
    body.add(ring);
    body.sendToBack(ring);
    body.bloodGuardRing = ring;
  }

  showBloodShieldFlicker(enemy: Enemy) {
    const shield = this.scene.add
      .circle(enemy.body.x, enemy.body.y, enemy.isBoss ? 54 : 34, 0xb94a3d, 0.08)
      .setStrokeStyle(enemy.isBoss ? 5 : 3, 0xff9d8d, 0.62)
      .setDepth(44)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: shield,
      alpha: 0,
      scaleX: 1.25,
      scaleY: 1.25,
      duration: 260,
      onComplete: () => shield.destroy(),
    });
  }

  showSealBreakEffect(x: number, y: number) {
    if (!this.scene.textures.exists(TaskSpritesheets.SkillSealBell.key)) {
      this.queueTaskSpritesheet(TaskSpritesheets.SkillSealBell);
      this.startQueuedDeferredArtLoad();
      return;
    }
    const bell = this.scene.add
      .sprite(x, y, TaskSpritesheets.SkillSealBell.key, 0)
      .setScale(1.15)
      .setTint(0xf3dfab)
      .setDepth(225)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    if (this.scene.anims.exists(TaskSpritesheets.SkillSealBell.animationKey)) {
      bell.play(TaskSpritesheets.SkillSealBell.animationKey);
    }
    this.scene.tweens.add({
      targets: bell,
      y: y - 18,
      alpha: 0,
      duration: 420,
      delay: 120,
      onComplete: () => bell.destroy(),
    });
  }

  emitParticles(preset: ParticlePresetId | ParticlePreset, x: number, y: number, count: number, direction = 0) {
    const config = typeof preset === "string" ? ParticlePresets[preset] : preset;
    const blendMode =
      config.blendMode === "add"
        ? Phaser.BlendModes.ADD
        : config.blendMode === "multiply"
          ? Phaser.BlendModes.MULTIPLY
          : Phaser.BlendModes.NORMAL;
    for (let i = 0; i < count; i++) {
      const angle = direction + Phaser.Math.FloatBetween(-config.spreadRadians / 2, config.spreadRadians / 2);
      const speed = Phaser.Math.FloatBetween(config.speed.min, config.speed.max);
      const life = Phaser.Math.Between(config.lifeMs.min, config.lifeMs.max);
      const particle = this.scene.add
        .image(x, y, "ink-dot")
        .setTint(Phaser.Utils.Array.GetRandom(config.colors))
        .setScale(Phaser.Math.FloatBetween(config.scale.from, config.scale.from * 1.35))
        .setAlpha(config.alpha.from)
        .setDepth(42)
        .setBlendMode(blendMode);
      this.scene.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * speed,
        y: y + Math.sin(angle) * speed,
        alpha: config.alpha.to,
        scaleX: Phaser.Math.FloatBetween(config.scale.to * 0.7, config.scale.to * 1.2),
        scaleY: Phaser.Math.FloatBetween(config.scale.to * 0.7, config.scale.to * 1.2),
        duration: life,
        onComplete: () => particle.destroy(),
      });
    }
  }

  hitStop(durationMs: number = 80, timeScale: number = 0.15) {
    const nextTimeScale = normalizeHitStopTimeScale(timeScale);
    this.scene.time.timeScale = nextTimeScale;
    if (this.hitStopTimer !== null) {
      this.hitStopTimer.remove(false);
    }
    this.hitStopTimer = this.scene.time.delayedCall(durationMs, () => {
      this.scene.time.timeScale = 1;
      this.hitStopTimer = null;
    });
    this.hitStopTimer.timeScale = getHitStopRestoreTimerScale(nextTimeScale);
  }

  /** 低血量边缘渐晕 */
  addLowHealthVignette(intensity: number) {
    // intensity: 0~1, 0=无, 1=最深红
    if (intensity <= 0) return;
    const cam = this.scene.cameras.main;
    const alpha = Math.min(intensity * 0.35, 0.35);
    cam.setPostPipeline?.(""); // Phaser 3 不支持后处理，用 tint 近似
    // 用 camera tint 近似红色渐晕
    const r = Math.round(255 * alpha);
    cam.setBackgroundColor(`rgba(${r}, 0, 0, ${alpha * 0.5})`);
  }

  clearLowHealthVignette() {
    this.scene.cameras.main.setBackgroundColor();
  }

  private showFullScreenInkTitle(title: string, color: string, highlight: string, subtitle = "") {
    const cam = this.scene.cameras.main;
    const width = cam.width;
    const height = cam.height;
    const fontSize = `${Math.max(34, Math.min(54, Math.floor(width / 10.8)))}px`;
    const overlay = this.scene.add
      .rectangle(0, 0, width, height, 0x070604, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(199);
    const titleText = this.scene.add
      .text(width / 2, height * 0.42, title, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize,
        color,
        align: "center",
        stroke: "#17110f",
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setScrollFactor(0)
      .setDepth(201);
    const glow = this.scene.add
      .text(width / 2, height * 0.42, title, {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize,
        color: highlight,
        align: "center",
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setScale(1.035)
      .setScrollFactor(0)
      .setDepth(200)
      .setBlendMode(Phaser.BlendModes.ADD);
    const subtitleText = this.scene.add
      .text(width / 2, height * 0.42 + 58, subtitle, {
        fontFamily: "Microsoft YaHei, PingFang SC, sans-serif",
        fontSize: "15px",
        color: "#f2e8d2",
        align: "center",
        stroke: "#17110f",
        strokeThickness: 5,
        wordWrap: { width: Math.min(640, Math.max(360, width - 120)) },
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setScrollFactor(0)
      .setDepth(201);

    this.scene.tweens.add({
      targets: overlay,
      alpha: 0.42,
      duration: 200,
      yoyo: true,
      hold: 1000,
      onComplete: () => overlay.destroy(),
    });
    this.scene.tweens.add({
      targets: [titleText, glow, subtitleText],
      alpha: 1,
      duration: 200,
      hold: 1000,
      yoyo: true,
      onComplete: () => {
        titleText.destroy();
        glow.destroy();
        subtitleText.destroy();
      },
    });
  }

  private getNightlordColor(nightlordId: NightlordId): string {
    switch (nightlordId) {
      case "inkBlade":
        return "#6f5fd6";
      case "bloodMoonGeneral":
        return "#b94a3d";
      case "emptyTempleAbbot":
        return "#d8bd83";
    }
  }

  private showSwordUltimate(x: number, y: number, facing: number) {
    for (let i = 0; i < 11; i++) {
      const angle = facing + (i - 5) * 0.18;
      this.scene.time.delayedCall(i * 36, () => {
        if (this.scene.textures.exists(TaskImages.UltimateSwordQi.key)) {
          const sword = this.scene.add
            .image(x, y, TaskImages.UltimateSwordQi.key)
            .setOrigin(0.5, 0.88)
            .setRotation(angle + Math.PI / 2)
            .setTint(0xf3eee2)
            .setAlpha(0.76)
            .setDepth(43)
            .setBlendMode(Phaser.BlendModes.ADD);
          this.scene.tweens.add({
            targets: sword,
            x: x + Math.cos(angle) * 420,
            y: y + Math.sin(angle) * 420,
            alpha: 0,
            scaleY: 1.3,
            duration: 520,
            onComplete: () => sword.destroy(),
          });
        } else {
          this.showSlash(x, y, angle, 1.35, 0xf3eee2);
        }
        this.emitParticles("swordQi", x, y, 5, angle);
      });
    }
  }

  private showDiamondShatterUltimate(x: number, y: number) {
    if (this.scene.textures.exists(TaskImages.UltimateGroundCrack.key)) {
      const crack = this.scene.add
        .image(x, y + 12, TaskImages.UltimateGroundCrack.key)
        .setOrigin(0.5)
        .setAlpha(0.82)
        .setDepth(7)
        .setBlendMode(Phaser.BlendModes.MULTIPLY);
      this.scene.tweens.add({
        targets: crack,
        alpha: 0,
        duration: 1200,
        delay: 900,
        onComplete: () => crack.destroy(),
      });
    }
    this.showExpandingImageRing(x, y, TaskImages.UltimateShockwaveRing.key, 0xf3dfab, 0.62, 2.9, 720);
    this.emitParticles("spark", x, y, 28);
  }

  private showDragonPierceUltimate(x: number, y: number, facing: number) {
    if (this.scene.textures.exists(TaskImages.UltimateDragonPierceLine.key)) {
      const line = this.scene.add
        .image(x, y, TaskImages.UltimateDragonPierceLine.key)
        .setOrigin(0.04, 0.5)
        .setRotation(facing)
        .setTint(0xf3eee2)
        .setAlpha(0.86)
        .setDepth(42)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({ targets: line, alpha: 0, scaleY: 1.5, duration: 520, onComplete: () => line.destroy() });
    }
    for (let i = 0; i < 7; i++) {
      this.scene.time.delayedCall(120 + i * 44, () => {
        const distance = 92 + i * 58;
        const sx = x + Math.cos(facing) * distance;
        const sy = y + Math.sin(facing) * distance;
        if (this.scene.textures.exists(TaskImages.UltimateStarSpark.key)) {
          const star = this.scene.add
            .image(sx, sy, TaskImages.UltimateStarSpark.key)
            .setScale(0.75 + i * 0.04)
            .setRotation(Phaser.Math.FloatBetween(0, Math.PI))
            .setTint(0xf3dfab)
            .setDepth(44)
            .setBlendMode(Phaser.BlendModes.ADD);
          this.scene.tweens.add({
            targets: star,
            alpha: 0,
            scaleX: 1.6,
            scaleY: 1.6,
            duration: 360,
            onComplete: () => star.destroy(),
          });
        }
        this.emitParticles("swordQi", sx, sy, 4, facing);
      });
    }
  }

  private showSkyNetTrapUltimate(x: number, y: number) {
    if (this.scene.textures.exists(TaskImages.UltimateWebOverlay.key)) {
      const web = this.scene.add
        .image(x, y, TaskImages.UltimateWebOverlay.key)
        .setOrigin(0.5)
        .setAlpha(0.44)
        .setDepth(9)
        .setBlendMode(Phaser.BlendModes.MULTIPLY);
      this.scene.tweens.add({
        targets: web,
        alpha: 0,
        scaleX: 1.25,
        scaleY: 1.25,
        duration: 1600,
        delay: 900,
        onComplete: () => web.destroy(),
      });
    }
    const cam = this.scene.cameras.main;
    if (this.scene.textures.exists(TaskImages.UltimateHiddenWeapon.key)) {
      for (let i = 0; i < 18; i++) {
        const wx = cam.worldView.x + Phaser.Math.Between(40, Math.max(80, Math.floor(cam.worldView.width - 40)));
        const startY = cam.worldView.y - Phaser.Math.Between(40, 180);
        const dagger = this.scene.add
          .image(wx, startY, TaskImages.UltimateHiddenWeapon.key)
          .setRotation(Phaser.Math.DegToRad(165 + Phaser.Math.Between(-12, 12)))
          .setTint(0xd8bd83)
          .setAlpha(0.78)
          .setDepth(43)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.scene.tweens.add({
          targets: dagger,
          y: startY + cam.height + Phaser.Math.Between(80, 180),
          alpha: 0,
          duration: Phaser.Math.Between(680, 980),
          delay: i * 24,
          onComplete: () => dagger.destroy(),
        });
      }
    } else {
      this.emitParticles("spark", x, y, 18);
    }
  }

  private showVenomBurstUltimate(x: number, y: number) {
    this.showExpandingImageRing(x, y, TaskImages.UltimateVenomBurstRing.key, 0x71b36b, 0.58, 3.2, 760);
    if (this.scene.textures.exists(TaskImages.UltimateGuParticle.key)) {
      for (let i = 0; i < 22; i++) {
        const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const radius = Phaser.Math.Between(18, 92);
        const gu = this.scene.add
          .image(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, TaskImages.UltimateGuParticle.key)
          .setRotation(angle)
          .setTint(i % 2 === 0 ? 0x7f4fa8 : 0x71b36b)
          .setAlpha(0.76)
          .setDepth(44)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.scene.tweens.add({
          targets: gu,
          x: gu.x + Math.cos(angle) * Phaser.Math.Between(40, 130),
          y: gu.y + Math.sin(angle) * Phaser.Math.Between(40, 130),
          alpha: 0,
          duration: Phaser.Math.Between(520, 900),
          onComplete: () => gu.destroy(),
        });
      }
    }
    this.emitParticles("poisonMist", x, y, 30);
  }

  private showMercifulLightUltimate(x: number, y: number) {
    if (this.scene.textures.exists(TaskImages.UltimateMercifulLightColumn.key)) {
      const column = this.scene.add
        .image(x, y - 92, TaskImages.UltimateMercifulLightColumn.key)
        .setOrigin(0.5)
        .setTint(0xf3dfab)
        .setAlpha(0)
        .setDepth(43)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({
        targets: column,
        alpha: 0.82,
        scaleX: 1.4,
        duration: 220,
        yoyo: true,
        hold: 760,
        onComplete: () => column.destroy(),
      });
    }
    if (this.scene.textures.exists(TaskImages.UltimateHealParticle.key)) {
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2;
        const particle = this.scene.add
          .image(x + Math.cos(angle) * 46, y + Math.sin(angle) * 34, TaskImages.UltimateHealParticle.key)
          .setTint(i % 2 === 0 ? 0xf3dfab : 0xa8d8bd)
          .setAlpha(0.82)
          .setDepth(44)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.scene.tweens.add({
          targets: particle,
          angle: 180,
          x: x + Math.cos(angle) * 120,
          y: y + Math.sin(angle) * 90,
          alpha: 0,
          duration: 900,
          delay: i * 18,
          onComplete: () => particle.destroy(),
        });
      }
    }
    this.emitParticles("healing", x, y, 24);
  }

  private showExpandingImageRing(
    x: number,
    y: number,
    key: string,
    tint: number,
    alpha: number,
    targetScale: number,
    duration: number,
  ) {
    if (this.scene.textures.exists(key)) {
      const ring = this.scene.add
        .image(x, y, key)
        .setOrigin(0.5)
        .setTint(tint)
        .setAlpha(alpha)
        .setDepth(42)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({
        targets: ring,
        alpha: 0,
        scaleX: targetScale,
        scaleY: targetScale,
        duration,
        onComplete: () => ring.destroy(),
      });
      return;
    }

    const ring = this.scene.add
      .circle(x, y, 34, tint, alpha * 0.18)
      .setStrokeStyle(5, tint, alpha)
      .setDepth(42)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ring,
      alpha: 0,
      scaleX: targetScale,
      scaleY: targetScale,
      duration,
      onComplete: () => ring.destroy(),
    });
  }

  destroy() {
    if (this.hitStopTimer !== null) {
      this.hitStopTimer.remove(false);
      this.hitStopTimer = null;
    }
    this.scene.time.timeScale = 1;
    this.inkDotPool.destroy();
    this.inkSlashPool.destroy();
    for (const pool of this.vfxSpritePools.values()) {
      pool.destroy();
    }
    this.vfxSpritePools.clear();
    this.afterImagePool.destroy();
    this.guardInkPool.destroy();
  }

  private soundAt(x: number, volume = 1): AudioPlayOptions {
    const camera = this.scene.cameras.main;
    const viewWidth = camera.width;
    return {
      x,
      listenerX: camera.scrollX + viewWidth / 2,
      maxPanDistance: Math.max(240, viewWidth * 0.45),
      volume,
    };
  }

  private drawAttackLane(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    angle: number,
    range: number,
    width: number,
    color: number,
    alpha = 0.5,
  ) {
    const tipX = x + Math.cos(angle) * range;
    const tipY = y + Math.sin(angle) * range;
    const sideX = Math.cos(angle + Math.PI / 2) * width;
    const sideY = Math.sin(angle + Math.PI / 2) * width;

    graphics.lineStyle(Math.max(5, width * 0.55), color, alpha * 0.28);
    graphics.lineBetween(x, y, tipX, tipY);
    graphics.lineStyle(3, color, alpha);
    graphics.lineBetween(x + sideX, y + sideY, tipX + sideX * 0.42, tipY + sideY * 0.42);
    graphics.lineBetween(x - sideX, y - sideY, tipX - sideX * 0.42, tipY - sideY * 0.42);
    graphics.strokeCircle(tipX, tipY, width * 0.72);
    graphics.fillStyle(color, alpha * 0.22);
    graphics.fillCircle(tipX, tipY, width * 0.38);
  }

  private drawAttackFan(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    angle: number,
    range: number,
    arcDegrees: number,
    color: number,
    alpha = 0.28,
  ) {
    const halfArc = Phaser.Math.DegToRad(Math.max(16, Math.min(180, arcDegrees)) / 2);
    const segments = 8;
    const centerLength = range * 0.92;
    graphics.lineStyle(2, color, alpha);
    for (let i = 0; i <= segments; i++) {
      const segmentAngle = angle - halfArc + (halfArc * 2 * i) / segments;
      graphics.lineBetween(x, y, x + Math.cos(segmentAngle) * range, y + Math.sin(segmentAngle) * range);
    }
    graphics.lineStyle(4, color, alpha * 1.5);
    let lastX = x + Math.cos(angle - halfArc) * range;
    let lastY = y + Math.sin(angle - halfArc) * range;
    for (let i = 1; i <= segments; i++) {
      const segmentAngle = angle - halfArc + (halfArc * 2 * i) / segments;
      const nextX = x + Math.cos(segmentAngle) * range;
      const nextY = y + Math.sin(segmentAngle) * range;
      graphics.lineBetween(lastX, lastY, nextX, nextY);
      lastX = nextX;
      lastY = nextY;
    }
    graphics.lineStyle(5, color, alpha * 1.35);
    graphics.lineBetween(x, y, x + Math.cos(angle) * centerLength, y + Math.sin(angle) * centerLength);
  }

  showAttackArc(x: number, y: number, facing: number, range: number, arc: number, color: number, alpha: number) {
    if (this.scene.textures.exists(TaskSpritesheets.AttackArcSlash.key)) {
      this.createTaskSpritesheetAnimation(TaskSpritesheets.AttackArcSlash);
      const slash = this.scene.add
        .sprite(x, y, TaskSpritesheets.AttackArcSlash.key, 0)
        .setOrigin(0.5)
        .setRotation(facing)
        .setScale(Math.max(0.35, range / 64))
        .setTint(color)
        .setAlpha(Math.min(1, alpha * 1.45))
        .setDepth(8)
        .setBlendMode(Phaser.BlendModes.ADD);
      if (this.scene.anims.exists(TaskSpritesheets.AttackArcSlash.animationKey)) {
        slash.play(TaskSpritesheets.AttackArcSlash.animationKey);
      }
      this.scene.tweens.add({
        targets: slash,
        alpha: 0,
        scaleX: slash.scaleX * 1.08,
        scaleY: slash.scaleY * 1.08,
        duration: 190,
        delay: 80,
        onComplete: () => slash.destroy(),
      });
      this.emitParticles(color === 0xe8874b ? "spark" : "swordQi", x, y, arc >= 120 ? 10 : 6, facing);
      return;
    }
    this.queueTaskSpritesheet(TaskSpritesheets.AttackArcSlash);
    this.startQueuedDeferredArtLoad();

    const graphics = this.scene.add.graphics();
    graphics.setDepth(8);
    const halfArc = ((arc / 2) * Math.PI) / 180;
    const segments = Math.max(8, Math.floor(arc / 10));
    graphics.lineStyle(3, color, alpha * 1.4);
    let lastX = x + Math.cos(facing - halfArc) * range;
    let lastY = y + Math.sin(facing - halfArc) * range;
    for (let i = 1; i <= segments; i++) {
      const segAngle = facing - halfArc + (halfArc * 2 * i) / segments;
      const nextX = x + Math.cos(segAngle) * range;
      const nextY = y + Math.sin(segAngle) * range;
      graphics.lineBetween(lastX, lastY, nextX, nextY);
      lastX = nextX;
      lastY = nextY;
    }
    graphics.fillStyle(color, alpha * 0.6);
    graphics.fillCircle(x, y, 6);
    this.scene.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: 220,
      delay: 80,
      onComplete: () => graphics.destroy(),
    });
  }

  showSkillPreviewArc(
    x: number,
    y: number,
    facing: number,
    range: number,
    arc: number,
    color: number,
    alpha: number,
  ): SkillPreviewVfx {
    if (this.scene.textures.exists(TaskSpritesheets.SkillRangePreview.key)) {
      this.createTaskSpritesheetAnimation(TaskSpritesheets.SkillRangePreview);
      const preview = this.scene.add
        .sprite(x, y, TaskSpritesheets.SkillRangePreview.key, 0)
        .setOrigin(0.5)
        .setRotation(facing)
        .setScale(Math.max(0.35, range / 64))
        .setTint(color)
        .setAlpha(Math.min(1, alpha * 2.4))
        .setDepth(12)
        .setBlendMode(Phaser.BlendModes.ADD);
      if (this.scene.anims.exists(TaskSpritesheets.SkillRangePreview.animationKey)) {
        preview.play(TaskSpritesheets.SkillRangePreview.animationKey);
      }
      return preview;
    }
    this.queueTaskSpritesheet(TaskSpritesheets.SkillRangePreview);
    this.startQueuedDeferredArtLoad();

    const graphics = this.scene.add.graphics();
    graphics.setDepth(12);
    // 沿扇形边缘画圆点，形成清晰的攻击范围线
    const dotCount = Math.max(6, Math.floor(arc / 15));
    const halfArc = ((arc / 2) * Math.PI) / 180;
    const dotAlpha = Math.min(1, alpha * 3);
    for (let i = 0; i <= dotCount; i++) {
      const a = facing - halfArc + (halfArc * 2 * i) / dotCount;
      graphics.fillStyle(color, dotAlpha);
      graphics.fillCircle(x + Math.cos(a) * range, y + Math.sin(a) * range, 4);
    }
    // 从玩家到弧线的发散线
    const spokes = 5;
    for (let i = 1; i < spokes; i++) {
      const a = facing - halfArc + (halfArc * 2 * i) / spokes;
      graphics.lineStyle(1, color, alpha);
      graphics.lineBetween(x, y, x + Math.cos(a) * range, y + Math.sin(a) * range);
    }
    // 范围圆
    graphics.lineStyle(1, color, alpha * 2);
    graphics.strokeCircle(x, y, range);
    // 中心点
    graphics.fillStyle(color, alpha * 3);
    graphics.fillCircle(x, y, 6);
    return graphics;
  }

  showEnemyRangeGlow(enemy: Enemy, inRange: boolean, withinArc: boolean) {
    const body = enemy.body as unknown as Record<string, unknown>;
    const ring = body.rangeRing as Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc | undefined;
    if (!inRange) {
      ring?.destroy();
      body.rangeRing = null;
      return;
    }
    const glowColor = withinArc ? 0xf3dfab : 0x9a9489;
    const glowAlpha = withinArc ? 0.55 : 0.3;
    if (!ring) {
      if (!this.scene.textures.exists(TaskSpritesheets.EnemyRangeRing.key)) {
        this.queueTaskSpritesheet(TaskSpritesheets.EnemyRangeRing);
        this.startQueuedDeferredArtLoad();
      } else {
        this.createTaskSpritesheetAnimation(TaskSpritesheets.EnemyRangeRing);
      }
      const r = this.scene.textures.exists(TaskSpritesheets.EnemyRangeRing.key)
        ? this.scene.add
            .sprite(enemy.body.x, enemy.body.y - 6, TaskSpritesheets.EnemyRangeRing.key, 0)
            .setOrigin(0.5)
            .setScale(enemy.isBoss ? 1.25 : 1)
            .setTint(glowColor)
            .setAlpha(glowAlpha)
            .setDepth(4)
            .setBlendMode(Phaser.BlendModes.ADD)
        : this.scene.add.circle(enemy.body.x, enemy.body.y - 6, 18, glowColor, glowAlpha * 0.32).setDepth(4);
      if (
        r instanceof Phaser.GameObjects.Sprite &&
        this.scene.anims.exists(TaskSpritesheets.EnemyRangeRing.animationKey)
      ) {
        r.play(TaskSpritesheets.EnemyRangeRing.animationKey);
      }
      body.rangeRing = r;
      if (withinArc) audio.play("enemy-range-enter", this.soundAt(enemy.body.x, 0.28));
      return;
    }

    if (ring instanceof Phaser.GameObjects.Sprite) {
      ring
        .setPosition(enemy.body.x, enemy.body.y - 6)
        .setTint(glowColor)
        .setAlpha(glowAlpha)
        .setScale(enemy.isBoss ? 1.25 : 1);
    } else {
      ring.setPosition(enemy.body.x, enemy.body.y - 6).setFillStyle(glowColor, glowAlpha * 0.32);
    }
  }

  clearEnemyRangeGlows(enemies: Enemy[]) {
    for (const enemy of enemies) {
      const ring = (enemy.body as unknown as Record<string, unknown>).rangeRing as
        | Phaser.GameObjects.GameObject
        | undefined;
      ring?.destroy();
      (enemy.body as unknown as Record<string, unknown>).rangeRing = null;
    }
  }

  showHitFlash(enemy: Enemy, color: number) {
    const sprite = enemy.body as unknown as {
      setTintFill?: (c: number) => void;
      clearTint?: () => void;
      active?: boolean;
    };
    sprite.setTintFill?.(color);
    this.scene.time.delayedCall(60, () => {
      if (sprite.active) sprite.clearTint?.();
    });
  }

  cleanupCombatClarity() {
    // called on scene shutdown to clear range rings
  }
}

function formatDamageAmount(value: number): string {
  const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function getDamageTextStyle(intent: DamageTextIntent, isPlayerDamage: boolean) {
  switch (intent) {
    case "poiseBreak":
      return {
        fontSize: 26,
        color: "#ffdfae",
        stroke: "#3a1612",
        strokeThickness: 5,
        offsetY: 58,
        floatDistance: 38,
        durationMs: 900,
        scale: 1.08,
        depth: 86,
      };
    case "bossPunish":
      return {
        fontSize: 24,
        color: "#f8efdc",
        stroke: "#3a1612",
        strokeThickness: 5,
        offsetY: 56,
        floatDistance: 34,
        durationMs: 820,
        scale: 1.04,
        depth: 84,
      };
    case "heavy":
      return {
        fontSize: 23,
        color: "#ffcf7c",
        stroke: "#3a1612",
        strokeThickness: 5,
        offsetY: 54,
        floatDistance: 32,
        durationMs: 800,
        scale: 1.02,
        depth: 82,
      };
    case "playerHeavy":
      return {
        fontSize: 28,
        color: "#ff765f",
        stroke: "#2a0e0a",
        strokeThickness: 6,
        offsetY: 62,
        floatDistance: 38,
        durationMs: 920,
        scale: 1.08,
        depth: 86,
      };
    case "player":
      return {
        fontSize: 24,
        color: "#ff765f",
        stroke: "#2a0e0a",
        strokeThickness: 5,
        offsetY: 58,
        floatDistance: 34,
        durationMs: 860,
        scale: 1,
        depth: 84,
      };
    case "normal":
    default:
      return {
        fontSize: isPlayerDamage ? 24 : 20,
        color: isPlayerDamage ? "#ff765f" : "#f8df8f",
        stroke: isPlayerDamage ? "#2a0e0a" : "#3a1612",
        strokeThickness: isPlayerDamage ? 5 : 4,
        offsetY: isPlayerDamage ? 58 : 50,
        floatDistance: isPlayerDamage ? 34 : 28,
        durationMs: isPlayerDamage ? 860 : 740,
        scale: 1,
        depth: isPlayerDamage ? 84 : 80,
      };
  }
}
