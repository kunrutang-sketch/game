import type { RunDiagnosticsSummary, RunOutcome } from "./RunDiagnostics";

export interface MatchSummaryInput {
  diagnostics: RunDiagnosticsSummary;
  routeLabels: readonly string[];
  rewardLabels: readonly string[];
  highRiskGainLabels?: readonly string[];
  runEventRewardLabels?: readonly string[];
  highRiskSpoilsEchoLabels?: readonly string[];
  routeWagerSettlementLabels?: readonly string[];
  insightCount: number;
  relicCount: number;
}

export interface MatchSummary {
  outcome: RunOutcome | "inProgress";
  title: string;
  survivedMs: number;
  routesCleared: number;
  routesTaken: number;
  routeLine: string;
  rewardLine: string;
  highRiskGainLine: string;
  runEventRewardLine: string;
  highRiskSpoilsEchoLine: string;
  routeWagerLine: string;
  bossReached: boolean;
  bossDefeated: boolean;
  nightlordDurationMs: number | null;
  finalHealthPercent: number | null;
  insightCount: number;
  relicCount: number;
  lines: string[];
}

export function createMatchSummary(input: MatchSummaryInput): MatchSummary {
  const diagnostics = input.diagnostics;
  const outcome = diagnostics.outcome ?? "inProgress";
  const bossReached = diagnostics.nightlordStartedAtMs !== null;
  const bossDefeated = diagnostics.outcome === "cleared";
  const finalHealthPercent =
    diagnostics.finalSnapshot === null ? null : Math.round(diagnostics.finalSnapshot.healthRatio * 100);
  const routeLabels = normalizeLabels(input.routeLabels);
  const rewardLabels = normalizeLabels(input.rewardLabels);
  const highRiskGainLabels = normalizeLabels(input.highRiskGainLabels ?? []);
  const runEventRewardLabels = normalizeLabels(input.runEventRewardLabels ?? []);
  const highRiskSpoilsEchoLabels = normalizeLabels(input.highRiskSpoilsEchoLabels ?? []);
  const routeWagerSettlementLabels = normalizeLabels(input.routeWagerSettlementLabels ?? []);
  const routesCleared = diagnostics.routes.filter((route) => route.endedAtMs !== null).length;
  const summary: MatchSummary = {
    outcome,
    title: getOutcomeTitle(outcome),
    survivedMs: diagnostics.elapsedMs,
    routesCleared,
    routesTaken: routeLabels.length,
    routeLine: routeLabels.length > 0 ? routeLabels.join(" / ") : "无",
    rewardLine: summarizeLabels(rewardLabels),
    highRiskGainLine: summarizeLabels(highRiskGainLabels),
    runEventRewardLine: summarizeLabels(runEventRewardLabels),
    highRiskSpoilsEchoLine: summarizeLabels(highRiskSpoilsEchoLabels),
    routeWagerLine: summarizeLabels(routeWagerSettlementLabels),
    bossReached,
    bossDefeated,
    nightlordDurationMs: diagnostics.nightlordDurationMs,
    finalHealthPercent,
    insightCount: Math.max(0, Math.floor(input.insightCount)),
    relicCount: Math.max(0, Math.floor(input.relicCount)),
    lines: [],
  };

  summary.lines = [
    `战局总结：${summary.title}`,
    `存活 ${formatDuration(summary.survivedMs)} / 路线 ${summary.routesCleared}/${summary.routesTaken}`,
    `路线奖励：${summary.rewardLine}`,
    ...formatOptionalLine("赌约兑现", routeWagerSettlementLabels),
    ...formatOptionalLine("\u9ad8\u9669\u6536\u76ca", highRiskGainLabels),
    ...formatOptionalLine("事件收益", runEventRewardLabels),
    ...formatOptionalLine("\u9ad8\u9669\u56de\u54cd", highRiskSpoilsEchoLabels),
    `夜主：${formatNightlordState(summary)}`,
    `最终资源：${formatFinalResources(summary)}`,
  ];
  return summary;
}

export function formatMatchSummary(summary: MatchSummary): string {
  return summary.lines.join("\n");
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function getOutcomeTitle(outcome: MatchSummary["outcome"]): string {
  if (outcome === "cleared") return "通关";
  if (outcome === "defeated") return "败北";
  return "进行中";
}

function formatNightlordState(summary: MatchSummary): string {
  if (summary.bossDefeated) return `已击败，用时 ${formatDuration(summary.nightlordDurationMs ?? 0)}`;
  if (summary.bossReached) return `已遭遇 / ${formatDuration(summary.nightlordDurationMs ?? 0)}`;
  return "未遭遇";
}

function formatFinalResources(summary: MatchSummary): string {
  const health = summary.finalHealthPercent === null ? "无记录" : `气血 ${summary.finalHealthPercent}%`;
  return `${health} / 顿悟 ${summary.insightCount} / 信物 ${summary.relicCount}`;
}

function summarizeLabels(labels: readonly string[]): string {
  if (labels.length === 0) return "无";

  const counts = new Map<string, number>();
  for (const label of labels) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, count]) => (count > 1 ? `${label} x${count}` : label)).join(" / ");
}

function formatOptionalLine(label: string, values: readonly string[]): string[] {
  return values.length > 0 ? [`${label}: ${summarizeLabels(values)}`] : [];
}

function normalizeLabels(labels: readonly string[]): string[] {
  return labels.map((label) => label.trim()).filter((label) => label.length > 0);
}
