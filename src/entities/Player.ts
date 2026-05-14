import Phaser from "phaser";
import {
  PlayerConfig,
  DefaultItemBar,
  WeaponConfigs,
  type BuffKind,
  type WeaponKind,
  type SkillId,
  type SkillSlot,
  type ItemId,
} from "../config/GameConfig";
import {
  EmptyMartialInsightStats,
  applyMartialInsightState,
  type MartialInsightId,
  type MartialInsightStats,
} from "../combat/MartialInsights";
import { EmptyUltimateSkillState, type UltimateSkillState } from "../combat/UltimateSkills";
import { EmptyClutchFeedbackState, type ClutchFeedbackState } from "../combat/ClutchFeedback";
import {
  EmptyRelicStats,
  getCombinedRelicStats,
  getRelicItemGrants,
  type LegacyTreasure,
  type RelicId,
  type RelicStats,
} from "../progression/Relics";
import {
  addRunTreasureToLoadout,
  EmptyRunTreasureRuntime,
  getRunTreasureRuntime,
  replaceRunTreasureInLoadout,
  type RunTreasureId,
  type RunTreasureRuntime,
} from "../progression/RunTreasures";
import { DefaultSectId, type SectId } from "../progression/SectBuilds";
import { applyBuffState } from "../combat/PlayerProgression";
import { pickupInventoryItem, useInventorySlot } from "../combat/PlayerInventory";
import {
  EmptySkillRewardOfferHistory,
  EmptySkillRewardStats,
  applySkillStatReward,
  createInitialSkillBar,
  equipRandomSkill,
  getNextSkillRewardOfferHistory,
  replaceRandomSkill,
  upgradeSkillLevel,
  type SkillLevels,
  type SkillRewardOfferHistory,
  type SkillRewardOption,
  type SkillRewardStats,
  type SkillStatRewardId,
} from "../combat/SkillLoadout";
import {
  PlayerActionFrameCounts,
  PlayerSpriteScale,
  getPlayerAnimationKey,
  getPlayerDirectionFromAngle,
  getPlayerFallbackFrameKey,
  getPlayerVisualAssetDirection,
  getPlayerWeaponVariantFrameRate,
  getPlayerWeaponVariantPoseScale,
  getPlayerWeaponVariantPoseMotion,
  getPlayerWeaponVariantAnimationKey,
  getPlayerWeaponVariantCharacterId,
  getPlayerWeaponVariantForWeapon,
  hasPlayerWeaponVariantSideRunAccents,
  hasIntegratedPlayerWeaponVariantAnimationKey,
  hasPaintedPlayerAttackAction,
  hasPaintedPlayerRunCycle,
  type PlayerAction,
  type PlayerArtVariantId,
  type PlayerDirection,
  type PlayerWeaponVariantPoseMotion,
  type PlayerWeaponVariantPoseScale,
} from "../assets/PlayerArt";
import { getCharacterIdentity } from "../game/CharacterIdentity";

export type FighterState = "idle" | "attack" | "heavy" | "dash" | "guard" | "qi" | "hurt" | "stagger" | "dead";

const SpriteBaseY = -10;
const LimbFootBaseY = 22;
const LimbArmBaseY = -16;
const BladeBaseWidth = 46;
const SleeveBaseWidth = 22;

const ActionVisualDurations: Record<PlayerAction, number> = {
  idle: 1000,
  run: 520,
  lightAttack: 360,
  heavyAttack: 560,
  hurt: 260,
  death: 720,
};

