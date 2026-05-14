import Phaser from "phaser";
import { getStartupArenaBackgroundTimeFrames } from "../assets/BackgroundArt";
import {
  EnemyAnimatedArtManifestKey,
  EnemyAnimatedArtManifestUrl,
  EnemyDirectionalArtKinds,
  EnemyDirections,
  configureEnemyAnimatedArtManifest,
  createLoadedEnemyAnimations,
  getEnemyTextureKey,
  getEnemyTextureUrl,
  type EnemyAnimatedArtManifest,
} from "../assets/EnemyArt";
import {
  PlayerActionFrameCounts,
  PlayerActionFrameRates,
  PlayerActions,
  PlayerArtManifestKey,
  PlayerArtRuntimeManifestKey,
  PlayerArtRuntimeManifestUrl,
  PlayerDirections,
  PlayerFrameSize,
  PlayerWeaponVariantManifestKey,
  PlayerWeaponVariantManifestUrl,
  configurePlayerArtRuntimeManifest,
  getPlayerAnimationKey,
  getPlayerAnimationRepeat,
  getPlayerDirectionAngle,
  getPlayerArtManifestUrl,
  getPlayerFallbackFrameKey,
  getPlayerWeaponVariantCharacterId,
  getPlayerWeaponVariantFrameRate,
  getPlayerWeaponVariantTextureKey,
  getPlayerWeaponVariantAnimationKey,
  getPlayerSpritesheetKey,
  getSelectedPlayerArtVariantId,
  isIntegratedPlayerWeaponVariantEntry,
  isPlayerAction,
  isPlayerArtVariantId,
  isPlayerDirection,
  recordCreatedPlayerBaseAnimations,
  recordCreatedPlayerWeaponVariantAnimations,
  recordQueuedPlayerBaseArtLoads,
  recordQueuedPlayerWeaponVariantArtLoads,
  resolvePlayerArtEntryUrl,
  resolvePlayerWeaponVariantEntryUrl,
  setIntegratedPlayerWeaponVariantAnimationKeys,
  setPaintedPlayerAttackActions,
  setPaintedPlayerRunDirections,
  shouldLoadPlayerBaseArt,
  shouldLoadPlayerWeaponVariantArt,
  type PlayerAction,
  type PlayerArtManifest,
  type PlayerArtManifestEntry,
  type PlayerArtRuntimeManifest,
  type PlayerWeaponVariantManifest,
  type PlayerWeaponVariantManifestEntry,
  type PlayerDirection,
} from "../assets/PlayerArt";
import {
  SurvivalTilemapKey,
  SurvivalTilemapUrl,
  SurvivalTilesetImageKey,
  SurvivalTilesetImageUrl,
} from "../assets/SurvivalMap";
import { AllTaskImages, StartupTaskSpritesheets, type TaskSpritesheetConfig } from "../assets/ArtAudioTaskAssets";
import {
  VfxRuntimeManifestKey,
  VfxRuntimeManifestUrl,
  configureVfxRuntimeManifest,
  isVfxRuntimeAssetUrl,
  recordQueuedVfxTaskImageLoads,
  resolveVfxTaskImageUrl,
  shouldLoadVfxTaskImage,
  type VfxRuntimeManifest,
} from "../assets/VfxArt";
import { getLevelConfig, type EnemyKind, type WeaponKind } from "../config/GameConfig";
import {
  getMapArtSurfaceThemeIdForBackground,
  getPreloadMapArtEntries,
  NightReignArtManifestKey,
  NightReignArtManifestUrl,
  type MapArtLoadedPlacement,
  type MapArtManifest,
} from "../assets/MapArt";
import { ItemIconArtConfigs } from "../assets/ItemIconArt";
import { LegacyTreasureIconArtConfigs } from "../assets/LegacyTreasureIconArt";
import { RunTreasureIconArtConfigs } from "../assets/RunTreasureIconArt";
import { SkillIconArtConfigs } from "../assets/SkillIconArt";
import {
  hideDocumentLoadingOverlay,
  setDocumentLoadingProgress,
  showDocumentLoadingOverlay,
} from "../game/DocumentLoadingOverlay";
import { showGameErrorFallback } from "../game/ErrorFallback";
import {
  getEnemyAnimatedArtPackMode,
  getPlayerArtPackMode,
  getSimulatedErrorFallbackMode,
  getVfxArtPackMode,
} from "../game/RuntimeFlags";
import { parseSectId, SectBuildConfigs, SectBuildStorageKey } from "../progression/SectBuilds";

