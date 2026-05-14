import { describe, expect, it } from "vitest";
import {
  createRunTempoComparison,
  createRunTempoEstimate,
  findClosestRunTempoEstimate,
  formatRunTempoComparisonSummary,
  formatRunTempoPanelSummary,
  serializeRunTempoComparison,
} from "../RunTempoEstimate";

function findEstimate(comparison: ReturnType<typeof createRunTempoComparison>, presetId: string, routePlanId: string) {
  const estimate = comparison.estimates.find(
    (entry) => entry.balancePreset.id === presetId && entry.routePlan.id === routePlanId,
  );
  if (!estimate) throw new Error(`Missing estimate ${presetId}/${routePlanId}`);
  return estimate;
}

describe("run tempo estimate", () => {
  it("creates a cross-preset route estimate matrix", () => {
    const comparison = createRunTempoComparison(42);

    expect(comparison.generatedAtMs).toBe(42);
    expect(comparison.estimates).toHaveLength(12);
    expect(comparison.targetRunMinutes).toEqual({ min: 15, max: 20 });
    expect(serializeRunTempoComparison(comparison)).toContain('"generatedAtMs": 42');
    expect(formatRunTempoComparisonSummary(comparison)).toContain("标准/均衡");
    expect(formatRunTempoComparisonSummary(comparison)).toContain("最接近的均衡估算：");
    expect(formatRunTempoPanelSummary(comparison)).toContain("稳妥/均衡/冒险/纵切体验");
    expect(formatRunTempoPanelSummary(comparison)).toContain("最接近均衡：");
    expect(formatRunTempoPanelSummary(comparison)).toContain("强压力：");
  });

  it("keeps baseline mixed route inside the target run window", () => {
    const estimate = createRunTempoEstimate("standard", "mixed");

    expect(estimate.segments).toHaveLength(5);
    expect(estimate.targetStatus).toBe("within");
    expect(estimate.routeAverageMs).toBeGreaterThanOrEqual(150_000);
    expect(estimate.routeAverageMs).toBeLessThanOrEqual(240_000);
    expect(estimate.nightlordMs).toBeGreaterThanOrEqual(180_000);
    expect(estimate.nightlordMs).toBeLessThanOrEqual(300_000);
  });

  it("orders faster and pressure presets around the standard estimate", () => {
    const comparison = createRunTempoComparison(42);
    const standard = findEstimate(comparison, "standard", "mixed");
    const faster = findEstimate(comparison, "faster", "mixed");
    const pressure = findEstimate(comparison, "pressure", "mixed");
    const closest = findClosestRunTempoEstimate(comparison);

    expect(faster.estimatedRunMs).toBeLessThan(standard.estimatedRunMs);
    expect(pressure.estimatedRunMs).toBeGreaterThan(standard.estimatedRunMs);
    expect(closest?.routePlan.id).toBe("mixed");
    expect(closest?.targetStatus).toBe("within");
  });

  it("captures high-risk route pressure in the late risky segment", () => {
    const standard = createRunTempoEstimate("standard", "risky");
    const pressure = createRunTempoEstimate("pressure", "risky");

    const standardGrave = standard.segments.find((segment) => segment.nodeId === "graveField");
    const pressureGrave = pressure.segments.find((segment) => segment.nodeId === "graveField");

    expect(pressureGrave?.encounterIndex).toBe(3);
    expect(pressureGrave?.durabilityBudget).toBeGreaterThan(standardGrave?.durabilityBudget ?? 0);
    expect(pressureGrave?.estimatedMs).toBeGreaterThan(standardGrave?.estimatedMs ?? 0);
  });

  it("keeps the curated vertical slice inside the target run window", () => {
    const estimate = createRunTempoEstimate("standard", "verticalSlice");

    expect(estimate.routePlan.nodeIds).toEqual(["mountainStronghold", "medicineShop", "ferryCrossing", "graveField"]);
    expect(estimate.targetStatus).toBe("within");
    expect(estimate.segments[3].nodeId).toBe("graveField");
  });
});
