import { describe, expect, it } from "vitest";
import { createBuildIdentitySummary } from "../CombatJuice";
import { buildRunRecapData, createHighlightMoment } from "../RunRecapLegacy";

describe("legacy run recap bridge", () => {
  it("fills route, build, highlight, and Nightlord fields used by the recap UI", () => {
    const buildIdentity = createBuildIdentitySummary({
      sectLabel: "游侠剑路",
      sectRole: "均衡清场",
      weaponLabel: "剑",
      ultimateLabel: "万剑归墨",
      characterFantasyLabels: ["burst", "mobility"],
      skillSynergyLabels: ["剑路节奏"],
    });
    const recap = buildRunRecapData({
      cleared: true,
      selectedRouteIds: ["mountainStronghold", "medicineShop", "ferryCrossing", "graveField"],
      routeLabels: ["山寨", "药铺", "渡口", "乱葬岗"],
      insightIds: ["sharpEdge" as never],
      activeTriggerIds: ["lowHealth" as never],
      activeHybridLabels: ["剑路节奏"],
      sectLabel: "游侠剑路",
      sectRole: "均衡清场",
      weaponLabel: "剑",
      ultimateLabel: "万剑归墨",
      buildIdentity,
      nightlordId: "inkBlade",
      highlightMoments: [createHighlightMoment("ultimateMultiKill", "完美收官")],
      overallGrade: "A",
      earnedRelicLabels: ["老药葫芦"],
      relicSummary: "1 件信物",
    });

    expect(recap.routeLine).toContain("山寨 -> 药铺");
    expect(recap.routeEchoes[0]).toContain("剑路节奏");
    expect(recap.buildFantasyLabels).toEqual(expect.arrayContaining(["burst", "mobility"]));
    expect(recap.buildIdentityLine).toBe(buildIdentity.shortLine);
    expect(recap.buildIdentityBehaviorLine).toBe(buildIdentity.behaviorLine);
    expect(recap.nightlordId).toBe("inkBlade");
    expect(recap.nightlordLabel.length).toBeGreaterThan(0);
    expect(recap.nightlordMemoryLine).toContain("P1 memory");
    expect(recap.nightlordCounterLine.length).toBeGreaterThan(0);
    expect(recap.nextRunSuggestion).toContain("完美收官");
  });

  it("uses bloodMoonGeneral commercial phase memories after a clear", () => {
    const buildIdentity = createBuildIdentitySummary({
      sectLabel: "Test Sect",
      sectRole: "Mobility punish",
      weaponLabel: "Saber",
      ultimateLabel: "Red Moon Counter",
      characterFantasyLabels: ["mobility"],
      skillSynergyLabels: ["dodge punish"],
    });
    const recap = buildRunRecapData({
      cleared: true,
      selectedRouteIds: ["oldTemple", "oreCave", "hundredTrades"],
      routeLabels: ["Old Temple", "Ore Cave", "Hundred Trades"],
      insightIds: [],
      activeTriggerIds: [],
      activeHybridLabels: [],
      sectLabel: "Test Sect",
      sectRole: "Mobility punish",
      weaponLabel: "Saber",
      ultimateLabel: "Red Moon Counter",
      buildIdentity,
      nightlordId: "bloodMoonGeneral",
      highlightMoments: [],
      overallGrade: "A",
      earnedRelicLabels: [],
      relicSummary: "",
    });

    expect(recap.nightlordMemoryLine).toContain("P1 memory");
    expect(recap.nightlordMemoryLine).toContain("P3 memory");
    expect(recap.nightlordMemoryLine).toContain("red ring");
  });

  it("uses emptyTempleAbbot commercial phase memories after a clear", () => {
    const buildIdentity = createBuildIdentitySummary({
      sectLabel: "Test Sect",
      sectRole: "Guard sustain",
      weaponLabel: "Whisk",
      ultimateLabel: "No-Self Bell",
      characterFantasyLabels: ["guard", "sustain"],
      skillSynergyLabels: ["qi reserve"],
    });
    const recap = buildRunRecapData({
      cleared: true,
      selectedRouteIds: ["oldTemple", "graveField", "hundredTrades"],
      routeLabels: ["Old Temple", "Grave Field", "Hundred Trades"],
      insightIds: [],
      activeTriggerIds: [],
      activeHybridLabels: [],
      sectLabel: "Test Sect",
      sectRole: "Guard sustain",
      weaponLabel: "Whisk",
      ultimateLabel: "No-Self Bell",
      buildIdentity,
      nightlordId: "emptyTempleAbbot",
      highlightMoments: [],
      overallGrade: "A",
      earnedRelicLabels: [],
      relicSummary: "",
    });

    expect(recap.nightlordMemoryLine).toContain("P1 memory");
    expect(recap.nightlordMemoryLine).toContain("P3 memory");
    expect(recap.nightlordMemoryLine).toContain("anchor");
  });
});
