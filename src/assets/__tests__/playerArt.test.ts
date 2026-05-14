import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import {
  FemalePlayerArtManifestUrl,
  DefaultPlayerArtManifestUrl,
  MonkPlayerArtManifestUrl,
  NunPlayerArtManifestUrl,
  PlayerActions,
  PlayerDirections,
  TangmenPlayerArtManifestUrl,
  WuduPlayerArtManifestUrl,
  configurePlayerArtRuntimeManifest,
  getSelectedPlayerArtVariantId,
  getPlayerArtRuntimeState,
  getPlayerArtVariant,
  getExpectedPlayerArtEntries,
  getPlayerArtManifestUrl,
  getPlayerDirectionFromAngle,
  getPlayerVisualAssetDirection,
  getPlayerWeaponVariantAnimationKey,
  getPlayerWeaponVariantCharacterId,
  getPlayerWeaponVariantFrameRate,
  getPlayerWeaponVariantForWeapon,
  getPlayerWeaponVariantPoseMotion,
  getPlayerWeaponVariantPoseScale,
  getPlayerWeaponVariantTextureKey,
  getPlayerSpritesheetKey,
  getPlayerSpritesheetUrl,
  getStoredPlayerArtVariantId,
  hasPlayerWeaponVariantSideRunAccents,
  hasIntegratedPlayerWeaponVariantAnimationKey,
  hasPaintedPlayerAttackAction,
  hasPaintedPlayerRunCycle,
  recordQueuedPlayerBaseArtLoads,
  resetPlayerArtRuntimeManifestForTest,
  resolvePlayerArtEntryUrl,
  resolvePlayerWeaponVariantEntryUrl,
  setIntegratedPlayerWeaponVariantAnimationKeys,
  setStoredPlayerArtVariantId,
  setPaintedPlayerAttackActions,
  setPaintedPlayerRunDirections,
  shouldLoadPlayerBaseArt,
  shouldLoadPlayerWeaponVariantArt,
} from "../PlayerArt";

