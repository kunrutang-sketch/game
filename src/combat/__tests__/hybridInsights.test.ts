import { describe, it, expect } from "vitest";
import {
  detectActiveHybrids,
  getActiveHybridLabels,
  getActiveHybridEffects,
  getHybridHints,
  HybridConfigs,
} from "../HybridInsights";
import type { MartialInsightId } from "../MartialInsights";

describe("HybridInsights", () => {
  it("detects no hybrids when no insights taken", () => {
    const result = detectActiveHybrids([]);
    expect(result.every((h) => !h.active)).toBe(true);
  });

  it("detects sword+mobility hybrid when requirements met", () => {
    const insights: MartialInsightId[] = ["sharpEdge", "bloodCourage", "swiftStep", "riverFootwork"];
    const actives = detectActiveHybrids(insights).filter((h) => h.active);
    expect(actives.length).toBeGreaterThanOrEqual(1);
    expect(actives.some((h) => h.config.id === "sword_mobility_dragon")).toBe(true);
  });

  it("does not detect hybrid when only half requirements met", () => {
    const insights: MartialInsightId[] = ["sharpEdge", "bloodCourage"];
    const actives = detectActiveHybrids(insights).filter((h) => h.active);
    expect(actives.length).toBe(0);
  });

  it("getActiveHybridLabels returns Chinese names", () => {
    const insights: MartialInsightId[] = ["sharpEdge", "bloodCourage", "swiftStep", "riverFootwork"];
    const labels = getActiveHybridLabels(insights);
    expect(labels).toContain("游龙点水");
  });

  it("getActiveHybridEffects accumulates stats from active hybrids", () => {
    const insights: MartialInsightId[] = ["sharpEdge", "bloodCourage", "swiftStep", "riverFootwork"];
    const effects = getActiveHybridEffects(insights);
    expect(effects.damageBonus).toBeGreaterThan(0);
    expect(effects.moveSpeedBonus).toBeGreaterThan(0);
    expect(effects.hybridSpecial).toBe("dodgeAttackRangeDouble");
  });

  it("getHybridHints suggests next school to complete a hybrid", () => {
    const insights: MartialInsightId[] = ["sharpEdge", "bloodCourage", "swiftStep"];
    const hints = getHybridHints(insights, "mobility");
    expect(hints.some((h) => h.includes("游龙点水"))).toBe(true);
  });

  it("multiple hybrids can be active simultaneously", () => {
    const insights: MartialInsightId[] = [
      "sharpEdge",
      "bloodCourage",
      "swiftStep",
      "riverFootwork",
      "sunderStance",
      "ironSkin",
      "coolMind",
      "deepFocus",
    ];
    const actives = detectActiveHybrids(insights).filter((h) => h.active);
    expect(actives.length).toBeGreaterThanOrEqual(2);
  });

  it("all hybrid configs have valid school pairs and labels", () => {
    for (const config of HybridConfigs) {
      expect(config.id.length).toBeGreaterThan(0);
      expect(config.label.length).toBeGreaterThan(0);
      expect(config.description.length).toBeGreaterThan(0);
      expect(config.schools[0]).not.toBe(config.schools[1]);
      expect(config.requiredCounts[0]).toBeGreaterThan(0);
      expect(config.requiredCounts[1]).toBeGreaterThan(0);
    }
  });

  it("all hybrids have unique ids", () => {
    const ids = HybridConfigs.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
