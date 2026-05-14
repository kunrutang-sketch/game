import { describe, expect, it } from "vitest";
import { DeferredCombatTaskSpritesheets, StartupTaskSpritesheets, TaskSpritesheets } from "../ArtAudioTaskAssets";

describe("ArtAudioTaskAssets", () => {
  it("keeps the boot-critical seal bell sheet separate from deferred combat sheets", () => {
    expect(StartupTaskSpritesheets.map((sheet) => sheet.key)).toEqual([TaskSpritesheets.SkillSealBell.key]);
    expect(DeferredCombatTaskSpritesheets.map((sheet) => sheet.key)).toEqual([
      TaskSpritesheets.EnemyRangeRing.key,
      TaskSpritesheets.AttackArcSlash.key,
      TaskSpritesheets.SkillRangePreview.key,
    ]);
    expect(
      new Set([...StartupTaskSpritesheets, ...DeferredCombatTaskSpritesheets].map((sheet) => sheet.key)).size,
    ).toBe(4);
  });
});