export class BootScene extends Phaser.Scene {
  private playerWeaponVariantEntries: PlayerWeaponVariantManifestEntry[] = [];
  private startupEnemyKinds: EnemyKind[] = [];
  private blockedByErrorFallback = false;

  private readonly updateInitialLoadProgress = (progress: number) => {
    setDocumentLoadingProgress(
      0.05 + progress * 0.67,
      "\u6b63\u5728\u88c5\u8f7d\u5730\u56fe\u3001\u97f3\u6548\u4e0e\u6218\u6597\u8d44\u6e90",
    );
  };
  private readonly handleBootLoadError = (file: unknown) => {
    this.blockedByErrorFallback = true;
    this.load.off("progress", this.updateInitialLoadProgress);
    showGameErrorFallback("boot-load", file);
  };

  constructor() {
    super("BootScene");
  }

  preload() {
    showDocumentLoadingOverlay(
      "\u6b63\u5728\u88c5\u8f7d\u5730\u56fe\u3001\u97f3\u6548\u4e0e\u6218\u6597\u8d44\u6e90",
      0.05,
    );
    if (import.meta.env.DEV && getSimulatedErrorFallbackMode() === "bootLoad") {
      this.blockedByErrorFallback = true;
      showGameErrorFallback("boot-load", new Error("Simulated BootScene load failure for commercial shell smoke."));
      return;
    }
    this.load.on("progress", this.updateInitialLoadProgress);
    this.load.on("loaderror", this.handleBootLoadError);
    this.load.once("complete", () => {
      this.load.off("progress", this.updateInitialLoadProgress);
      this.load.off("loaderror", this.handleBootLoadError);
      if (this.blockedByErrorFallback) return;
      setDocumentLoadingProgress(0.72, "\u57fa\u7840\u8d44\u6e90\u5df2\u5c31\u7eea");
    });

    this.load.tilemapTiledJSON(SurvivalTilemapKey, SurvivalTilemapUrl);
    this.load.image(SurvivalTilesetImageKey, SurvivalTilesetImageUrl);
    this.load.json(NightReignArtManifestKey, NightReignArtManifestUrl);
    this.load.json(EnemyAnimatedArtManifestKey, EnemyAnimatedArtManifestUrl);
    this.load.json(PlayerArtRuntimeManifestKey, PlayerArtRuntimeManifestUrl);
    this.load.json(VfxRuntimeManifestKey, VfxRuntimeManifestUrl);
    for (const icon of ItemIconArtConfigs) {
      this.load.image(icon.textureKey, icon.url);
    }
    for (const icon of SkillIconArtConfigs) {
      this.load.image(icon.textureKey, icon.url);
    }
    for (const icon of RunTreasureIconArtConfigs) {
      this.load.image(icon.textureKey, icon.url);
    }
    for (const icon of LegacyTreasureIconArtConfigs) {
      this.load.image(icon.textureKey, icon.url);
    }
    this.startupEnemyKinds = this.getStartupEnemyKinds();
    this.preloadLevelBackgrounds();
    for (const sheet of StartupTaskSpritesheets) {
      this.load.spritesheet(sheet.key, sheet.url, {
        frameWidth: sheet.frameWidth,
        frameHeight: sheet.frameHeight,
      });
    }
    for (const image of AllTaskImages.filter((entry) => !isVfxRuntimeAssetUrl(entry.url))) {
      this.load.image(image.key, image.url);
    }
    this.load.json(PlayerArtManifestKey, getPlayerArtManifestUrl());
    this.load.json(PlayerWeaponVariantManifestKey, PlayerWeaponVariantManifestUrl);
    for (const kind of this.startupEnemyKinds) {
      for (const direction of EnemyDirections) {
        this.load.image(getEnemyTextureKey(kind, direction), getEnemyTextureUrl(kind, direction));
      }
    }
  }

