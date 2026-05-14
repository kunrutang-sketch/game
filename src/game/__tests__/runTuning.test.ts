import { describe, expect, it } from "vitest";
import {
  RunTuningStorageKey,
  appendRunTuningSample,
  applyRunTuningFeedbackToLatestSample,
  createRunTuningComparison,
  createRunTuningScoreBreakdown,
  createRunTuningSnapshot,
  createRunTuningActions,
  createRunTuningRecommendations,
  createRunTuningSample,
  filterRunTuningSamplesByPreset,
  formatRunTuningComparisonProgressLine,
  formatRunTuningComparisonSummary,
  formatRunTuningLine,
  formatRunTuningScoreBreakdownSummary,
  formatRunTuningSnapshotSummary,
  parseRunTuningSamples,
  removeRunTuningSamplesForPreset,
  serializeRunTuningComparison,
  serializeRunTuningSamples,
  serializeRunTuningSnapshot,
  summarizeRunTuningSamples,
  summarizeRunTuningSamplesForPreset,
  type RunTuningReport,
  type RunTuningSample,
} from "../RunTuning";
import {
  createResourceSnapshot,
  createRunDiagnostics,
  recordRunEnded,
  summarizeRunDiagnostics,
} from "../RunDiagnostics";

function makeSample(overrides: Partial<RunTuningSample> = {}): RunTuningSample {
  return {
    recordedAtMs: 1,
    balancePresetId: "standard",
    outcome: "cleared",
    elapsedMs: 16 * 60 * 1000,
    routeDurationsMs: [165_000, 175_000, 185_000, 195_000],
    averageRouteDurationMs: 180_000,
    nightlordDurationMs: 220_000,
    finalHealthRatio: 0.4,
    finalHealthPotions: 1,
    ...overrides,
  };
}

function makeReport(overrides: Partial<RunTuningReport>): RunTuningReport {
  return {
    sampleCount: 3,
    clearRate: 0.5,
    averageElapsedMs: 16 * 60 * 1000,
    averageRouteDurationMs: 180_000,
    averageNightlordDurationMs: 220_000,
    averageFinalHealthRatio: 0.4,
    recommendations: [],
    actions: [],
    ...overrides,
  };
}

