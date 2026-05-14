import { describe, expect, it } from "vitest";
import type { EnemySpawn } from "../EncounterConfig";
import { EncounterNodeList, RunEncounterCount, getRouteOptions } from "../EncounterConfig";
import {
  NightlordConfigs,
  NightlordList,
  getNightlordCommercialPhaseDesign,
  getNightlordCommercialSlicePhases,
  getNightlordFailureRecap,
  getNightlordAddSpawns,
  getNightlordAttackDelayMultiplierForRoutes,
  getNightlordBossPhase,
  getNightlordBossPhaseRuntime,
  getNightlordBossHealthMultiplierForRoutes,
  getNightlordRouteModifier,
  getNightlordRouteModifierPreview,
  getNightlordRouteModifierPreviewPanel,
  getNightlordRouteModifiers,
  getNightlordRouteNodeIds,
  getNightlordRoutePressureRuntime,
} from "../NightlordConfig";
import { RunBalance } from "../RunBalance";

describe("nightlord route config", () => {
  const routeIds = EncounterNodeList.map((node) => node.id);

  it("defines three nightlords and resolves modifiers for every current route", () => {
    expect(NightlordList).toHaveLength(3);

    for (const nightlord of NightlordList) {
      const resolvedModifiers = routeIds.map((nodeId) => getNightlordRouteModifier(nightlord.id, nodeId));

      expect(nightlord.routeModifiers.length).toBeGreaterThanOrEqual(8);
      expect(resolvedModifiers.every(Boolean)).toBe(true);
      expect(new Set(resolvedModifiers.map((modifier) => modifier?.nodeId))).toEqual(new Set(routeIds));
      expect(nightlord.phaseThresholds.length).toBeGreaterThan(0);
      expect(getNightlordBossPhaseRuntime(nightlord.id, 1).label.length).toBeGreaterThan(0);
      expect(nightlord.bossKind).not.toBe("boss");
      expect(nightlord.sealColor).toBeGreaterThan(0);
      expect(nightlord.bossTint).toBeGreaterThan(0);
      expect(nightlord.bossScaleMultiplier).toBeGreaterThan(0);

      let previousThreshold = 1;
      for (const threshold of nightlord.phaseThresholds) {
        expect(threshold).toBeGreaterThan(0);
        expect(threshold).toBeLessThan(previousThreshold);
        previousThreshold = threshold;
      }
    }
    expect(new Set(NightlordList.map((nightlord) => nightlord.bossKind))).toEqual(
      new Set(["inkBladeNightlord", "bloodMoonGeneral", "emptyTempleAbbot"]),
    );
  });

  it("shapes the same route differently for different nightlords", () => {
    const oldTempleModifiers = NightlordList.map((nightlord) => getNightlordRouteModifier(nightlord.id, "oldTemple"));

    const modifierSignatures = oldTempleModifiers.map((modifier) =>
      [
        modifier?.label,
        modifier?.bossHealthMultiplier ?? 1,
        modifier?.attackDelayMultiplier ?? 1,
        (modifier?.addSpawns ?? []).map(([kind]) => kind).join(","),
      ].join("|"),
    );

    expect(new Set(modifierSignatures).size).toBe(NightlordList.length);
  });

  it("gives late content routes dedicated Nightlord echoes", () => {
    const dedicatedLabels = {
      inkBlade: ["伞影夜市", "百业回锋"],
      bloodMoonGeneral: ["血市拱卫", "铁市围剿"],
      emptyTempleAbbot: ["香市封息", "百业无我"],
    } as const;
    const lateRoutes = ["nightMarket", "hundredTrades"] as const;

    for (const nightlord of NightlordList) {
      const labels = lateRoutes.map((nodeId) => getNightlordRouteModifier(nightlord.id, nodeId)?.label);
      expect(labels).toEqual([...dedicatedLabels[nightlord.id]]);
    }

    const abbotMarketPressure = getNightlordRoutePressureRuntime("emptyTempleAbbot", lateRoutes);
    expect(abbotMarketPressure.addSpawnCount).toBe(4);
    expect(abbotMarketPressure.followupQiDrainMultiplier).toBeGreaterThan(1);
  });

  it("resolves selected route history in order and respects the add-spawn limit", () => {
    const selectedNodeIds = ["mountainStronghold", "ferryCrossing", "graveField"] as const;
    const modifiers = getNightlordRouteModifiers("inkBlade", selectedNodeIds);

    expect(modifiers.map((modifier) => modifier.nodeId)).toEqual([...selectedNodeIds]);

    const defaultSpawns = getNightlordAddSpawns("inkBlade", selectedNodeIds);
    expect(defaultSpawns).toHaveLength(RunBalance.nightlord.routeAddSpawnLimit);
    expect(defaultSpawns.map(([kind]) => kind)).toEqual(["raider", "rogueSwordsman", "assassin"]);

    const expandedSpawns = getNightlordAddSpawns("inkBlade", selectedNodeIds, 5);
    expect(expandedSpawns.map(([kind]) => kind)).toEqual([
      "raider",
      "rogueSwordsman",
      "assassin",
      "flowerThief",
      "wuxingAcolyte",
    ]);
  });

  it("returns cloned spawn arrays so callers cannot mutate the config", () => {
    const spawns = getNightlordAddSpawns("emptyTempleAbbot", ["graveField"], 2);
    const firstKind = spawns[0][0];
    spawns[0] = ["boss", 999, 999];

    expect(getNightlordAddSpawns("emptyTempleAbbot", ["graveField"], 2)[0][0]).toBe(firstKind);

    const modifier = getNightlordRouteModifier("inkBlade", "ferryCrossing");
    const mutableSpawns = modifier?.addSpawns as EnemySpawn[];
    mutableSpawns[0] = ["boss", 999, 999];

    expect(getNightlordRouteModifier("inkBlade", "ferryCrossing")?.addSpawns?.[0][0]).toBe("assassin");
  });

  it("composes health and attack-delay route multipliers deterministically", () => {
    expect(getNightlordBossHealthMultiplierForRoutes("bloodMoonGeneral", ["oldTemple", "medicineShop"])).toBe(1.282);
    expect(getNightlordBossHealthMultiplierForRoutes("bloodMoonGeneral", ["oldTemple", "medicineShop"], 1.08)).toBe(
      1.385,
    );
    expect(getNightlordAttackDelayMultiplierForRoutes("inkBlade", ["ferryCrossing", "graveField"])).toBe(0.912);
  });

  it("composes visible route pressure for the Nightlord battlefield", () => {
    const pressure = getNightlordRoutePressureRuntime("inkBlade", ["ferryCrossing", "graveField"]);

    expect(pressure.addSpawnCount).toBe(4);
    expect(pressure.specialCooldownMultiplier).toBeLessThan(1);
    expect(pressure.battlefieldPulseMultiplier).toBeGreaterThan(1);
    expect(pressure.followupDelayMultiplier).toBeLessThan(1);
    expect(pressure.followupDamageMultiplier).toBeGreaterThan(1);
    expect(pressure.punishWindowMultiplier).toBeLessThanOrEqual(1);
    expect(pressure.labels).toHaveLength(2);
    expect(pressure.colors.every((color) => color > 0)).toBe(true);
  });

  it("lets routes reshape special followups instead of only health and cooldown", () => {
    const stable = getNightlordRoutePressureRuntime("bloodMoonGeneral", []);
    const heavyRoutes = getNightlordRoutePressureRuntime("bloodMoonGeneral", ["oldTemple", "oreCave"]);
    const qiRoutes = getNightlordRoutePressureRuntime("emptyTempleAbbot", ["medicineShop", "graveField"]);

    expect(heavyRoutes.followupDamageMultiplier).toBeGreaterThan(stable.followupDamageMultiplier);
    expect(heavyRoutes.followupRadiusMultiplier).toBeGreaterThan(stable.followupRadiusMultiplier);
    expect(heavyRoutes.punishWindowMultiplier).toBeLessThan(stable.punishWindowMultiplier);
    expect(qiRoutes.followupQiDrainMultiplier).toBeGreaterThan(stable.followupQiDrainMultiplier);
    expect(qiRoutes.followupDurationMultiplier).toBeGreaterThan(stable.followupDurationMultiplier);
  });

  it("formats concrete seal rewrite effects for reward echo previews", () => {
    expect(getNightlordRouteModifierPreview("emptyTempleAbbot", "graveField")).toMatchObject({
      label: "孤魂诵经",
      effectLabel: "终战增援 +2 / 夜主体魄 +3% / 出手间隔 -3%",
      summaryLabel: "孤魂诵经（终战增援 +2 / 夜主体魄 +3% / 出手间隔 -3%）",
    });
    expect(getNightlordRouteModifierPreview("inkBlade", "medicineShop").summaryLabel).toBe("夺药续命（夜主体魄 +5%）");
  });

  it("builds a compact seal preview panel for all selected routes", () => {
    const panel = getNightlordRouteModifierPreviewPanel("emptyTempleAbbot", ["medicineShop", "graveField"]);

    expect(panel.summaryLabel).toBe("累计改写 2 条");
    expect(panel.highlightLabels).toEqual(["增援+2", "体魄x1.071", "出手x0.96"]);
    expect(panel.labels).toEqual([
      "药铺: 药香乱息（夜主体魄 +4% / 出手间隔 -1%）",
      "乱葬岗: 孤魂诵经（终战增援 +2 / 夜主体魄 +3% / 出手间隔 -3%）",
    ]);
  });

  it("keeps an explicit stable highlight when no route has been selected", () => {
    expect(getNightlordRouteModifierPreviewPanel("inkBlade", [])).toEqual({
      summaryLabel: "夜封未改写",
      highlightLabels: ["终战稳定"],
      labels: [],
    });
  });

  it("drives boss phase changes from each nightlord threshold table", () => {
    expect(getNightlordBossPhase("inkBlade", 150, 300)).toBe(2);
    expect(getNightlordBossPhase("bloodMoonGeneral", 60, 300)).toBe(3);
    expect(getNightlordBossPhase("bloodMoonGeneral", 50, 300)).toBe(4);
    expect(getNightlordBossPhaseRuntime("inkBlade", 3).specialCooldownMultiplier).toBeLessThan(
      getNightlordBossPhaseRuntime("inkBlade", 1).specialCooldownMultiplier,
    );
    expect(getNightlordBossPhaseRuntime("emptyTempleAbbot", 4).summonKinds).toEqual([
      "talismanDaoist",
      "shaolinTraitor",
    ]);
  });

  it("defines inkBlade as a three-phase commercial slice with signature, punish, and route memory", () => {
    const phases = getNightlordCommercialSlicePhases("inkBlade");

    expect(phases.map((phase) => phase.phase)).toEqual([1, 2, 3]);
    expect(phases.map((phase) => phase.signatureMoveId)).toEqual(["inkShadowStep", "shadowCloneSplit", "shadowChain"]);
    expect(phases.every((phase) => phase.punishWindowMs >= 600)).toBe(true);
    expect(phases.map((phase) => phase.routeModifierNodeId)).toEqual([
      "mountainStronghold",
      "ferryCrossing",
      "graveField",
    ]);
    expect(phases.every((phase) => getNightlordRouteModifier("inkBlade", phase.routeModifierNodeId))).toBe(true);
    expect(new Set(phases.map((phase) => phase.arenaPressureId))).toEqual(
      new Set(["inkDuelRing", "shadowCloneCrossfire", "thousandCutLanes"]),
    );
    expect(getNightlordCommercialPhaseDesign("inkBlade", 3)?.tryNextLabel).toContain("ink lane");
  });

  it("brings bloodMoonGeneral to the three-phase commercial slice bar", () => {
    const phases = getNightlordCommercialSlicePhases("bloodMoonGeneral");

    expect(phases.map((phase) => phase.phase)).toEqual([1, 2, 3]);
    expect(phases.map((phase) => phase.signatureMoveId)).toEqual([
      "bloodMoonCleave",
      "bloodSacrificeGuard",
      "bloodAftershock",
    ]);
    expect(phases.every((phase) => phase.punishWindowMs >= 800)).toBe(true);
    expect(phases.map((phase) => phase.routeModifierNodeId)).toEqual(["oldTemple", "oreCave", "hundredTrades"]);
    expect(phases.every((phase) => getNightlordRouteModifier("bloodMoonGeneral", phase.routeModifierNodeId))).toBe(
      true,
    );
    expect(new Set(phases.map((phase) => phase.arenaPressureId))).toEqual(
      new Set(["bloodIronRing", "bloodBannerGuard", "redMoonAftershock"]),
    );
    expect(getNightlordCommercialPhaseDesign("bloodMoonGeneral", 4)?.phaseLabel).toContain("Red Moon");
  });

  it("brings emptyTempleAbbot to the three-phase commercial slice bar", () => {
    const phases = getNightlordCommercialSlicePhases("emptyTempleAbbot");

    expect(phases.map((phase) => phase.phase)).toEqual([1, 2, 3]);
    expect(phases.map((phase) => phase.signatureMoveId)).toEqual(["templePalmSeal", "qiSealZone", "qiSealAnchor"]);
    expect(phases.every((phase) => phase.punishWindowMs >= 800)).toBe(true);
    expect(phases.map((phase) => phase.routeModifierNodeId)).toEqual(["oldTemple", "graveField", "hundredTrades"]);
    expect(phases.every((phase) => getNightlordRouteModifier("emptyTempleAbbot", phase.routeModifierNodeId))).toBe(
      true,
    );
    expect(new Set(phases.map((phase) => phase.arenaPressureId))).toEqual(
      new Set(["templeBellAnchor", "scriptureWheelSeal", "noSelfMandala"]),
    );
    expect(getNightlordCommercialPhaseDesign("emptyTempleAbbot", 4)?.phaseLabel).toContain("No-Self");
  });

  it("maps inkBlade failure recaps to the actual mechanic that killed the player", () => {
    expect(getNightlordFailureRecap("inkBlade", { phase: 3, source: "shadowChain" })).toMatchObject({
      mechanicId: "shadowChainFollowup",
      phase: 3,
    });
    expect(getNightlordFailureRecap("inkBlade", { cause: "Ink Cut lane" })).toMatchObject({
      mechanicId: "shadowChainFollowup",
      phase: 3,
    });
    expect(getNightlordFailureRecap("inkBlade", { source: "shadow clone split" }).summaryLabel).toContain("Try next:");
  });

  it("maps bloodMoonGeneral failure recaps to cleave, banner, and ring mistakes", () => {
    expect(getNightlordFailureRecap("bloodMoonGeneral", { source: "bloodMoonCleave" })).toMatchObject({
      mechanicId: "bloodMoonCleave",
      phase: 1,
    });
    expect(getNightlordFailureRecap("bloodMoonGeneral", { cause: "blood banner guard" })).toMatchObject({
      mechanicId: "bloodBannerGuard",
      phase: 2,
    });
    expect(getNightlordFailureRecap("bloodMoonGeneral", { cause: "Heavy Moon ring" })).toMatchObject({
      mechanicId: "heavyMoonRing",
      phase: 3,
    });
  });

  it("maps emptyTempleAbbot failure recaps to palm, scripture, and anchor mistakes", () => {
    expect(getNightlordFailureRecap("emptyTempleAbbot", { source: "templePalmSeal" })).toMatchObject({
      mechanicId: "templePalmSeal",
      phase: 1,
    });
    expect(getNightlordFailureRecap("emptyTempleAbbot", { source: "qiSealZone" })).toMatchObject({
      mechanicId: "scriptureWheelSeal",
      phase: 2,
    });
    expect(getNightlordFailureRecap("emptyTempleAbbot", { cause: "Qi seal anchor" })).toMatchObject({
      mechanicId: "qiSealAnchor",
      phase: 3,
    });
  });

  it("keeps the standard encounter route structure untouched", () => {
    expect(Object.keys(NightlordConfigs)).toEqual(["inkBlade", "bloodMoonGeneral", "emptyTempleAbbot"]);
    expect(getNightlordRouteNodeIds()).toEqual(routeIds);
    expect(RunEncounterCount).toBe(RunBalance.structure.routeEncounterCount);
    expect(getRouteOptions(0, 17)).toHaveLength(RunBalance.structure.routeChoiceCount);
  });
});
