import { describe, expect, it } from "vitest";
import { describeRunRouteIdentity } from "../RunPresets";
import {
  RouteEventChainConfigs,
  describeRouteEventChains,
  getActiveRouteEventChainStep,
  getRouteEventChainPreview,
  getRunRouteEventChainLabels,
} from "../RouteEventChains";

describe("route event chains", () => {
  it("previews canal smuggler progression across rainy canal, night market, and ferry crossing", () => {
    expect(getRouteEventChainPreview([], "rainCanalTown")).toMatchObject({
      chainId: "canalSmuggler",
      stepIndex: 0,
      totalSteps: 3,
      opportunityLabel: "私货账册",
    });

    expect(getRouteEventChainPreview(["rainCanalTown"], "nightMarket")).toMatchObject({
      chainId: "canalSmuggler",
      stepIndex: 1,
      opportunityLabel: "黑市交接",
    });

    const finale = getRouteEventChainPreview(["rainCanalTown", "nightMarket"], "ferryCrossing");
    expect(finale).toMatchObject({
      chainId: "canalSmuggler",
      stepIndex: 2,
      opportunityLabel: "渡口突围",
    });
    expect(finale?.summaryLabel).toContain("终点奖励");
  });

  it("exposes active opportunity metadata for the current chain step", () => {
    const active = getActiveRouteEventChainStep({
      selectedNodeIds: ["oreCave", "hundredTrades"],
      currentNodeId: "hundredTrades",
    });

    expect(active).toMatchObject({
      chainId: "ironTrade",
      stepIndex: 1,
      rewardEffect: { kind: "item", itemId: "thunderPellet", count: 1 },
      ambushCount: 2,
    });
  });

  it("links completed chains to Round 9 playstyle treasures", () => {
    expect(RouteEventChainConfigs.canalSmuggler.steps[1].rewardEffect).toEqual({
      kind: "treasure",
      treasureId: "smugglerSmokeLedger",
    });
    expect(RouteEventChainConfigs.templeOath.steps[1].rewardEffect).toEqual({
      kind: "treasure",
      treasureId: "oathGraveBell",
    });
    expect(RouteEventChainConfigs.ironTrade.steps[2].rewardEffect).toEqual({
      kind: "treasure",
      treasureId: "oreForgeClamp",
    });
  });

  it("summarizes partial and completed chains for recap text", () => {
    expect(getRunRouteEventChainLabels(["oldTemple"])[0]).toContain("古寺誓约线 1/2");
    expect(describeRouteEventChains(["oldTemple", "graveField"])).toBe(
      RouteEventChainConfigs.templeOath.completionLabel,
    );
    expect(describeRunRouteIdentity(["oreCave", "hundredTrades", "mountainStronghold"])).toContain(
      RouteEventChainConfigs.ironTrade.completionLabel,
    );
  });
});