export class Player {
  readonly body: Phaser.GameObjects.Container;
  readonly shadow: Phaser.GameObjects.Ellipse;
  readonly blade: Phaser.GameObjects.Rectangle;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly frontFoot: Phaser.GameObjects.Rectangle;
  private readonly backFoot: Phaser.GameObjects.Rectangle;
  private readonly frontSleeve: Phaser.GameObjects.Rectangle;
  private readonly backSleeve: Phaser.GameObjects.Rectangle;
  health: number = PlayerConfig.health;
  maxHealth: number = PlayerConfig.health;
  qi: number = PlayerConfig.qi;
  maxQi: number = PlayerConfig.maxQi;
  poise: number = PlayerConfig.poise;
  maxPoise: number = PlayerConfig.maxPoise;
  state: FighterState = "idle";
  facing = 0;
  invulnerableUntil = 0;
  counterUntil = 0;
  nextLightAt = 0;
  nextHeavyAt = 0;
  nextQiAt = 0;
  isGuarding = false;
  parryWindowUntil = 0;
  parryFlashUntil = 0;
  comboCount = 0;
  comboWindowUntil = 0;
  lastDamageTakenAt = 0;
  buffs: BuffKind[] = [];
  sectId: SectId = DefaultSectId;
  relics: RelicId[] = [];
  runTreasures: RunTreasureId[] = [];
  martialInsights: MartialInsightId[] = [];
  damageMultiplier = 1;
  poiseMultiplier = 1;
  qiRegenMultiplier = 1;
  sectDamageBonus = 0;
  sectQiRegenBonus = 0;
  sectMoveSpeedBonus = 0;
  sectMaxPoiseBonus = 0;
  relicDamageBonus = EmptyRelicStats.relicDamageBonus;
  relicQiRegenBonus = EmptyRelicStats.relicQiRegenBonus;
  relicMoveSpeedBonus = EmptyRelicStats.relicMoveSpeedBonus;
  relicSkillCooldownReduction = EmptyRelicStats.relicSkillCooldownReduction;
  relicItemHealBonus = EmptyRelicStats.relicItemHealBonus;
  relicPoiseDamageBonus = EmptyRelicStats.relicPoiseDamageBonus;
  relicDamageReduction = EmptyRelicStats.relicDamageReduction;
  runTreasureDamageBonus = EmptyRunTreasureRuntime.damageBonus;
  runTreasureSkillDamageBonus = EmptyRunTreasureRuntime.skillDamageBonus;
  runTreasurePoiseDamageBonus = EmptyRunTreasureRuntime.poiseDamageBonus;
  runTreasureDamageReduction = EmptyRunTreasureRuntime.damageReduction;
  runTreasureMoveSpeedBonus = EmptyRunTreasureRuntime.moveSpeedBonus;
  runTreasureItemHealBonus = EmptyRunTreasureRuntime.itemHealBonus;
  runTreasureLowHealthDamageBonus = EmptyRunTreasureRuntime.lowHealthDamageBonus;
  runTreasureLowHealthLifeStealRatio = EmptyRunTreasureRuntime.lowHealthLifeStealRatio;
  runTreasureSkillCooldownReduction = EmptyRunTreasureRuntime.skillCooldownReduction;
  runTreasureDashSkillDamageBonus = EmptyRunTreasureRuntime.dashSkillDamageBonus;
  runTreasureDashSkillDamageUntil = 0;
  runTreasurePoiseBreakCooldownRefundMs = EmptyRunTreasureRuntime.poiseBreakCooldownRefundMs;
  runTreasureFlawlessDamageBonus = EmptyRunTreasureRuntime.flawlessDamageBonus;
  runTreasureFlawlessWindowMs = EmptyRunTreasureRuntime.flawlessWindowMs;
  insightDamageBonus = EmptyMartialInsightStats.insightDamageBonus;
  insightMaxPoiseBonus = EmptyMartialInsightStats.insightMaxPoiseBonus;
  insightQiRegenBonus = EmptyMartialInsightStats.insightQiRegenBonus;
  insightMoveSpeedBonus = EmptyMartialInsightStats.insightMoveSpeedBonus;
  insightDamageReduction = EmptyMartialInsightStats.insightDamageReduction;
  insightHeavyPoiseBonus = EmptyMartialInsightStats.insightHeavyPoiseBonus;
  insightSkillCooldownReduction = EmptyMartialInsightStats.insightSkillCooldownReduction;
  insightItemHealBonus = EmptyMartialInsightStats.insightItemHealBonus;
  insightGuardCounterDamageBonus = EmptyMartialInsightStats.insightGuardCounterDamageBonus;
  skillMaxHealthBonus = EmptySkillRewardStats.skillMaxHealthBonus;
  skillMaxQiBonus = EmptySkillRewardStats.skillMaxQiBonus;
  skillDamageBonus = EmptySkillRewardStats.skillDamageBonus;
  skillMoveSpeedBonus = EmptySkillRewardStats.skillMoveSpeedBonus;
  skillWeaponDamageBonus = EmptySkillRewardStats.skillWeaponDamageBonus;
  skillWeaponPoiseDamageBonus = EmptySkillRewardStats.skillWeaponPoiseDamageBonus;
  skillWeaponCooldownReduction = EmptySkillRewardStats.skillWeaponCooldownReduction;
  weapon: WeaponKind = "sword";
  weaponSwitching = false;
  readonly artVariantId: PlayerArtVariantId;
  skillBar: SkillSlot[] = createInitialSkillBar();
  skillLevels: SkillLevels = {};
  skillRewardOfferHistory: SkillRewardOfferHistory = { ...EmptySkillRewardOfferHistory };
  skillCooldowns: number[] = [0, 0, 0, 0, 0, 0];
  skillSynergyRescueUsed = false;
  itemBar: Array<{ id: ItemId; count: number }> = DefaultItemBar.map((item) => ({ ...item }));
  ironWallUntil = 0;
  shieldReductionUntil = 0;
  shieldReductionValue = 0;
  speedBonusUntil = 0;
  speedBonusValue = 0;
  attackBonusUntil = 0;
  attackBonusValue = 0;
  ultimateSkill: UltimateSkillState = { ...EmptyUltimateSkillState };
  clutchFeedback: ClutchFeedbackState = { ...EmptyClutchFeedbackState };
  private currentAnimationKey = "";
  private currentVisualAction: PlayerAction = "idle";
  private actionStartedAt = 0;
  private visualFacing = Math.PI / 2;

