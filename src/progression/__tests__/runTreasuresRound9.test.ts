import { describe, expect, it } from "vitest";
import {
  Round9PlaystyleTreasureIds,
  RunTreasureConfigs,
  getRunTreasureCompendiumHintLabels,
  getRunTreasureIncomingBuildHints,
  getRunTreasureRuntime,
  isRound9PlaystyleTreasureId,
  scoreRunTreasureReward,
} from "../RunTreasures";

describe("Round 9 playstyle treasures", () => {
  it("adds 10-15 new treasures with explicit playstyle intent", () => {
    expect(Round9PlaystyleTreasureIds).toHaveLength(12);

    for (const treasureId of Round9PlaystyleTreasureIds) {
      const config = RunTreasureConfigs[treasureId];
      const runtimeValues = Object.values(config.runtime).filter(
        (value) => typeof value === "number" && Math.abs(value) > 0,
      );

      expect(isRound9PlaystyleTreasureId(treasureId)).toBe(true);
      expect(config.playstyleLabel?.length).toBeGreaterThan(24);
      expect(config.routeAffinityLabels?.length).toBeGreaterThanOrEqual(1);
      expect(runtimeValues.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("creates route-chain build packages instead of flat stat inflation", () => {
    const smokeFerry = getRunTreasureRuntime(["smugglerSmokeLedger", "ferryLanternPass"]);
    const oathBreath = getRunTreasureRuntime(["sealedMeridianSlip", "oathGraveBell"]);
    const ironContract = getRunTreasureRuntime(["oreForgeClamp", "hundredTradesLedger"]);

    expect(smokeFerry.dashSkillDamageBonus).toBeCloseTo(0.28, 4);
    expect(smokeFerry.flawlessDamageBonus).toBeGreaterThan(0);
    expect(oathBreath.damageReduction).toBeGreaterThanOrEqual(0.12);
    expect(oathBreath.lowHealthLifeStealRatio).toBeGreaterThan(0.02);
    expect(ironContract.poiseBreakCooldownRefundMs).toBeGreaterThanOrEqual(900);
    expect(ironContract.skillDamageBonus).toBeGreaterThan(0.1);
  });

  it("supports Nightlord counter and low-health playstyles", () => {
    const silentMirror = getRunTreasureRuntime(["inkBladeMirrorShard", "emptyTempleSilentBell"]);
    const bloodHook = getRunTreasureRuntime(["bloodMoonWarDrum", "bannerbreakerHook"]);

    expect(silentMirror.dashSkillDamageBonus).toBeCloseTo(0.32, 4);
    expect(silentMirror.skillCooldownReduction).toBeGreaterThanOrEqual(0.08);
    expect(silentMirror.damageReduction).toBeGreaterThanOrEqual(0.1);
    expect(bloodHook.lowHealthDamageBonus).toBeCloseTo(0.3, 4);
    expect(bloodHook.poiseDamageBonus).toBeGreaterThanOrEqual(0.18);
  });

  it("surfaces playstyle, affinity, and pair previews in reward/compendium hints", () => {
    expect(getRunTreasureIncomingBuildHints("ferryLanternPass", ["smugglerSmokeLedger"])).toEqual(
      expect.arrayContaining([expect.stringContaining("Playstyle:"), expect.stringContaining("Smoke-Ferry Route")]),
    );
    expect(getRunTreasureCompendiumHintLabels("oathGraveBell", ["sealedMeridianSlip"])).toEqual(
      expect.arrayContaining([
        expect.stringContaining("Temple Oath finale"),
        expect.stringContaining("Oath Second Breath"),
      ]),
    );
  });

  it("biases new treasures toward their route and character identities", () => {
    const tangmenSmoke = scoreRunTreasureReward("smugglerSmokeLedger", {
      rewardKind: "mobility",
      seed: 17,
      playerVariantId: "tangmen",
    });
    const defaultSmoke = scoreRunTreasureReward("smugglerSmokeLedger", {
      rewardKind: "attack",
      seed: 17,
      playerVariantId: "default",
    });
    const wuduBlood = scoreRunTreasureReward("bloodMoonWarDrum", {
      rewardKind: "rare",
      seed: 17,
      playerVariantId: "wudu",
      dropTier: "nightlord",
    });

    expect(tangmenSmoke).toBeGreaterThan(defaultSmoke);
    expect(wuduBlood).toBeGreaterThan(tangmenSmoke);
  });
});
