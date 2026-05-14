import { describe, expect, it } from "vitest";
import { NightlordList } from "../NightlordConfig";
import { RunBalance } from "../RunBalance";
import { createRunPolishAuditReport } from "../RunPolishAudit";

describe("run polish audit", () => {
  it("keeps automated run, Nightlord, and reward checks passing", () => {
    const report = createRunPolishAuditReport(new Date("2026-04-30T00:00:00.000Z"));

    expect(report.status).toBe("pass");
    expect(report.failures).toEqual([]);
    expect(report.summary.nightlordCount).toBe(3);
    expect(report.summary.routeEncounterCount).toBe(4);
    expect(report.summary.routeChoiceCount).toBe(3);
    expect(report.enemyApplication.unreferencedKinds).toEqual([]);
  });

  it("covers each dedicated Nightlord special across clean and pressured route histories", () => {
    const report = createRunPolishAuditReport(new Date("2026-04-30T00:00:00.000Z"));

    for (const nightlord of NightlordList) {
      const rows = report.nightlordRows.filter((row) => row.nightlordId === nightlord.id);
      expect(rows).toHaveLength(4);
      expect(new Set(rows.map((row) => row.specialLabel))).not.toContain("missing");
      expect(rows.every((row) => row.actualAddCount <= RunBalance.nightlord.routeAddSpawnLimit)).toBe(true);
      expect(rows.some((row) => row.specialCooldownMultiplier !== 1)).toBe(true);
    }
  });

  it("guarantees build-shaping reward coverage before the final fight", () => {
    const report = createRunPolishAuditReport(new Date("2026-04-30T00:00:00.000Z"));
    const midAndLateRows = report.rewardRows.filter((row) => row.routeDepth >= 2);

    expect(midAndLateRows.length).toBeGreaterThan(0);
    expect(midAndLateRows.every((row) => row.hasTreasure)).toBe(true);
    expect(report.rewardRows.every((row) => row.hasBuildShapingChoice)).toBe(true);
  });

  it("keeps sampled player-visible run text free of mojibake", () => {
    const report = createRunPolishAuditReport(new Date("2026-04-30T00:00:00.000Z"));

    expect(report.textAudit.suspiciousCount).toBe(0);
    expect(report.textAudit.suspiciousSamples).toEqual([]);
  });
});