  private preloadLevelBackgrounds() {
    const level = getLevelConfig(this.registry.get("currentLevel"));
    for (const frame of getStartupArenaBackgroundTimeFrames(level.background)) {
      this.load.image(frame.key, frame.url);
    }
  }

  private getStartupEnemyKinds(): EnemyKind[] {
    const level = getLevelConfig(this.registry.get("currentLevel"));
    const kinds = new Set<EnemyKind>();
    for (const wave of level.waves) {
      for (const [kind] of wave) {
        kinds.add(kind);
      }
    }
    return kinds.size > 0 ? [...kinds] : [...EnemyDirectionalArtKinds];
  }

  create() {
    if (this.blockedByErrorFallback) return;

    setDocumentLoadingProgress(0.74, "\u6b63\u5728\u94fa\u5c55\u6c5f\u6e56\u573a\u666f");
    this.configureVfxRuntime();
    this.createPaperTexture();
    this.createBrushTextures();
    this.loadVfxStartupTaskImages(() => {
      this.createEnemyAnimations();
      this.createStartupTaskAnimations();
      this.loadMapArt(() => {
        setDocumentLoadingProgress(0.86, "\u6b63\u5728\u6574\u7406\u4eba\u7269\u8eab\u6cd5");
        this.loadPlayerArt(() => {
          setDocumentLoadingProgress(0.96, "\u6b63\u5728\u51c6\u5907\u95e8\u6d3e\u9009\u62e9");
          this.createPlayerFallbackTextures();
          this.createPlayerAnimations();
          this.scene.start("GameScene");
          this.scene.launch("UIScene");
          setDocumentLoadingProgress(1, "\u5373\u5c06\u5165\u573a");
          window.setTimeout(() => hideDocumentLoadingOverlay(), 160);
        });
      });
    });
  }

  private configureVfxRuntime() {
    configureVfxRuntimeManifest(this.cache.json.get(VfxRuntimeManifestKey) as VfxRuntimeManifest, {
      packMode: getVfxArtPackMode(),
    });
  }

  private loadVfxStartupTaskImages(onReady: () => void) {
    const images = AllTaskImages.filter(
      (image) => isVfxRuntimeAssetUrl(image.url) && shouldLoadVfxTaskImage(image) && !this.textures.exists(image.key),
    );
    if (images.length === 0) {
      onReady();
      return;
    }

    const updateProgress = (progress: number) => {
      setDocumentLoadingProgress(0.72 + progress * 0.02, "\u6b63\u5728\u51c6\u5907\u6218\u6597\u7279\u6548");
    };
    this.load.on("progress", updateProgress);
    this.load.on("loaderror", this.handleBootLoadError);
    this.load.once("complete", () => {
      this.load.off("progress", updateProgress);
      this.load.off("loaderror", this.handleBootLoadError);
      if (this.blockedByErrorFallback) return;
      onReady();
    });
    for (const image of images) {
      this.load.image(image.key, resolveVfxTaskImageUrl(image));
    }
    recordQueuedVfxTaskImageLoads(images.length);
    this.load.start();
  }

  private loadMapArt(onReady: () => void) {
    const manifest = this.cache.json.get(NightReignArtManifestKey) as MapArtManifest | undefined;
    const level = getLevelConfig(this.registry.get("currentLevel"));
    const surfaceThemeIds = [getMapArtSurfaceThemeIdForBackground(level.background)];
    const deferBaseChunks = this.shouldStreamBaseMapArt(manifest);
    const entries = getPreloadMapArtEntries(manifest, { surfaceThemeIds }).filter(
      (entry) => !this.textures.exists(entry.key) && !this.shouldDeferStartupMapArtEntry(entry, deferBaseChunks),
    );
    if (entries.length === 0) {
      setDocumentLoadingProgress(0.84, "\u573a\u666f\u8d44\u6e90\u5df2\u5c31\u7eea");
      onReady();
      return;
    }

    const updateProgress = (progress: number) => {
      setDocumentLoadingProgress(0.74 + progress * 0.1, "\u6b63\u5728\u94fa\u5c55\u6c5f\u6e56\u573a\u666f");
    };
    this.load.on("progress", updateProgress);
    this.load.on("loaderror", this.handleBootLoadError);
    this.load.once("complete", () => {
      this.load.off("progress", updateProgress);
      this.load.off("loaderror", this.handleBootLoadError);
      if (this.blockedByErrorFallback) return;
      setDocumentLoadingProgress(0.84, "\u573a\u666f\u8d44\u6e90\u5df2\u5c31\u7eea");
      onReady();
    });
    for (const entry of entries) {
      this.load.image(entry.key, entry.url);
    }
    this.load.start();
  }

