import { describe, expect, it } from "vitest";
import {
  CalamityAffixConfigs,
  getAvailableCalamityAffixIds,
  getCalamityAffixSlotCount,
  getCalamityAffixes,
  getCalamityTierConfig,
  formatCalamityAffixLine,
  normalizeCalamityTier,
  normalizeSelectableCalamityTier,
  parseCalamityTier,
  scaleCalamityAttackDelayMs,
  scaleCalamityEnemyVitals,
} from "../CalamityConfig";

describe("deep night calamity config", () => {
  it("normalizes invalid tiers to a safe standard-run baseline", () => {
    expect(normalizeCalamityTier(Number.NaN)).toBe(0);
    expect(normalizeCalamityTier(-2)).toBe(0);
    expect(normalizeCalamityTier(2.9)).toBe(2);
    expect(normalizeSelectableCalamityTier(5, 2)).toBe(2);
    expect(parseCalamityTier("7", 3)).toBe(3);
    expect(parseCalamityTier("bad", 3)).toBe(0);

    const baseline = getCalamityTierConfig(0);

    expect(baseline).toMatchObject({
      tier: 0,
      label: "无劫",
      enemyHealthMultiplier: 1,
      enemyPoiseMultiplier: 1,
      attackDelayMultiplier: 1,
      extraRouteSpawnBudget: 0,
      affixIds: [],
    });
    expect(scaleCalamityEnemyVitals({ health: 100, poise: 50 }, baseline)).toEqual({ health: 100, poise: 50 });
    expect(scaleCalamityAttackDelayMs(1000, baseline)).toBe(1000);
  });

  it("scales tier pressure monotonically while respecting attack delay floor", () => {
    const tiers = Array.from({ length: 12 }, (_, tier) => getCalamityTierConfig(tier));

    for (let i = 1; i < tiers.length; i++) {
      expect(tiers[i].enemyHealthMultiplier).toBeGreaterThanOrEqual(tiers[i - 1].enemyHealthMultiplier);
      expect(tiers[i].enemyPoiseMultiplier).toBeGreaterThanOrEqual(tiers[i - 1].enemyPoiseMultiplier);
      expect(tiers[i].attackDelayMultiplier).toBeLessThanOrEqual(tiers[i - 1].attackDelayMultiplier);
      expect(tiers[i].attackDelayMultiplier).toBeGreaterThanOrEqual(0.82);
    }

    expect(getCalamityTierConfig(3)).toMatchObject({
      enemyHealthMultiplier: 1.18,
      enemyPoiseMultiplier: 1.12,
      attackDelayMultiplier: 0.925,
    });
    expect(getCalamityTierConfig(10).attackDelayMultiplier).toBe(0.82);
  });

  it("adds high-risk route spawn budget every two tiers", () => {
    expect(getCalamityTierConfig(1).extraRouteSpawnBudget).toBe(0);
    expect(getCalamityTierConfig(2).extraRouteSpawnBudget).toBe(1);
    expect(getCalamityTierConfig(5).extraRouteSpawnBudget).toBe(2);
    expect(getCalamityTierConfig(8).extraRouteSpawnBudget).toBe(4);
  });

  it("unlocks affix slots at tiers 3, 5, and 7", () => {
    expect(getCalamityAffixSlotCount(2)).toBe(0);
    expect(getCalamityAffixSlotCount(3)).toBe(1);
    expect(getCalamityAffixSlotCount(5)).toBe(2);
    expect(getCalamityAffixSlotCount(7)).toBe(3);
    expect(getCalamityTierConfig(7).affixIds).toEqual(["wetRobes", "bloodMoon", "coldMeridians"]);
  });

  it("tracks available affixes separately from active affix slots", () => {
    expect(getAvailableCalamityAffixIds(11)).toEqual([
      "wetRobes",
      "bloodMoon",
      "coldMeridians",
      "banditSiege",
      "brokenLantern",
    ]);
    expect(getCalamityTierConfig(11).affixIds).toEqual(["wetRobes", "bloodMoon", "coldMeridians"]);
    expect(getCalamityAffixes(["wetRobes", "bloodMoon"]).map((affix) => affix.label)).toEqual(["夜雨湿衣", "血月照影"]);
    expect(formatCalamityAffixLine(getCalamityTierConfig(3))).toBe("夜雨湿衣");
    expect(CalamityAffixConfigs.banditSiege.effects.extraHighRiskSpawns).toBe(1);
  });

  it("scales enemy vitals and attack delays for future high-difficulty entry", () => {
    const tier = getCalamityTierConfig(4);

    expect(scaleCalamityEnemyVitals({ health: 100, poise: 50 }, tier)).toEqual({ health: 124, poise: 58 });
    expect(scaleCalamityAttackDelayMs(1000, tier)).toBe(900);
    expect(scaleCalamityAttackDelayMs(100, tier, 180)).toBe(180);
  });
});
