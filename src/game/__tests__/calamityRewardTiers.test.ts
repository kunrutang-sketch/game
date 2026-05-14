import { describe, it, expect } from "vitest";
import {
  getCalamityRewardTier,
  getCalamityBreakpointsForTier,
  getNextCalamityBreakpoint,
  getCalamityRewardSummary,
  buildCalamityProgressText,
} from "../CalamityRewardTiers";

describe("CalamityRewardTiers", () => {
  it("tier 0 has baseline rewards", () => {
    const tier = getCalamityRewardTier(0);
    expect(tier.effects.relicSlotCount).toBe(1);
    expect(tier.effects.rareInsightChanceBonus).toBe(0);
    expect(tier.effects.startingInsightCount).toBe(0);
  });

  it("tier 3 unlocks second relic slot", () => {
    const tier = getCalamityRewardTier(3);
    expect(tier.effects.relicSlotCount).toBe(2);
    expect(tier.effects.specialUnlock).toBe("第 2 信物槽");
  });

  it("tier 7 unlocks third relic slot", () => {
    const tier = getCalamityRewardTier(7);
    expect(tier.effects.relicSlotCount).toBe(3);
  });

  it("tier 10 has generous rewards", () => {
    const tier = getCalamityRewardTier(10);
    expect(tier.effects.rareInsightChanceBonus).toBeGreaterThanOrEqual(0.2);
    expect(tier.effects.startingInsightCount).toBeGreaterThanOrEqual(2);
  });

  it("tiers beyond 10 scale up linearly", () => {
    const t12 = getCalamityRewardTier(12);
    const t15 = getCalamityRewardTier(15);
    expect(t15.effects.rareInsightChanceBonus).toBeGreaterThan(t12.effects.rareInsightChanceBonus);
    expect(t15.effects.treasureDropBonus).toBeGreaterThan(t12.effects.treasureDropBonus);
  });

  it("breakpoints are returned for current tier", () => {
    const bps = getCalamityBreakpointsForTier(5);
    expect(bps.length).toBeGreaterThanOrEqual(2);
    expect(bps.some((bp) => bp.tier === 3)).toBe(true);
    expect(bps.some((bp) => bp.tier === 5)).toBe(true);
  });

  it("next breakpoint is correct", () => {
    expect(getNextCalamityBreakpoint(2)?.tier).toBe(3);
    expect(getNextCalamityBreakpoint(20)).toBeNull();
  });

  it("reward summary generates lines", () => {
    const summary = getCalamityRewardSummary(5);
    expect(summary.length).toBeGreaterThan(0);
    expect(summary.some((l) => l.includes("劫数"))).toBe(true);
  });

  it("buildCalamityProgressText shows next milestone", () => {
    const text = buildCalamityProgressText(2);
    expect(text).toContain("劫数 3");
    expect(text).toContain("信物解放");
  });
});
