import { describe, expect, it } from "vitest";
import { createRunTempoComparison, findClosestRunTempoEstimate } from "../RunTempoEstimate";
import { createRunTuningComparison, type RunTuningSample } from "../RunTuning";
import { createRunPlaytestStep, formatRunPlaytestStepLine } from "../RunPlaytestPlan";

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

describe("run playtest plan", () => {
  it("prioritizes the closest mixed tempo candidate while it lacks samples", () => {
    const tuningComparison = createRunTuningComparison([], 42);
    const tempoComparison = createRunTempoComparison(42);
    const step = createRunPlaytestStep(tuningComparison, tempoComparison);

    expect(step.id).toBe("collectTempoCandidate");
    expect(step.balancePreset?.id).toBe(step.tempoEstimate?.balancePreset.id);
    expect(formatRunPlaytestStepLine(step)).toContain("0/3");
  });

  it("fills the lowest sample preset after the tempo candidate is sampled", () => {
    const tempoComparison = createRunTempoComparison(42);
    const tempoCandidateId = findClosestRunTempoEstimate(tempoComparison)?.balancePreset.id;
    const tuningComparison = createRunTuningComparison(
      [
        makeSample({ balancePresetId: tempoCandidateId, recordedAtMs: 1 }),
        makeSample({ balancePresetId: tempoCandidateId, recordedAtMs: 2 }),
        makeSample({ balancePresetId: tempoCandidateId, recordedAtMs: 3 }),
        makeSample({ balancePresetId: "standard", recordedAtMs: 4 }),
      ],
      42,
    );
    const step = createRunPlaytestStep(tuningComparison, tempoComparison);

    expect(step.id).toBe("collectLowestSamplePreset");
    expect(step.sampleCount).toBe(0);
  });

  it("asks for comparison when every preset has reliable samples", () => {
    const samples = [
      ...[1, 2, 3].map((recordedAtMs) => makeSample({ balancePresetId: "standard", recordedAtMs })),
      ...[4, 5, 6].map((recordedAtMs) => makeSample({ balancePresetId: "faster", recordedAtMs })),
      ...[7, 8, 9].map((recordedAtMs) => makeSample({ balancePresetId: "pressure", recordedAtMs })),
    ];
    const step = createRunPlaytestStep(createRunTuningComparison(samples, 42), createRunTempoComparison(42));

    expect(step.id).toBe("compareReadyPresets");
    expect(formatRunPlaytestStepLine(step)).toContain("复制对比");
    expect(formatRunPlaytestStepLine(step)).toContain("候选");
    expect(formatRunPlaytestStepLine(step)).toContain("分数");
  });
});
