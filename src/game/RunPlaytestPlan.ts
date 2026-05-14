import type { RunBalancePresetOption } from "./RunBalance";
import type { RunTempoComparison, RunTempoPresetEstimate } from "./RunTempoEstimate";
import { findClosestRunTempoEstimate } from "./RunTempoEstimate";
import type { RunTuningComparison, RunTuningComparisonEntry, RunTuningScoreBreakdown } from "./RunTuning";
import { formatRunTuningScoreBreakdownSummary } from "./RunTuning";

export type RunPlaytestStepId = "collectTempoCandidate" | "collectLowestSamplePreset" | "compareReadyPresets";

export interface RunPlaytestStep {
  id: RunPlaytestStepId;
  message: string;
  reason: string;
  balancePreset: RunBalancePresetOption | null;
  sampleCount: number | null;
  targetSampleCount: number;
  tempoEstimate: RunTempoPresetEstimate | null;
  scoreBreakdown: RunTuningScoreBreakdown | null;
}

export function createRunPlaytestStep(
  tuningComparison: RunTuningComparison,
  tempoComparison: RunTempoComparison,
): RunPlaytestStep {
  const targetSampleCount = tuningComparison.reliableSampleCount;
  const underSampled = tuningComparison.entries.filter((entry) => entry.report.sampleCount < targetSampleCount);
  const closestTempo = findClosestRunTempoEstimate(tempoComparison, "mixed");

  if (underSampled.length === 0) {
    const recommendedEntry = tuningComparison.recommendedPreset
      ? tuningComparison.entries.find((entry) => entry.balancePreset.id === tuningComparison.recommendedPreset?.id)
      : undefined;
    return {
      id: "compareReadyPresets",
      message: "下一步：复制对比并确认候选预设。",
      reason: "每个预设都有足够样本，可以开始做第一轮数值判断。",
      balancePreset: tuningComparison.recommendedPreset,
      sampleCount: null,
      targetSampleCount,
      tempoEstimate: closestTempo,
      scoreBreakdown: recommendedEntry?.scoreBreakdown ?? null,
    };
  }

  const tempoCandidateEntry = closestTempo
    ? underSampled.find((entry) => entry.balancePreset.id === closestTempo.balancePreset.id)
    : undefined;
  if (tempoCandidateEntry) {
    return createCollectStep("collectTempoCandidate", tempoCandidateEntry, targetSampleCount, closestTempo);
  }

  const lowestSampleEntry = [...underSampled].sort((a, b) => a.report.sampleCount - b.report.sampleCount)[0];
  return createCollectStep("collectLowestSamplePreset", lowestSampleEntry, targetSampleCount, closestTempo);
}

export function formatRunPlaytestStepLine(step: RunPlaytestStep): string {
  if (!step.balancePreset) return step.message;
  const preset = `${step.balancePreset.label}(${step.balancePreset.id})`;
  if (step.sampleCount === null) {
    const scoreText = step.scoreBreakdown ? ` ${formatRunTuningScoreBreakdownSummary(step.scoreBreakdown)}` : "";
    return `${step.message} 候选：${preset}.${scoreText}`;
  }
  return `${step.message} ${preset} ${step.sampleCount}/${step.targetSampleCount}。${step.reason}`;
}

function createCollectStep(
  id: "collectTempoCandidate" | "collectLowestSamplePreset",
  entry: RunTuningComparisonEntry,
  targetSampleCount: number,
  tempoEstimate: RunTempoPresetEstimate | null,
): RunPlaytestStep {
  return {
    id,
    message: id === "collectTempoCandidate" ? "下一步：测试节奏候选" : "下一步：补齐样本最少的预设",
    reason:
      id === "collectTempoCandidate"
        ? "离 15-20 分钟目标最近的节奏估算预设还缺实测样本。"
        : "节奏候选已经有足够样本，先补最少的预设。",
    balancePreset: entry.balancePreset,
    sampleCount: entry.report.sampleCount,
    targetSampleCount,
    tempoEstimate,
    scoreBreakdown: entry.scoreBreakdown,
  };
}
