import { describe, expect, it } from "vitest";
import { EncounterNodeList, RunEncounterCount } from "../EncounterConfig";
import { getWatchBossEncounter, getWatchBossProfile, shouldSpawnWatchBossForEncounter } from "../NightBossConfig";

describe("watch boss config", () => {
  it("spawns night bosses for the first two route encounters only", () => {
    expect(shouldSpawnWatchBossForEncounter(0)).toBe(true);
    expect(shouldSpawnWatchBossForEncounter(1)).toBe(true);
    expect(shouldSpawnWatchBossForEncounter(RunEncounterCount - 1)).toBe(false);

    expect(getWatchBossEncounter("mountainStronghold", 0, 3, "inkBlade")).toBeTruthy();
    expect(getWatchBossEncounter("mountainStronghold", RunEncounterCount - 1, 3, "inkBlade")).toBeNull();
  });

  it("defines a distinct profile for every route node", () => {
    const profiles = EncounterNodeList.map((node) => getWatchBossProfile(node.id));

    expect(profiles).toHaveLength(EncounterNodeList.length);
    expect(new Set(profiles.map((profile) => profile.id)).size).toBe(EncounterNodeList.length);
    expect(profiles.every((profile) => profile.supportPool.length >= 3)).toBe(true);
  });

  it("scales second-night bosses and lets the selected nightlord color the pressure", () => {
    const firstNight = getWatchBossEncounter("hundredTrades", 0, 8, "inkBlade");
    const secondNight = getWatchBossEncounter("hundredTrades", 1, 8, "bloodMoonGeneral");

    expect(firstNight?.label).toContain("初夜");
    expect(secondNight?.label).toContain("二夜");
    expect(secondNight?.healthMultiplier).toBeGreaterThan(firstNight?.healthMultiplier ?? 0);
    expect(secondNight?.supportSpawns.map(([kind]) => kind)).toContain("eliteIronGuard");
    expect(secondNight?.tint).toBe(0xc84b3f);
  });

  it("uses Round 6 elite variants as watch bosses and supports", () => {
    expect(getWatchBossProfile("oldTemple").kind).toBe("eliteIronGuard");
    expect(getWatchBossProfile("oreCave").kind).toBe("eliteRedArcher");
    expect(getWatchBossProfile("ferryCrossing").kind).toBe("eliteShadowAssassin");
    expect(getWatchBossProfile("graveField").kind).toBe("eliteBellCultist");
    expect(getWatchBossProfile("hundredTrades").kind).toBe("eliteBannerCaptain");
    expect(getWatchBossEncounter("medicineShop", 1, 3, "inkBlade")?.supportSpawns.map(([kind]) => kind)).toContain(
      "eliteShadowAssassin",
    );
  });

  it("returns cloned support spawn arrays", () => {
    const encounter = getWatchBossEncounter("nightMarket", 1, 4, "emptyTempleAbbot");
    const mutableSpawns = encounter?.supportSpawns as unknown as Array<[string, number, number]>;
    const firstKind = mutableSpawns[0][0];

    mutableSpawns[0] = ["boss", 999, 999];

    expect(getWatchBossEncounter("nightMarket", 1, 4, "emptyTempleAbbot")?.supportSpawns[0][0]).toBe(firstKind);
  });
});