describe("run tuning", () => {
  it("creates a compact sample from ended run diagnostics", () => {
    let diagnostics = createRunDiagnostics(0);
    diagnostics = recordRunEnded(
      diagnostics,
      540_000,
      "cleared",
      createResourceSnapshot({
        health: 48,
        maxHealth: 120,
        qi: 50,
        maxQi: 100,
        poise: 30,
        maxPoise: 80,
        healthPotions: 2,
        qiPotions: 0,
        poisePotions: 0,
      }),
    );

    const sample = createRunTuningSample(summarizeRunDiagnostics(diagnostics, 540_000), 123);

    expect(sample?.outcome).toBe("cleared");
    expect(sample?.balancePresetId).toBe("standard");
    expect(sample?.elapsedMs).toBe(540_000);
    expect(sample?.finalHealthRatio).toBe(0.4);
    expect(sample?.finalHealthPotions).toBe(2);
  });

  it("keeps only the newest samples within the configured limit", () => {
    const samples = [
      makeSample({ recordedAtMs: 1 }),
      makeSample({ recordedAtMs: 2 }),
      makeSample({ recordedAtMs: 9, balancePresetId: "pressure" }),
    ];
    const next = appendRunTuningSample(samples, makeSample({ recordedAtMs: 3 }), 2);

    expect(filterRunTuningSamplesByPreset(next, "standard").map((sample) => sample.recordedAtMs)).toEqual([2, 3]);
    expect(filterRunTuningSamplesByPreset(next, "pressure").map((sample) => sample.recordedAtMs)).toEqual([9]);
  });

  it("summarizes sample averages and clear rate", () => {
    const report = summarizeRunTuningSamples([
      makeSample({ outcome: "cleared", elapsedMs: 950_000, averageRouteDurationMs: 175_000 }),
      makeSample({ outcome: "defeated", elapsedMs: 970_000, averageRouteDurationMs: 185_000 }),
    ]);

    expect(report.sampleCount).toBe(2);
    expect(report.clearRate).toBe(0.5);
    expect(report.averageElapsedMs).toBe(960_000);
    expect(report.averageRouteDurationMs).toBe(180_000);
    expect(report.actions[0].balancePaths[0]).toBe("RunBalance.playtest.reliableSampleCount");
  });

  it("summarizes only samples from the selected balance preset", () => {
    const report = summarizeRunTuningSamplesForPreset(
      [
        makeSample({ balancePresetId: "standard", elapsedMs: 500_000 }),
        makeSample({ balancePresetId: "pressure", elapsedMs: 700_000 }),
      ],
      "pressure",
    );

    expect(report.sampleCount).toBe(1);
    expect(report.averageElapsedMs).toBe(700_000);
  });

  it("can remove samples for one preset without touching the others", () => {
    const samples = [
      makeSample({ balancePresetId: "standard", recordedAtMs: 1 }),
      makeSample({ balancePresetId: "pressure", recordedAtMs: 2 }),
      makeSample({ balancePresetId: "faster", recordedAtMs: 3 }),
    ];

    const remaining = removeRunTuningSamplesForPreset(samples, "pressure");

    expect(remaining.map((sample) => sample.balancePresetId)).toEqual(["standard", "faster"]);
  });

  it("applies subjective feedback to the latest sample in one preset", () => {
    const samples = [
      makeSample({ balancePresetId: "standard", recordedAtMs: 1 }),
      makeSample({ balancePresetId: "pressure", recordedAtMs: 2 }),
      makeSample({ balancePresetId: "standard", recordedAtMs: 3 }),
    ];

    const next = applyRunTuningFeedbackToLatestSample(samples, "standard", {
      pressureFeel: "right",
      replayIntent: true,
      recordedAtMs: 9,
    });

    expect(next[0].pressureFeel).toBeUndefined();
    expect(next[1].pressureFeel).toBeUndefined();
    expect(next[2]).toMatchObject({
      pressureFeel: "right",
      replayIntent: true,
      feedbackRecordedAtMs: 9,
    });
  });

  it("recommends tuning moves for duration outliers", () => {
    expect(createRunTuningRecommendations(makeReport({ averageElapsedMs: 12 * 60_000 }))[0]).toContain("偏短");
    expect(createRunTuningRecommendations(makeReport({ averageElapsedMs: 22 * 60_000 }))[0]).toContain("偏长");
    expect(createRunTuningRecommendations(makeReport({ averageNightlordDurationMs: 120_000 }))).toContain(
      "夜主战偏短，Boss 二三阶段压力或血量不足。",
    );
  });

  it("maps tuning advice to concrete RunBalance fields", () => {
    const shortNightlord = createRunTuningActions(makeReport({ averageNightlordDurationMs: 80_000 }));
    const lowClearRate = createRunTuningActions(makeReport({ clearRate: 0.2 }));

    expect(shortNightlord[0].id).toBe("increaseNightlordPressure");
    expect(shortNightlord[0].balancePaths).toContain("RunBalance.nightlord.bossHealthMultiplier");
    expect(shortNightlord[0].suggestedChanges[0]).toMatchObject({
      path: "RunBalance.nightlord.bossHealthMultiplier",
      currentValue: 1,
      suggestedValue: 1.08,
    });
    expect(lowClearRate[0].id).toBe("reduceEarlyPressure");
    expect(lowClearRate[0].balancePaths).toContain("RunBalance.nightTide.pressures.rising.enemyHealthMultiplier");
    expect(lowClearRate[0].suggestedChanges[0]).toMatchObject({
      path: "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
      currentValue: 1.1,
      suggestedValue: 1.05,
    });
  });

  it("creates a copyable tuning snapshot with concrete suggested changes", () => {
    const snapshot = createRunTuningSnapshot(
      [
        makeSample({ recordedAtMs: 1, nightlordDurationMs: 80_000 }),
        makeSample({ recordedAtMs: 2, nightlordDurationMs: 82_000 }),
        makeSample({ recordedAtMs: 3, nightlordDurationMs: 78_000 }),
        makeSample({ recordedAtMs: 4, balancePresetId: "pressure", nightlordDurationMs: 260_000 }),
      ],
      42,
    );

    expect(snapshot.storageKey).toBe(RunTuningStorageKey);
    expect(snapshot.balancePreset.id).toBe("standard");
    expect(snapshot.report.sampleCount).toBe(3);
    expect(snapshot.samples.every((sample) => sample.balancePresetId === "standard")).toBe(true);
    expect(snapshot.suggestedChanges[0]).toMatchObject({
      path: "RunBalance.nightlord.bossHealthMultiplier",
      currentValue: 1,
      suggestedValue: 1.08,
    });
    expect(serializeRunTuningSnapshot(snapshot)).toContain('"generatedAtMs": 42');
    expect(formatRunTuningSnapshotSummary(snapshot)).toContain("RunBalance.nightlord.bossHealthMultiplier");
  });

  it("creates a cross-preset comparison for playtest decisions", () => {
    const comparison = createRunTuningComparison(
      [
        makeSample({ recordedAtMs: 1, balancePresetId: "standard", elapsedMs: 960_000 }),
        makeSample({ recordedAtMs: 2, balancePresetId: "standard", elapsedMs: 970_000 }),
        makeSample({ recordedAtMs: 3, balancePresetId: "standard", elapsedMs: 950_000 }),
        makeSample({ recordedAtMs: 4, balancePresetId: "pressure", elapsedMs: 1_260_000 }),
        makeSample({ recordedAtMs: 5, balancePresetId: "pressure", elapsedMs: 1_280_000 }),
        makeSample({ recordedAtMs: 6, balancePresetId: "pressure", elapsedMs: 1_250_000 }),
      ],
      84,
    );

    expect(comparison.entries).toHaveLength(3);
    expect(comparison.entries.find((entry) => entry.balancePreset.id === "standard")?.readyForDecision).toBe(true);
    expect(comparison.entries.find((entry) => entry.balancePreset.id === "faster")?.readyForDecision).toBe(false);
    expect(comparison.recommendedPreset?.id).toBe("standard");
    expect(serializeRunTuningComparison(comparison)).toContain('"generatedAtMs": 84');
    expect(formatRunTuningComparisonSummary(comparison)).toContain("候选：标准");
    expect(formatRunTuningComparisonProgressLine(comparison)).toContain("标准 3/3");
    expect(formatRunTuningComparisonProgressLine(comparison)).toContain("快节奏 0/3");
  });

  it("explains preset scores with factor-level reasons", () => {
    const breakdown = createRunTuningScoreBreakdown(
      makeReport({
        averageElapsedMs: 16 * 60 * 1000,
        averageRouteDurationMs: 180_000,
        averageNightlordDurationMs: 220_000,
        clearRate: 0.5,
      }),
      [
        makeSample({ pressureFeel: "right", replayIntent: true }),
        makeSample({ pressureFeel: "right", replayIntent: true }),
        makeSample({ pressureFeel: "heavy", replayIntent: false }),
      ],
    );

    expect(breakdown.factors.map((factor) => factor.id)).toEqual([
      "runDuration",
      "routeDuration",
      "nightlordDuration",
      "clearRate",
      "pressureFeel",
      "replayIntent",
    ]);
    expect(breakdown.factors.find((factor) => factor.id === "runDuration")?.message).toContain("局长");
    expect(formatRunTuningScoreBreakdownSummary(breakdown)).toContain("分数");
  });

  it("copies score breakdowns into comparison entries and summaries", () => {
    const comparison = createRunTuningComparison(
      [
        makeSample({ balancePresetId: "standard", recordedAtMs: 1 }),
        makeSample({ balancePresetId: "standard", recordedAtMs: 2 }),
        makeSample({ balancePresetId: "standard", recordedAtMs: 3 }),
      ],
      84,
    );
    const standardEntry = comparison.entries.find((entry) => entry.balancePreset.id === "standard");

    expect(standardEntry?.scoreBreakdown?.totalScore).toBe(standardEntry?.score);
    expect(standardEntry?.scoreBreakdown?.factors.find((factor) => factor.id === "runDuration")?.message).toContain(
      "局长",
    );
    expect(formatRunTuningComparisonSummary(comparison)).toContain("分数");
    expect(serializeRunTuningComparison(comparison)).toContain('"scoreBreakdown"');
  });

  it("includes subjective feedback in comparison summaries", () => {
    const comparison = createRunTuningComparison(
      [
        makeSample({ balancePresetId: "standard", recordedAtMs: 1, pressureFeel: "right", replayIntent: true }),
        makeSample({ balancePresetId: "standard", recordedAtMs: 2, pressureFeel: "heavy", replayIntent: false }),
      ],
      84,
    );

    expect(formatRunTuningComparisonSummary(comparison)).toContain("体感 压力 轻0/合1/重1 · 想再开 1/2");
  });

  it("uses subjective feedback as a tiebreaker for preset recommendation", () => {
    const comparison = createRunTuningComparison(
      [
        makeSample({ balancePresetId: "standard", recordedAtMs: 1, pressureFeel: "heavy", replayIntent: false }),
        makeSample({ balancePresetId: "standard", recordedAtMs: 2, pressureFeel: "heavy", replayIntent: false }),
        makeSample({ balancePresetId: "standard", recordedAtMs: 3, pressureFeel: "light", replayIntent: false }),
        makeSample({ balancePresetId: "faster", recordedAtMs: 4, pressureFeel: "right", replayIntent: true }),
        makeSample({ balancePresetId: "faster", recordedAtMs: 5, pressureFeel: "right", replayIntent: true }),
        makeSample({ balancePresetId: "faster", recordedAtMs: 6, pressureFeel: "right", replayIntent: true }),
      ],
      84,
    );

    const standardScore =
      comparison.entries.find((entry) => entry.balancePreset.id === "standard")?.score ?? Number.POSITIVE_INFINITY;
    const fasterScore =
      comparison.entries.find((entry) => entry.balancePreset.id === "faster")?.score ?? Number.POSITIVE_INFINITY;

    expect(comparison.recommendedPreset?.id).toBe("faster");
    expect(fasterScore).toBeLessThan(standardScore);
  });

  it("handles storage parsing and brief formatting", () => {
    const samples = [makeSample()];
    const raw = serializeRunTuningSamples(samples);

    expect(parseRunTuningSamples(raw)).toHaveLength(1);
    expect(
      parseRunTuningSamples(JSON.stringify([{ ...makeSample(), balancePresetId: undefined }]))[0].balancePresetId,
    ).toBe("standard");
    expect(parseRunTuningSamples(JSON.stringify([{ ...makeSample(), pressureFeel: "wrong" }]))[0].pressureFeel).toBe(
      undefined,
    );
    expect(parseRunTuningSamples("not json")).toEqual([]);
    expect(
      formatRunTuningLine(
        summarizeRunDiagnostics(
          recordRunEnded(
            createRunDiagnostics(0),
            610_000,
            "defeated",
            createResourceSnapshot({
              health: 0,
              maxHealth: 120,
              qi: 0,
              maxQi: 100,
              poise: 0,
              maxPoise: 80,
              healthPotions: 0,
              qiPotions: 0,
              poisePotions: 0,
            }),
          ),
          610_000,
        ),
      ),
    ).toContain("10:10");
  });
});
