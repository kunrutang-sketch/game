import { describe, expect, it } from "vitest";
import {
  createRunTreasureDropSimulationReport,
  formatRunTreasureDropSimulationSummary,
  serializeRunTreasureDropSimulationReport,
} from "../RunTreasureDropSimulation";

describe("run treasure drop simulation", () => {
  it("summarizes treasure drop rarity curves", () => {
    const report = createRunTreasureDropSimulationReport({ sampleCount: 48 }, 42);

    expect(report.generatedAtMs).toBe(42);
    expect(report.rows).toHaveLength(4);
    expect(report.rows.every((row) => row.choiceCount === 48 * 3)).toBe(true);
    expect(report.rows.every((row) => row.treasureChoiceCount > 0)).toBe(true);
  });

  it("raises high-rarity treasure exposure for high-risk and nightlord rewards", () => {
    const report = createRunTreasureDropSimulationReport({ sampleCount: 72 }, 84);
    const standard = report.rows.find((row) => row.scenarioId === "standardNormal");
    const highRisk = report.rows.find((row) => row.scenarioId === "highRiskFlawless");
    const nightlord = report.rows.find((row) => row.scenarioId === "nightlordFlawless");

    expect(standard?.rarityCounts.common).toBeGreaterThan(0);
    expect(highRisk?.highRarityChoiceRate).toBeGreaterThan(standard?.highRarityChoiceRate ?? 1);
    expect(nightlord?.rarityCounts.legendary).toBeGreaterThan(0);
  });

  it("formats and serializes a copyable treasure report", () => {
    const report = createRunTreasureDropSimulationReport({ sampleCount: 12 }, 126);
    const summary = formatRunTreasureDropSimulationSummary(report);

    expect(serializeRunTreasureDropSimulationReport(report)).toContain('"generatedAtMs": 126');
    expect(summary).toContain("宝物掉落模拟");
    expect(summary).toContain("建议");
  });
});
