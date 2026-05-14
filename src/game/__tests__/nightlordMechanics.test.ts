import { describe, it, expect } from "vitest";
import {
  NightlordMechanicConfigs,
  NightlordPhaseTransitions,
  getNightlordMechanic,
  getNightlordPhaseTransition,
  getNightlordTransitions,
  createNightlordMechanicState,
  getNightlordMechanicLabel,
  getNightlordRouteEchoLabels,
} from "../NightlordMechanics";

describe("NightlordMechanics", () => {
  it("every nightlord has a unique mechanic", () => {
    const ids = Object.keys(NightlordMechanicConfigs);
    expect(ids).toContain("inkBlade");
    expect(ids).toContain("bloodMoonGeneral");
    expect(ids).toContain("emptyTempleAbbot");
  });

  it("getNightlordMechanic returns correct config", () => {
    const ink = getNightlordMechanic("inkBlade");
    expect(ink.id).toBe("shadowClone");
    expect(ink.label).toBe("墨影分身");
    expect(ink.keyword).toBe("识别");

    const blood = getNightlordMechanic("bloodMoonGeneral");
    expect(blood.id).toBe("bloodSacrifice");
    expect(blood.keyword).toBe("清场");
  });

  it("each nightlord mechanic has unique params", () => {
    const ink = getNightlordMechanic("inkBlade");
    const blood = getNightlordMechanic("bloodMoonGeneral");
    expect(ink.id).not.toBe(blood.id);
    expect(ink.params).toBeDefined();
    expect(blood.params).toBeDefined();
  });

  it("getNightlordPhaseTransition returns transition for given phase", () => {
    const transition = getNightlordPhaseTransition("inkBlade", 2);
    expect(transition).not.toBeNull();
    expect(transition!.transitionLabel).toBe("墨影乍现");
    expect(transition!.visualKeyword).toBe("分身");
  });

  it("getNightlordPhaseTransition returns null for phase 1", () => {
    expect(getNightlordPhaseTransition("inkBlade", 1)).toBeNull();
  });

  it("getNightlordTransitions returns all transitions for a nightlord", () => {
    const inkTransitions = getNightlordTransitions("inkBlade");
    expect(inkTransitions.length).toBe(2);
    expect(inkTransitions[0].phase).toBe(2);
    expect(inkTransitions[1].phase).toBe(3);
  });

  it("all phase transitions have valid data", () => {
    for (const t of NightlordPhaseTransitions) {
      expect(t.transitionLabel.length).toBeGreaterThan(0);
      expect(t.transitionSubtitle.length).toBeGreaterThan(0);
      expect(t.visualKeyword.length).toBeGreaterThan(0);
      expect(t.durationMs).toBeGreaterThan(0);
      expect(t.fieldChange.length).toBeGreaterThan(0);
    }
  });

  it("createNightlordMechanicState starts empty", () => {
    const state = createNightlordMechanicState();
    expect(state.mechanicId).toBe("none");
    expect(state.active).toBe(false);
    expect(state.cloneAlive).toBe(false);
    expect(state.sacrificesKilled).toBe(0);
    expect(state.sealedSkillSlot).toBeNull();
  });

  it("getNightlordMechanicLabel returns keyword + label", () => {
    expect(getNightlordMechanicLabel("inkBlade")).toContain("识别");
    expect(getNightlordMechanicLabel("inkBlade")).toContain("墨影分身");
  });

  it("getNightlordRouteEchoLabels returns visual keywords", () => {
    const labels = getNightlordRouteEchoLabels("bloodMoonGeneral");
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.some((l) => l.includes("护卫"))).toBe(true);
  });
});