  constructor(
    private scene: Phaser.Scene,
    x: number,
    y: number,
    playerArtVariantId: PlayerArtVariantId = "default",
  ) {
    this.artVariantId = playerArtVariantId;
    const identity = getCharacterIdentity(playerArtVariantId);
    this.sectId = identity.sectId;
    this.weapon = identity.startingWeaponId;
    this.skillBar = createInitialSkillBar(identity.sectId);
    this.shadow = scene.add.ellipse(0, 23, 55, 18, 0x000000, 0.22);
    this.backFoot = scene.add.rectangle(0, 24, 23, 7, 0x120f0d, 0).setOrigin(0.5);
    this.frontFoot = scene.add.rectangle(0, 24, 26, 8, 0x241b17, 0).setOrigin(0.5);
    this.sprite = scene.add
      .sprite(0, SpriteBaseY, getPlayerFallbackFrameKey("idle", "down", 0))
      .setOrigin(0.5, 0.6)
      .setScale(PlayerSpriteScale);
    this.backSleeve = scene.add.rectangle(0, -14, SleeveBaseWidth, 5, 0x211c18, 0).setOrigin(0, 0.5);
    this.frontSleeve = scene.add.rectangle(0, -14, SleeveBaseWidth, 5, 0x5a221f, 0).setOrigin(0, 0.5);
    this.blade = scene.add.rectangle(20, -3, BladeBaseWidth, 5, 0xe6dcc2).setOrigin(0, 0.5).setVisible(false);
    this.blade.setFillStyle(WeaponConfigs[this.weapon].bladeColor);
    this.body = scene.add.container(x, y, [
      this.shadow,
      this.backFoot,
      this.sprite,
      this.frontFoot,
      this.backSleeve,
      this.frontSleeve,
      this.blade,
    ]);
    scene.physics.add.existing(this.body);
    const arcadeBody = this.body.body as Phaser.Physics.Arcade.Body;
    arcadeBody.setCircle(19, -19, -14);
    arcadeBody.setCollideWorldBounds(true);
  }

  setVelocity(x: number, y: number) {
    (this.body.body as Phaser.Physics.Arcade.Body).setVelocity(x, y);
  }

  applyBuff(buff: BuffKind) {
    const next = applyBuffState(this, buff);
    this.buffs = next.buffs;
    this.damageMultiplier = next.damageMultiplier;
    this.poiseMultiplier = next.poiseMultiplier;
    this.qiRegenMultiplier = next.qiRegenMultiplier;
    this.maxPoise = next.maxPoise;
    this.poise = next.poise;
  }

  applyMartialInsight(insightId: MartialInsightId) {
    const next = applyMartialInsightState(this, insightId);
    this.martialInsights = next.martialInsights;
    this.applyMartialInsightStats(next);
    this.maxPoise = next.maxPoise;
    this.poise = next.poise;
  }

  private applyMartialInsightStats(stats: MartialInsightStats) {
    this.insightDamageBonus = stats.insightDamageBonus;
    this.insightMaxPoiseBonus = stats.insightMaxPoiseBonus;
    this.insightQiRegenBonus = stats.insightQiRegenBonus;
    this.insightMoveSpeedBonus = stats.insightMoveSpeedBonus;
    this.insightDamageReduction = stats.insightDamageReduction;
    this.insightHeavyPoiseBonus = stats.insightHeavyPoiseBonus;
    this.insightSkillCooldownReduction = stats.insightSkillCooldownReduction;
    this.insightItemHealBonus = stats.insightItemHealBonus;
    this.insightGuardCounterDamageBonus = stats.insightGuardCounterDamageBonus;
  }

  applyRelics(relicIds: RelicId[], legacyTreasures: readonly LegacyTreasure[] = []) {
    this.relics = [...relicIds];
    this.applyRelicStats(getCombinedRelicStats(relicIds, legacyTreasures));
    for (const grant of getRelicItemGrants(relicIds, legacyTreasures)) {
      this.pickupItem(grant.id, grant.count);
    }
  }

  private applyRelicStats(stats: RelicStats) {
    this.relicDamageBonus = stats.relicDamageBonus;
    this.relicQiRegenBonus = stats.relicQiRegenBonus;
    this.relicMoveSpeedBonus = stats.relicMoveSpeedBonus;
    this.relicSkillCooldownReduction = stats.relicSkillCooldownReduction;
    this.relicItemHealBonus = stats.relicItemHealBonus;
    this.relicPoiseDamageBonus = stats.relicPoiseDamageBonus;
    this.relicDamageReduction = stats.relicDamageReduction;
  }

  addRunTreasure(treasureId: RunTreasureId): boolean {
    const next = addRunTreasureToLoadout(this.runTreasures, treasureId);
    if (!next) return false;
    this.runTreasures = next;
    this.applyRunTreasureRuntime(getRunTreasureRuntime(this.runTreasures));
    return true;
  }

