import { describe, expect, it } from "vitest";
import { EncounterNodes } from "../EncounterConfig";
import { createRouteMiniObjectiveSpec } from "../RouteMiniObjectives";
import { RunBalance } from "../RunBalance";

describe("route mini objectives", () => {
  it("creates a chaseable objective with an elite squad for ordinary routes", () => {
    const spec = createRouteMiniObjectiveSpec({
      node: EncounterNodes.mountainStronghold,
      encounterIndex: 1,
      routeDepth: 2,
      seed: 12,
      hasUpgradeableRandomSkill: false,
    });

    expect(spec.id).toBe("routeObjective");
    expect(spec.typeLabel).toBe("路线目标");
    expect(spec.summaryLabel).toBe("路线目标");
    expect(spec.ambushCount).toBe(2);
    expect(spec.detailLabel).toContain("精英小队 +2");
    expect(spec.costLabel).toContain("56s");
    expect(spec.expiresInMs).toBeGreaterThan(50_000);
    expect(spec.expiresInMs).toBeLessThanOrEqual(60_000);
  });

  it("lets high-risk and finale objectives reach the max ambush budget", () => {
    const spec = createRouteMiniObjectiveSpec({
      node: EncounterNodes.graveField,
      encounterIndex: 3,
      routeDepth: 4,
      seed: 33,
      hasUpgradeableRandomSkill: true,
    });

    expect(spec.ambushCount).toBe(RunBalance.contentDensity.maxRouteOpportunityAmbushCount);
    expect(spec.rewardEffect.kind).toBe("upgradeRandomSkill");
    expect(spec.detailLabel).toContain("随机秘籍升级");
  });

  it("keeps supply objectives lighter while still adding a map task", () => {
    const early = createRouteMiniObjectiveSpec({
      node: EncounterNodes.medicineShop,
      encounterIndex: 0,
      routeDepth: 1,
      seed: 1,
      hasUpgradeableRandomSkill: false,
    });
    const late = createRouteMiniObjectiveSpec({
      node: EncounterNodes.medicineShop,
      encounterIndex: 3,
      routeDepth: 4,
      seed: 1,
      hasUpgradeableRandomSkill: false,
    });

    expect(early.ambushCount).toBe(1);
    expect(late.ambushCount).toBe(2);
    expect(early.rewardEffect.kind).toBe("healPercent");
  });

  it("names the rainy canal objective around bridge control", () => {
    const spec = createRouteMiniObjectiveSpec({
      node: EncounterNodes.rainCanalTown,
      encounterIndex: 1,
      routeDepth: 2,
      seed: 9,
      hasUpgradeableRandomSkill: false,
    });

    expect(spec.label).toBe("断运河桥");
    expect(spec.rewardEffect.kind).toBe("item");
    expect(spec.costLabel).toContain("精英小队");
  });
});
