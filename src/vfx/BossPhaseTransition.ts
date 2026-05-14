import type { Scene } from "phaser";
import type { EnemyKind } from "../config/GameConfig";
import type { NightlordId } from "../game/NightlordConfig";

export interface BossPhaseTransitionConfig {
  nightlordId: NightlordId;
  phase: number;
  bossName: string;
  phaseLabel: string;
  subtitle?: string;
  detail?: string;
  transitionDurationMs: number;
}

export interface BossPhaseTransitionBossLike {
  readonly kind: EnemyKind;
  readonly label?: string;
}

export class BossPhaseTransitionVFX {
  private scene: Scene;
  private overlay: Phaser.GameObjects.Rectangle | null = null;
  private cardBand: Phaser.GameObjects.Rectangle | null = null;
  private titleText: Phaser.GameObjects.Text | null = null;
  private phaseText: Phaser.GameObjects.Text | null = null;
  private subtitleText: Phaser.GameObjects.Text | null = null;
  private detailText: Phaser.GameObjects.Text | null = null;
  private particles: Phaser.GameObjects.Particles.ParticleEmitter[] = [];

  constructor(scene: Scene) {
    this.scene = scene;
  }

  playTransition(config: BossPhaseTransitionConfig, onComplete: () => void): void {
    const { nightlordId, phase, bossName, phaseLabel, subtitle, detail, transitionDurationMs } = config;

    this.createOverlay(nightlordId);
    this.createTitleText(bossName, phaseLabel, subtitle, detail);
    this.createPhaseEffects(nightlordId, phase);

    this.scene.time.delayedCall(transitionDurationMs, () => {
      this.cleanup();
      onComplete();
    });
  }

  private createOverlay(nightlordId: NightlordId): void {
    const camera = this.scene.cameras.main;
    const color = this.getOverlayColor(nightlordId);

    this.overlay = this.scene.add.rectangle(camera.centerX, camera.centerY, camera.width, camera.height, color, 0);
    this.overlay.setScrollFactor(0);
    this.overlay.setDepth(9999);

    this.scene.tweens.add({
      targets: this.overlay,
      alpha: 0.7,
      duration: 400,
      ease: "Cubic.easeIn",
      yoyo: true,
      hold: 400,
    });
  }

  private createTitleText(bossName: string, phaseLabel: string, subtitle?: string, detail?: string): void {
    const camera = this.scene.cameras.main;

    this.cardBand = this.scene.add.rectangle(camera.centerX, camera.centerY, camera.width, 184, 0x080706, 0.72);
    this.cardBand.setScrollFactor(0);
    this.cardBand.setDepth(9999);
    this.cardBand.setAlpha(0);
    this.scene.tweens.add({
      targets: this.cardBand,
      alpha: 0.72,
      duration: 260,
      ease: "Cubic.easeOut",
    });

    this.titleText = this.scene.add.text(camera.centerX, camera.centerY - 54, bossName, {
      fontSize: "46px",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 8,
      fontFamily: "serif",
    });
    this.titleText.setOrigin(0.5);
    this.titleText.setScrollFactor(0);
    this.titleText.setDepth(10000);
    this.titleText.setAlpha(0);
    this.titleText.setScale(0.5);

    this.scene.tweens.add({
      targets: this.titleText,
      alpha: 1,
      scale: 1,
      duration: 600,
      ease: "Back.easeOut",
    });

    this.phaseText = this.scene.add.text(camera.centerX, camera.centerY + 4, phaseLabel, {
      fontSize: "30px",
      color: "#ffcc00",
      stroke: "#000000",
      strokeThickness: 6,
      fontFamily: "serif",
    });
    this.phaseText.setOrigin(0.5);
    this.phaseText.setScrollFactor(0);
    this.phaseText.setDepth(10000);
    this.phaseText.setAlpha(0);

    this.scene.tweens.add({
      targets: this.phaseText,
      alpha: 1,
      duration: 400,
      delay: 300,
      ease: "Cubic.easeOut",
    });

    if (subtitle) {
      this.subtitleText = this.scene.add.text(camera.centerX, camera.centerY + 44, subtitle, {
        fontSize: "18px",
        color: "#d8bd83",
        stroke: "#000000",
        strokeThickness: 4,
        fontFamily: "serif",
      });
      this.subtitleText.setOrigin(0.5);
      this.subtitleText.setScrollFactor(0);
      this.subtitleText.setDepth(10000);
      this.subtitleText.setAlpha(0);
      this.scene.tweens.add({
        targets: this.subtitleText,
        alpha: 1,
        duration: 360,
        delay: 420,
        ease: "Cubic.easeOut",
      });
    }

    if (detail) {
      this.detailText = this.scene.add.text(camera.centerX, camera.centerY + 74, detail, {
        fontSize: "14px",
        color: "#b7a38c",
        stroke: "#000000",
        strokeThickness: 3,
        fontFamily: "serif",
      });
      this.detailText.setOrigin(0.5);
      this.detailText.setScrollFactor(0);
      this.detailText.setDepth(10000);
      this.detailText.setAlpha(0);
      this.scene.tweens.add({
        targets: this.detailText,
        alpha: 1,
        duration: 320,
        delay: 560,
        ease: "Cubic.easeOut",
      });
    }

    this.scene.tweens.add({
      targets: [this.titleText, this.phaseText, this.subtitleText, this.detailText, this.cardBand].filter(Boolean),
      alpha: 0,
      duration: 400,
      delay: 1400,
      ease: "Cubic.easeIn",
    });
  }

