import { describe, expect, it } from "vitest";
import {
  createSkillSynergyState,
  formatSkillSynergyHudLabels,
  getSkillSynergyCandidateHint,
  getSkillSynergyActivationChange,
  getSkillSynergyRuntime,
  getSkillSynergyTier,
} from "../SkillSynergies";
import type { SkillSlot } from "../../config/GameConfig";

describe("skill synergies", () => {
  it("activates minor and major synergies from random skill categories only", () => {
    const minorBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "inkBurst", "bladeStorm", null];
    const majorBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "inkBurst", "bladeStorm", "soulDart"];

    expect(createSkillSynergyState(minorBar).active).toMatchObject([{ category: "attack", count: 2, tier: "minor" }]);
    expect(createSkillSynergyState(majorBar).active).toMatchObject([{ category: "attack", count: 3, tier: "major" }]);
  });

  it("derives runtime combat bonuses from active synergies", () => {
    const attackBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "inkBurst", "bladeStorm", "soulDart"];
    const controlBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "inkRain", "silkBind", null];

    expect(getSkillSynergyRuntime(attackBar)).toMatchObject({
      skillDamageBonus: 0.12,
      skillCooldownReduction: 0.05,
      attackKillCooldownRefundMs: 1200,
    });
    expect(getSkillSynergyRuntime(controlBar)).toMatchObject({
      controlDamageBonus: 0.1,
      controlQiRestore: 2,
    });
  });

  it("exposes distinct trigger mechanics for each synergy route", () => {
    const defenseBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "ironWall", "shockPalm", null];
    const mobilityBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "shadowStep", "windStep", null];
    const sustainBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "rejuvenation", "bloodBlade", null];
    const specialBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "phantomBlade", "phantomBlade", null];
    const majorMobilityBar: SkillSlot[] = [
      "swordDash",
      "swordBreak",
      "swordRain",
      "shadowStep",
      "windStep",
      "shadowStep",
    ];

    expect(getSkillSynergyRuntime(defenseBar)).toMatchObject({
      skillDamageReduction: 0.06,
      defenseThornsDamage: 4,
      defenseThornsPoiseDamage: 10,
    });
    expect(getSkillSynergyRuntime(mobilityBar)).toMatchObject({
      skillMoveSpeedBonus: 0.06,
      mobilityDashCooldownRefundMs: 350,
    });
    expect(getSkillSynergyRuntime(sustainBar)).toMatchObject({
      healMultiplier: 0.16,
      sustainRescueHealRatio: 0.16,
    });
    expect(getSkillSynergyRuntime(specialBar)).toMatchObject({
      specialEchoDamageRatio: 0.16,
    });
    expect(getSkillSynergyRuntime(majorMobilityBar)).toMatchObject({
      mobilityDashCooldownRefundMs: 750,
      mobilityDashAttackBonus: 0.22,
    });
  });

  it("reports tier and activation changes for reward feedback", () => {
    const emptyBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", null, null, null];
    const minorBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "rejuvenation", "bloodBlade", null];
    const majorBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "inkBurst", "bladeStorm", "soulDart"];

    expect(getSkillSynergyTier(minorBar, "sustain")).toBe("minor");
    expect(getSkillSynergyTier(emptyBar, "sustain")).toBeNull();
    expect(
      getSkillSynergyActivationChange(createSkillSynergyState(emptyBar), createSkillSynergyState(minorBar))?.name,
    ).toContain("\u56de\u751f\u5c0f\u6210");
    expect(
      getSkillSynergyActivationChange(createSkillSynergyState(minorBar), createSkillSynergyState(majorBar))?.name,
    ).toContain("\u653b\u52bf\u5927\u6210");
  });

  it("formats hud labels and candidate hints", () => {
    const bar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "rejuvenation", "bloodBlade", null];
    const state = createSkillSynergyState(bar);

    expect(formatSkillSynergyHudLabels(state)[0]).toContain("\u56de\u751f\u5c0f\u6210");
    expect(getSkillSynergyCandidateHint("sustain", 2)).toContain("\u56de\u751f\u5927\u6210");
    expect(getSkillSynergyCandidateHint("stat", 0)).toContain("\u4e0d\u53c2\u4e0e");
  });
});