  private shouldStreamBaseMapArt(manifest: MapArtManifest | undefined): boolean {
    const world = manifest?.world;
    if (!world) return false;
    return world.width > 6144 || world.height > 6144;
  }

  private shouldDeferStartupMapArtEntry(entry: MapArtLoadedPlacement, deferLargeMapArt: boolean): boolean {
    if (!deferLargeMapArt) return false;
    return entry.layer === "base" || entry.layer === "chunk" || entry.layer === "prop";
  }

  private loadPlayerArt(onReady: () => void) {
    configurePlayerArtRuntimeManifest(this.cache.json.get(PlayerArtRuntimeManifestKey) as PlayerArtRuntimeManifest, {
      packMode: getPlayerArtPackMode(),
    });
    const manifest = this.getPlayerArtManifest();
    const manifestEntries = this.getPlayerArtManifestEntries(manifest);
    const entries = manifestEntries.filter((entry) => shouldLoadPlayerBaseArt(entry));
    const startingWeapon = this.getStoredSectStartingWeapon();
    const selectedWeaponVariantEntries = this.getSelectedPlayerWeaponVariantEntries(startingWeapon);
    const mapArtManifest = this.cache.json.get(NightReignArtManifestKey) as MapArtManifest | undefined;
    const deferWeaponVariantPreload = this.shouldStreamBaseMapArt(mapArtManifest);
    // Large map experiments need the first scene visible quickly; GameScene keeps weapon variants on the lazy-load path.
    this.playerWeaponVariantEntries = deferWeaponVariantPreload
      ? []
      : this.getInitialPlayerWeaponVariantEntries(selectedWeaponVariantEntries).filter((entry) =>
          shouldLoadPlayerWeaponVariantArt(entry),
        );
    this.updateIntegratedPlayerWeaponVariantAnimations(
      selectedWeaponVariantEntries.filter((entry) => shouldLoadPlayerWeaponVariantArt(entry)),
    );
    this.updatePaintedPlayerActions(manifest, entries);
    if (entries.length === 0 && this.playerWeaponVariantEntries.length === 0) {
      setDocumentLoadingProgress(0.94, "\u4eba\u7269\u8d44\u6e90\u5df2\u5c31\u7eea");
      onReady();
      return;
    }

    const updateProgress = (progress: number) => {
      setDocumentLoadingProgress(0.86 + progress * 0.08, "\u6b63\u5728\u6574\u7406\u4eba\u7269\u8eab\u6cd5");
    };
    this.load.on("progress", updateProgress);
    this.load.on("loaderror", this.handleBootLoadError);
    this.load.once("complete", () => {
      this.load.off("progress", updateProgress);
      this.load.off("loaderror", this.handleBootLoadError);
      if (this.blockedByErrorFallback) return;
      setDocumentLoadingProgress(0.94, "\u4eba\u7269\u8d44\u6e90\u5df2\u5c31\u7eea");
      onReady();
    });
    for (const entry of entries) {
      const key = getPlayerSpritesheetKey(entry.action, entry.direction);
      const url = resolvePlayerArtEntryUrl(entry);
      this.load.spritesheet(key, url, {
        frameWidth: PlayerFrameSize,
        frameHeight: PlayerFrameSize,
      });
    }
    recordQueuedPlayerBaseArtLoads(entries.length);
    for (const entry of this.playerWeaponVariantEntries) {
      if (typeof entry.url !== "string") continue;
      this.load.spritesheet(
        getPlayerWeaponVariantTextureKey(entry.character, entry.weapon, entry.action, entry.direction),
        resolvePlayerWeaponVariantEntryUrl(entry),
        {
          frameWidth: PlayerFrameSize,
          frameHeight: PlayerFrameSize,
        },
      );
    }
    recordQueuedPlayerWeaponVariantArtLoads(this.playerWeaponVariantEntries.length);
    this.load.start();
  }

