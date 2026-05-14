import { describe, expect, it } from "vitest";
import { createReleaseReadinessSnapshot, validateReleaseReadinessSnapshot } from "../ReleaseReadiness";

describe("release readiness", () => {
  it("defines beta target, budgets, localization, legal/IP, and demo checklist gates", () => {
    const snapshot = createReleaseReadinessSnapshot();

    expect(snapshot.target.minPc.memoryGb).toBeGreaterThanOrEqual(8);
    expect(snapshot.target.browsers).toEqual(expect.arrayContaining(["Chrome 124+", "Edge 124+"]));
    expect(snapshot.performanceBudgets.repeatedLocalRuns).toBeGreaterThanOrEqual(10);
    expect(snapshot.performanceBudgets.consoleErrors).toBe(0);
    expect(snapshot.networkBudgets.targetPlayers).toBe(3);
    expect(snapshot.localization.primaryLocale).toBe("zh-Hans");
    expect(snapshot.localization.futureLocales).toContain("en-US");
    expect(snapshot.legalIpChecklist.map((item) => item.id)).toContain("licenseInventory");
    expect(snapshot.publicDemoChecklist.map((item) => item.id)).toContain("releaseBuild");
    expect(validateReleaseReadinessSnapshot(snapshot)).toEqual([]);
  });
});
