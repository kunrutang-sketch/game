import { describe, expect, it } from "vitest";
import {
  createSkillRewardSimulationReport,
  formatSkillRewardSimulationSummary,
  serializeSkillRewardSimulationReport,
} from "../SkillRewardSimulation";

describe("skill reward simulation", () => {
  it("summarizes three-choice distribution for every role", () => {
    const report = createSkillRewardSimulationReport({ seedCount: 24, roundsPerSeed: 6 }, 42);

    expect(report.generatedAtMs).toBe(42);
    expect(report.roleRows).toHaveLength(6);
    expect(report.roleRows.every((row) => row.offerCount === 24 * 6)).toBe(true);
    expect(report.roleRows.every((row) => row.averageChoiceDiversity >= 2)).toBe(true);
    expect(report.roleRows.every((row) => row.skillRows.length === 12)).toBe(true);
  });

  it("keeps role recommendation bias visible without locking out safety choices", () => {
    const report = createSkillRewardSimulationReport({ seedCount: 32, roundsPerSeed: 6 }, 84);
    const tangmen = report.roleRows.find((row) => row.roleId === "tangmen");
    const monk = report.roleRows.find((row) => row.roleId === "monk");

    expect(tangmen?.categoryOfferRates.control).toBeGreaterThan(0.25);
    expect(monk?.categoryOfferRates.defense).toBeGreaterThan(0.1);
    expect(report.roleRows.every((row) => row.lowHealthSafetyRate >= 0.72)).toBe(true);
  });

  it("formats and serializes a copyable report", () => {
    const report = createSkillRewardSimulationReport({ seedCount: 8, roundsPerSeed: 4 }, 126);
    const summary = formatSkillRewardSimulationSummary(report);

    expect(serializeSkillRewardSimulationReport(report)).toContain('"generatedAtMs": 126');
    expect(summary).toContain("秘籍推荐模拟");
    expect(summary).toContain("建议");
  });
});