  private getPlayerArtManifest(): PlayerArtManifest | undefined {
    const manifest = this.cache.json.get(PlayerArtManifestKey) as PlayerArtManifest | undefined;
    return manifest && Array.isArray(manifest.entries) ? manifest : undefined;
  }

  private getPlayerArtManifestEntries(manifest: PlayerArtManifest | undefined): PlayerArtManifestEntry[] {
    if (!manifest) return [];

    return (manifest.entries ?? []).filter(
      (entry) =>
        isRecord(entry) &&
        typeof entry.action === "string" &&
        typeof entry.direction === "string" &&
        isPlayerAction(entry.action) &&
        isPlayerDirection(entry.direction) &&
        (typeof entry.url === "undefined" || typeof entry.url === "string"),
    );
  }

  private getSelectedPlayerWeaponVariantEntries(weapon?: WeaponKind): PlayerWeaponVariantManifestEntry[] {
    const manifest = this.cache.json.get(PlayerWeaponVariantManifestKey) as PlayerWeaponVariantManifest | undefined;
    const selectedId = getSelectedPlayerArtVariantId();
    if (!manifest || !Array.isArray(manifest.entries) || !isPlayerArtVariantId(selectedId)) return [];
    const character = getPlayerWeaponVariantCharacterId(selectedId);

    return manifest.entries.filter(
      (entry) =>
        isRecord(entry) &&
        entry.character === character &&
        (weapon === undefined || entry.weapon === weapon) &&
        typeof entry.weapon === "string" &&
        typeof entry.action === "string" &&
        typeof entry.direction === "string" &&
        typeof entry.url === "string" &&
        isPlayerAction(entry.action) &&
        isPlayerDirection(entry.direction),
    );
  }

  private getInitialPlayerWeaponVariantEntries(
    entries: PlayerWeaponVariantManifestEntry[],
  ): PlayerWeaponVariantManifestEntry[] {
    return entries.filter((entry) => isIntegratedPlayerWeaponVariantEntry(entry) && isInitialPlayerWeaponAction(entry));
  }

  private getStoredSectStartingWeapon(): WeaponKind {
    try {
      const stored = localStorage.getItem(SectBuildStorageKey);
      return SectBuildConfigs[parseSectId(stored)].startingWeaponId;
    } catch {
      return SectBuildConfigs[parseSectId(null)].startingWeaponId;
    }
  }

  private updateIntegratedPlayerWeaponVariantAnimations(entries: PlayerWeaponVariantManifestEntry[]) {
    const keys = entries
      .filter((entry) => isIntegratedPlayerWeaponVariantEntry(entry))
      .map((entry) => getPlayerWeaponVariantAnimationKey(entry.character, entry.weapon, entry.action, entry.direction));
    setIntegratedPlayerWeaponVariantAnimationKeys(keys);
  }

  private updatePaintedPlayerActions(manifest: PlayerArtManifest | undefined, entries: PlayerArtManifestEntry[]) {
    const runDirections = new Set<PlayerDirection>();
    const attackActions: Array<{ action: PlayerAction; direction: PlayerDirection }> = [];

    for (const entry of entries) {
      if (entry.action === "run" && typeof entry.artPass === "string") {
        runDirections.add(entry.direction);
      }
      if ((entry.action === "lightAttack" || entry.action === "heavyAttack") && typeof entry.artPass === "string") {
        attackActions.push({ action: entry.action, direction: entry.direction });
      }
    }

    if (manifest?.paintedRunDirections) {
      for (const direction of manifest.paintedRunDirections) {
        if (isPlayerDirection(direction)) {
          runDirections.add(direction);
        }
      }
    }

    if (manifest?.paintedAttackDirections) {
      for (const direction of manifest.paintedAttackDirections) {
        if (isPlayerDirection(direction)) {
          attackActions.push({ action: "lightAttack", direction }, { action: "heavyAttack", direction });
        }
      }
    }

    setPaintedPlayerRunDirections([...runDirections]);
    setPaintedPlayerAttackActions(attackActions);
  }

