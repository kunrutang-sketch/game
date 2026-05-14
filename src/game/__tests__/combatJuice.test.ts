import { describe, expect, it } from "vitest";
import { createBuildIdentitySummary, createCombatJuiceCue, shouldCelebrateChainTier } from "../CombatJuice";

describe("CombatJuice", () => {
  it("scales parry cues when the chain tier is higher", () => {
    const base = createCombatJuiceCue({ kind: "perfectParry", chainCount: 1, chainTier: "none" });
    const diamond = createCombatJuiceCue({ kind: "perfectParry", chainCount: 7, chainTier: "diamond" });

    expect(diamond.pulseRadius).toBeGreaterThan(base.pulseRadius);
    expect(diamond.screenWashAlpha).toBeGreaterThan(base.screenWashAlpha);
    expect(diamond.detail).toContain("7");
  });

  it("marks only tier threshold chains as celebrations", () => {
    expect(shouldCelebrateChainTier(3)).toBe(true);
    expect(shouldCelebrateChainTier(5)).toBe(true);
    expect(shouldCelebrateChainTier(7)).toBe(true);
    expect(shouldCelebrateChainTier(4)).toBe(false);
  });

  it("gives nightlord phase changes heavier visual weight", () => {
    const phase = createCombatJuiceCue({ kind: "nightlordPhase", label: "墨影之现" });
    const special = createCombatJuiceCue({ kind: "bossSpecial" });

    expect(phase.pulseRadius).toBeGreaterThan(special.pulseRadius);
    expect(phase.screenWashAlpha).toBeGreaterThan(special.screenWashAlpha);
    expect(phase.label).toBe("墨影之现");
  });

  it("summarizes the current run build identity from the strongest labels", () => {
    const summary = createBuildIdentitySummary({
      sectLabel: "游侠剑路",
      sectRole: "均衡清场",
      weaponLabel: "剑",
      ultimateLabel: "万剑归宗",
      hybridLabels: ["游龙点水"],
      runTreasureSynergyLabels: ["剑气共鸣"],
      skillSynergyLabels: ["身法大成"],
      triggerLabels: ["踏雪"],
      chainLabels: ["无隙通明", "下一重击免费"],
    });

    expect(summary.maturityLabel).toBe("完全成型");
    expect(summary.title).toBe("游龙点水");
    expect(summary.archetypeLabel).toBe("杂交联动型");
    expect(summary.behaviorLine).toContain("游龙点水");
    expect(summary.pressureLine).toContain("压力点");
    expect(summary.nextDecisionLine).toContain("游龙点水");
    expect(summary.shortLine).toContain("剑");
    expect(summary.tags).toContain("下一重击免费");
  });

  it("keeps character build fantasy labels visible in the run identity tags", () => {
    const summary = createBuildIdentitySummary({
      sectLabel: "唐门暗器",
      sectRole: "远程牵制",
      weaponLabel: "机关弩",
      characterFantasyLabels: ["ranged", "control", "mobility"],
      runTreasureSynergyLabels: ["毒蛊 x2"],
    });

    expect(summary.tags).toEqual(expect.arrayContaining(["ranged", "control", "mobility"]));
    expect(summary.detail).toContain("ranged");
  });
});
