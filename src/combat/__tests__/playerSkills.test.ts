import { describe, expect, it } from "vitest";
import { SkillConfigs, type SkillId } from "../../config/GameConfig";
import { castSkillState, getShadowStepTarget, ShadowStepConfig, type SkillCastState } from "../PlayerSkills";
import { createInitialSkillBar, getSkillUpgradeRuntime } from "../SkillLoadout";

const FullTestSkillBar: SkillId[] = ["inkBurst", "shadowStep", "inkRain", "ironWall", "bladeStorm", "phantomBlade"];

function makeSkillState(overrides: Partial<SkillCastState> = {}): SkillCastState {
  return {
    qi: 100,
    skillBar: [...FullTestSkillBar],
    skillCooldowns: [0, 0, 0, 0, 0, 0],
    ironWallUntil: 0,
    invulnerableUntil: 0,
    ...overrides,
  };
}

describe("player skill casting rules", () => {
  it("casts an available skill, spends qi, and writes the slot cooldown", () => {
    const now = 1000;
    const result = castSkillState(makeSkillState(), 0, now);

    expect(result.casted).toBe(true);
    expect(result.skillId).toBe("inkBurst");
    expect(result.qi).toBe(100 - SkillConfigs.inkBurst.qiCost);
    expect(result.skillCooldowns[0]).toBe(now + SkillConfigs.inkBurst.cooldownMs);
    expect(result.skillCooldowns.slice(1)).toEqual([0, 0, 0, 0, 0]);

    const reduced = castSkillState(makeSkillState({ insightSkillCooldownReduction: 0.1 }), 0, now);
    expect(reduced.skillCooldowns[0]).toBe(now + Math.round(SkillConfigs.inkBurst.cooldownMs * 0.9));

    const relic = castSkillState(makeSkillState({ relicSkillCooldownReduction: 0.08 }), 0, now);
    expect(relic.skillCooldowns[0]).toBe(now + Math.round(SkillConfigs.inkBurst.cooldownMs * 0.92));

    const treasure = castSkillState(makeSkillState({ runTreasureSkillCooldownReduction: 0.05 }), 0, now);
    expect(treasure.skillCooldowns[0]).toBe(now + Math.round(SkillConfigs.inkBurst.cooldownMs * 0.95));

    const upgraded = castSkillState(makeSkillState({ skillLevels: { inkBurst: 2 } }), 0, now);
    expect(upgraded.skillCooldowns[0]).toBe(
      now +
        Math.round(SkillConfigs.inkBurst.cooldownMs * (1 - getSkillUpgradeRuntime("inkBurst", 2).cooldownReduction)),
    );

    const synergy = castSkillState(
      makeSkillState({
        skillBar: ["swordDash", "swordBreak", "swordRain", "inkBurst", "bladeStorm", "soulDart"],
      }),
      0,
      now,
    );
    expect(synergy.skillCooldowns[0]).toBe(now + Math.round(SkillConfigs.swordDash.cooldownMs * 0.95));
  });

  it("does not cast from an invalid slot", () => {
    const state = makeSkillState();
    const result = castSkillState(state, 99, 1000);

    expect(result.casted).toBe(false);
    expect(result.skillId).toBeNull();
    expect(result.qi).toBe(state.qi);
    expect(result.skillCooldowns).toBe(state.skillCooldowns);
  });

  it("does not cast from an empty random skill slot", () => {
    const state = makeSkillState({ skillBar: createInitialSkillBar() });
    const result = castSkillState(state, 3, 1000);

    expect(result.casted).toBe(false);
    expect(result.skillId).toBeNull();
    expect(result.qi).toBe(state.qi);
    expect(result.skillCooldowns).toBe(state.skillCooldowns);
  });

  it("does not spend qi or rewrite cooldown while a slot is cooling down", () => {
    const state = makeSkillState({ skillCooldowns: [2000, 0, 0, 0, 0, 0] });
    const result = castSkillState(state, 0, 1000);

    expect(result.casted).toBe(false);
    expect(result.skillId).toBe("inkBurst");
    expect(result.qi).toBe(state.qi);
    expect(result.skillCooldowns).toBe(state.skillCooldowns);
  });

  it("does not cast without enough qi", () => {
    const state = makeSkillState({ qi: SkillConfigs.inkBurst.qiCost - 1 });
    const result = castSkillState(state, 0, 1000);

    expect(result.casted).toBe(false);
    expect(result.qi).toBe(state.qi);
    expect(result.skillCooldowns).toBe(state.skillCooldowns);
  });

  it("writes the armor cutoff when iron wall succeeds", () => {
    const now = 1000;
    const result = castSkillState(makeSkillState(), 3, now);

    expect(result.casted).toBe(true);
    expect(result.skillId).toBe("ironWall");
    expect(result.ironWallUntil).toBe(now + SkillConfigs.ironWall.duration);

    const upgraded = castSkillState(makeSkillState({ skillLevels: { ironWall: 3 } }), 3, now);
    expect(upgraded.ironWallUntil).toBe(now + SkillConfigs.ironWall.duration + 1200);
  });

  it("writes the short invulnerability cutoff when shadow step succeeds", () => {
    const now = 1000;
    const result = castSkillState(makeSkillState(), 1, now);

    expect(result.casted).toBe(true);
    expect(result.skillId).toBe("shadowStep");
    expect(result.invulnerableUntil).toBe(now + ShadowStepConfig.invulnerableMs);

    const upgraded = castSkillState(makeSkillState({ skillLevels: { shadowStep: 2 } }), 1, now);
    expect(upgraded.invulnerableUntil).toBe(now + ShadowStepConfig.invulnerableMs + 70);
  });

  it("keeps sect fixed styles distinct", () => {
    const now = 1000;
    const vajra = castSkillState(makeSkillState({ skillBar: createInitialSkillBar("ironTemple") }), 0, now);
    const cloudStep = castSkillState(makeSkillState({ skillBar: createInitialSkillBar("cloudStep") }), 0, now);
    const cloudFinisher = castSkillState(makeSkillState({ skillBar: createInitialSkillBar("cloudStep") }), 2, now);
    const tangOpening = castSkillState(makeSkillState({ skillBar: createInitialSkillBar("tangMechanism") }), 0, now);
    const venomOpening = castSkillState(makeSkillState({ skillBar: createInitialSkillBar("fiveVenom") }), 0, now);
    const healerOpening = castSkillState(makeSkillState({ skillBar: createInitialSkillBar("lotusHealer") }), 0, now);

    expect(vajra.skillId).toBe("vajraStep");
    expect(vajra.ironWallUntil).toBe(now + SkillConfigs.vajraStep.duration);
    expect(vajra.invulnerableUntil).toBe(0);
    expect(cloudStep.skillId).toBe("flowerStep");
    expect(cloudStep.invulnerableUntil).toBe(now + ShadowStepConfig.invulnerableMs);
    expect(cloudFinisher.skillId).toBe("petalFlurry");
    expect(cloudFinisher.ironWallUntil).toBe(0);
    expect(tangOpening.skillId).toBe("boltVolley");
    expect(venomOpening.skillId).toBe("guBell");
    expect(healerOpening.skillId).toBe("lotusStep");
  });

  it("does not mutate the input state", () => {
    const state = makeSkillState();
    const result = castSkillState(state, 0, 1000);

    expect(result.skillCooldowns).not.toBe(state.skillCooldowns);
    expect(state.qi).toBe(100);
    expect(state.skillCooldowns).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe("shadow step target rules", () => {
  it("moves in the facing direction by a fixed distance", () => {
    const target = getShadowStepTarget(10, 20, 0, { left: -200, right: 200, top: -200, bottom: 200 });

    expect(target.x).toBe(10 + ShadowStepConfig.distance);
    expect(target.y).toBeCloseTo(20, 4);
  });

  it("clamps the target position inside arena safety bounds", () => {
    const target = getShadowStepTarget(190, 190, Math.PI / 4, { left: -200, right: 200, top: -200, bottom: 200 });

    expect(target.x).toBe(200 - ShadowStepConfig.arenaPadding);
    expect(target.y).toBe(200 - ShadowStepConfig.arenaPadding);
  });
});
