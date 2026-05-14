import { describe, expect, it } from "vitest";
import { SkillConfigs, WeaponKinds, type SkillId } from "../../config/GameConfig";
import {
  AllVfxSpritesheetConfigs,
  SkillVfxConfigs,
  WeaponAttackVfxConfigs,
  XianqiSlashVfx,
  configureVfxRuntimeManifest,
  getVfxArtRuntimeState,
  resetVfxRuntimeManifestForTest,
  resolveVfxSpritesheetUrl,
  shouldLoadVfxSpritesheet,
} from "../VfxArt";

const skillIds = Object.keys(SkillConfigs) as SkillId[];

const skillSlug = (skillId: SkillId) => skillId.replace(/[A-Z]/g, "-$&").toLowerCase();

describe("VfxArt skill spritesheets", () => {
  it("defines one independent spritesheet config for every skill", () => {
    expect(Object.keys(SkillVfxConfigs).sort()).toEqual([...skillIds].sort());

    const urls = skillIds.map((skillId) => SkillVfxConfigs[skillId].spritesheetUrl);
    const textureKeys = skillIds.map((skillId) => SkillVfxConfigs[skillId].spritesheetKey);
    const animationKeys = skillIds.map((skillId) => SkillVfxConfigs[skillId].animationKey);

    expect(new Set(urls).size).toBe(skillIds.length);
    expect(new Set(textureKeys).size).toBe(skillIds.length);
    expect(new Set(animationKeys).size).toBe(skillIds.length);

    for (const skillId of skillIds) {
      const vfx = SkillVfxConfigs[skillId];
      expect(vfx.id).toBe(skillId);
      expect(vfx.spritesheetUrl).toBe(`/assets/vfx/xianqi-${skillSlug(skillId)}-sheet.png`);
      expect(vfx.frameSize).toBe(256);
      expect(vfx.frameCount).toBe(16);
      expect(vfx.playbackScale).toBeGreaterThan(0);
    }
  });

  it("keeps crescent slashes anchored so the convex edge faces the target", () => {
    expect(XianqiSlashVfx.rotates).toBe(true);
    expect(XianqiSlashVfx.originX).toBeGreaterThan(0.8);
    expect(XianqiSlashVfx.originY).toBeCloseTo(0.5);
    expect(XianqiSlashVfx.rotationOffset).toBeCloseTo(Math.PI);
  });

  it("uses distinct normal-attack VFX for every weapon", () => {
    expect(Object.keys(WeaponAttackVfxConfigs).sort()).toEqual([...WeaponKinds].sort());

    const textureKeys = WeaponKinds.map((weapon) => WeaponAttackVfxConfigs[weapon].spritesheetKey);
    expect(new Set(textureKeys).size).toBe(WeaponKinds.length);

    const loadedVfxIds = new Set(AllVfxSpritesheetConfigs.map((vfx) => vfx.id));
    for (const weapon of WeaponKinds) {
      expect(loadedVfxIds.has(WeaponAttackVfxConfigs[weapon].id)).toBe(true);
    }

    expect(WeaponAttackVfxConfigs.sword).toBe(XianqiSlashVfx);
    expect(WeaponAttackVfxConfigs.spear.rotates).toBe(true);
    expect(WeaponAttackVfxConfigs.crossbow.rotates).toBe(true);
    expect(WeaponAttackVfxConfigs.bell.rotates).toBe(false);
  });

  it("resolves optional-pack URLs and skips missing-pack loads with primitive fallback", () => {
    resetVfxRuntimeManifestForTest();
    configureVfxRuntimeManifest({
      profile: "test-vfx-pack",
      baseUrl: "/optional/vfx/",
      available: true,
    });

    expect(getVfxArtRuntimeState().mode).toBe("default");
    expect(resolveVfxSpritesheetUrl(XianqiSlashVfx)).toBe("/optional/vfx/xianqi-slash-sheet.png");
    expect(shouldLoadVfxSpritesheet(XianqiSlashVfx)).toBe(true);

    configureVfxRuntimeManifest(
      {
        profile: "test-vfx-missing",
        baseUrl: "/optional/vfx/",
        available: false,
        fallbackToPrimitive: true,
      },
      { packMode: "missing" },
    );

    expect(shouldLoadVfxSpritesheet(XianqiSlashVfx)).toBe(false);
    expect(shouldLoadVfxSpritesheet(XianqiSlashVfx)).toBe(false);
    expect(getVfxArtRuntimeState()).toMatchObject({
      profile: "test-vfx-missing",
      mode: "missing",
      baseUrl: "/optional/vfx/",
      fallbackToPrimitive: true,
      skippedSpritesheetLoads: 1,
    });
  });
});
