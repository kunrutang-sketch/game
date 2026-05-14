import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { EnemyConfigs } from "../../config/GameConfig";
import {
  configureEnemyAnimatedArtManifest,
  EnemyAnimatedArtManifestUrl,
  EnemyArtKinds,
  EnemyDirections,
  EnemyFrameSize,
  EnemyProceduralFallbackKinds,
  EnemyRunFrameCount,
  getEnemyAttackAnimationKey,
  getEnemyAttackSpritesheetKey,
  getEnemyAttackSpritesheetUrl,
  getEnemyDirectionFromAngle,
  getEnemyRunSpritesheetUrl,
  getEnemyRunSpritesheetKey,
  getEnemyTextureKey,
  getEnemyTextureUrl,
  getEnemyAnimatedArtRuntimeState,
  resetEnemyAnimatedArtManifestForTest,
} from "../EnemyArt";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

interface ExpectedEnemyAsset {
  readonly url: string;
  readonly expectedHeight: number;
  readonly expectedFrameWidth: number;
  readonly minFrameCount: number;
  readonly maxFrameCount: number;
}

describe("EnemyArt", () => {
  afterEach(() => {
    resetEnemyAnimatedArtManifestForTest();
  });

  it("describes every enemy kind and 8-direction set", () => {
    expect([...EnemyArtKinds, ...EnemyProceduralFallbackKinds].sort()).toEqual(Object.keys(EnemyConfigs).sort());
    expect(new Set(EnemyArtKinds).size).toBe(EnemyArtKinds.length);
    expect(new Set(EnemyProceduralFallbackKinds).size).toBe(EnemyProceduralFallbackKinds.length);
    expect(EnemyDirections).toEqual(["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"]);
  });

  it("uses stable snake-case texture, run, and attack asset names", () => {
    expect(EnemyAnimatedArtManifestUrl).toBe("/assets/characters/enemies/enemy_animated_manifest.json");
    expect(getEnemyTextureKey("wuxingAcolyte", "downRight")).toBe("enemy_wuxing_acolyte_down_right_art");
    expect(getEnemyRunSpritesheetKey("rogueSwordsman", "upLeft")).toBe("enemy_rogue_swordsman_run_up_left");
    expect(getEnemyAttackSpritesheetKey("flowerThief", "downLeft")).toBe("enemy_flower_thief_attack_down_left");
    expect(getEnemyAttackSpritesheetUrl("fallenMonk", "right")).toBe(
      "/assets/characters/enemies/enemy_fallen_monk_attack_right.png",
    );
    expect(getEnemyAttackAnimationKey("boss", "up")).toBe("enemy_boss_attack_up_anim");
    expect(getEnemyAttackSpritesheetUrl("shaolinTraitor", "downRight")).toBe(
      "/assets/characters/enemies/enemy_shaolin_traitor_attack_down_right.png",
    );
    expect(getEnemyAttackSpritesheetUrl("whiteLotusEnvoy", "upLeft")).toBe(
      "/assets/characters/enemies/enemy_white_lotus_envoy_attack_up_left.png",
    );
    expect(getEnemyTextureKey("mechanismBoxAgent", "downRight")).toBe("enemy_mechanism_box_agent_down_right_art");
    expect(getEnemyAttackSpritesheetUrl("talismanDaoist", "upLeft")).toBe(
      "/assets/characters/enemies/enemy_talisman_daoist_attack_up_left.png",
    );
    expect(getEnemyTextureKey("inkBladeNightlord", "downRight")).toBe("enemy_ink_blade_nightlord_down_right_art");
    expect(getEnemyRunSpritesheetKey("bloodMoonGeneral", "left")).toBe("enemy_blood_moon_general_run_left");
    expect(getEnemyAttackSpritesheetUrl("emptyTempleAbbot", "up")).toBe(
      "/assets/characters/enemies/enemy_empty_temple_abbot_attack_up.png",
    );
  });

  it("maps Phaser-facing angles to expected enemy directions", () => {
    expect(getEnemyDirectionFromAngle(0)).toBe("right");
    expect(getEnemyDirectionFromAngle(Math.PI / 2)).toBe("down");
    expect(getEnemyDirectionFromAngle(Math.PI)).toBe("left");
    expect(getEnemyDirectionFromAngle(-Math.PI / 2)).toBe("up");
    expect(getEnemyDirectionFromAngle(Math.PI / 4)).toBe("downRight");
    expect(getEnemyDirectionFromAngle(-Math.PI / 4)).toBe("upRight");
  });

  it("can resolve enemy animated art through a manifest and expose missing-pack fallback state", () => {
    configureEnemyAnimatedArtManifest({
      profile: "test-optional-enemy-animated-art",
      animatedBaseUrl: "/optional/enemy-animated/",
      fallbackToIdle: true,
    });

    expect(getEnemyRunSpritesheetUrl("raider", "down")).toBe("/optional/enemy-animated/enemy_raider_run_down.png");
    expect(getEnemyAttackSpritesheetUrl("raider", "upLeft")).toBe(
      "/optional/enemy-animated/enemy_raider_attack_up_left.png",
    );
    expect(getEnemyAnimatedArtRuntimeState()).toMatchObject({
      profile: "test-optional-enemy-animated-art",
      mode: "default",
      baseUrl: "/optional/enemy-animated/",
      fallbackToIdle: true,
    });

    configureEnemyAnimatedArtManifest(
      {
        profile: "test-missing-enemy-animated-art",
        animatedBaseUrl: "/optional/enemy-animated/",
        fallbackToIdle: true,
      },
      { packMode: "missing" },
    );

    expect(getEnemyAnimatedArtRuntimeState()).toMatchObject({
      profile: "test-missing-enemy-animated-art",
      mode: "missing",
      fallbackToIdle: true,
    });
  });

  it("has generated idle, run, and attack art for every kind and direction", async () => {
    const expectedAssets = createExpectedEnemyAssets();
    const inspections = await Promise.all(
      expectedAssets.map(async (asset) => {
        const filePath = path.join(rootDir, "public", asset.url.replace(/^\//, ""));
        if (!existsSync(filePath)) return { ...asset, ok: false, reason: "missing" };

        const metadata = await sharp(filePath).metadata();
        const width = metadata.width ?? 0;
        const height = metadata.height ?? 0;
        const frameCount = width / asset.expectedFrameWidth;
        const ok =
          height === asset.expectedHeight &&
          Number.isInteger(frameCount) &&
          frameCount >= asset.minFrameCount &&
          frameCount <= asset.maxFrameCount;
        return {
          ...asset,
          ok,
          reason: ok
            ? ""
            : `expected ${asset.minFrameCount}-${asset.maxFrameCount} frame(s) of ${asset.expectedFrameWidth}x${asset.expectedHeight}, got ${metadata.width}x${metadata.height}`,
        };
      }),
    );

    expect(inspections.filter((asset) => !asset.ok).map((asset) => `${asset.url}: ${asset.reason}`)).toEqual([]);
  });
});

function createExpectedEnemyAssets(): ExpectedEnemyAsset[] {
  return EnemyArtKinds.flatMap((kind) =>
    EnemyDirections.flatMap((direction) => [
      {
        url: getEnemyTextureUrl(kind, direction),
        expectedHeight: EnemyFrameSize,
        expectedFrameWidth: EnemyFrameSize,
        minFrameCount: 1,
        maxFrameCount: 1,
      },
      {
        url: getEnemyRunSpritesheetUrl(kind, direction),
        expectedHeight: EnemyFrameSize,
        expectedFrameWidth: EnemyFrameSize,
        minFrameCount: EnemyRunFrameCount,
        maxFrameCount: EnemyRunFrameCount,
      },
      {
        url: getEnemyAttackSpritesheetUrl(kind, direction),
        expectedHeight: EnemyFrameSize,
        expectedFrameWidth: EnemyFrameSize,
        minFrameCount: 3,
        maxFrameCount: 5,
      },
    ]),
  );
}
