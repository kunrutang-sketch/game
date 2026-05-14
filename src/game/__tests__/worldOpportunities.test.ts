import { describe, expect, it } from "vitest";
import { EncounterNodes } from "../EncounterConfig";
import {
  PoiEventTypeList,
  createRunMapMutation,
  getPoiEventTypeForNode,
  getMapMutationExtraSpawns,
  getPoiService,
  getTideEdgeOpportunity,
} from "../WorldOpportunities";
import type { SafeZoneSnapshot } from "../SafeZone";

function makeSafeZone(radius: number): SafeZoneSnapshot {
  return {
    center: { x: 0, y: 0 },
    radius,
    previousRadius: radius,
    targetRadius: radius,
    phaseIndex: 1,
    phaseId: "watch2",
    phaseLabel: "Watch II",
    phaseElapsedMs: 0,
    phaseDurationMs: 75_000,
    phaseRemainingMs: 75_000,
    progress: 0,
    damagePerSecond: 3,
    isFinalPhase: false,
  };
}

describe("world opportunities", () => {
  it("assigns functional services to current route nodes", () => {
    expect(getPoiService("medicineShop")).toMatchObject({
      eventTypeId: "woundedScout",
      eventTypeLabel: "负伤斥候",
      label: "负伤斥候挎包",
      costLabel: "代价: 护送风险",
      effect: { kind: "item", itemId: "healthPotion", count: 1 },
    });
    expect(getPoiService("oreCave").effect.kind).toBe("upgradeRandomSkill");
    expect(getPoiService("hundredTrades").routeBadgeLabel).toBe("斥候");
    expect(getPoiService("rainCanalTown")).toMatchObject({
      eventTypeId: "canalShortcut",
      eventTypeLabel: "运河捷径",
      routeBadgeLabel: "运河",
      effect: { kind: "item", itemId: "smokeBomb", count: 1 },
    });
  });

  it("defines POI event types with user-owned IMAGE2 art targets", () => {
    expect(PoiEventTypeList.map((config) => config.id)).toEqual([
      "shrineBargain",
      "woundedScout",
      "trappedCaravan",
      "cursedCache",
      "duelMarker",
      "ambushCamp",
      "canalShortcut",
    ]);
    expect(PoiEventTypeList.every((config) => config.propArtPath.includes("public/assets/inbox/image2/"))).toBe(true);
    expect(getPoiEventTypeForNode("graveField")).toMatchObject({
      id: "duelMarker",
      costLabel: "代价: 精英决斗",
      ambushCount: 2,
    });
  });

  it("creates deterministic map mutations with a target node", () => {
    const mutation = createRunMapMutation(4, ["oreCave", "graveField"]);

    expect(mutation).toBeTruthy();
    expect(["oreCave", "graveField"]).toContain(mutation?.targetNodeId);
    expect(getMapMutationExtraSpawns(mutation, mutation?.targetNodeId ?? "oreCave").length).toBeGreaterThan(0);
    expect(getMapMutationExtraSpawns(mutation, "medicineShop")).toEqual([]);
  });

  it("marks route anchors near or outside the safe-zone edge as greed opportunities", () => {
    const safeZone = makeSafeZone(1000);
    const near = getTideEdgeOpportunity(EncounterNodes.oreCave, { label: "near", x: 700, y: 0 }, safeZone);
    const outside = getTideEdgeOpportunity(EncounterNodes.graveField, { label: "outside", x: 1200, y: 0 }, safeZone);
    const deepSafe = getTideEdgeOpportunity(EncounterNodes.medicineShop, { label: "safe", x: 120, y: 0 }, safeZone);

    expect(near?.riskLevel).toBe(2);
    expect(outside?.riskLevel).toBe(3);
    expect(outside?.routeBadgeLabel).toBe("雾沿高危");
    expect(deepSafe).toBeNull();
  });
});
