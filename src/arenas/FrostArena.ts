import Phaser from "phaser";
import { Arena } from "./Arena";
import { DefaultFrostArenaBackgroundId, type ArenaBackgroundId } from "../assets/BackgroundArt";
import {
  getEnabledMapArtEntries,
  getMapArtSurfaceThemeIdForBackground,
  NightReignArtManifestKey,
  type MapArtLoadedPlacement,
  type MapArtManifest,
} from "../assets/MapArt";
import type { Player } from "../entities/Player";
import { createBiomeCollisionGrid } from "../game/BiomeCollision";
import {
  isTileCollisionPointWalkable,
  resolveTileCollisionMovement,
  type TileCollisionGrid,
  type TileCollisionPoint,
} from "../game/TileCollision";

/** Frost arena: low-friction movement on an icy generated background. */
export class FrostArena extends Arena {
  private iceOverlay!: Phaser.GameObjects.TileSprite;
  private hasGeneratedBackground = false;
  private collisionGrid: TileCollisionGrid | null = null;
  private lastWalkablePoint: TileCollisionPoint | null = null;

  constructor(
    scene: Phaser.Scene,
    arena: Phaser.Geom.Rectangle,
    private readonly configuredBackgroundId: ArenaBackgroundId = DefaultFrostArenaBackgroundId,
  ) {
    super(scene, arena);
  }

  createGround(): void {
    const surfaceThemeId = getMapArtSurfaceThemeIdForBackground(this.configuredBackgroundId);
    this.collisionGrid = createBiomeCollisionGrid(surfaceThemeId, this.arena);
    this.hasGeneratedBackground =
      this.createMapArt() || this.createImageBackground(this.configuredBackgroundId, 0xc8d8e8);

    this.iceOverlay = this.scene.add
      .tileSprite(0, 0, this.arena.width + 960, this.arena.height + 720, "paper")
      .setDepth(-19)
      .setAlpha(this.hasGeneratedBackground ? 0.08 : 0.15)
      .setTint(0x8ab4d0);

    const border = this.scene.add.graphics().setDepth(-10);
    border.lineStyle(4, 0x1a2a3a, 0.55);
    border.strokeRect(this.arena.x + 10, this.arena.y + 10, this.arena.width - 20, this.arena.height - 20);
    if (this.hasGeneratedBackground) return;

    border.lineStyle(1, 0x4a6a8a, 0.2);
    for (let x = this.arena.left + 110; x < this.arena.right; x += 140) {
      border.lineBetween(x, this.arena.top + 28, x + Phaser.Math.Between(-36, 36), this.arena.bottom - 28);
    }
  }

  createDecorations(): void {
    if (this.hasGeneratedBackground) return;

    for (let i = 0; i < 30; i++) {
      const x = Phaser.Math.Between(this.arena.left + 30, this.arena.right - 30);
      const y = Phaser.Math.Between(this.arena.top + 30, this.arena.bottom - 30);
      const crack = this.scene.add.graphics().setDepth(-5);
      crack.lineStyle(Phaser.Math.Between(1, 3), 0x5a7a9a, Phaser.Math.FloatBetween(0.15, 0.35));
      crack.lineBetween(x, y, x + Phaser.Math.Between(-60, 60), y + Phaser.Math.Between(-60, 60));
      crack.lineStyle(1, 0x5a7a9a, Phaser.Math.FloatBetween(0.1, 0.2));
      crack.lineBetween(
        x + Phaser.Math.Between(-30, 30),
        y + Phaser.Math.Between(-30, 30),
        x + Phaser.Math.Between(-80, 80),
        y + Phaser.Math.Between(-80, 80),
      );
    }

    for (let i = 0; i < 8; i++) {
      const x = Phaser.Math.Between(this.arena.left + 100, this.arena.right - 100);
      const y = Phaser.Math.Between(this.arena.top + 100, this.arena.bottom - 100);
      this.scene.add
        .circle(x, y, Phaser.Math.Between(20, 50), 0xd0e0f0, Phaser.Math.FloatBetween(0.04, 0.1))
        .setDepth(-4);
    }
  }

  createTitle(): void {
    this.scene.add
      .text(-80, this.arena.top + 42, "寒潭月夜", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "34px",
        color: "#2a3a4a",
      })
      .setAlpha(0.62);
  }

  getPlayerSpawn(): { x: number; y: number } {
    return { x: 0, y: 120 };
  }

  isPointWalkable(x: number, y: number): boolean {
    return isTileCollisionPointWalkable(this.collisionGrid, x, y);
  }

  applyPlayerMovement(player: Player, axis: { x: number; y: number }, speed: number): void {
    if (axis.x !== 0 || axis.y !== 0) {
      player.setVelocity(axis.x * speed, axis.y * speed);
    }
  }

  update(player: Player, _time: number, delta: number): void {
    const body = player.body.body;
    if (body && (player.state === "idle" || player.state === "guard")) {
      const friction = Math.pow(0.998, delta / 16);
      body.velocity.x *= friction;
      body.velocity.y *= friction;
      if (Math.abs(body.velocity.x) < 4) body.velocity.x = 0;
      if (Math.abs(body.velocity.y) < 4) body.velocity.y = 0;
    }
    this.resolvePlayerCollision(player);
  }

  private createMapArt(): boolean {
    const manifest = this.scene.cache.json.get(NightReignArtManifestKey) as MapArtManifest | undefined;
    const surfaceThemeId = getMapArtSurfaceThemeIdForBackground(this.configuredBackgroundId);
    const entries = getEnabledMapArtEntries(manifest, { surfaceThemeId }).filter(
      (entry) => entry.layer === "base" && this.scene.textures.exists(entry.key),
    );
    if (!manifest || entries.length === 0) return false;

    for (const entry of entries) {
      this.createMapArtImage(entry);
    }
    return true;
  }

  private createMapArtImage(entry: MapArtLoadedPlacement): Phaser.GameObjects.Image {
    const image = this.scene.add
      .image(entry.x, entry.y, entry.key)
      .setOrigin(0, 0)
      .setDepth(entry.depth ?? -29)
      .setAlpha(Phaser.Math.Clamp(entry.alpha ?? 1, 0, 1));
    image.displayWidth = entry.width;
    image.displayHeight = entry.height;
    return image;
  }

  private resolvePlayerCollision(player: Player): void {
    const grid = this.collisionGrid;
    if (!grid) return;

    const current = { x: player.body.x, y: player.body.y };
    if (isTileCollisionPointWalkable(grid, current.x, current.y)) {
      this.lastWalkablePoint = current;
      return;
    }

    const previous = this.lastWalkablePoint ?? current;
    const resolved = resolveTileCollisionMovement(grid, previous, current);
    player.body.setPosition(resolved.x, resolved.y);
    player.setVelocity(0, 0);
    if (isTileCollisionPointWalkable(grid, resolved.x, resolved.y)) {
      this.lastWalkablePoint = resolved;
    }
  }
}
