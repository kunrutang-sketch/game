import { describe, it, expect } from "vitest";
import { computeRunScore, getGradeLabel, getGradeGradient } from "../RunScoring";

describe("RunScoring", () => {
  const baseInput = {
    totalDamageDealt: 3000,
    criticalHitCount: 5,
    skillHitRate: 0.7,
    damageTaken: 500,
    nearDeathCount: 1,
    effectiveBlockRate: 0.5,
    perfectDodgeCount: 4,
    dodgeSuccessRate: 0.6,
    distanceMoved: 20000,
    insightSynergyCount: 3,
    hybridActiveCount: 1,
    routeCompletionCount: 3,
    totalRoutes: 3,
    nightlordDefeated: true,
    totalTimeMs: 480000,
  };

  it("computes a full score breakdown", () => {
    const result = computeRunScore(baseInput);
    expect(result.offense.score).toBeGreaterThan(0);
    expect(result.survival.score).toBeGreaterThan(0);
    expect(result.mobility.score).toBeGreaterThan(0);
    expect(result.build.score).toBeGreaterThan(0);
    expect(result.overall.score).toBeGreaterThan(0);
    expect(result.overall.score).toBeLessThanOrEqual(100);
  });

  it("cleared run scores higher than defeat", () => {
    const cleared = computeRunScore(baseInput);
    const defeated = computeRunScore({ ...baseInput, nightlordDefeated: false });
    expect(cleared.overall.score).toBeGreaterThanOrEqual(defeated.overall.score);
  });

  it("no damage taken gives perfect survival", () => {
    const result = computeRunScore({ ...baseInput, damageTaken: 0, nearDeathCount: 0 });
    expect(result.survival.score).toBe(100);
    expect(result.survival.grade).toBe("S");
  });

  it("hybrid actives boost build score", () => {
    const trimmed = {
      ...baseInput,
      insightSynergyCount: 1,
      routeCompletionCount: 2,
      nightlordDefeated: false,
    };
    const low = computeRunScore({ ...trimmed, hybridActiveCount: 0 });
    const high = computeRunScore({ ...trimmed, hybridActiveCount: 2 });
    expect(high.build.score).toBeGreaterThan(low.build.score);
  });

  it("getGradeLabel returns Chinese titles", () => {
    expect(getGradeLabel("S")).toBe("绝顶高手");
    expect(getGradeLabel("A")).toBe("一方豪侠");
    expect(getGradeLabel("B")).toBe("江湖新秀");
    expect(getGradeLabel("C")).toBe("初入江湖");
  });

  it("getGradeGradient returns color pairs", () => {
    const sGradient = getGradeGradient("S");
    expect(sGradient.start).toBe("#ffd700");
    expect(sGradient.end).toBe("#ff8c00");
  });
});
