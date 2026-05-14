import { describe, expect, it } from "vitest";
import {
  createRunBalanceSimulationReport,
  formatRunBalanceSimulationMarkdown,
  getRunBalanceSimulationRouteScenarios,
} from "../RunBalanceSimulation";
import { NightlordList } from "../NightlordConfig";

describe("run balance simulation", () => {
  it("covers every nightlord across each route scenario", () => {
    const scenarios = getRunBalanceSimulationRouteScenarios();
    const report = createRunBalanceSimulationReport({ sampleCount: 3 }, 1);

    expect(report.rows).toHaveLength(NightlordList.length * scenarios.length);
    expect(new Set(report.rows.map((row) => row.nightlordId))).toEqual(
      new Set(NightlordList.map((nightlord) => nightlord.id)),
    );
    expect(report.rows.every((row) => row.difficultyScore >= 0)).toBe(true);
    expect(report.rows.every((row) => row.battlefieldRuleLabel.length > 0)).toBe(true);
  });

  it("keeps high-risk chains more difficult than clean baselines", () => {
    const report = createRunBalanceSimulationReport({ sampleCount: 3 }, 1);

    for (const nightlord of NightlordList) {
      const clean = report.rows.find((row) => row.nightlordId === nightlord.id && row.scenarioId === "clean");
      const highRisk = report.rows.find(
        (row) => row.nightlordId === nightlord.id && row.scenarioId === "highRiskChain",
      );

      expect(clean).toBeTruthy();
      expect(highRisk).toBeTruthy();
      expect(highRisk?.difficultyScore).toBeGreaterThan(clean?.difficultyScore ?? 0);
      expect(highRisk?.rewardScore).toBeGreaterThan(clean?.rewardScore ?? 0);
    }
  });

  it("formats a markdown report suitable for non-playtest review", () => {
    const report = createRunBalanceSimulationReport({ sampleCount: 2 }, 1);
    const markdown = formatRunBalanceSimulationMarkdown(report);

    expect(markdown).toContain("# Run Balance Simulation");
    expect(markdown).toContain("Recommendations");
    expect(report.recommendations.length).toBeGreaterThan(0);
  });
});