describe("PlayerArt", () => {
  afterEach(() => {
    resetPlayerArtRuntimeManifestForTest();
  });

  it("maps Phaser-facing angles to the expected 8 top-down directions", () => {
    expect(getPlayerDirectionFromAngle(0)).toBe("right");
    expect(getPlayerDirectionFromAngle(Math.PI / 2)).toBe("down");
    expect(getPlayerDirectionFromAngle(Math.PI)).toBe("left");
    expect(getPlayerDirectionFromAngle(-Math.PI / 2)).toBe("up");
    expect(getPlayerDirectionFromAngle(Math.PI / 4)).toBe("downRight");
    expect(getPlayerDirectionFromAngle((Math.PI * 3) / 4)).toBe("downLeft");
    expect(getPlayerDirectionFromAngle((-Math.PI * 3) / 4)).toBe("upLeft");
    expect(getPlayerDirectionFromAngle(-Math.PI / 4)).toBe("upRight");
  });

  it("compensates only run diagonals for mirrored player art naming", () => {
    expect(getPlayerVisualAssetDirection("run", "downLeft")).toBe("downRight");
    expect(getPlayerVisualAssetDirection("run", "downRight")).toBe("downLeft");
    expect(getPlayerVisualAssetDirection("run", "upLeft")).toBe("upRight");
    expect(getPlayerVisualAssetDirection("run", "upRight")).toBe("upLeft");
    expect(getPlayerVisualAssetDirection("run", "left")).toBe("left");
    expect(getPlayerVisualAssetDirection("run", "right")).toBe("right");
    expect(getPlayerVisualAssetDirection("run", "down")).toBe("down");
    expect(getPlayerVisualAssetDirection("run", "up")).toBe("up");
    expect(getPlayerVisualAssetDirection("lightAttack", "downRight")).toBe("downRight");
    expect(getPlayerVisualAssetDirection("heavyAttack", "upLeft")).toBe("upLeft");
  });

  it("uses stable snake-case asset keys and urls", () => {
    expect(getPlayerSpritesheetKey("lightAttack", "downRight")).toBe("player_light_attack_down_right");
    expect(getPlayerSpritesheetUrl("heavyAttack", "upLeft")).toBe(
      "/assets/characters/player/player_heavy_attack_up_left.png",
    );
  });

  it("describes every action and direction combination", () => {
    expect(getExpectedPlayerArtEntries()).toHaveLength(48);
  });

  it("selects role preview art manifests from the player query flag", () => {
    expect(getPlayerArtManifestUrl("")).toBe(DefaultPlayerArtManifestUrl);
    expect(getPlayerArtManifestUrl("?player=default")).toBe(DefaultPlayerArtManifestUrl);
    expect(getPlayerArtManifestUrl("?player=female")).toBe(FemalePlayerArtManifestUrl);
    expect(getPlayerArtManifestUrl("?player=monk")).toBe(MonkPlayerArtManifestUrl);
    expect(getPlayerArtManifestUrl("?player=nun")).toBe(NunPlayerArtManifestUrl);
    expect(getPlayerArtManifestUrl("?player=tangmen")).toBe(TangmenPlayerArtManifestUrl);
    expect(getPlayerArtManifestUrl("?player=wudu")).toBe(WuduPlayerArtManifestUrl);
    expect(getPlayerArtManifestUrl("?player=unknown")).toBe(DefaultPlayerArtManifestUrl);
    expect(getPlayerArtVariant("monk").manifestUrl).toBe(MonkPlayerArtManifestUrl);
  });

  it("uses stored role selection when the URL does not override it", () => {
    expect(getSelectedPlayerArtVariantId("", "female")).toBe("female");
    expect(getPlayerArtManifestUrl("", "female")).toBe(FemalePlayerArtManifestUrl);
    expect(getSelectedPlayerArtVariantId("?player=monk", "female")).toBe("monk");
    expect(getPlayerArtManifestUrl("?player=monk", "female")).toBe(MonkPlayerArtManifestUrl);
  });

  it("stores and reads the selected role id defensively", () => {
    const storage = createMemoryStorage();

    expect(getStoredPlayerArtVariantId(storage)).toBe(null);
    setStoredPlayerArtVariantId("nun", storage);
    expect(getStoredPlayerArtVariantId(storage)).toBe("nun");
    storage.setItem("ink-wuxia-player-art-variant", "unknown");
    expect(getStoredPlayerArtVariantId(storage)).toBe(null);
  });

  it("tracks directions with fully painted run cycles", () => {
    setPaintedPlayerRunDirections(["right", "up"]);
    expect(hasPaintedPlayerRunCycle("right")).toBe(true);
    expect(hasPaintedPlayerRunCycle("up")).toBe(true);
    expect(hasPaintedPlayerRunCycle("left")).toBe(false);

    setPaintedPlayerRunDirections([]);
  });

  it("tracks fully painted attack action frames by action and direction", () => {
    setPaintedPlayerAttackActions([
      { action: "lightAttack", direction: "right" },
      { action: "heavyAttack", direction: "up" },
    ]);

    expect(hasPaintedPlayerAttackAction("lightAttack", "right")).toBe(true);
    expect(hasPaintedPlayerAttackAction("heavyAttack", "up")).toBe(true);
    expect(hasPaintedPlayerAttackAction("lightAttack", "up")).toBe(false);

    setPaintedPlayerAttackActions([]);
  });

  it("tracks weapon animation keys that are true integrated character frames", () => {
    const key = "player_male_spear_run_down_weapon_variant_anim";

    setIntegratedPlayerWeaponVariantAnimationKeys([key]);
    expect(hasIntegratedPlayerWeaponVariantAnimationKey(key)).toBe(true);
    expect(hasIntegratedPlayerWeaponVariantAnimationKey("player_male_sword_run_down_weapon_variant_anim")).toBe(false);

    setIntegratedPlayerWeaponVariantAnimationKeys([]);
  });

  it("maps loaded weapon-specific player sheets to stable animation keys", () => {
    expect(getPlayerWeaponVariantCharacterId("default")).toBe("male");
    expect(getPlayerWeaponVariantCharacterId("female")).toBe("female");
    for (const weapon of ["sword", "saber", "spear", "crossbow", "bell", "whisk"]) {
      expect(getPlayerWeaponVariantForWeapon(weapon)).toBe(weapon);
    }
    expect(getPlayerWeaponVariantForWeapon("staff")).toBe(null);

    expect(getPlayerWeaponVariantTextureKey("male", "spear", "run", "downRight")).toBe(
      "player_male_spear_run_down_right_weapon_variant",
    );
    expect(getPlayerWeaponVariantAnimationKey("male", "spear", "run", "downRight")).toBe(
      "player_male_spear_run_down_right_weapon_variant_anim",
    );
    expect(getPlayerWeaponVariantAnimationKey("male", "spear", "run", "upRight")).toBe(
      "player_male_spear_run_up_right_weapon_variant_anim",
    );
    expect(getPlayerWeaponVariantAnimationKey("male", "spear", "run", "upLeft")).toBe(
      "player_male_spear_run_up_left_weapon_variant_anim",
    );
  });

  it("keeps bulky default male sword run sheets visually aligned with the idle silhouette", () => {
    expect(getPlayerWeaponVariantPoseScale("male", "sword", "run", "left")).toEqual({ scaleX: 0.82, scaleY: 0.9 });
    expect(getPlayerWeaponVariantPoseScale("male", "sword", "run", "right")).toEqual({ scaleX: 0.82, scaleY: 0.9 });
    expect(getPlayerWeaponVariantPoseScale("male", "sword", "run", "down")).toEqual({ scaleX: 0.88, scaleY: 0.96 });
    expect(getPlayerWeaponVariantPoseScale("male", "sword", "idle", "left")).toEqual({ scaleX: 1, scaleY: 1 });
    expect(getPlayerWeaponVariantPoseScale("female", "sword", "run", "left")).toEqual({ scaleX: 1, scaleY: 1 });
    expect(getPlayerWeaponVariantPoseScale("male", "saber", "run", "left")).toEqual({ scaleX: 1, scaleY: 1 });
  });

  it("keeps the default male sword side-run integrated animation on the baseline run timing", () => {
    expect(hasPlayerWeaponVariantSideRunAccents("male", "sword", "run", "left")).toBe(true);
    expect(hasPlayerWeaponVariantSideRunAccents("male", "sword", "run", "right")).toBe(true);
    expect(hasPlayerWeaponVariantSideRunAccents("male", "sword", "run", "down")).toBe(false);
    expect(hasPlayerWeaponVariantSideRunAccents("female", "sword", "run", "right")).toBe(false);
    expect(getPlayerWeaponVariantFrameRate("male", "sword", "run", "left")).toBe(12);
    expect(getPlayerWeaponVariantFrameRate("male", "sword", "run", "right")).toBe(12);
    expect(getPlayerWeaponVariantFrameRate("male", "sword", "run", "down")).toBe(12);
    expect(getPlayerWeaponVariantFrameRate("female", "sword", "run", "right")).toBe(12);
    expect(getPlayerWeaponVariantFrameRate("male", "sword", "lightAttack", "right")).toBe(16);
  });

  it("adds subtle side-run motion only for the default male sword integrated sheet", () => {
    const rightStride = getPlayerWeaponVariantPoseMotion("male", "sword", "run", "right", Math.PI / 2);
    expect(rightStride.x).toBeCloseTo(1.8);
    expect(rightStride.y).toBeCloseTo(0);
    expect(rightStride.rotation).toBeCloseTo(0.018);

    const leftStride = getPlayerWeaponVariantPoseMotion("male", "sword", "run", "left", Math.PI / 2);
    expect(leftStride.x).toBeCloseTo(-1.8);
    expect(leftStride.y).toBeCloseTo(0);
    expect(leftStride.rotation).toBeCloseTo(-0.018);

    expect(getPlayerWeaponVariantPoseMotion("male", "sword", "run", "right", 0)).toEqual({
      x: 0,
      y: -2.2,
      rotation: 0,
    });
    expect(getPlayerWeaponVariantPoseMotion("male", "sword", "run", "down", Math.PI / 2)).toEqual({
      x: 0,
      y: 0,
      rotation: 0,
    });
    expect(getPlayerWeaponVariantPoseMotion("female", "sword", "run", "right", Math.PI / 2)).toEqual({
      x: 0,
      y: 0,
      rotation: 0,
    });
  });

  it("resolves player optional-pack URLs and exposes missing-pack fallback state", () => {
    configurePlayerArtRuntimeManifest({
      profile: "test-player-art-pack",
      baseUrl: "/optional/player/",
      weaponVariantBaseUrl: "/optional/player/weapon_variants/",
      fallbackToProcedural: true,
    });

    expect(
      resolvePlayerArtEntryUrl({ action: "run", direction: "up", url: "/assets/characters/player/player_run_up.png" }),
    ).toBe("/optional/player/player_run_up.png");
    expect(
      resolvePlayerWeaponVariantEntryUrl({
        character: "male",
        weapon: "sword",
        action: "lightAttack",
        direction: "downRight",
        url: "/assets/characters/player/weapon_variants/player_male_sword_light_attack_down_right_artpass_v1.png",
      }),
    ).toBe("/optional/player/weapon_variants/player_male_sword_light_attack_down_right_artpass_v1.png");
    expect(getPlayerArtRuntimeState()).toMatchObject({
      profile: "test-player-art-pack",
      mode: "default",
      baseUrl: "/optional/player/",
      weaponVariantBaseUrl: "/optional/player/weapon_variants/",
      fallbackToProcedural: true,
    });

    configurePlayerArtRuntimeManifest(
      {
        profile: "test-player-art-missing",
        baseUrl: "/optional/player/",
        weaponVariantBaseUrl: "/optional/player/weapon_variants/",
        fallbackToProcedural: true,
      },
      { packMode: "missing" },
    );

    expect(shouldLoadPlayerBaseArt({ action: "idle", direction: "down" })).toBe(false);
    expect(
      shouldLoadPlayerWeaponVariantArt({
        character: "male",
        weapon: "sword",
        action: "idle",
        direction: "down",
      }),
    ).toBe(false);
    recordQueuedPlayerBaseArtLoads(3);
    expect(getPlayerArtRuntimeState()).toMatchObject({
      profile: "test-player-art-missing",
      mode: "missing",
      skippedBaseLoads: 1,
      skippedWeaponVariantLoads: 1,
      queuedBaseLoads: 3,
    });
  });

  it("keeps full frame-specific weapon coverage for every playable role and weapon", () => {
    const manifest = JSON.parse(
      readFileSync(
        new URL(
          "../../../public/assets/characters/player/weapon_variants/player_weapon_variants_manifest.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ) as {
      entries?: Array<{ character?: string; weapon?: string; action?: string; direction?: string; url?: string }>;
    };
    const characters = ["male", "female", "monk", "nun", "tangmen", "wudu"];
    const weapons = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];
    const availableKeys = new Set(
      (manifest.entries ?? [])
        .filter((entry) => typeof entry.url === "string")
        .map((entry) => `${entry.character}:${entry.weapon}:${entry.action}:${entry.direction}`),
    );

    const expectedKeys = characters.flatMap((character) =>
      weapons.flatMap((weapon) =>
        PlayerActions.flatMap((action) =>
          PlayerDirections.map((direction) => `${character}:${weapon}:${action}:${direction}`),
        ),
      ),
    );

    expect(expectedKeys).toHaveLength(1728);
    expect(expectedKeys.filter((key) => !availableKeys.has(key))).toEqual([]);
  });
});

function createMemoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => [...values.keys()][index] ?? null,
    removeItem: (key: string) => values.delete(key),
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
