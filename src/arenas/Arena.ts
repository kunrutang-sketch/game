import Phaser from "phaser";
import {
  getArenaBackgroundTimeFrame,
  TimeOfDayFadeMs,
  type ArenaBackgroundFrameEntry,
  type ArenaBackgroundId,
  type TimeOfDayId,
} from "../assets/BackgroundArt";
import type { Player } from "../entities/Player";
import {
  selectSpawnRegion,
  type SpawnRegion,
  type SpawnSelection,
  type SpawnSelectionOptions,
} from "../game/SpawnSelection";

export type MapSpawnRegion = SpawnRegion;
export type MapSpawnSelection = SpawnSelection;

export interface MapRouteAnchor {
  id: string;
  label: string;
  x: number;
  y: number;
}

/** 竞技场基类 — 定义竞技场创建接口 */
export abstract class Arena {
  private backgroundId: ArenaBackgroundId | null = null;
  private backgroundImage: Phaser.GameObjects.Image | null = null;
  private backgroundTimeOfDay: TimeOfDayId = "dawn";

  constructor(
    protected scene: Phaser.Scene,
    protected arena: Phaser.Geom.Rectangle,
  ) {}

  abstract createGround(): void;
  abstract createDecorations(): void;
  abstract createTitle(): void;

  protected createImageBackground(
    backgroundId: ArenaBackgroundId,
    fallbackTint?: number,
    timeOfDay: TimeOfDayId = "dawn",
  ): boolean {
    this.backgroundId = backgroundId;
    this.backgroundTimeOfDay = timeOfDay;
    const frame = this.getAvailableFrame(backgroundId, timeOfDay);
    if (this.isLargeWorld()) {
      this.createPaperBackground(fallbackTint);
    }
    if (frame) {
      this.backgroundImage = this.createBackgroundImage(frame, 1);
      return true;
    }

    if (!this.isLargeWorld()) {
      this.createPaperBackground(fallbackTint);
    }
    return false;
  }

  setTimeOfDay(timeOfDay: TimeOfDayId, fadeMs = TimeOfDayFadeMs): void {
    if (!this.backgroundId || !this.backgroundImage || this.backgroundTimeOfDay === timeOfDay) return;

    const frame = this.getAvailableFrame(this.backgroundId, timeOfDay);
    if (!frame) return;

    const previous = this.backgroundImage;
    const next = this.createBackgroundImage(frame, fadeMs > 0 ? 0 : 1);
    this.backgroundImage = next;
    this.backgroundTimeOfDay = timeOfDay;

    if (fadeMs <= 0) {
      previous.destroy();
      return;
    }

    this.scene.tweens.add({
      targets: next,
      alpha: 1,
      duration: fadeMs,
    });
    this.scene.tweens.add({
      targets: previous,
      alpha: 0,
      duration: fadeMs,
      onComplete: () => {
        previous.destroy();
      },
    });
  }

  getTimeOfDay(): TimeOfDayId {
    return this.backgroundTimeOfDay;
  }

  getCollisionLayer(): Phaser.Tilemaps.TilemapLayer | null {
    return null;
  }

  isPointWalkable(_x: number, _y: number): boolean {
    return true;
  }

  getRouteAnchors(): MapRouteAnchor[] {
    return [];
  }

  getSpawnRegions(): MapSpawnRegion[] {
    return [
      {
        id: "default_spawn",
        label: "默认出生点",
        x: 0,
        y: 120,
        width: 0,
        height: 0,
        role: "solo",
      },
    ];
  }

  getPlayerSpawnSelection(options: SpawnSelectionOptions = {}): MapSpawnSelection {
    const selection = selectSpawnRegion(this.getSpawnRegions(), options);
    if (selection) return selection;

    const fallback = this.getFallbackSpawnRegion();
    return {
      region: fallback,
      position: { x: fallback.x, y: fallback.y },
      poolIndex: 0,
    };
  }

  private getAvailableFrame(backgroundId: ArenaBackgroundId, timeOfDay: TimeOfDayId) {
    const requested = getArenaBackgroundTimeFrame(backgroundId, timeOfDay);
    if (this.scene.textures.exists(requested.key)) return requested;

    const dawn = getArenaBackgroundTimeFrame(backgroundId, "dawn");
    return this.scene.textures.exists(dawn.key) ? dawn : null;
  }

  private createBackgroundImage(frame: ArenaBackgroundFrameEntry, alpha: number): Phaser.GameObjects.Image {
    const scale = this.isLargeWorld()
      ? Math.min(1.35, Math.max(1, Math.min(this.arena.width / frame.width, this.arena.height / frame.height) * 0.34))
      : undefined;
    return this.scene.add
      .image(0, 0, frame.key)
      .setDepth(-20)
      .setAlpha(alpha)
      .setScale(scale ?? this.arena.width / frame.width, scale ?? this.arena.height / frame.height);
  }

  protected isLargeWorld(): boolean {
    return this.arena.width > 2200 || this.arena.height > 1800;
  }

  private createPaperBackground(fallbackTint?: number): Phaser.GameObjects.TileSprite {
    const centerX = this.arena.x + this.arena.width / 2;
    const centerY = this.arena.y + this.arena.height / 2;
    const fallback = this.scene.add
      .tileSprite(centerX, centerY, this.arena.width + 960, this.arena.height + 960, "paper")
      .setDepth(-30);
    if (typeof fallbackTint === "number") {
      fallback.setTint(fallbackTint);
    }
    return fallback;
  }

  /** 获取玩家在此竞技场的初始位置 */
  getPlayerSpawn(options: SpawnSelectionOptions = {}): { x: number; y: number } {
    return this.getPlayerSpawnSelection(options).position;
  }

  /** 每帧更新竞技场特殊效果（如冰面滑行） */
  applyPlayerMovement(player: Player, axis: { x: number; y: number }, speed: number): void {
    player.setVelocity(axis.x * speed, axis.y * speed);
  }

  update(_player: Player, _time: number, _delta: number): void {}

  private getFallbackSpawnRegion(): MapSpawnRegion {
    return {
      id: "fallback_spawn",
      label: "备用出生点",
      x: 0,
      y: 120,
      width: 0,
      height: 0,
      role: "solo",
    };
  }
}