  private createPhaseEffects(nightlordId: NightlordId, _phase: number): void {
    const camera = this.scene.cameras.main;

    switch (nightlordId) {
      case "inkBlade":
        this.createInkWashEffect(camera);
        break;
      case "bloodMoonGeneral":
        this.createBloodMoonEffect(camera);
        break;
      case "emptyTempleAbbot":
        this.createGoldenBellEffect(camera);
        break;
    }
  }

  private createInkWashEffect(camera: Phaser.Cameras.Scene2D.Camera): void {
    const inkSplash = this.scene.add.circle(camera.centerX, camera.centerY, 50, 0x000000, 0.8);
    inkSplash.setScrollFactor(0);
    inkSplash.setDepth(9998);

    this.scene.tweens.add({
      targets: inkSplash,
      scale: 20,
      alpha: 0,
      duration: 1000,
      ease: "Cubic.easeOut",
      onComplete: () => {
        inkSplash.destroy();
      },
    });
  }

  private createBloodMoonEffect(camera: Phaser.Cameras.Scene2D.Camera): void {
    const bloodOverlay = this.scene.add.rectangle(
      camera.centerX,
      camera.centerY,
      camera.width,
      camera.height,
      0xff0000,
      0,
    );
    bloodOverlay.setScrollFactor(0);
    bloodOverlay.setDepth(9998);

    this.scene.tweens.add({
      targets: bloodOverlay,
      alpha: 0.3,
      duration: 500,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        bloodOverlay.destroy();
      },
    });
  }

  private createGoldenBellEffect(camera: Phaser.Cameras.Scene2D.Camera): void {
    const goldenRing = this.scene.add.circle(camera.centerX, camera.centerY, 100, 0xffd700, 0);
    goldenRing.setStrokeStyle(4, 0xffd700, 1);
    goldenRing.setScrollFactor(0);
    goldenRing.setDepth(9998);

    this.scene.tweens.add({
      targets: goldenRing,
      scale: 3,
      alpha: { from: 1, to: 0 },
      duration: 1200,
      ease: "Cubic.easeOut",
      onComplete: () => {
        goldenRing.destroy();
      },
    });
  }

  private getOverlayColor(nightlordId: NightlordId): number {
    switch (nightlordId) {
      case "inkBlade":
        return 0x000000;
      case "bloodMoonGeneral":
        return 0x8b0000;
      case "emptyTempleAbbot":
        return 0xffd700;
      default:
        return 0x000000;
    }
  }

  private cleanup(): void {
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = null;
    }
    if (this.cardBand) {
      this.cardBand.destroy();
      this.cardBand = null;
    }
    if (this.titleText) {
      this.titleText.destroy();
      this.titleText = null;
    }
    if (this.phaseText) {
      this.phaseText.destroy();
      this.phaseText = null;
    }
    if (this.subtitleText) {
      this.subtitleText.destroy();
      this.subtitleText = null;
    }
    if (this.detailText) {
      this.detailText.destroy();
      this.detailText = null;
    }
    this.particles.forEach((p) => p.stop());
    this.particles = [];
  }

  destroy(): void {
    this.cleanup();
  }
}

/**
 * 辅助函数：播放Boss转阶段演出
 */
export function playBossPhaseTransition(
  scene: Scene,
  boss: BossPhaseTransitionBossLike,
  phase: number,
  phaseLabel: string,
  subtitle?: string,
  detail?: string,
): void {
  const vfx = new BossPhaseTransitionVFX(scene);
  vfx.playTransition(
    {
      nightlordId: getNightlordIdForBossKind(boss.kind),
      phase,
      bossName: boss.label || "Boss",
      phaseLabel,
      subtitle,
      detail,
      transitionDurationMs: 2000,
    },
    () => {
      vfx.destroy();
    },
  );
}

function getNightlordIdForBossKind(kind: EnemyKind): NightlordId {
  switch (kind) {
    case "inkBladeNightlord":
      return "inkBlade";
    case "bloodMoonGeneral":
      return "bloodMoonGeneral";
    case "emptyTempleAbbot":
      return "emptyTempleAbbot";
    default:
      return "inkBlade";
  }
}
