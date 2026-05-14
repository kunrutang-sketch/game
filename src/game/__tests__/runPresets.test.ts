import { describe, expect, it } from "vitest";
import { EncounterNodes, RunEncounterCount } from "../EncounterConfig";
import {
  describeRunRouteIdentity,
  getPresetRouteIdentityLine,
  getPresetRouteOptions,
  getRunPreset,
  getRunPresetRoutePlanSummary,
  getRunPresetRouteSteps,
  getRouteBuildDirectionLine,
  getSelectedRunPresetId,
} from "../RunPresets";
import { RunBalance } from "../RunBalance";

describe("run presets", () => {
  it("defines the vertical-slice focus and four curated route steps", () => {
    const preset = getRunPreset("verticalSlice");

    expect(preset.focus).toEqual({
      character: "default",
      weapon: "sword",
      biome: "grass",
      nightlord: "inkBlade",
    });
    expect(preset.routeSteps).toHaveLength(RunEncounterCount);
    expect(preset.routeSteps.map((step) => step.recommendedNodeId)).toEqual([
      "mountainStronghold",
      "medicineShop",
      "ferryCrossing",
      "graveField",
    ]);
    expect(getRunPresetRoutePlanSummary("verticalSlice")).toContain("纵切体验");
    expect(getRunPresetRoutePlanSummary("verticalSlice")).toContain("墨刃夜枭");
  });

  it("keeps three meaningful route choices at each vertical-slice step", () => {
    for (let encounterIndex = 0; encounterIndex < RunEncounterCount; encounterIndex++) {
      const options = getPresetRouteOptions("verticalSlice", encounterIndex, 9109, []);

      expect(options).toHaveLength(RunBalance.structure.routeChoiceCount);
      expect(new Set(options.map((option) => option.node.id)).size).toBe(RunBalance.structure.routeChoiceCount);
      expect(options.map((option) => option.node.id)).toContain(
        getRunPreset("verticalSlice").routeSteps[encounterIndex].recommendedNodeId,
      );
      expect(options.every((option) => option.rewardLabel.length > 0 && option.riskLabel.length > 0)).toBe(true);
    }
  });

  it("respects already selected route nodes and backfills choices", () => {
    const selected = ["mountainStronghold", "ferryCrossing"] as const;
    const options = getPresetRouteOptions("verticalSlice", 1, 9109, selected);

    expect(options).toHaveLength(RunBalance.structure.routeChoiceCount);
    expect(options.map((option) => option.node.id)).not.toContain("mountainStronghold");
    expect(options.map((option) => option.node.id)).not.toContain("ferryCrossing");
    expect(options.map((option) => option.node.id)).toContain("medicineShop");
  });

  it("parses URL query activation without changing the default", () => {
    expect(getSelectedRunPresetId("")).toBe("standard");
    expect(getSelectedRunPresetId("?preset=verticalSlice")).toBe("verticalSlice");
    expect(getSelectedRunPresetId("?runPreset=verticalSlice")).toBe("verticalSlice");
    expect(getSelectedRunPresetId("?preset=unknown")).toBe("standard");
  });

  it("describes route identity for recap and route summaries", () => {
    expect(describeRunRouteIdentity(["mountainStronghold", "medicineShop", "ferryCrossing", "graveField"])).toContain(
      "剑路节奏",
    );
    expect(describeRunRouteIdentity(["graveField", "nightMarket", "hundredTrades"])).toContain("高风险");
    expect(getPresetRouteIdentityLine("verticalSlice", ["mountainStronghold", "ferryCrossing"])).toContain("纵切体验");
  });

  it("previews the build direction before a route is selected", () => {
    expect(getRouteBuildDirectionLine("mountainStronghold")).toContain("武器伤害");
    expect(getRouteBuildDirectionLine("medicineShop")).toContain("恢复缓冲");
    expect(getRouteBuildDirectionLine("graveField")).toContain("高风险稀有爆点");
  });

  it("returns cloned route steps for callers", () => {
    const steps = getRunPresetRouteSteps("verticalSlice");
    const firstBranch = [...steps[0].branchNodeIds];

    (steps[0] as unknown as { branchNodeIds: string[] }).branchNodeIds = ["graveField"];

    expect(getRunPresetRouteSteps("verticalSlice")[0].branchNodeIds).toEqual(firstBranch);
    expect(EncounterNodes[firstBranch[0]].id).toBe(firstBranch[0]);
  });
});
