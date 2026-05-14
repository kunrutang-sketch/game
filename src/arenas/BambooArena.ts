import Phaser from "phaser";
import { Arena } from "./Arena";
import { DefaultBambooArenaBackgroundId, type ArenaBackgroundId } from "../assets/BackgroundArt";

/** 竹林竞技场 — 默认场景 */
export class BambooArena extends Arena {
  constructor(
    scene: Phaser.Scene,
    arena: Phaser.Geom.Rectangle,
    private readonly configuredBackgroundId: ArenaBackgroundId = DefaultBambooArenaBackgroundId,
  ) {
    super(scene, arena);
  }

  createGround(): void {
    this.createImageBackground(this.configuredBackgroundId);

    const border = this.scene.add.graphics().setDepth(-10);
    border.lineStyle(4, 0x262018, 0.55);
    border.strokeRect(this.arena.x + 10, this.arena.y + 10, this.arena.width - 20, this.arena.height - 20);
  }

  createDecorations(): void {
    if (!this.isLargeWorld()) return;

    const roads = this.scene.add.graphics().setDepth(-12);
    roads.lineStyle(28, 0xbca77c, 0.16);
    roads.lineBetween(this.arena.left + 360, -220, this.arena.right - 420, 180);
    roads.lineBetween(-280, this.arena.top + 360, 220, this.arena.bottom - 420);
    roads.lineStyle(10, 0x6b5a3d, 0.12);
    roads.lineBetween(this.arena.left + 360, -220, this.arena.right - 420, 180);
    roads.lineBetween(-280, this.arena.top + 360, 220, this.arena.bottom - 420);

    const groves = [
      { x: -2200, y: -1680, tint: 0x496b42 },
      { x: 2140, y: -1460, tint: 0x587846 },
      { x: -1940, y: 1880, tint: 0x3f6246 },
      { x: 2060, y: 1740, tint: 0x63733e },
      { x: -320, y: -2140, tint: 0x48664a },
      { x: 1420, y: 620, tint: 0x6f6f42 },
    ];

    for (const grove of groves) {
      this.scene.add.circle(grove.x, grove.y, 210, grove.tint, 0.12).setDepth(-11);
      this.scene.add.circle(grove.x - 120, grove.y + 60, 96, grove.tint, 0.16).setDepth(-10);
      this.scene.add.circle(grove.x + 126, grove.y - 78, 118, grove.tint, 0.14).setDepth(-10);
      this.scene.add.rectangle(grove.x, grove.y + 178, 280, 20, 0x2f281d, 0.08).setDepth(-10);
    }
  }

  createTitle(): void {
    this.scene.add
      .text(-80, this.arena.top + 42, "墨影江湖", {
        fontFamily: "KaiTi, STKaiti, serif",
        fontSize: "34px",
        color: "#33281d",
      })
      .setAlpha(0.62)
      .setPosition(-80, this.isLargeWorld() ? -260 : this.arena.top + 42);
  }
}
