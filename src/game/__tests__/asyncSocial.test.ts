import { describe, expect, it } from "vitest";
import { computeAsyncSocialStatsFromHistory, normalizeRunHistory, type WeeklyChallenge } from "../AsyncSocial";

describe("AsyncSocial", () => {
  it("turns history into readable rivalry and replay motivation", () => {
    const weekly: WeeklyChallenge = {
      label: "纯以身法通关",
      description: "仅选择身法倾向的顿悟，完成一次远征",
      condition: "所有顿悟均为 mobility 倾向",
      rewardLabel: "额外残页 +30",
      completed: false,
    };

    const stats = computeAsyncSocialStatsFromHistory(
      [
        {
          cleared: false,
          insightIds: ["swiftStep", "riverFootwork"],
          routeIds: ["mountainStronghold", "ferryCrossing"],
          nightlordId: "bloodMoonGeneral",
          grade: "C",
          depthTier: 2,
          dateLabel: "2026-05-04",
        },
        {
          cleared: true,
          insightIds: ["sharpEdge", "bloodCourage"],
          routeIds: ["mountainStronghold", "graveField"],
          nightlordId: "inkBlade",
          grade: "A",
          depthTier: 3,
          dateLabel: "2026-05-03",
        },
      ],
      weekly,
    );

    expect(stats.mostPopularInsight).not.toBe("sharpEdge");
    expect(stats.mostPopularRoute).toBe("山寨");
    expect(stats.topBuildSchool.length).toBeGreaterThan(0);
    expect(stats.localClearRate).toBe("50% (1/2)");
    expect(stats.historyDigest.summaryLine).toContain("履历 2 局");
    expect(stats.historyDigest.recentRunLine).toContain("未通关");
    expect(stats.historyDigest.rivalryLine).toContain("本地榜首");
    expect(stats.historyDigest.nextRunHook.length).toBeGreaterThan(0);
    expect(stats.weeklyStatusLine).toContain("额外残页 +30");
    expect(stats.localRankings[0].buildName).toContain("攻势");
    expect(stats.localRankings[0].summaryLine).toContain("通关");
  });

  it("normalizes old or corrupt local run history records for progress-screen migration", () => {
    const history = normalizeRunHistory([
      {
        cleared: true,
        insightIds: ["sharpEdge", "badInsight", "sharpEdge"],
        routeIds: ["mountainStronghold", "badRoute", "graveField"],
        nightlordId: "",
        grade: "Z",
        depthTier: -2,
        dateLabel: "  ",
      },
      null,
      "bad",
    ]);

    expect(history).toEqual([
      {
        cleared: true,
        insightIds: ["sharpEdge"],
        routeIds: ["mountainStronghold", "graveField"],
        nightlordId: "unknown",
        grade: "C",
        depthTier: 0,
        dateLabel: "unknown",
      },
    ]);
  });
});
