import { describe, expect, it } from "vitest";
import {
  createRunTuningSimulationResult,
  formatRunTuningSimulationReport,
  getRunTuningSimulationScenarios,
} from "../RunTuningSimulation";

describe("run tuning simulation", () => {
  it("keeps every built-in simulation expectation satisfied", () => {
    const results = getRunTuningSimulationScenarios().map((scenario) =>
      createRunTuningSimulationResult(scenario.id, 42),
    );

    expect(results.length).toBeGreaterThanOrEqual(6);
    for (const result of results) {
      expect(result.samples).toHaveLength(9);
      expect(result.checks.length).toBeGreaterThan(0);
      expect(
        result.checks.every((check) => check.passed),
        result.scenario.id,
      ).toBe(true);
    }
  });

  it("recommends standard when the baseline rhythm is healthy", () => {
    const result = createRunTuningSimulationResult("balancedStandard", 42);
    const standardEntry = result.comparison.entries.find((entry) => entry.balancePreset.id === "standard");

    expect(result.comparison.recommendedPreset?.id).toBe("standard");
    expect(standardEntry?.report.actions[0].id).toBe("holdBalance");
    expect(formatRunTuningSimulationReport(result)).toContain("标准节奏健康");
    expect(formatRunTuningSimulationReport(result)).toContain("OK 候选预设");
  });

  it("catches nightlord fatigue without blaming the whole run", () => {
    const result = createRunTuningSimulationResult("nightlordTooLong", 42);
    const standardEntry = result.comparison.entries.find((entry) => entry.balancePreset.id === "standard");

    expect(standardEntry?.report.actions[0].id).toBe("reduceNightlordPressure");
    expect(standardEntry?.report.recommendations[0]).toContain("夜主战偏长");
  });

  it("catches low clear rate as an early pressure problem", () => {
    const result = createRunTuningSimulationResult("lowClearRate", 42);
    const standardEntry = result.comparison.entries.find((entry) => entry.balancePreset.id === "standard");

    expect(standardEntry?.report.clearRate).toBe(0);
    expect(standardEntry?.report.actions[0].id).toBe("reduceEarlyPressure");
  });

  it("lets replay intent overturn a numerically tidy preset", () => {
    const result = createRunTuningSimulationResult("replayPenalty", 42);
    const standardEntry = result.comparison.entries.find((entry) => entry.balancePreset.id === "standard");
    const fasterEntry = result.comparison.entries.find((entry) => entry.balancePreset.id === "faster");

    expect(result.comparison.recommendedPreset?.id).toBe("faster");
    expect(fasterEntry?.score ?? Number.POSITIVE_INFINITY).toBeLessThan(
      standardEntry?.score ?? Number.NEGATIVE_INFINITY,
    );
  });
});