  private createEnemyAnimations() {
    configureEnemyAnimatedArtManifest(this.cache.json.get(EnemyAnimatedArtManifestKey) as EnemyAnimatedArtManifest, {
      packMode: getEnemyAnimatedArtPackMode(),
    });
    createLoadedEnemyAnimations(this, this.startupEnemyKinds);
  }

  private createStartupTaskAnimations() {
    for (const sheet of StartupTaskSpritesheets) {
      this.createTaskSpritesheetAnimation(sheet);
    }
  }

  private createTaskSpritesheetAnimation(sheet: TaskSpritesheetConfig) {
    if (this.anims.exists(sheet.animationKey) || !this.textures.exists(sheet.key)) return;
    this.anims.create({
      key: sheet.animationKey,
      frames: this.anims.generateFrameNumbers(sheet.key, {
        start: 0,
        end: sheet.frameCount - 1,
      }),
      frameRate: sheet.frameRate,
      repeat: sheet.repeat,
    });
  }

  private createPlayerFallbackTextures() {
    for (const action of PlayerActions) {
      for (const direction of PlayerDirections) {
        const frameCount = PlayerActionFrameCounts[action];
        for (let frame = 0; frame < frameCount; frame++) {
          const key = getPlayerFallbackFrameKey(action, direction, frame);
          if (this.textures.exists(key)) continue;
          this.createPlayerFallbackFrame(key, action, direction, frame, frameCount);
        }
      }
    }
  }

