import { describe, expect, it } from "vitest";
import {
  MaxRunTreasureSlots,
  RunTreasureList,
  addRunTreasureToLoadout,
  getRunTreasureCompendiumHintLabels,
  getRunTreasureDistillReward,
  getRunTreasureDropSourceHint,
  getRunTreasureIncomingBuildHints,
  getRunTreasurePairSynergyDescriptions,
  getRunTreasureRarityBias,
  getRunTreasureRewardCandidates,
  getRunTreasureRecommendation,
  getRunTreasureResonanceReward,
  getRunTreasureRuntime,
  getRunTreasureSetProgressLabels,
  getRunTreasureSynergyDescriptions,
  getRunTreasureSynergyLabels,
  replaceRunTreasureInLoadout,
  scoreRunTreasureReward,
} from "../RunTreasures";

describe("run treasures", () => {
  it("keeps treasure ids unique", () => {
    expect(new Set(RunTreasureList).size).toBe(RunTreasureList.length);
    expect(RunTreasureList.length).toBeGreaterThanOrEqual(18);
  });

  it("aggregates owned treasure stats once and activates tag synergies", () => {
    const runtime = getRunTreasureRuntime(["brokenSwordTassel", "thunderSwordHeart", "formationBreakingToken"]);

    expect(runtime.skillDamageBonus).toBeCloseTo(0.08 + 0.12 + 0.05 + 0.03, 4);
    expect(runtime.poiseDamageBonus).toBeCloseTo(0.1 + 0.16 + 0.08 + 0.1, 4);
    expect(runtime.poiseBreakCooldownRefundMs).toBe(2500);
    expect(runtime.damageBonus).toBeCloseTo(0.04, 4);
    expect(getRunTreasureRuntime(["springJade", "springJade"]).itemHealBonus).toBeCloseTo(0.18, 4);
  });

  it("keeps transformative treasure triggers in runtime", () => {
    const dashRuntime = getRunTreasureRuntime(["windBellPendant", "cloudTreadBoots"]);
    const flawlessRuntime = getRunTreasureRuntime(["beaconWarToken", "nightKingAsh"]);

    expect(dashRuntime.dashSkillDamageBonus).toBeCloseTo(0.3, 4);
    expect(flawlessRuntime.flawlessDamageBonus).toBeCloseTo(0.18, 4);
    expect(flawlessRuntime.flawlessWindowMs).toBe(4500);
  });

  it("returns synergy labels for repeated treasure tags", () => {
    expect(getRunTreasureSynergyLabels(["ironBuddhaBeads", "lotusLifeLamp"])).toContain("护身 x2");
    expect(getRunTreasureSynergyLabels(["springJade"])).toEqual([]);
  });

  it("explains treasure set details and near-complete set hints", () => {
    expect(getRunTreasureSynergyDescriptions(["ironBuddhaBeads", "lotusLifeLamp"])[0]).toContain("套装");
    expect(getRunTreasureSetProgressLabels(["windBellPendant"])[0]).toContain("差1件成套");
  });

  it("activates named treasure pair synergies and previews build links", () => {
    expect(getRunTreasurePairSynergyDescriptions(["bloodJadePendant", "lotusLifeLamp"])[0]).toContain("血莲续命");
    expect(getRunTreasureIncomingBuildHints("lotusLifeLamp", ["bloodJadePendant"])[0]).toContain("激活联动");
    expect(getRunTreasureCompendiumHintLabels("cloudTreadBoots", ["windBellPendant"])).toEqual(
      expect.arrayContaining([expect.stringContaining("风云步")]),
    );
    expect(getRunTreasureDropSourceHint("nightlord", "flawless")).toContain("传说");
  });

  it("caps run treasure loadouts at six and supports replacement", () => {
    const full = RunTreasureList.slice(0, MaxRunTreasureSlots);
    const candidate = RunTreasureList[MaxRunTreasureSlots];

    expect(addRunTreasureToLoadout(full, candidate)).toBeNull();
    expect(replaceRunTreasureInLoadout(full, 2, candidate)?.[2]).toBe(candidate);
    expect(replaceRunTreasureInLoadout(full, -1, candidate)).toBeNull();
    expect(replaceRunTreasureInLoadout(full, 1, full[0])).toBeNull();
  });

  it("converts overflow treasures into stat or same-tag resonance rewards", () => {
    const distill = getRunTreasureDistillReward("windBellPendant");
    const resonance = getRunTreasureResonanceReward("cloudTreadBoots", ["windBellPendant"]);

    expect(distill.statId).toBe("speed");
    expect(resonance?.statId).toBe("speed");
    expect(resonance?.label).toContain("共鸣");
    expect(getRunTreasureResonanceReward("springJade", ["brokenSwordTassel"])).toBeNull();
  });

  it("recommends deterministic unowned treasures and biases low health toward survival", () => {
    const first = getRunTreasureRewardCandidates({
      rewardKind: "attack",
      seed: 9,
      ownedTreasureIds: ["brokenSwordTassel"],
      healthRatio: 0.3,
    });
    const second = getRunTreasureRewardCandidates({
      rewardKind: "attack",
      seed: 9,
      ownedTreasureIds: ["brokenSwordTassel"],
      healthRatio: 0.3,
    });

    expect(first).toEqual(second);
    expect(first).toHaveLength(3);
    expect(first).not.toContain("brokenSwordTassel");
    expect(first.some((id) => id === "bloodJadePendant" || id === "ironBuddhaBeads" || id === "springJade")).toBe(true);
  });

  it("explains why a treasure is recommended", () => {
    expect(
      getRunTreasureRecommendation("cloudTreadBoots", {
        rewardKind: "mobility",
        seed: 4,
        ownedTreasureIds: ["windBellPendant"],
        healthRatio: 1,
      }),
    ).toContain("x2");
    expect(
      getRunTreasureRecommendation("springJade", {
        rewardKind: "attack",
        seed: 4,
        healthRatio: 0.2,
      }),
    ).toContain("续航");
  });

  it("biases treasure scoring toward the selected character fantasy", () => {
    const defaultPoisonScore = scoreRunTreasureReward("hundredVenomSac", {
      rewardKind: "attack",
      seed: 4,
      playerVariantId: "default",
    });
    const wuduPoisonScore = scoreRunTreasureReward("hundredVenomSac", {
      rewardKind: "attack",
      seed: 4,
      playerVariantId: "wudu",
    });
    const recommendation = getRunTreasureRecommendation("guMotherBell", {
      rewardKind: "attack",
      seed: 4,
      playerVariantId: "wudu",
    });

    expect(wuduPoisonScore).toBeGreaterThan(defaultPoisonScore);
    expect(recommendation.length).toBeGreaterThan(0);
  });

  it("weights treasure rarity by drop tier and clear performance", () => {
    expect(getRunTreasureRarityBias("common", "standard", "normal")).toBeGreaterThan(
      getRunTreasureRarityBias("legendary", "standard", "normal"),
    );
    expect(getRunTreasureRarityBias("legendary", "nightlord", "flawless")).toBeGreaterThan(
      getRunTreasureRarityBias("common", "nightlord", "flawless"),
    );
    expect(getRunTreasureRarityBias("epic", "highRisk", "clean")).toBeGreaterThan(
      getRunTreasureRarityBias("epic", "elite", "normal"),
    );
  });
});
