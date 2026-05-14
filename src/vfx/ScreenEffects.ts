import type { Scene } from "phaser";

export type ScreenEffectType = "inkWash" | "redTint" | "goldGlow" | "lowHealthPulse" | "slowMotion";

export class ScreenEffects {
  private scene: Scene;
  private overlays: Map<ScreenEffectType, Phaser.GameObjects.Rectangle> = new Map();
  private vignetteGraphics: Phaser.GameObjects.Graphics | null = null;
  private timeScale: number = 1;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  playInkWash(durationMs: number): void {
    this.playOverlayEffect("inkWash", 0x000000, 0.8, durationMs);
  }

  playRedTint(durationMs: number): void {
    this.playOverlayEffect("redTint", 0xff0000, 0.4, durationMs);
  }

  playGoldGlow(durationMs: number): void {
    this.playOverlayEffect("goldGlow", 0xffd700, 0.3, durationMs);
  }

  private playOverlayEffect(type: ScreenEffectType, color: number, maxAlpha: number, durationMs: number): void {
    this.clearOverlay(type);

    const camera = this.scene.cameras.main;
    const overlay = this.scene.add.rectangle(camera.centerX, camera.centerY, camera.width, camera.height, color, 0);
    overlay.setScrollFactor(0);
    overlay.setDepth(9500);

    this.overlays.set(type, overlay);

    this.scene.tweens.add({
      targets: overlay,
      alpha: maxAlpha,
      duration: durationMs * 0.3,
      ease: "Cubic.easeIn",
      yoyo: true,
      hold: durationMs * 0.4,
      onComplete: () => {
        this.clearOverlay(type);
      },
    });
  }

  startLowHealthPulse(): void {
    if (this.overlays.has("lowHealthPulse")) return;

    const camera = this.scene.cameras.main;
    const vignette = this.scene.add.rectangle(camera.centerX, camera.centerY, camera.width, camera.height, 0xff0000, 0);
    vignette.setScrollFactor(0);
    vignette.setDepth(9400);

    this.overlays.set("lowHealthPulse", vignette);

    this.scene.tweens.add({
      targets: vignette,
      alpha: { from: 0, to: 0.25 },
      duration: 800,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
    });
  }

  stopLowHealthPulse(): void {
    this.clearOverlay("lowHealthPulse");
  }

  setSlowMotion(enabled: boolean, timeScale: number = 0.5): void {
    if (enabled) {
      this.timeScale = this.scene.time.timeScale;
      this.scene.time.timeScale = timeScale;
      this.scene.physics.world.timeScale = 1 / timeScale;
    } else {
      this.scene.time.timeScale = this.timeScale;
      this.scene.physics.world.timeScale = 1;
    }
  }

  flashScreen(color: number, durationMs: number): void {
    const camera = this.scene.cameras.main;
    camera.flash(durationMs, (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff);
  }

  shakeScreen(intensity: number, durationMs: number): void {
    const camera = this.scene.cameras.main;
    camera.shake(durationMs, intensity);
  }

  private clearOverlay(type: ScreenEffectType): void {
    const overlay = this.overlays.get(type);
    if (overlay) {
      this.scene.tweens.killTweensOf(overlay);
      overlay.destroy();
      this.overlays.delete(type);
    }
  }

  clearAll(): void {
    this.overlays.forEach((overlay, type) => {
      this.clearOverlay(type);
    });
    this.setSlowMotion(false);
  }

  destroy(): void {
    this.clearAll();
  }
}

export class UltimateSkillVFX {
  private scene: Scene;
  private screenEffects: ScreenEffects;

  constructor(scene: Scene, screenEffects: ScreenEffects) {
    this.scene = scene;
    this.screenEffects = screenEffects;
  }

  playUltimateCast(
    ultimateName: string,
    screenEffect: "inkWash" | "redTint" | "goldGlow",
    castDurationMs: number,
  ): void {
    switch (screenEffect) {
      case "inkWash":
        this.screenEffects.playInkWash(castDurationMs);
        break;
      case "redTint":
        this.screenEffects.playRedTint(castDurationMs);
        break;
      case "goldGlow":
        this.screenEffects.playGoldGlow(castDurationMs);
        break;
    }

    this.screenEffects.setSlowMotion(true, 0.3);

    this.showUltimateName(ultimateName, castDurationMs);

    this.scene.time.delayedCall(castDurationMs, () => {
      this.screenEffects.setSlowMotion(false);
    });
  }

  private showUltimateName(name: string, durationMs: number): void {
    const camera = this.scene.cameras.main;

    const text = this.scene.add.text(camera.centerX, camera.centerY, name, {
      fontSize: "72px",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 10,
      fontFamily: "serif",
    });
    text.setOrigin(0.5);
    text.setScrollFactor(0);
    text.setDepth(10000);
    text.setAlpha(0);
    text.setScale(0.5);

    this.scene.tweens.add({
      targets: text,
      alpha: 1,
      scale: 1.2,
      duration: durationMs * 0.4,
      ease: "Back.easeOut",
    });

    this.scene.tweens.add({
      targets: text,
      alpha: 0,
      scale: 1.5,
      duration: durationMs * 0.3,
      delay: durationMs * 0.5,
      ease: "Cubic.easeIn",
      onComplete: () => {
        text.destroy();
      },
    });
  }
}

/**
 * 辅助函数：显示屏幕特效
 */
export function showScreenEffect(
  scene: Scene,
  effectType: "flash" | "shake" | "vignette" | "slowMotion",
  params: { color?: number; intensity?: number; duration?: number; timeScale?: number },
): void {
  const camera = scene.cameras.main;

  switch (effectType) {
    case "flash":
      if (params.color !== undefined && params.duration !== undefined) {
        camera.flash(params.duration, (params.color >> 16) & 0xff, (params.color >> 8) & 0xff, params.color & 0xff);
      }
      break;

    case "shake":
      if (params.intensity !== undefined && params.duration !== undefined) {
        camera.shake(params.duration, params.intensity / 1000);
      }
      break;

    case "vignette":
      if (params.color !== undefined && params.intensity !== undefined) {
        const vignette = scene.add.rectangle(
          camera.centerX,
          camera.centerY,
          camera.width,
          camera.height,
          params.color,
          0,
        );
        vignette.setScrollFactor(0);
        vignette.setDepth(9400);

        scene.tweens.add({
          targets: vignette,
          alpha: params.intensity,
          duration: 300,
          ease: "Cubic.easeIn",
        });
      }
      break;

    case "slowMotion":
      if (params.timeScale !== undefined) {
        scene.time.timeScale = params.timeScale;
        scene.physics.world.timeScale = 1 / params.timeScale;
      }
      break;
  }
}
