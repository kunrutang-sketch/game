import { describe, expect, it } from "vitest";
import {
  EncounterNodeList,
  NightlordWaveNumber,
  RunEncounterCount,
  getEncounterCombatProfile,
  getEncounterSpawns,
  getNightlordSpawns,
  getRouteOptions,
  getRouteRestHealRatio,
  getWatchStageForEncounterIndex,
} from "../EncounterConfig";
import { RunBalance } from "../RunBalance";

describe("roguelite encounter config", () => {
  it("provides exactly three route choices for each route segment", () => {
    for (let i = 0; i < RunEncounterCount; i++) {
      const options = getRouteOptions(i, 3);
      expect(options).toHaveLength(3);
      expect(new Set(options.map((option) => option.node.id)).size).toBe(3);
      expect(options.every((option) => option.watch.id === getWatchStageForEncounterIndex(i).id)).toBe(true);
    }
  });

  it("avoids already selected nodes while enough unused nodes remain", () => {
    const first = EncounterNodeList[0].id;
    const second = EncounterNodeList[1].id;
    const options = getRouteOptions(2, 0, [first, second]);

    expect(options.map((option) => option.node.id)).not.toContain(first);
    expect(options.map((option) => option.node.id)).not.toContain(second);
  });

  it("each encounter node has combat spawns for every route segment", () => {
    for (const node of EncounterNodeList) {
      for (let i = 0; i < RunEncounterCount; i++) {
        const spawns = getEncounterSpawns(node.id, i);
        expect(spawns.length).toBeGreaterThan(0);
        expect(spawns.every(([kind]) => kind !== "boss")).toBe(true);
      }
    }
  });

  it("includes the hundred-trades wuxia enemy batch in route combat", () => {
    const node = EncounterNodeList.find((candidate) => candidate.id === "hundredTrades");
    const kinds = getEncounterSpawns("hundredTrades", 2).map(([kind]) => kind);

    expect(node?.enemyTheme).toEqual([
      "jinyiGuard",
      "xiyuBladeNomad",
      "mechanismBoxAgent",
      "qinStringKiller",
      "saltPoleFighter",
      "talismanDaoist",
      "eliteBannerCaptain",
      "eliteRedArcher",
    ]);
    expect(kinds).toEqual(
      expect.arrayContaining([
        "jinyiGuard",
        "xiyuBladeNomad",
        "mechanismBoxAgent",
        "qinStringKiller",
        "talismanDaoist",
      ]),
    );
    expect(kinds.length).toBeGreaterThan(5);
  });

  it("adds a rainy canal biome route with bridge crossfire identity", () => {
    const node = EncounterNodeList.find((candidate) => candidate.id === "rainCanalTown");
    const profile = getEncounterCombatProfile("rainCanalTown", 1, 68);
    const kinds = getEncounterSpawns("rainCanalTown", 2).map(([kind]) => kind);

    expect(node).toMatchObject({
      rewardKind: "mobility",
      risk: 2,
    });
    expect(profile.compositionId).toBe("canalCrossfire");
    expect(profile.formationLabel).toBe("运河桥交叉火力");
    expect(profile.operationPressureLabel).toContain("湿桥");
    expect(kinds).toEqual(
      expect.arrayContaining(["boatHookRogue", "ironUmbrellaGuest", "qinStringKiller", "mechanismBoxAgent"]),
    );
    expect(getNightlordSpawns(["rainCanalTown"]).map(([kind]) => kind)).toEqual([
      "boss",
      "boatHookRogue",
      "qinStringKiller",
    ]);
  });

  it("softens supply route formations while keeping them playable", () => {
    const secondWatch = getEncounterCombatProfile("medicineShop", 1);
    const thirdWatchSpawns = getEncounterSpawns("medicineShop", 2);

    expect(secondWatch.supplySoftened).toBe(true);
    expect(secondWatch.formationLabel).toBe("补给小队");
    expect(secondWatch.spawnCount).toBeLessThan(secondWatch.baseSpawnCount);
    expect(thirdWatchSpawns).toHaveLength(3);
    expect(thirdWatchSpawns.map(([kind]) => kind)).not.toContain("boss");
  });

  it("adds elite ambush pressure to high-risk routes", () => {
    const firstWatch = getEncounterCombatProfile("graveField", 0);
    const thirdWatchSpawns = getEncounterSpawns("graveField", 2);

    expect(firstWatch.addedEliteCount).toBe(1);
    expect(firstWatch.formationLabel).toBe("精英夹击");
    expect(firstWatch.spawnCount).toBe(firstWatch.baseSpawnCount + 1);
    expect(thirdWatchSpawns.map(([kind]) => kind)).toContain("wuxingAcolyte");
    expect(thirdWatchSpawns).toHaveLength(8);
  });

  it("exposes route composition rules with family counts and elite previews", () => {
    const profiles = [
      getEncounterCombatProfile("mountainStronghold", 3, 11),
      getEncounterCombatProfile("oreCave", 3, 11),
      getEncounterCombatProfile("graveField", 2, 11),
      getEncounterCombatProfile("hundredTrades", 3, 11),
    ];

    expect(new Set(profiles.map((profile) => profile.compositionId)).size).toBeGreaterThanOrEqual(4);
    expect(profiles.every((profile) => profile.compositionLabel.length > 0)).toBe(true);
    expect(profiles.every((profile) => profile.compositionCounterplayLabel.length > 0)).toBe(true);
    expect(profiles.every((profile) => Object.values(profile.familyCounts).some((count) => count > 0))).toBe(true);
    expect(profiles.some((profile) => profile.eliteVariantLabels.includes("Banner Captain"))).toBe(true);
    expect(profiles.some((profile) => profile.eliteVariantLabels.includes("Red Archer"))).toBe(true);
    expect(profiles.some((profile) => profile.eliteVariantCount > 0)).toBe(true);
  });

  it("adds a fourth-route density layer without requiring explicit fourth spawn tables", () => {
    const fourthProfile = getEncounterCombatProfile("mountainStronghold", 3);
    const fourthSpawns = getEncounterSpawns("mountainStronghold", 3);

    expect(fourthProfile.encounterIndex).toBe(3);
    expect(fourthProfile.densityBonusCount).toBe(RunBalance.contentDensity.lateRouteSpawnBudget);
    expect(fourthProfile.formationLabel).toBe("终战前密阵");
    expect(fourthProfile.operationPressureLabel).toContain("终战前");
    expect(fourthSpawns.length).toBeGreaterThan(getEncounterSpawns("mountainStronghold", 2).length);
    expect(fourthSpawns.map(([kind]) => kind)).not.toContain("boss");
  });

  it("applies deterministic encounter variants for nonzero run seeds", () => {
    const baseline = getEncounterSpawns("mountainStronghold", 0);
    const variant = getEncounterSpawns("mountainStronghold", 0, 1);
    const profile = getEncounterCombatProfile("mountainStronghold", 0, 1);

    expect(getEncounterCombatProfile("mountainStronghold", 0).variantId).toBe("standard");
    expect(profile.variantId).not.toBe("standard");
    expect(profile.variantLabel.length).toBeGreaterThan(0);
    expect(profile.variantDetailLabel.length).toBeGreaterThan(0);
    expect(variant).not.toEqual(baseline);
    expect(variant.map(([kind]) => kind)).toEqual(baseline.map(([kind]) => kind));
  });

  it("biases supply route rest rewards toward survival", () => {
    expect(getRouteRestHealRatio("supply")).toBeGreaterThan(getRouteRestHealRatio("attack"));
    expect(getRouteRestHealRatio("defense")).toBeGreaterThan(getRouteRestHealRatio("attack"));
    expect(getRouteRestHealRatio("rare")).toBe(getRouteRestHealRatio("attack"));
  });

  it("nightlord wave number follows the route structure", () => {
    expect(NightlordWaveNumber).toBe(RunEncounterCount + 1);
  });

  it("nightlord spawns always include the boss and respect route add limits", () => {
    const selected = [EncounterNodeList[0].id, EncounterNodeList[1].id, EncounterNodeList[2].id];
    const spawns = getNightlordSpawns(selected);

    expect(spawns[0][0]).toBe("boss");
    expect(spawns.length).toBeLessThanOrEqual(1 + RunBalance.nightlord.routeAddSpawnLimit);
  });

  it("nightlord adds are shaped by selected route history in order", () => {
    const spawns = getNightlordSpawns(["medicineShop", "ferryCrossing", "graveField"]);

    expect(spawns.map(([kind]) => kind)).toEqual(["boss", "assassin", "flowerThief", "wuxingAcolyte"]);
    expect(spawns.map(([, x, y]) => [x, y])).toEqual([
      [0, -220],
      [-220, 160],
      [220, 160],
      [-240, 180],
    ]);
  });

  it("spawn helpers return clones so callers cannot mutate encounter config", () => {
    const first = getEncounterSpawns("mountainStronghold", 0);
    const firstKind = first[0][0];
    first[0] = ["boss", 999, 999];

    expect(getEncounterSpawns("mountainStronghold", 0)[0][0]).toBe(firstKind);

    const nightlord = getNightlordSpawns(["oldTemple"]);
    nightlord[0] = ["raider", 999, 999];

    expect(getNightlordSpawns(["oldTemple"])[0][0]).toBe("boss");
  });
});