  private createPlayerFallbackFrame(
    key: string,
    action: PlayerAction,
    direction: PlayerDirection,
    frame: number,
    frameCount: number,
  ) {
    const canvas = this.textures.createCanvas(key, PlayerFrameSize, PlayerFrameSize);
    const ctx = canvas?.getContext();
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, PlayerFrameSize, PlayerFrameSize);
    this.drawFallbackHero(ctx, action, direction, frame, frameCount);
    canvas.refresh();
  }

  private drawFallbackHero(
    ctx: CanvasRenderingContext2D,
    action: PlayerAction,
    direction: PlayerDirection,
    frame: number,
    frameCount: number,
  ) {
    const progress = frameCount <= 1 ? 0 : frame / (frameCount - 1);
    const angle = getPlayerDirectionAngle(direction);
    const forwardX = Math.cos(angle);
    const forwardY = Math.sin(angle);
    const sideX = -forwardY;
    const sideY = forwardX;
    const centerX = PlayerFrameSize / 2;
    const centerY = PlayerFrameSize / 2 + 8;
    const runBob = action === "run" ? Math.sin(progress * Math.PI * 2) * 3 : 0;
    const hurtPull = action === "hurt" ? -8 * (1 - progress) : 0;
    const deathTilt = action === "death" ? progress * Math.PI * 0.5 : 0;
    const baseX = centerX + forwardX * hurtPull;
    const baseY = centerY + forwardY * hurtPull + runBob;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(angle + Math.PI / 2 + deathTilt);

    ctx.fillStyle = "rgba(23, 20, 17, 0.96)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 14, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(38, 34, 27, 0.95)";
    ctx.beginPath();
    ctx.ellipse(0, -10, 11, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(157, 40, 34, 0.92)";
    ctx.beginPath();
    ctx.ellipse(-10, -8, 5, 16, 0.35, 0, Math.PI * 2);
    ctx.fill();

    const footOffset = action === "run" ? Math.sin(progress * Math.PI * 2) * 7 : 3;
    ctx.strokeStyle = "rgba(18, 16, 14, 0.85)";
    ctx.lineCap = "round";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-7, 17);
    ctx.lineTo(-8, 24 + footOffset);
    ctx.moveTo(7, 17);
    ctx.lineTo(8, 24 - footOffset);
    ctx.stroke();

    ctx.restore();

    this.drawFallbackWeapon(ctx, action, progress, centerX, centerY, forwardX, forwardY, sideX, sideY);
  }

  private drawFallbackWeapon(
    ctx: CanvasRenderingContext2D,
    action: PlayerAction,
    progress: number,
    centerX: number,
    centerY: number,
    forwardX: number,
    forwardY: number,
    sideX: number,
    sideY: number,
  ) {
    const swing =
      action === "lightAttack" ? (progress - 0.5) * 1.3 : action === "heavyAttack" ? (progress - 0.45) * 1.9 : 0;
    const reach = action === "heavyAttack" ? 46 : action === "lightAttack" ? 40 : 30;
    const weaponForwardX = forwardX * Math.cos(swing) + sideX * Math.sin(swing);
    const weaponForwardY = forwardY * Math.cos(swing) + sideY * Math.sin(swing);
    const startX = centerX + weaponForwardX * 10;
    const startY = centerY + weaponForwardY * 10;
    const endX = centerX + weaponForwardX * reach;
    const endY = centerY + weaponForwardY * reach;

    ctx.strokeStyle = "rgba(230, 220, 194, 0.95)";
    ctx.lineCap = "round";
    ctx.lineWidth = action === "heavyAttack" ? 5 : 4;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  private createPlayerAnimations() {
    let createdBaseAnimations = 0;
    for (const action of PlayerActions) {
      for (const direction of PlayerDirections) {
        const key = getPlayerAnimationKey(action, direction);
        if (this.anims.exists(key)) continue;
        this.anims.create({
          key,
          frames: this.getPlayerAnimationFrames(action, direction),
          frameRate: PlayerActionFrameRates[action],
          repeat: getPlayerAnimationRepeat(action),
        });
        createdBaseAnimations++;
      }
    }
    let createdWeaponVariantAnimations = 0;
    for (const entry of this.playerWeaponVariantEntries) {
      const key = getPlayerWeaponVariantAnimationKey(entry.character, entry.weapon, entry.action, entry.direction);
      const textureKey = getPlayerWeaponVariantTextureKey(entry.character, entry.weapon, entry.action, entry.direction);
      if (this.anims.exists(key) || !this.textures.exists(textureKey)) continue;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(textureKey, {
          start: 0,
          end: PlayerActionFrameCounts[entry.action] - 1,
        }),
        frameRate: getPlayerWeaponVariantFrameRate(entry.character, entry.weapon, entry.action, entry.direction),
        repeat: getPlayerAnimationRepeat(entry.action),
      });
      createdWeaponVariantAnimations++;
    }
    recordCreatedPlayerBaseAnimations(createdBaseAnimations);
    recordCreatedPlayerWeaponVariantAnimations(createdWeaponVariantAnimations);
  }

  private getPlayerAnimationFrames(
    action: PlayerAction,
    direction: PlayerDirection,
  ): Phaser.Types.Animations.AnimationFrame[] {
    const frameCount = PlayerActionFrameCounts[action];
    const spritesheetKey = getPlayerSpritesheetKey(action, direction);
    if (this.textures.exists(spritesheetKey)) {
      return this.anims.generateFrameNumbers(spritesheetKey, { start: 0, end: frameCount - 1 });
    }

    return Array.from({ length: frameCount }, (_, frame) => ({
      key: getPlayerFallbackFrameKey(action, direction, frame),
    }));
  }

  private createPaperTexture() {
    const canvas = this.textures.createCanvas("paper", 512, 512);
    const ctx = canvas?.getContext();
    if (!canvas || !ctx) return;

    ctx.fillStyle = "#d8cfb9";
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 3000; i++) {
      const alpha = Phaser.Math.FloatBetween(0.018, 0.075);
      const shade = Phaser.Math.Between(105, 175);
      ctx.fillStyle = `rgba(${shade}, ${shade - 12}, ${shade - 34}, ${alpha})`;
      ctx.fillRect(Phaser.Math.Between(0, 511), Phaser.Math.Between(0, 511), 1, 1);
    }

    for (let i = 0; i < 30; i++) {
      ctx.strokeStyle = `rgba(58, 54, 42, ${Phaser.Math.FloatBetween(0.025, 0.08)})`;
      ctx.lineWidth = Phaser.Math.FloatBetween(1, 4);
      ctx.beginPath();
      ctx.moveTo(Phaser.Math.Between(0, 512), Phaser.Math.Between(0, 512));
      ctx.bezierCurveTo(
        Phaser.Math.Between(0, 512),
        Phaser.Math.Between(0, 512),
        Phaser.Math.Between(0, 512),
        Phaser.Math.Between(0, 512),
        Phaser.Math.Between(0, 512),
        Phaser.Math.Between(0, 512),
      );
      ctx.stroke();
    }

    canvas.refresh();
    this.fillPaperProgressive(canvas, ctx);
  }

  private fillPaperProgressive(canvas: Phaser.Textures.CanvasTexture, ctx: CanvasRenderingContext2D) {
    let remainingDots = 4000;
    let remainingCurves = 30;
    const batchSize = 500;
    const fillBatch = () => {
      const dotsThisBatch = Math.min(batchSize, remainingDots);
      for (let i = 0; i < dotsThisBatch; i++) {
        const alpha = Phaser.Math.FloatBetween(0.018, 0.075);
        const shade = Phaser.Math.Between(105, 175);
        ctx.fillStyle = `rgba(${shade}, ${shade - 12}, ${shade - 34}, ${alpha})`;
        ctx.fillRect(Phaser.Math.Between(0, 511), Phaser.Math.Between(0, 511), 1, 1);
      }
      remainingDots -= dotsThisBatch;

      const curvesThisBatch = Math.min(5, remainingCurves);
      for (let i = 0; i < curvesThisBatch; i++) {
        ctx.strokeStyle = `rgba(58, 54, 42, ${Phaser.Math.FloatBetween(0.025, 0.08)})`;
        ctx.lineWidth = Phaser.Math.FloatBetween(1, 4);
        ctx.beginPath();
        ctx.moveTo(Phaser.Math.Between(0, 512), Phaser.Math.Between(0, 512));
        ctx.bezierCurveTo(
          Phaser.Math.Between(0, 512),
          Phaser.Math.Between(0, 512),
          Phaser.Math.Between(0, 512),
          Phaser.Math.Between(0, 512),
          Phaser.Math.Between(0, 512),
          Phaser.Math.Between(0, 512),
        );
        ctx.stroke();
      }
      remainingCurves -= curvesThisBatch;

      canvas.refresh();

      if (remainingDots > 0 || remainingCurves > 0) {
        this.time.delayedCall(16, fillBatch);
      }
    };

    this.time.delayedCall(32, fillBatch);
  }

  private createBrushTextures() {
    const circle = this.textures.createCanvas("ink-dot", 96, 96);
    const ctx = circle?.getContext();
    if (circle && ctx) {
      const gradient = ctx.createRadialGradient(48, 48, 4, 48, 48, 46);
      gradient.addColorStop(0, "rgba(16, 15, 13, 0.94)");
      gradient.addColorStop(0.62, "rgba(16, 15, 13, 0.48)");
      gradient.addColorStop(1, "rgba(16, 15, 13, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(48, 48, 46, 0, Math.PI * 2);
      ctx.fill();
      circle.refresh();
    }

    const slash = this.textures.createCanvas("ink-slash", 220, 72);
    const slashCtx = slash?.getContext();
    if (slash && slashCtx) {
      slashCtx.strokeStyle = "rgba(18, 17, 14, 0.84)";
      slashCtx.lineCap = "round";
      for (let i = 0; i < 8; i++) {
        slashCtx.lineWidth = Phaser.Math.Between(5, 14);
        slashCtx.beginPath();
        slashCtx.moveTo(16, Phaser.Math.Between(32, 48));
        slashCtx.quadraticCurveTo(100, Phaser.Math.Between(0, 22), 204, Phaser.Math.Between(24, 44));
        slashCtx.stroke();
      }
      slash.refresh();
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isInitialPlayerWeaponAction(entry: PlayerWeaponVariantManifestEntry): boolean {
  return entry.action === "idle" || entry.action === "run" || entry.action === "lightAttack";
}
