import { describe, expect, it } from "vitest";
import { createMatchSummary, formatDuration, formatMatchSummary } from "../MatchSummary";
import {
  createResourceSnapshot,
  createRunDiagnostics,
  recordNightlordStarted,
  recordRouteEnded,
  recordRouteSelected,
  recordRouteStarted,
  recordRunEnded,
  summarizeRunDiagnostics,
} from "../RunDiagnostics";

function makeSnapshot(health = 60) {
  return createResourceSnapshot({
    health,
    maxHealth: 100,
    qi: 20,
    maxQi: 50,
    poise: 30,
    maxPoise: 60,
    healthPotions: 1,
    qiPotions: 0,
    poisePotions: 0,
  });
}

describe("match summary", () => {
  it("summarizes a cleared run with route rewards and boss result", () => {
    let diagnostics = createRunDiagnostics(0);
    diagnostics = recordRouteSelected(diagnostics, {
      encounterIndex: 0,
      stageLabel: "Watch I",
      nodeId: "oldTemple",
      routeLabel: "Old Temple",
      rewardKind: "defense",
      nightTideLabel: "Quiet",
      selectedAtMs: 100,
    });
    diagnostics = recordRouteStarted(diagnostics, 0, 200);
    diagnostics = recordRouteEnded(diagnostics, 0, 12_200, makeSnapshot(70));
    diagnostics = recordNightlordStarted(diagnostics, 30_000);
    diagnostics = recordRunEnded(diagnostics, 45_000, "cleared", makeSnapshot(42));

    const summary = createMatchSummary({
      diagnostics: summarizeRunDiagnostics(diagnostics, 99_000),
      routeLabels: ["Old Temple"],
      rewardLabels: ["Defense", "Defense", "Qi"],
      highRiskGainLabels: ["\u4e71\u846c\u5c97: \u7a00\u6709\u987f\u609f"],
      runEventRewardLabels: ["\u9ad8\u9669\u6536\u76ca: \u591c\u5c01\u88c2\u7eb9"],
      highRiskSpoilsEchoLabels: ["乱葬岗赌约已兑现 -> 选择夜封裂纹 -> 顿悟回响：夜封改写收益"],
      routeWagerSettlementLabels: ["乱葬岗赌约：✓ 高险收益：已兑现 / ✓ 稀有顿悟偏置：已触发"],
      insightCount: 3,
      relicCount: 2,
    });

    expect(summary).toMatchObject({
      outcome: "cleared",
      title: "通关",
      routesCleared: 1,
      routesTaken: 1,
      rewardLine: "Defense x2 / Qi",
      highRiskGainLine: "\u4e71\u846c\u5c97: \u7a00\u6709\u987f\u609f",
      runEventRewardLine: "\u9ad8\u9669\u6536\u76ca: \u591c\u5c01\u88c2\u7eb9",
      highRiskSpoilsEchoLine: "乱葬岗赌约已兑现 -> 选择夜封裂纹 -> 顿悟回响：夜封改写收益",
      routeWagerLine: "乱葬岗赌约：✓ 高险收益：已兑现 / ✓ 稀有顿悟偏置：已触发",
      bossReached: true,
      bossDefeated: true,
      finalHealthPercent: 42,
    });
    expect(formatMatchSummary(summary)).toContain("夜主：已击败，用时 0:15");
    expect(formatMatchSummary(summary)).toContain("赌约兑现");
    expect(formatMatchSummary(summary)).toContain("✓ 稀有顿悟偏置：已触发");
    expect(formatMatchSummary(summary)).toContain("\u9ad8\u9669\u6536\u76ca");
    expect(formatMatchSummary(summary)).toContain("\u591c\u5c01\u88c2\u7eb9");
    expect(formatMatchSummary(summary)).toContain("高险回响");
    expect(formatMatchSummary(summary)).toContain("选择夜封裂纹");
  });

  it("summarizes an in-progress run without final resources", () => {
    const summary = createMatchSummary({
      diagnostics: summarizeRunDiagnostics(createRunDiagnostics(1_000), 11_000),
      routeLabels: [],
      rewardLabels: [],
      insightCount: 0,
      relicCount: 0,
    });

    expect(summary.outcome).toBe("inProgress");
    expect(summary.lines).toContain("存活 0:10 / 路线 0/0");
    expect(summary.lines).toContain("最终资源：无记录 / 顿悟 0 / 信物 0");
  });

  it("formats durations as minute second text", () => {
    expect(formatDuration(65_400)).toBe("1:05");
  });
});