  replaceRunTreasure(slotIndex: number, treasureId: RunTreasureId): boolean {
    const next = replaceRunTreasureInLoadout(this.runTreasures, slotIndex, treasureId);
    if (!next) return false;
    this.runTreasures = next;
    this.applyRunTreasureRuntime(getRunTreasureRuntime(this.runTreasures));
    return true;
  }

  clearRunTreasures() {
    this.runTreasures = [];
    this.applyRunTreasureRuntime(EmptyRunTreasureRuntime);
  }

  private applyRunTreasureRuntime(runtime: RunTreasureRuntime) {
    this.runTreasureDamageBonus = runtime.damageBonus;
    this.runTreasureSkillDamageBonus = runtime.skillDamageBonus;
    this.runTreasurePoiseDamageBonus = runtime.poiseDamageBonus;
    this.runTreasureDamageReduction = runtime.damageReduction;
    this.runTreasureMoveSpeedBonus = runtime.moveSpeedBonus;
    this.runTreasureItemHealBonus = runtime.itemHealBonus;
    this.runTreasureLowHealthDamageBonus = runtime.lowHealthDamageBonus;
    this.runTreasureLowHealthLifeStealRatio = runtime.lowHealthLifeStealRatio;
    this.runTreasureSkillCooldownReduction = runtime.skillCooldownReduction;
    this.runTreasureDashSkillDamageBonus = runtime.dashSkillDamageBonus;
    this.runTreasureDashSkillDamageUntil = 0;
    this.runTreasurePoiseBreakCooldownRefundMs = runtime.poiseBreakCooldownRefundMs;
    this.runTreasureFlawlessDamageBonus = runtime.flawlessDamageBonus;
    this.runTreasureFlawlessWindowMs = runtime.flawlessWindowMs;
  }

  switchWeapon(next: WeaponKind) {
    if (this.weaponSwitching || next === this.weapon) return;
    this.weaponSwitching = true;
    const cfg = WeaponConfigs[next];
    this.blade.setFillStyle(cfg.bladeColor);
    this.scene.tweens.add({
      targets: this.body,
      scaleX: 1.1,
      scaleY: 0.9,
      duration: 150,
      yoyo: true,
      onComplete: () => {
        this.weapon = next;
        this.weaponSwitching = false;
      },
    });
  }

  useItem(slot: number, time: number): boolean {
    const result = useInventorySlot(this.itemBar, slot, time, this);
    if (!result.used) return false;
    this.itemBar = result.itemBar;
    return true;
  }

  pickupItem(id: ItemId, count = 1): boolean {
    const result = pickupInventoryItem(this.itemBar, id, count);
    if (!result.picked) return false;
    this.itemBar = result.itemBar;
    return true;
  }

  getSkillRewardStats(): SkillRewardStats {
    return {
      skillMaxHealthBonus: this.skillMaxHealthBonus,
      skillMaxQiBonus: this.skillMaxQiBonus,
      skillDamageBonus: this.skillDamageBonus,
      skillMoveSpeedBonus: this.skillMoveSpeedBonus,
      skillWeaponDamageBonus: this.skillWeaponDamageBonus,
      skillWeaponPoiseDamageBonus: this.skillWeaponPoiseDamageBonus,
      skillWeaponCooldownReduction: this.skillWeaponCooldownReduction,
    };
  }

  getSkillRewardOfferHistory(): SkillRewardOfferHistory {
    return { ...this.skillRewardOfferHistory };
  }

  recordSkillRewardOffer(options: readonly SkillRewardOption[]) {
    this.skillRewardOfferHistory = getNextSkillRewardOfferHistory(this.skillRewardOfferHistory, options);
  }

  equipRandomSkill(skillId: SkillId): boolean {
    const next = equipRandomSkill(this.skillBar, skillId);
    if (!next) return false;
    this.skillBar = next;
    return true;
  }

  replaceRandomSkill(slot: number, skillId: SkillId): boolean {
    const previous = this.skillBar[slot];
    this.skillBar = replaceRandomSkill(this.skillBar, slot, skillId);
    this.skillCooldowns[slot] = 0;
    return this.skillBar[slot] !== previous;
  }

  upgradeSkill(skillId: SkillId): number {
    this.skillLevels = upgradeSkillLevel(this.skillLevels, skillId);
    return this.skillLevels[skillId] ?? 0;
  }

  applySkillStatReward(statId: SkillStatRewardId) {
    this.applySkillRewardStats(applySkillStatReward(this.getSkillRewardStats(), statId));
  }

