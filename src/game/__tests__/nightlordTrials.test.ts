import { describe, expect, it } from "vitest";
import { NightlordTrialList, getNightlordTrialPreset } from "../NightlordTrials";
import { getNightlordCommercialPhaseDesign } from "../NightlordConfig";

describe("nightlord trial shortcuts", () => {
  it("adds dedicated inkBlade phase labs for fast commercial-slice iteration", () => {
    const inkTrials = NightlordTrialList.filter((trial) => trial.nightlordId === "inkBlade");
    const phaseLabs = ["inkBladeP1Trial", "inkBladeP2Trial", "inkBladeP3Trial"];

    expect(inkTrials.map((trial) => trial.id)).toEqual(["inkBladeTrial", ...phaseLabs]);

    for (const trialId of phaseLabs) {
      const trial = getNightlordTrialPreset(trialId);
      const design = getNightlordCommercialPhaseDesign("inkBlade", trial.phase);

      expect(trial.routeNodeIds).toContain(design?.routeModifierNodeId);
      expect(trial.intentLabel).toContain(`P${trial.phase}`);
      expect(trial.buildSkills).toContain("ironWall");
    }
  });

  it("adds dedicated bloodMoonGeneral phase labs for fast commercial-slice iteration", () => {
    const bloodTrials = NightlordTrialList.filter((trial) => trial.nightlordId === "bloodMoonGeneral");
    const phaseLabs = ["bloodMoonP1Trial", "bloodMoonP2Trial", "bloodMoonP3Trial"];

    expect(bloodTrials.map((trial) => trial.id)).toEqual(["bloodMoonTrial", ...phaseLabs]);

    for (const trialId of phaseLabs) {
      const trial = getNightlordTrialPreset(trialId);
      const design = getNightlordCommercialPhaseDesign("bloodMoonGeneral", trial.phase);

      expect(trial.routeNodeIds).toContain(design?.routeModifierNodeId);
      expect(trial.intentLabel).toContain(`P${trial.phase}`);
      expect(trial.buildSkills).toContain("shadowStep");
    }
  });

  it("adds dedicated emptyTempleAbbot phase labs for fast commercial-slice iteration", () => {
    const abbotTrials = NightlordTrialList.filter((trial) => trial.nightlordId === "emptyTempleAbbot");
    const phaseLabs = ["abbotP1Trial", "abbotP2Trial", "abbotP3Trial"];

    expect(abbotTrials.map((trial) => trial.id)).toEqual(["abbotTrial", ...phaseLabs]);

    for (const trialId of phaseLabs) {
      const trial = getNightlordTrialPreset(trialId);
      const design = getNightlordCommercialPhaseDesign("emptyTempleAbbot", trial.phase);

      expect(trial.routeNodeIds).toContain(design?.routeModifierNodeId);
      expect(trial.intentLabel).toContain(`P${trial.phase}`);
      expect(trial.buildSkills).toContain("rejuvenation");
    }
  });
});
