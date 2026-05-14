import { describe, expect, it } from "vitest";
import { getNightTidePressure, scaleAttackDelayMs, scaleEnemyVitals, scaleRouteEnemyVitals } from "../NightTide";

describe("night tide pressure", () => {
  it("maps route encounters and the nightlord fight to increasing pressure", () => {
    const first = getNightTidePressure(0);
    const second = getNightTidePressure(1);
    const third = getNightTidePressure(2);
    const fourth = getNightTidePressure(3);
    const nightlord = getNightTidePressure(4, true);

    expect(first.level).toBe(0);
    expect(second.level).toBe(1);
    expect(third.level).toBe(2);
    expect(fourth.level).toBe(2);
    expect(nightlord.level).toBe(3);
    expect(first.enemyHealthMultiplier).toBeLessThan(third.enemyHealthMultiplier);
    expect(nightlord.attackDelayMultiplier).toBeLessThan(third.attackDelayMultiplier);
  });

  it("scales enemy health and poise with the active pressure", () => {
    const pressure = getNightTidePressure(2);
    const result = scaleEnemyVitals({ health: 100, poise: 50 }, pressure);

    expect(result.health).toBe(122);
    expect(result.poise).toBe(56);
  });

  it("applies preset risk pressure to route enemies", () => {
    const pressure = getNightTidePressure(2);
    const lowRisk = scaleRouteEnemyVitals({ health: 100, poise: 50 }, pressure, 1, "standard");
    const standard = scaleRouteEnemyVitals({ health: 100, poise: 50 }, pressure, 3, "standard");
    const highPressure = scaleRouteEnemyVitals({ health: 100, poise: 50 }, pressure, 3, "pressure");

    expect(lowRisk).toEqual({ health: 115, poise: 53 });
    expect(standard).toEqual({ health: 137, poise: 63 });
    expect(highPressure).toEqual({ health: 144, poise: 66 });
  });

  it("shortens enemy attack delays but respects a minimum delay", () => {
    const pressure = getNightTidePressure(3, true);

    expect(scaleAttackDelayMs(1000, pressure)).toBe(740);
    expect(scaleAttackDelayMs(100, pressure, 120)).toBe(120);
  });
});
