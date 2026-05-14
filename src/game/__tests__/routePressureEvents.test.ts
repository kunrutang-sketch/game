import { describe, expect, it } from "vitest";
import { EncounterNodes } from "../EncounterConfig";
import { createRoutePressurePlan } from "../RoutePressureEvents";

describe("route pressure events", () => {
  it("creates a baseline opportunity for ordinary routes", () => {
    const plan = createRoutePressurePlan({
      node: EncounterNodes.mountainStronghold,
      encounterIndex: 0,
      routeDepth: 1,
      seed: 12,
      healthRatio: 0.9,
      hasUpgradeableRandomSkill: false,
      hasTideEdgeOpportunity: false,
      hasMapMutation: false,
    });

    expect(plan.opportunityCount).toBe(1);
    expect(plan.summaryLabel).toContain("限时机会");
    expect(plan.summaryLabel).toContain("限时支线");
    expect(plan.specs[0].typeLabel).toBe("限时支线");
    expect(plan.specs[0].costLabel).toContain("伏击");
    expect(plan.specs[0].ambushCount).toBeGreaterThanOrEqual(0);
    expect(plan.specs[0].expiresInMs).toBeGreaterThan(0);
  });

  it("turns high-risk routes into multiple pressured opportunities", () => {
    const plan = createRoutePressurePlan({
      node: EncounterNodes.graveField,
      encounterIndex: 2,
      routeDepth: 3,
      seed: 33,
      healthRatio: 0.86,
      hasUpgradeableRandomSkill: true,
      hasTideEdgeOpportunity: true,
      hasMapMutation: false,
    });

    expect(plan.opportunityCount).toBeGreaterThanOrEqual(2);
    expect(plan.badgeLabel).toBe("高压路线");
    expect(plan.detailLabel).toContain("伏击");
    expect(plan.detailLabel).toContain("选择压力");
    expect(plan.specs.some((spec) => spec.rewardEffect.kind === "upgradeRandomSkill")).toBe(true);
    expect(Math.max(...plan.specs.map((spec) => spec.ambushCount))).toBe(3);
  });

  it("adds a second opportunity to ordinary mid-run routes for denser map play", () => {
    const plan = createRoutePressurePlan({
      node: EncounterNodes.mountainStronghold,
      encounterIndex: 1,
      routeDepth: 2,
      seed: 52,
      healthRatio: 0.92,
      hasUpgradeableRandomSkill: false,
      hasTideEdgeOpportunity: false,
      hasMapMutation: false,
    });

    expect(plan.opportunityCount).toBe(2);
    expect(plan.specs.map((spec) => spec.id)).toEqual(["standard", "surge"]);
    expect(plan.specs.every((spec) => spec.expiresInMs >= 37_000)).toBe(true);
  });

  it("gives the rainy canal route its own shortcut pressure identity", () => {
    const plan = createRoutePressurePlan({
      node: EncounterNodes.rainCanalTown,
      encounterIndex: 1,
      routeDepth: 2,
      seed: 68,
      healthRatio: 0.9,
      hasUpgradeableRandomSkill: false,
      hasTideEdgeOpportunity: false,
      hasMapMutation: false,
    });

    expect(plan.badgeLabel).toBe("限时机会");
    expect(plan.opportunityCount).toBe(2);
    expect(plan.specs[0]).toMatchObject({
      id: "canalShortcut",
      typeLabel: "运河捷径",
      label: "湿石捷径",
      summaryLabel: "身法机会",
      rewardEffect: { kind: "item", itemId: "smokeBomb", count: 1 },
    });
    expect(plan.detailLabel).toContain("窄桥伏击");
  });

  it("adds a late high-pressure fork so route density rises near the finale", () => {
    const plan = createRoutePressurePlan({
      node: EncounterNodes.graveField,
      encounterIndex: 2,
      routeDepth: 3,
      seed: 77,
      healthRatio: 0.9,
      hasUpgradeableRandomSkill: false,
      hasTideEdgeOpportunity: false,
      hasMapMutation: false,
    });

    expect(plan.opportunityCount).toBe(3);
    expect(plan.summaryLabel).toContain("限选分岔");
    expect(plan.summaryLabel).toContain("3");
    expect(plan.specs.map((spec) => spec.id)).toContain("fork");
  });

  it("adds a finale fork even when the fourth route is not high-risk", () => {
    const plan = createRoutePressurePlan({
      node: EncounterNodes.oreCave,
      encounterIndex: 3,
      routeDepth: 4,
      seed: 91,
      healthRatio: 0.88,
      hasUpgradeableRandomSkill: false,
      hasTideEdgeOpportunity: false,
      hasMapMutation: false,
    });

    expect(plan.opportunityCount).toBe(3);
    expect(plan.specs.map((spec) => spec.id)).toEqual(["standard", "surge", "fork"]);
    expect(plan.specs[2].ambushCount).toBe(2);
  });

  it("prioritizes survival when health is low", () => {
    const plan = createRoutePressurePlan({
      node: EncounterNodes.medicineShop,
      encounterIndex: 1,
      routeDepth: 2,
      seed: 44,
      healthRatio: 0.22,
      hasUpgradeableRandomSkill: true,
      hasTideEdgeOpportunity: true,
      hasMapMutation: true,
    });

    expect(plan.opportunityCount).toBe(1);
    expect(plan.badgeLabel).toBe("保命机会");
    expect(plan.specs[0].ambushCount).toBe(0);
    expect(["healPercent", "item", "restoreQiPercent"]).toContain(plan.specs[0].rewardEffect.kind);
  });
});
