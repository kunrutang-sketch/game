import { describe, expect, it } from "vitest";
import {
  createCharacterBalanceTable,
  formatCharacterBalanceTableSummary,
  serializeCharacterBalanceTable,
} from "../CharacterBalanceTable";
import type { RunTuningSample } from "../RunTuning";

function makeSample(overrides: Partial<RunTuningSample> = {}): RunTuningSample {
  return {
    recordedAtMs: 1,
    balancePresetId: "standard",
    playerVariantId: "default",
    fixedSkillIds: ["swordDash", "swordBreak", "swordRain"],
    randomSkillIds: ["ironWall", "bloodBlade", "windStep"],
    skillLevels: {},
    outcome: "cleared",
    elapsedMs: 16 * 60 * 1000,
    routeDurationsMs: [165_000, 175_000, 185_000, 195_000],
    averageRouteDurationMs: 180_000,
    nightlordDurationMs: 220_000,
    finalHealthRatio: 0.4,
    finalHealthPotions: 1,
    ...overrides,
  };
}

describe("character balance table", () => {
  it("creates role rows for every playable character and flags low samples", () => {
    const table = createCharacterBalanceTable([makeSample()], 42);

    expect(table.generatedAtMs).toBe(42);
    expect(table.roleRows).toHaveLength(6);
    expect(table.knownRoleSampleCount).toBe(1);
    expect(table.knownBuildSampleCount).toBe(1);
    expect(table.roleRows.find((row) => row.roleId === "default")?.sampleCount).toBe(1);
    expect(table.roleRows.every((row) => row.flags.some((flag) => flag.id === "sampleLow"))).toBe(true);
    expect(table.recommendations[0]).toContain("先补角色样本");
  });

  it("flags strong, weak, fast, and slow role outliers after reliable samples", () => {
    const table = createCharacterBalanceTable([
      makeSample({ recordedAtMs: 1, playerVariantId: "default", elapsedMs: 720_000, finalHealthRatio: 0.8 }),
      makeSample({ recordedAtMs: 2, playerVariantId: "default", elapsedMs: 730_000, finalHealthRatio: 0.82 }),
      makeSample({ recordedAtMs: 3, playerVariantId: "default", elapsedMs: 740_000, finalHealthRatio: 0.78 }),
      makeSample({
        recordedAtMs: 4,
        playerVariantId: "monk",
        outcome: "defeated",
        elapsedMs: 1_320_000,
        finalHealthRatio: 0,
        replayIntent: false,
      }),
      makeSample({
        recordedAtMs: 5,
        playerVariantId: "monk",
        outcome: "defeated",
        elapsedMs: 1_330_000,
        finalHealthRatio: 0,
        replayIntent: false,
      }),
      makeSample({
        recordedAtMs: 6,
        playerVariantId: "monk",
        outcome: "defeated",
        elapsedMs: 1_340_000,
        finalHealthRatio: 0,
        replayIntent: false,
      }),
    ]);

    const defaultFlags = table.roleRows.find((row) => row.roleId === "default")?.flags.map((flag) => flag.id);
    const monkFlags = table.roleRows.find((row) => row.roleId === "monk")?.flags.map((flag) => flag.id);

    expect(defaultFlags).toContain("tooStrong");
    expect(defaultFlags).toContain("tooFast");
    expect(monkFlags).toContain("tooWeak");
    expect(monkFlags).toContain("tooSlow");
    expect(monkFlags).toContain("lowReplayIntent");
  });

  it("summarizes random manual pick rate, clear rate, and upgrade interest", () => {
    const table = createCharacterBalanceTable([
      makeSample({ recordedAtMs: 1, skillLevels: { ironWall: 2 } }),
      makeSample({ recordedAtMs: 2, skillLevels: { ironWall: 2 } }),
      makeSample({
        recordedAtMs: 3,
        randomSkillIds: ["ironWall", "bladeStorm", "windStep"],
        skillLevels: { ironWall: 1 },
      }),
      makeSample({
        recordedAtMs: 4,
        playerVariantId: "monk",
        randomSkillIds: ["ironWall", "soulDart", "windStep"],
        outcome: "defeated",
        finalHealthRatio: 0,
      }),
    ]);

    const ironWall = table.manualRows.find((row) => row.skillId === "ironWall");
    const windStep = table.manualRows.find((row) => row.skillId === "windStep");
    const silkBind = table.manualRows.find((row) => row.skillId === "silkBind");

    expect(ironWall?.pickedSampleCount).toBe(4);
    expect(ironWall?.pickRate).toBe(1);
    expect(ironWall?.clearRate).toBe(0.75);
    expect(ironWall?.averageUpgradeLevel).toBe(1);
    expect(ironWall?.flags.map((flag) => flag.id)).toContain("overpicked");
    expect(windStep?.flags.map((flag) => flag.id)).toContain("upgradeNeglected");
    expect(silkBind?.flags.map((flag) => flag.id)).toContain("underpicked");
  });

  it("formats and serializes a copyable balance report", () => {
    const table = createCharacterBalanceTable([makeSample(), makeSample({ recordedAtMs: 2 })], 84);
    const summary = formatCharacterBalanceTableSummary(table);

    expect(serializeCharacterBalanceTable(table)).toContain('"generatedAtMs": 84');
    expect(summary).toContain("实机平衡表");
    expect(summary).toContain("随机秘籍");
    expect(summary).toContain("建议");
  });
});
