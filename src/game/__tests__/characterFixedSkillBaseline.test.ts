import { describe, expect, it } from "vitest";
import {
  createCharacterFixedSkillBaselineReport,
  formatCharacterFixedSkillBaselineSummary,
  serializeCharacterFixedSkillBaselineReport,
} from "../CharacterFixedSkillBaseline";
import { CharacterIdentityList } from "../CharacterIdentity";

describe("character fixed skill baseline", () => {
  it("creates one fixed-skill baseline row per sect build", () => {
    const report = createCharacterFixedSkillBaselineReport(42);

    expect(report.generatedAtMs).toBe(42);
    expect(report.roleRows).toHaveLength(6);
    expect([...report.roleRows.map((row) => row.characterId)].sort()).toEqual(
      [...CharacterIdentityList.map((identity) => identity.id)].sort(),
    );
    expect(report.roleRows.every((row) => row.fixedSkillIds.length === 3)).toBe(true);
    expect(report.roleRows.every((row) => row.buildFantasyLabels.length > 0)).toBe(true);
    expect(report.roleRows.every((row) => row.weaponLabel.length > 0)).toBe(true);
    expect(report.enemyBudget.health).toBeGreaterThan(0);
    expect(report.enemyBudget.poise).toBeGreaterThan(0);
  });

  it("keeps sect identities separated in the numeric baseline", () => {
    const report = createCharacterFixedSkillBaselineReport(84);
    const sword = report.roleRows.find((row) => row.sectId === "wanderingSword");
    const ironTemple = report.roleRows.find((row) => row.sectId === "ironTemple");
    const cloudStep = report.roleRows.find((row) => row.sectId === "cloudStep");
    const tangMechanism = report.roleRows.find((row) => row.sectId === "tangMechanism");
    const fiveVenom = report.roleRows.find((row) => row.sectId === "fiveVenom");
    const lotusHealer = report.roleRows.find((row) => row.sectId === "lotusHealer");

    expect(sword?.primaryRoute).toBe("attack");
    expect(ironTemple?.survivalScore).toBeGreaterThan(sword?.survivalScore ?? 0);
    expect(cloudStep?.mobilityScore).toBeGreaterThan(ironTemple?.mobilityScore ?? 0);
    expect(tangMechanism?.fixedSkillIds).toEqual(["boltVolley", "smokeTrap", "pearBlossom"]);
    expect(tangMechanism?.characterId).toBe("tangmen");
    expect(tangMechanism?.buildFantasyLabels).toEqual(["ranged", "control", "mobility"]);
    expect(fiveVenom?.primaryRoute).toBe("special");
    expect(fiveVenom?.characterId).toBe("wudu");
    expect(fiveVenom?.buildFantasyLabels).toEqual(["poison", "sustain", "control"]);
    expect(lotusHealer?.survivalScore).toBeGreaterThan(sword?.survivalScore ?? 0);
  });

  it("formats and serializes a copyable baseline report", () => {
    const report = createCharacterFixedSkillBaselineReport(126);
    const summary = formatCharacterFixedSkillBaselineSummary(report);

    expect(serializeCharacterFixedSkillBaselineReport(report)).toContain('"generatedAtMs": 126');
    expect(summary).toContain("固定技能基准");
    expect(summary).toContain("建议");
  });
});
