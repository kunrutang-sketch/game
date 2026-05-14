import { describe, expect, it } from "vitest";
import {
  NightlordBattlefieldRules,
  getNightlordBattlefieldRuntime,
  getNightlordBattlefieldRule,
} from "../NightlordBattlefield";
import { NightlordList } from "../NightlordConfig";

describe("nightlord battlefield rules", () => {
  it("defines one distinct final-fight rule for each nightlord", () => {
    expect(Object.keys(NightlordBattlefieldRules).sort()).toEqual(
      NightlordList.map((nightlord) => nightlord.id).sort(),
    );

    const ruleIds = NightlordList.map((nightlord) => getNightlordBattlefieldRule(nightlord.id).id);
    expect(new Set(ruleIds).size).toBe(NightlordList.length);
  });

  it("makes each nightlord pressure a different player response", () => {
    const ink = getNightlordBattlefieldRuntime("inkBlade", ["ferryCrossing", "graveField"]);
    const blood = getNightlordBattlefieldRuntime("bloodMoonGeneral", ["oldTemple", "oreCave"]);
    const temple = getNightlordBattlefieldRuntime("emptyTempleAbbot", ["nightMarket", "hundredTrades"]);

    expect(ink.addChaseSpeedMultiplier).toBeGreaterThan(blood.addChaseSpeedMultiplier);
    expect(blood.effectiveDangerRadiusMultiplier).toBeGreaterThan(ink.effectiveDangerRadiusMultiplier);
    expect(temple.playerQiRegenMultiplier).toBeLessThan(ink.playerQiRegenMultiplier);
    expect(temple.labels.join(" ")).toContain("无相封息");
  });

  it("folds route echoes into effective cooldown, pulse, and pressure", () => {
    const clean = getNightlordBattlefieldRuntime("inkBlade", []);
    const pressured = getNightlordBattlefieldRuntime("inkBlade", ["ferryCrossing", "graveField", "nightMarket"]);

    expect(pressured.selectedRouteCount).toBe(3);
    expect(pressured.routeAddSpawnCount).toBeGreaterThan(clean.routeAddSpawnCount);
    expect(pressured.effectiveSpecialCooldownMultiplier).toBeLessThan(clean.effectiveSpecialCooldownMultiplier);
    expect(pressured.effectiveBattlefieldPulseMultiplier).toBeGreaterThan(clean.effectiveBattlefieldPulseMultiplier);
    expect(pressured.routeFollowupDamageMultiplier).toBeGreaterThanOrEqual(clean.routeFollowupDamageMultiplier);
    expect(pressured.routePunishWindowMultiplier).toBeLessThanOrEqual(clean.routePunishWindowMultiplier);
    expect(pressured.finalPressureScore).toBeGreaterThan(clean.finalPressureScore);
  });

  it("gives inkBlade a lane-based positioning pressure for the commercial slice", () => {
    const ink = getNightlordBattlefieldRuntime("inkBlade", ["ferryCrossing", "graveField"]);

    expect(ink.positioningPressure).toMatchObject({
      id: "inkCutLanes",
      laneCount: 3,
    });
    expect(ink.positioningPressure.warningMs).toBeGreaterThanOrEqual(600);
    expect(ink.labels.join(" ")).toContain("Positioning");
  });

  it("gives bloodMoonGeneral a heavy ring positioning pressure", () => {
    const blood = getNightlordBattlefieldRuntime("bloodMoonGeneral", ["oldTemple", "oreCave"]);

    expect(blood.positioningPressure).toMatchObject({
      id: "heavyMoonRing",
      laneCount: 1,
    });
    expect(blood.positioningPressure.damage).toBeGreaterThan(0);
    expect(blood.effectiveDangerRadiusMultiplier).toBeGreaterThan(1);
    expect(blood.labels.join(" ")).toContain("Heavy moon ring");
  });

  it("gives emptyTempleAbbot a qi-anchor positioning pressure", () => {
    const temple = getNightlordBattlefieldRuntime("emptyTempleAbbot", ["graveField", "hundredTrades"]);

    expect(temple.positioningPressure).toMatchObject({
      id: "qiSealAnchor",
      laneCount: 1,
    });
    expect(temple.positioningPressure.poiseDamage).toBeGreaterThan(0);
    expect(temple.positioningPressure.damage).toBeGreaterThan(0);
    expect(temple.playerQiRegenMultiplier).toBeLessThan(1);
    expect(temple.labels.join(" ")).toContain("Qi seal anchor");
  });
});