  setFacingForTest(angle: number) {
    this.facing = angle;
    this.visualFacing = angle;
    this.body.setRotation(angle);
    (this.body.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
  }

  private applySkillRewardStats(stats: SkillRewardStats) {
    const healthGain = stats.skillMaxHealthBonus - this.skillMaxHealthBonus;
    const qiGain = stats.skillMaxQiBonus - this.skillMaxQiBonus;
    this.skillMaxHealthBonus = stats.skillMaxHealthBonus;
    this.skillMaxQiBonus = stats.skillMaxQiBonus;
    this.skillDamageBonus = stats.skillDamageBonus;
    this.skillMoveSpeedBonus = stats.skillMoveSpeedBonus;
    this.skillWeaponDamageBonus = stats.skillWeaponDamageBonus;
    this.skillWeaponPoiseDamageBonus = stats.skillWeaponPoiseDamageBonus;
    this.skillWeaponCooldownReduction = stats.skillWeaponCooldownReduction;
    this.maxHealth = PlayerConfig.health + this.skillMaxHealthBonus;
    this.maxQi = PlayerConfig.maxQi + this.skillMaxQiBonus;
    if (healthGain > 0) this.health = Math.min(this.maxHealth, this.health + healthGain);
    if (qiGain > 0) this.qi = Math.min(this.maxQi, this.qi + qiGain);
  }

  updateAnimation(_time: number, _delta: number) {
    this.body.setRotation(0);
    const action = this.getAnimationAction();
    if (this.currentVisualAction !== action) {
      this.currentVisualAction = action;
      this.actionStartedAt = _time;
    }

    this.updateVisualFacing(action);
    const direction = getPlayerVisualAssetDirection(action, getPlayerDirectionFromAngle(this.visualFacing));
    const animationKey = this.getAnimationKey(action, direction);
    const weaponVariantActive = this.hasWeaponVariantAnimation(action, direction);
    if (this.currentAnimationKey !== animationKey) {
      this.sprite.play(animationKey, true);
      this.currentAnimationKey = animationKey;
    }

    const progress = this.getActionProgress(action, _time);
    this.updateSpritePose(
      action,
      _time,
      progress,
      weaponVariantActive,
      this.getWeaponVariantPoseScale(action, direction),
      this.getWeaponVariantPoseMotion(action, direction, _time),
    );
    this.updateLimbPose(action, _time, progress, direction);
    this.updateBladePose(action, progress, direction);
  }

  private getAnimationKey(action: PlayerAction, direction: PlayerDirection): string {
    return this.getWeaponVariantAnimationKey(action, direction) ?? getPlayerAnimationKey(action, direction);
  }

  private getWeaponVariantAnimationKey(action: PlayerAction, direction: PlayerDirection): string | null {
    const weaponVariant = getPlayerWeaponVariantForWeapon(this.weapon);
    if (weaponVariant) {
      const characterId = getPlayerWeaponVariantCharacterId(this.artVariantId);
      const key = getPlayerWeaponVariantAnimationKey(characterId, weaponVariant, action, direction);
      if (!this.scene.anims.exists(key)) return null;
      if (requiresIntegratedWeaponVariant(action) && !hasIntegratedPlayerWeaponVariantAnimationKey(key)) return null;
      return key;
    }

    return null;
  }

  tint(color: number, duration = 100) {
    this.sprite.setTint(color);
    this.scene.time.delayedCall(duration, () => {
      this.sprite.clearTint();
    });
  }

  private getAnimationAction(): PlayerAction {
    if (this.state === "dead") return "death";
    if (this.state === "hurt" || this.state === "stagger") return "hurt";
    if (this.state === "heavy") return "heavyAttack";
    if (this.state === "attack" || this.state === "qi") return "lightAttack";
    if (this.state === "dash") return "run";

    const velocity = (this.body.body as Phaser.Physics.Arcade.Body).velocity;
    const moving = velocity.x * velocity.x + velocity.y * velocity.y > 16;
    return moving ? "run" : "idle";
  }

  private updateSpritePose(
    action: PlayerAction,
    time: number,
    progress: number,
    preserveSpritesheetPose: boolean,
    weaponVariantPoseScale: PlayerWeaponVariantPoseScale,
    weaponVariantPoseMotion: PlayerWeaponVariantPoseMotion,
  ) {
    if (preserveSpritesheetPose) {
      this.sprite.setPosition(weaponVariantPoseMotion.x, SpriteBaseY + weaponVariantPoseMotion.y);
      this.sprite.setRotation(weaponVariantPoseMotion.rotation);
      this.sprite.setScale(
        PlayerSpriteScale * weaponVariantPoseScale.scaleX,
        PlayerSpriteScale * weaponVariantPoseScale.scaleY,
      );
      return;
    }

    const forward = this.getForwardVector();
    const side = this.getSideVector();
    let forwardLean = 0;
    let sideLean = 0;
    let bob = 0;
    let rotation = 0;
    let scaleX = PlayerSpriteScale;
    let scaleY = PlayerSpriteScale;

    if (action === "run") {
      const phase = this.getRunPhase(time);
      const stride = Math.sin(phase);
      const lift = Math.abs(Math.cos(phase));
      forwardLean = 1.8;
      sideLean = stride * 1.4;
      bob = -lift * 2.1;
      rotation = stride * 0.035;
      scaleX = PlayerSpriteScale * (1 + lift * 0.018);
      scaleY = PlayerSpriteScale * (1 - lift * 0.012);
    } else if (action === "lightAttack") {
      const strike = this.getStrikeCurve(progress, 0.18, 0.62);
      forwardLean = -3.2 * (1 - clamp01(progress / 0.18)) + strike * 8.5 - progress * 2;
      sideLean = Math.sin(progress * Math.PI * 2) * 1.2;
      rotation = Math.sin(progress * Math.PI * 2) * 0.05;
      scaleX = PlayerSpriteScale * (1 + strike * 0.035);
      scaleY = PlayerSpriteScale * (1 - strike * 0.018);
    } else if (action === "heavyAttack") {
      const strike = this.getStrikeCurve(progress, 0.28, 0.7);
      forwardLean = -5.8 * (1 - clamp01(progress / 0.28)) + strike * 11 - progress * 3;
      sideLean = Math.sin(progress * Math.PI * 1.5) * 2.2;
      rotation = -0.06 + strike * 0.12;
      scaleX = PlayerSpriteScale * (1 + strike * 0.045);
      scaleY = PlayerSpriteScale * (1 - strike * 0.02);
    } else if (action === "hurt") {
      forwardLean = -5 * (1 - progress);
      rotation = -0.08 * (1 - progress);
    } else if (action === "death") {
      rotation = progress * 0.42;
      scaleY = PlayerSpriteScale * (1 - progress * 0.16);
    } else if (action === "idle") {
      const breath = Math.sin(time * 0.004);
      bob = breath * 0.45;
      scaleY = PlayerSpriteScale * (1 + breath * 0.006);
    }

    this.sprite.setPosition(
      forward.x * forwardLean + side.x * sideLean,
      SpriteBaseY + forward.y * forwardLean + side.y * sideLean + bob,
    );
    this.sprite.setRotation(rotation);
    this.sprite.setScale(scaleX, scaleY);
  }

  private updateLimbPose(action: PlayerAction, time: number, progress: number, direction: PlayerDirection) {
    this.hideMotionAccents();

    if (action === "run") {
      if (this.hasWeaponVariantAnimation(action, direction)) {
        if (this.hasWeaponVariantSideRunAccents(action, direction))
          this.updateWeaponVariantSideRunAccents(time, direction);
        return;
      }
      if (this.hasPaintedRunCycle(direction)) return;
      this.updateRunLimbPose(time);
      return;
    }

    if (action === "lightAttack" || action === "heavyAttack") {
      if (this.hasWeaponVariantAnimation(action, direction) || this.hasPaintedAttackAction(action, direction)) return;
      this.updateAttackLimbPose(action, progress);
      return;
    }

    if (action === "hurt") {
      this.updateHurtLimbPose(progress);
    }
  }

  private updateBladePose(action: PlayerAction, progress: number, direction: PlayerDirection) {
    this.blade.setVisible(false);
    if (action === "heavyAttack" || action === "lightAttack") {
      if (this.hasWeaponVariantAnimation(action, direction) || this.hasPaintedAttackAction(action, direction)) return;
      const heavy = action === "heavyAttack";
      const swing = this.getStrikeCurve(progress, heavy ? 0.24 : 0.14, heavy ? 0.74 : 0.66);
      const windup = 1 - clamp01(progress / (heavy ? 0.28 : 0.18));
      const recover = clamp01((progress - (heavy ? 0.72 : 0.68)) / 0.28);
      const arc = lerp(heavy ? -1.05 : -0.72, heavy ? 0.92 : 0.7, swing);
      const hand = this.toBodyLocal(9 + swing * (heavy ? 4 : 2), -3 + Math.sin(progress * Math.PI) * 5, -4);
      const length = heavy ? 52 : 42;
      const thickness = heavy ? 1.45 : 1.15;

      this.blade
        .setVisible(true)
        .setAlpha(clamp01(0.35 + swing * 0.7 - windup * 0.2 - recover * 0.35))
        .setPosition(hand.x, hand.y)
        .setRotation(this.visualFacing + arc)
        .setScale(length / BladeBaseWidth, thickness);
    }
  }

  private updateVisualFacing(action: PlayerAction) {
    if (action === "lightAttack" || action === "heavyAttack") {
      this.visualFacing = this.facing;
      return;
    }

    const velocity = (this.body.body as Phaser.Physics.Arcade.Body).velocity;
    if (velocity.x * velocity.x + velocity.y * velocity.y > 16) {
      this.visualFacing = Math.atan2(velocity.y, velocity.x);
    }
  }

  private updateRunLimbPose(time: number) {
    const phase = this.getRunPhase(time);
    const stride = Math.sin(phase);
    const lift = Math.abs(Math.cos(phase));
    const sideView = Math.abs(Math.cos(this.visualFacing));
    const strideReach = lerp(9, 16, sideView);
    const frontForward = 9 + stride * strideReach;
    const backForward = 9 - stride * strideReach;
    const frontLift = clamp01((Math.cos(phase) + 1) / 2);
    const backLift = 1 - frontLift;
    const footTurn = lerp(0.14, 0.26, sideView);
    const frontSide = lerp(-6, -3, sideView);
    const backSide = lerp(6, 3, sideView);

    this.placeFoot(
      this.frontFoot,
      frontForward,
      frontSide,
      this.visualFacing + stride * footTurn,
      0.82 + (1 - frontLift) * 0.18,
      1.12 + (1 - frontLift) * 0.2,
      lerp(-frontLift * 3, 3 - frontLift * 4, sideView),
      1 + sideView * 0.38,
    );
    this.placeFoot(
      this.backFoot,
      backForward,
      backSide,
      this.visualFacing - stride * footTurn,
      0.58 + (1 - backLift) * 0.14,
      0.96 + (1 - backLift) * 0.12,
      lerp(-backLift * 2, 1 - backLift * 3, sideView),
      1 + sideView * 0.24,
    );

    this.placeSleeve(this.frontSleeve, -3, -10, -stride * 9, -3, 15 + lift * 2, 0.42, 0x5a221f);
    this.placeSleeve(this.backSleeve, -2, 9, stride * 8, 3, 14 + lift * 2, 0.32, 0x211c18);
  }

  private updateWeaponVariantSideRunAccents(time: number, direction: PlayerDirection) {
    const phase = this.getWeaponVariantRunPhase("run", direction, time);
    const stride = Math.sin(phase);
    const frontLift = clamp01((Math.cos(phase) + 1) / 2);
    const backLift = 1 - frontLift;
    const facing = direction === "right" ? 0 : Math.PI;

    this.placeFoot(
      this.frontFoot,
      8 + stride * 5,
      -3,
      facing + stride * 0.12,
      0.22 + (1 - frontLift) * 0.12,
      0.66 + (1 - frontLift) * 0.12,
      3 - frontLift * 4,
      0.68,
    );
    this.placeFoot(
      this.backFoot,
      4 - stride * 4,
      3,
      facing - stride * 0.1,
      0.18 + (1 - backLift) * 0.1,
      0.58 + (1 - backLift) * 0.1,
      2 - backLift * 3,
      0.62,
    );

    this.frontFoot.setFillStyle(0x120f0d);
    this.backFoot.setFillStyle(0x120f0d);
  }

  private updateAttackLimbPose(action: PlayerAction, progress: number) {
    const heavy = action === "heavyAttack";
    const strike = this.getStrikeCurve(progress, heavy ? 0.24 : 0.16, heavy ? 0.72 : 0.64);
    const brace = heavy ? 3 : 1;

    this.placeFoot(this.frontFoot, 11 + strike * brace, -7, this.visualFacing + 0.1, 0.58, 1);
    this.placeFoot(this.backFoot, 3 - strike * brace, 8, this.visualFacing - 0.18, 0.46, 0.95);

    this.placeSleeve(
      this.frontSleeve,
      0,
      -9,
      13 + strike * (heavy ? 16 : 11),
      lerp(-8, 8, strike),
      heavy ? 22 : 19,
      0.58,
      0x6a241f,
    );
    this.placeSleeve(this.backSleeve, -5, 8, lerp(-10, 2, strike), 3, heavy ? 18 : 15, 0.34, 0x221c18);
  }

  private updateHurtLimbPose(progress: number) {
    const recoil = 1 - progress;
    this.placeSleeve(this.frontSleeve, -5 - recoil * 4, -9, -8, -3, 17, 0.42 * recoil, 0x7a211d);
    this.placeSleeve(this.backSleeve, -4 - recoil * 5, 9, -7, 4, 16, 0.35 * recoil, 0x211c18);
  }

  private placeFoot(
    foot: Phaser.GameObjects.Rectangle,
    forwardOffset: number,
    sideOffset: number,
    rotation: number,
    alpha: number,
    scale: number,
    liftOffset = 0,
    scaleY = 1,
  ) {
    const position = this.toBodyLocal(forwardOffset, sideOffset, LimbFootBaseY + liftOffset);
    foot
      .setVisible(true)
      .setAlpha(alpha)
      .setPosition(position.x, position.y)
      .setRotation(rotation)
      .setScale(scale, scaleY);
  }

  private placeSleeve(
    sleeve: Phaser.GameObjects.Rectangle,
    shoulderForward: number,
    shoulderSide: number,
    handForward: number,
    handSide: number,
    length: number,
    alpha: number,
    color: number,
  ) {
    const shoulder = this.toBodyLocal(shoulderForward, shoulderSide, LimbArmBaseY);
    const vector = this.toWorldVector(handForward, handSide);
    sleeve
      .setVisible(true)
      .setFillStyle(color)
      .setAlpha(alpha)
      .setPosition(shoulder.x, shoulder.y)
      .setRotation(Math.atan2(vector.y, vector.x))
      .setScale(length / SleeveBaseWidth, 0.75);
  }

  private hideMotionAccents() {
    this.frontFoot.setVisible(false);
    this.backFoot.setVisible(false);
    this.frontSleeve.setVisible(false);
    this.backSleeve.setVisible(false);
  }

  private getActionProgress(action: PlayerAction, time: number): number {
    const duration = ActionVisualDurations[action];
    if (action === "idle" || action === "run") {
      return (time % duration) / duration;
    }
    return clamp01((time - this.actionStartedAt) / duration);
  }

  private getRunPhase(time: number): number {
    return time * 0.018;
  }

  private getStrikeCurve(progress: number, start: number, end: number): number {
    return easeInOut(clamp01((progress - start) / (end - start)));
  }

  private getForwardVector() {
    return {
      x: Math.cos(this.visualFacing),
      y: Math.sin(this.visualFacing),
    };
  }

  private getSideVector() {
    const forward = this.getForwardVector();
    return {
      x: -forward.y,
      y: forward.x,
    };
  }

  private toBodyLocal(forwardOffset: number, sideOffset: number, baseY: number) {
    const forward = this.getForwardVector();
    const side = this.getSideVector();
    return {
      x: forward.x * forwardOffset + side.x * sideOffset,
      y: baseY + forward.y * forwardOffset + side.y * sideOffset,
    };
  }

  private toWorldVector(forwardOffset: number, sideOffset: number) {
    const forward = this.getForwardVector();
    const side = this.getSideVector();
    return {
      x: forward.x * forwardOffset + side.x * sideOffset,
      y: forward.y * forwardOffset + side.y * sideOffset,
    };
  }

  private hasPaintedRunCycle(direction: PlayerDirection): boolean {
    return hasPaintedPlayerRunCycle(direction);
  }

  private hasPaintedAttackAction(action: PlayerAction, direction: PlayerDirection): boolean {
    return hasPaintedPlayerAttackAction(action, direction);
  }

  private hasWeaponVariantAnimation(action: PlayerAction, direction: PlayerDirection): boolean {
    return this.getWeaponVariantAnimationKey(action, direction) !== null;
  }

  private getWeaponVariantPoseScale(action: PlayerAction, direction: PlayerDirection): PlayerWeaponVariantPoseScale {
    const weaponVariant = getPlayerWeaponVariantForWeapon(this.weapon);
    if (!weaponVariant || !this.hasWeaponVariantAnimation(action, direction)) return { scaleX: 1, scaleY: 1 };

    const characterId = getPlayerWeaponVariantCharacterId(this.artVariantId);
    return getPlayerWeaponVariantPoseScale(characterId, weaponVariant, action, direction);
  }

  private getWeaponVariantPoseMotion(
    action: PlayerAction,
    direction: PlayerDirection,
    time: number,
  ): PlayerWeaponVariantPoseMotion {
    const weaponVariant = getPlayerWeaponVariantForWeapon(this.weapon);
    if (!weaponVariant || !this.hasWeaponVariantAnimation(action, direction)) return { x: 0, y: 0, rotation: 0 };

    const characterId = getPlayerWeaponVariantCharacterId(this.artVariantId);
    return getPlayerWeaponVariantPoseMotion(
      characterId,
      weaponVariant,
      action,
      direction,
      this.getWeaponVariantRunPhase(action, direction, time),
    );
  }

  private hasWeaponVariantSideRunAccents(action: PlayerAction, direction: PlayerDirection): boolean {
    const weaponVariant = getPlayerWeaponVariantForWeapon(this.weapon);
    if (!weaponVariant || !this.hasWeaponVariantAnimation(action, direction)) return false;

    const characterId = getPlayerWeaponVariantCharacterId(this.artVariantId);
    return hasPlayerWeaponVariantSideRunAccents(characterId, weaponVariant, action, direction);
  }

  private getWeaponVariantRunPhase(action: PlayerAction, direction: PlayerDirection, time: number): number {
    const weaponVariant = getPlayerWeaponVariantForWeapon(this.weapon);
    if (!weaponVariant) return this.getRunPhase(time);

    const characterId = getPlayerWeaponVariantCharacterId(this.artVariantId);
    const frameRate = getPlayerWeaponVariantFrameRate(characterId, weaponVariant, action, direction);
    const cycleMs = (PlayerActionFrameCounts[action] / frameRate) * 1000;
    return cycleMs > 0 ? ((time % cycleMs) / cycleMs) * Math.PI * 2 : this.getRunPhase(time);
  }

  getCurrentAnimationKeyForTest(): string {
    return this.currentAnimationKey;
  }
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeInOut(value: number): number {
  return value * value * (3 - 2 * value);
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function requiresIntegratedWeaponVariant(action: PlayerAction): boolean {
  return (
    action === "idle" ||
    action === "run" ||
    action === "lightAttack" ||
    action === "heavyAttack" ||
    action === "hurt" ||
    action === "death"
  );
}
