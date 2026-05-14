import { describe, expect, it } from "vitest";
import {
  createSkillSynergyBalanceReport,
  formatSkillSynergyBalanceSummary,
  serializeSkillSynergyBalanceReport,
} from "../SkillSynergyBalance";

describe("skill synergy balance", () => {
  it("creates one tuning row for every synergy tier", () => {
    const report = createSkillSynergyBalanceReport(42);

    expect(report.generatedAtMs).toBe(42);
    expect(report.rows).toHaveLength(12);
    expect(report.rows.every((row) => row.triggerLine.length > 0)).toBe(true);
    expect(report.rows.find((row) => row.category === "attack" && row.tier === "minor")?.runtime).toMatchObject({
      attackKillCooldownRefundMs: 600,
    });
  });

  it("keeps major tiers stronger than their minor baseline", () => {
    const report = createSkillSynergyBalanceReport(84);
    const categories = new Set(report.rows.map((row) => row.category));

    for (const category of categories) {
      const minor = report.rows.find((row) => row.category === category && row.tier === "minor");
      const major = report.rows.find((row) => row.category === category && row.tier === "major");
      expect(major?.impactScore).toBeGreaterThan(minor?.impactScore ?? 0);
      expect(major?.flags.map((flag) => flag.id)).not.toContain("majorWeakUpgrade");
    }
  });

  it("formats and serializes a copyable report", () => {
    const report = createSkillSynergyBalanceReport(126);
    const summary = formatSkillSynergyBalanceSummary(report);

    expect(serializeSkillSynergyBalanceReport(report)).toContain('"generatedAtMs": 126');
    expect(summary).toContain("Skill synergy balance");
    expect(summary).toContain("Recommendations");
  });
});
