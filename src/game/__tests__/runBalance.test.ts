import { describe, expect, it } from "vitest";
import { NightlordWaveNumber, RunEncounterCount, getNightlordSpawns, getRouteOptions } from "../EncounterConfig";
import { getNightTidePressure } from "../NightTide";
import {
  RunBalance,
  getEncounterRiskPressureMultiplier,
  getNightlordBossHealthMultiplier,
  getNightlordWaveNumber,
  getRunBalanceNightTidePressure,
  getRunBalancePresetOptions,
  parseRunBalancePresetId,
} from "../RunBalance";

describe("run balance", () => {
  it("centralizes the four-route grass-map run structure", () => {
    expect(RunEncounterCount).toBe(RunBalance.structure.routeEncounterCount);
    expect(NightlordWaveNumber).toBe(getNightlordWaveNumber());
    expect(NightlordWaveNumber).toBe(
      RunBalance.structure.routeEncounterCount + RunBalance.structure.nightlordWaveOffset,
    );
    expect(getRouteOptions(0, 3)).toHaveLength(RunBalance.structure.routeChoiceCount);
  });

  it("centralizes night tide multipliers used by NightTide", () => {
    const thirdWatch = getNightTidePressure(2);
    const nightlord = getNightTidePressure(3, true);

    expect(thirdWatch.enemyHealthMultiplier).toBe(RunBalance.nightTide.pressures.surging.enemyHealthMultiplier);
    expect(thirdWatch.enemyPoiseMultiplier).toBe(RunBalance.nightTide.pressures.surging.enemyPoiseMultiplier);
    expect(nightlord.attackDelayMultiplier).toBe(RunBalance.nightTide.pressures.nightlord.attackDelayMultiplier);
  });

  it("centralizes nightlord add limits and tuning duration targets", () => {
    const selected = ["mountainStronghold", "oldTemple", "ferryCrossing"] as const;
    const spawns = getNightlordSpawns(selected);

    expect(spawns.length).toBeLessThanOrEqual(1 + RunBalance.nightlord.routeAddSpawnLimit);
    expect(RunBalance.targets.standardRun.minMs).toBe(15 * 60 * 1000);
    expect(RunBalance.targets.standardRun.maxMs).toBe(20 * 60 * 1000);
    expect(RunBalance.targets.routeEncounter.minMs).toBe(150 * 1000);
    expect(RunBalance.targets.nightlord.maxMs).toBe(300 * 1000);
    expect(RunBalance.contentDensity.soloSpawnRetentionRatio).toBeGreaterThanOrEqual(0.9);
  });

  it("provides development balance presets without changing standard defaults", () => {
    expect(getRunBalancePresetOptions().map((preset) => preset.id)).toEqual(["standard", "faster", "pressure"]);
    expect(parseRunBalancePresetId("unknown")).toBe("standard");

    const standardSurging = getRunBalanceNightTidePressure("surging", "standard");
    const fasterSurging = getRunBalanceNightTidePressure("surging", "faster");
    const pressureSurging = getRunBalanceNightTidePressure("surging", "pressure");

    expect(standardSurging.enemyHealthMultiplier).toBe(RunBalance.nightTide.pressures.surging.enemyHealthMultiplier);
    expect(fasterSurging.enemyHealthMultiplier).toBeLessThan(standardSurging.enemyHealthMultiplier);
    expect(pressureSurging.enemyHealthMultiplier).toBeGreaterThan(standardSurging.enemyHealthMultiplier);
    expect(getNightlordBossHealthMultiplier("faster")).toBeLessThan(getNightlordBossHealthMultiplier("standard"));
    expect(getEncounterRiskPressureMultiplier(3, "pressure")).toBeGreaterThan(
      getEncounterRiskPressureMultiplier(3, "standard"),
    );
  });
});
