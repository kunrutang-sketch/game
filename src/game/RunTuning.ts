import type { RunDiagnosticsSummary } from "./RunDiagnostics";
import type { PlayerArtVariantId } from "../assets/PlayerArt";
import type { SkillId } from "../config/GameConfig";
import {
  RunBalance,
  getActiveRunBalancePresetId,
  getEncounterRiskPressureMultiplier,
  getNightlordBossHealthMultiplier,
  getRunBalanceNightTidePressure,
  getRunBalancePresetOption,
  getRunBalancePresetOptions,
  parseRunBalancePresetId,
  type RunBalancePresetId,
  type RunBalancePresetOption,
} from "./RunBalance";

export const RunTuningStorageKey = "ink-wuxia-playtest-runs-v1";
export const DefaultRunTuningSampleLimit = RunBalance.playtest.sampleLimit;

export type RunTuningPressureFeel = "light" | "right" | "heavy";

export interface RunTuningSample {
  recordedAtMs: number;
  balancePresetId: RunBalancePresetId;
  playerVariantId?: PlayerArtVariantId;
  fixedSkillIds?: SkillId[];
  randomSkillIds?: SkillId[];
  skillLevels?: Partial<Record<SkillId, number>>;
  outcome: "cleared" | "defeated";
  elapsedMs: number;
  routeDurationsMs: number[];
  averageRouteDurationMs: number | null;
  nightlordDurationMs: number | null;
  finalHealthRatio: number | null;
  finalHealthPotions: number | null;
  pressureFeel?: RunTuningPressureFeel;
  replayIntent?: boolean;
  feedbackRecordedAtMs?: number;
}

export interface RunTuningFeedbackInput {
  pressureFeel?: RunTuningPressureFeel;
  replayIntent?: boolean;
  recordedAtMs?: number;
}

export interface RunTuningBuildSnapshot {
  playerVariantId: PlayerArtVariantId;
  fixedSkillIds: readonly SkillId[];
  randomSkillIds: readonly SkillId[];
  skillLevels: Partial<Record<SkillId, number>>;
}

export interface RunTuningReport {
  sampleCount: number;
  clearRate: number | null;
  averageElapsedMs: number | null;
  averageRouteDurationMs: number | null;
  averageNightlordDurationMs: number | null;
  averageFinalHealthRatio: number | null;
  recommendations: string[];
  actions: RunTuningAction[];
}

export type RunTuningActionId =
  | "collectSamples"
  | "increaseRunPressure"
  | "reduceRunPressure"
  | "increaseRoutePressure"
  | "reduceRoutePressure"
  | "increaseNightlordPressure"
  | "reduceNightlordPressure"
  | "reduceEarlyPressure"
  | "increaseLatePressure"
  | "holdBalance";

export interface RunTuningAction {
  id: RunTuningActionId;
  message: string;
  reason: string;
  balancePaths: string[];
  adjustment: string;
  suggestedChanges: RunBalanceSuggestedChange[];
  priority: 1 | 2 | 3;
}

export interface RunBalanceSuggestedChange {
  path: string;
  currentValue: number | null;
  suggestedValue: number | null;
  delta: number | null;
  note: string;
}

export interface RunTuningSnapshot {
  version: 1;
  storageKey: string;
  generatedAtMs: number;
  sampleLimit: number;
  reliableSampleCount: number;
  targetRunMinutes: {
    min: number;
    max: number;
  };
  report: RunTuningReport;
  samples: RunTuningSample[];
  suggestedChanges: RunBalanceSuggestedChange[];
  balancePreset: RunBalancePresetOption;
}

export interface RunTuningComparisonEntry {
  balancePreset: RunBalancePresetOption;
  report: RunTuningReport;
  samples: RunTuningSample[];
  readyForDecision: boolean;
  score: number | null;
  scoreBreakdown: RunTuningScoreBreakdown | null;
}

export interface RunTuningComparison {
  version: 1;
  storageKey: string;
  generatedAtMs: number;
  sampleLimit: number;
  reliableSampleCount: number;
  targetRunMinutes: {
    min: number;
    max: number;
  };
  entries: RunTuningComparisonEntry[];
  recommendedPreset: RunBalancePresetOption | null;
}

export type RunTuningScoreFactorId =
  | "runDuration"
  | "routeDuration"
  | "nightlordDuration"
  | "clearRate"
  | "pressureFeel"
  | "replayIntent";

export interface RunTuningScoreFactor {
  id: RunTuningScoreFactorId;
  label: string;
  value: number | null;
  target: string;
  contribution: number;
  message: string;
}

export interface RunTuningScoreBreakdown {
  totalScore: number;
  factors: RunTuningScoreFactor[];
  reasons: string[];
}

export function createRunTuningSample(
  diagnostics: RunDiagnosticsSummary,
  recordedAtMs: number,
  balancePresetId: RunBalancePresetId = getActiveRunBalancePresetId(),
  build?: RunTuningBuildSnapshot,
): RunTuningSample | null {
  if (!diagnostics.outcome || diagnostics.endedAtMs === null) return null;

  return {
    recordedAtMs,
    balancePresetId,
    ...(build
      ? {
          playerVariantId: build.playerVariantId,
          fixedSkillIds: [...build.fixedSkillIds],
          randomSkillIds: [...build.randomSkillIds],
          skillLevels: { ...build.skillLevels },
        }
      : {}),
    outcome: diagnostics.outcome,
    elapsedMs: diagnostics.elapsedMs,
    routeDurationsMs: diagnostics.routeDurationsMs,
    averageRouteDurationMs: diagnostics.averageRouteDurationMs,
    nightlordDurationMs: diagnostics.nightlordDurationMs,
    finalHealthRatio: diagnostics.finalSnapshot?.healthRatio ?? null,
    finalHealthPotions: diagnostics.finalSnapshot?.healthPotions ?? null,
  };
}

export function appendRunTuningSample(
  samples: readonly RunTuningSample[],
  sample: RunTuningSample,
  limit: number = DefaultRunTuningSampleLimit,
): RunTuningSample[] {
  const presetLimit = Math.max(1, Math.floor(limit));
  const nextSamples = [...samples, sample];
  const otherPresetSamples = nextSamples.filter(
    (storedSample) => storedSample.balancePresetId !== sample.balancePresetId,
  );
  const presetSamples = nextSamples
    .filter((storedSample) => storedSample.balancePresetId === sample.balancePresetId)
    .slice(-presetLimit);
  return [...otherPresetSamples, ...presetSamples].sort((a, b) => a.recordedAtMs - b.recordedAtMs);
}

export function summarizeRunTuningSamples(samples: readonly RunTuningSample[]): RunTuningReport {
  const sampleCount = samples.length;
  const clearCount = samples.filter((sample) => sample.outcome === "cleared").length;
  const averageElapsedMs = average(samples.map((sample) => sample.elapsedMs));
  const averageRouteDurationMs = average(samples.map((sample) => sample.averageRouteDurationMs));
  const averageNightlordDurationMs = average(samples.map((sample) => sample.nightlordDurationMs));
  const averageFinalHealthRatio = average(samples.map((sample) => sample.finalHealthRatio));

  const report: RunTuningReport = {
    sampleCount,
    clearRate: sampleCount === 0 ? null : round(clearCount / sampleCount, 3),
    averageElapsedMs,
    averageRouteDurationMs,
    averageNightlordDurationMs,
    averageFinalHealthRatio,
    recommendations: [],
    actions: [],
  };
  const actions = createRunTuningActions(report);

  return {
    ...report,
    actions,
    recommendations: actions.map((action) => action.message),
  };
}

export function summarizeRunTuningSamplesForPreset(
  samples: readonly RunTuningSample[],
  balancePresetId: RunBalancePresetId = getActiveRunBalancePresetId(),
): RunTuningReport {
  return summarizeRunTuningSamples(filterRunTuningSamplesByPreset(samples, balancePresetId));
}

export function filterRunTuningSamplesByPreset(
  samples: readonly RunTuningSample[],
  balancePresetId: RunBalancePresetId,
): RunTuningSample[] {
  return samples.filter((sample) => sample.balancePresetId === balancePresetId);
}

export function removeRunTuningSamplesForPreset(
  samples: readonly RunTuningSample[],
  balancePresetId: RunBalancePresetId,
): RunTuningSample[] {
  return samples.filter((sample) => sample.balancePresetId !== balancePresetId);
}

export function applyRunTuningFeedbackToLatestSample(
  samples: readonly RunTuningSample[],
  balancePresetId: RunBalancePresetId,
  feedback: RunTuningFeedbackInput,
): RunTuningSample[] {
  const index = findLatestSampleIndexForPreset(samples, balancePresetId);
  if (index < 0) return [...samples];

  return samples.map((sample, sampleIndex) =>
    sampleIndex === index
      ? {
          ...sample,
          pressureFeel: feedback.pressureFeel ?? sample.pressureFeel,
          replayIntent: feedback.replayIntent ?? sample.replayIntent,
          feedbackRecordedAtMs: feedback.recordedAtMs ?? Date.now(),
        }
      : sample,
  );
}

export function createRunTuningSnapshot(
  samples: readonly RunTuningSample[],
  generatedAtMs: number = Date.now(),
  balancePresetId: RunBalancePresetId = getActiveRunBalancePresetId(),
): RunTuningSnapshot {
  const balancePreset = getRunBalancePresetOption(balancePresetId);
  const limitedSamples = filterRunTuningSamplesByPreset(samples, balancePresetId).slice(-DefaultRunTuningSampleLimit);
  const report = summarizeRunTuningSamples(limitedSamples);

  return {
    version: 1,
    storageKey: RunTuningStorageKey,
    generatedAtMs,
    sampleLimit: DefaultRunTuningSampleLimit,
    reliableSampleCount: RunBalance.playtest.reliableSampleCount,
    targetRunMinutes: {
      min: RunBalance.targets.standardRun.minMs / 60_000,
      max: RunBalance.targets.standardRun.maxMs / 60_000,
    },
    report,
    samples: [...limitedSamples],
    suggestedChanges: report.actions.flatMap((action) => action.suggestedChanges),
    balancePreset,
  };
}

export function serializeRunTuningSnapshot(snapshot: RunTuningSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}

export function formatRunTuningSnapshotSummary(snapshot: RunTuningSnapshot): string {
  const report = snapshot.report;
  const clearRate = report.clearRate === null ? "--" : `${Math.round(report.clearRate * 100)}%`;
  const topAction = report.actions[0];
  const topChange = topAction?.suggestedChanges[0];

  return [
    `预设 ${snapshot.balancePreset.label}`,
    `样本 ${report.sampleCount}/${snapshot.reliableSampleCount} · 通关 ${clearRate} · 目标 ${snapshot.targetRunMinutes.min}-${snapshot.targetRunMinutes.max} 分钟`,
    `局长 ${formatNullableDurationMs(report.averageElapsedMs)} · 节点 ${formatNullableDurationMs(report.averageRouteDurationMs)} · 夜主 ${formatNullableDurationMs(report.averageNightlordDurationMs)}`,
    topAction ? `建议：${topAction.message}` : "",
    topChange
      ? `首个改动：${topChange.path} ${formatNullableNumber(topChange.currentValue)} -> ${formatNullableNumber(topChange.suggestedValue)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function createRunTuningComparison(
  samples: readonly RunTuningSample[],
  generatedAtMs: number = Date.now(),
): RunTuningComparison {
  const entries = getRunBalancePresetOptions().map((balancePreset) => {
    const presetSamples = filterRunTuningSamplesByPreset(samples, balancePreset.id).slice(-DefaultRunTuningSampleLimit);
    const report = summarizeRunTuningSamples(presetSamples);
    const readyForDecision = report.sampleCount >= RunBalance.playtest.reliableSampleCount;
    const scoreBreakdown = readyForDecision ? createRunTuningScoreBreakdown(report, presetSamples) : null;
    return {
      balancePreset,
      report,
      samples: presetSamples,
      readyForDecision,
      score: scoreBreakdown?.totalScore ?? null,
      scoreBreakdown,
    };
  });
  const recommendedEntry = entries
    .filter((entry): entry is RunTuningComparisonEntry & { score: number } => entry.score !== null)
    .sort((a, b) => a.score - b.score)[0];

  return {
    version: 1,
    storageKey: RunTuningStorageKey,
    generatedAtMs,
    sampleLimit: DefaultRunTuningSampleLimit,
    reliableSampleCount: RunBalance.playtest.reliableSampleCount,
    targetRunMinutes: {
      min: RunBalance.targets.standardRun.minMs / 60_000,
      max: RunBalance.targets.standardRun.maxMs / 60_000,
    },
    entries,
    recommendedPreset: recommendedEntry?.balancePreset ?? null,
  };
}

export function serializeRunTuningComparison(comparison: RunTuningComparison): string {
  return JSON.stringify(comparison, null, 2);
}

export function formatRunTuningComparisonSummary(comparison: RunTuningComparison): string {
  const lines = [
    `调参对比 · 目标 ${comparison.targetRunMinutes.min}-${comparison.targetRunMinutes.max} 分钟 · 可靠样本 ${comparison.reliableSampleCount} 局`,
  ];
  const recommendedEntry = comparison.recommendedPreset
    ? comparison.entries.find((entry) => entry.balancePreset.id === comparison.recommendedPreset?.id)
    : undefined;

  for (const entry of comparison.entries) {
    const report = entry.report;
    const clearRate = report.clearRate === null ? "--" : `${Math.round(report.clearRate * 100)}%`;
    const feedbackText = formatFeedbackSummary(entry.samples);
    lines.push(
      `${entry.balancePreset.label}: 样本 ${report.sampleCount}/${comparison.reliableSampleCount} · 通关 ${clearRate} · 局长 ${formatNullableDurationMs(report.averageElapsedMs)} · 节点 ${formatNullableDurationMs(report.averageRouteDurationMs)} · 夜主 ${formatNullableDurationMs(report.averageNightlordDurationMs)}`,
    );
    if (feedbackText) {
      lines.push(`  体感 ${feedbackText}`);
    }
    if (entry.scoreBreakdown) {
      lines.push(`  ${formatRunTuningScoreBreakdownSummary(entry.scoreBreakdown)}`);
    }
  }

  lines.push(
    recommendedEntry?.scoreBreakdown
      ? `候选：${recommendedEntry.balancePreset.label} · ${formatRunTuningScoreBreakdownSummary(
          recommendedEntry.scoreBreakdown,
        )}`
      : comparison.recommendedPreset
        ? `候选：${comparison.recommendedPreset.label}`
        : "候选：样本不足，先让每个预设至少完成 3 局。",
  );
  return lines.join("\n");
}

export function formatRunTuningComparisonProgressLine(comparison: RunTuningComparison): string {
  return `进度 ${comparison.entries
    .map((entry) => `${entry.balancePreset.label} ${entry.report.sampleCount}/${comparison.reliableSampleCount}`)
    .join(" · ")}`;
}

export function createRunTuningRecommendations(report: RunTuningReport): string[] {
  return createRunTuningActions(report).map((action) => action.message);
}

export function createRunTuningActions(report: RunTuningReport): RunTuningAction[] {
  if (report.sampleCount === 0) {
    return [
      {
        id: "collectSamples",
        message: "先完成 3 到 5 局实测，再开始调数值。",
        reason: "没有样本时无法判断局长、节点耗时或通关率是否稳定。",
        balancePaths: ["RunBalance.playtest.reliableSampleCount"],
        adjustment: "先不改数值，继续收集样本。",
        suggestedChanges: [],
        priority: 3,
      },
    ];
  }

  const actions: RunTuningAction[] = [];
  const enoughSamples = report.sampleCount >= RunBalance.playtest.reliableSampleCount;

  if (!enoughSamples) {
    actions.push({
      id: "collectSamples",
      message: `样本还少，先继续打到 ${RunBalance.playtest.reliableSampleCount} 局以上，只看明显异常。`,
      reason: "样本量不足时，个别构筑或失误会放大偏差。",
      balancePaths: ["RunBalance.playtest.reliableSampleCount"],
      adjustment: "继续收集样本；除非异常很明显，否则暂不调数值。",
      suggestedChanges: [],
      priority: 3,
    });
  }

  if (report.averageElapsedMs !== null && report.averageElapsedMs < RunBalance.targets.standardRun.minMs) {
    actions.push({
      id: "increaseRunPressure",
      message: "整体局长偏短，优先增加中后段敌人预算、路线事件或夜主阶段内容。",
      reason: "平均局长低于目标下限，玩家成长和终战验证时间可能不够。",
      balancePaths: [
        "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
        "RunBalance.nightlord.bossHealthMultiplier",
      ],
      adjustment: "优先增加中后段混编/机会点；若仍偏短，再小幅提高终更夜潮或夜主血量倍率。",
      suggestedChanges: [],
      priority: 1,
    });
  } else if (report.averageElapsedMs !== null && report.averageElapsedMs > RunBalance.targets.standardRun.maxMs) {
    actions.push({
      id: "reduceRunPressure",
      message: "整体局长偏长，优先降低中后段敌人血量或减少远程拖延。",
      reason: "平均局长超过目标上限，15-20 分钟循环会变钝。",
      balancePaths: [
        "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
        "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
        "RunBalance.nightlord.bossHealthMultiplier",
      ],
      adjustment: "优先把二更或终更血量倍率下调 0.03 到 0.08；若主要卡在终战，再下调夜主血量倍率。",
      suggestedChanges: [],
      priority: 1,
    });
  }

  if (
    report.averageRouteDurationMs !== null &&
    report.averageRouteDurationMs < RunBalance.targets.routeEncounter.minMs
  ) {
    actions.push({
      id: "increaseRoutePressure",
      message: "节点战偏短，路线遭遇还没形成足够压力。",
      reason: "路线节点低于目标下限，玩家可能还没形成构筑取舍就进入下一段。",
      balancePaths: [
        "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
        "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
        "RunBalance.encounter.riskPressureMultiplier.3",
      ],
      adjustment: "先提高二更、终更血量倍率；若只想强化高风险路线，再提高风险 3 的压力倍率。",
      suggestedChanges: [],
      priority: 2,
    });
  } else if (
    report.averageRouteDurationMs !== null &&
    report.averageRouteDurationMs > RunBalance.targets.routeEncounter.maxMs
  ) {
    actions.push({
      id: "reduceRoutePressure",
      message: "节点战偏长，检查敌人血量、远程站位和追击成本。",
      reason: "路线节点超过目标上限，单局节奏可能被普通遭遇拖慢。",
      balancePaths: [
        "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
        "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
        "RunBalance.encounter.riskPressureMultiplier.3",
      ],
      adjustment: "先下调二更、终更血量倍率；如果高风险路线过慢，再降低风险 3 的压力倍率。",
      suggestedChanges: [],
      priority: 2,
    });
  }

  if (
    report.averageNightlordDurationMs !== null &&
    report.averageNightlordDurationMs < RunBalance.targets.nightlord.minMs
  ) {
    actions.push({
      id: "increaseNightlordPressure",
      message: "夜主战偏短，Boss 二三阶段压力或血量不足。",
      reason: "夜主低于目标下限，终战无法充分检验玩家构筑。",
      balancePaths: [
        "RunBalance.nightlord.bossHealthMultiplier",
        "RunBalance.nightTide.pressures.nightlord.enemyHealthMultiplier",
        "RunBalance.nightTide.pressures.nightlord.attackDelayMultiplier",
      ],
      adjustment: "优先提高夜主血量倍率；若战斗缺压迫，再降低夜主攻击间隔倍率。",
      suggestedChanges: [],
      priority: 1,
    });
  } else if (
    report.averageNightlordDurationMs !== null &&
    report.averageNightlordDurationMs > RunBalance.targets.nightlord.maxMs
  ) {
    actions.push({
      id: "reduceNightlordPressure",
      message: "夜主战偏长，Boss 可能太肉，容易疲劳。",
      reason: "夜主超过目标上限，终战容易从高潮变成消耗。",
      balancePaths: [
        "RunBalance.nightlord.bossHealthMultiplier",
        "RunBalance.nightTide.pressures.nightlord.enemyHealthMultiplier",
      ],
      adjustment: "优先降低夜主血量倍率 0.05 到 0.1；如果仍然过长，再降低夜主血量夜潮倍率。",
      suggestedChanges: [],
      priority: 1,
    });
  }

  if (enoughSamples && report.clearRate !== null && report.clearRate < RunBalance.playtest.lowClearRate) {
    actions.push({
      id: "reduceEarlyPressure",
      message: "通关率偏低，先降低二更前压力，避免玩家太早掉线。",
      reason: "可靠样本下通关率低于目标，新手和普通构筑可能过早失去容错。",
      balancePaths: [
        "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
        "RunBalance.nightTide.pressures.rising.attackDelayMultiplier",
      ],
      adjustment: "小幅降低二更血量倍率，或提高二更攻击间隔倍率让敌人出手慢一点。",
      suggestedChanges: [],
      priority: 1,
    });
  } else if (
    enoughSamples &&
    report.clearRate !== null &&
    report.clearRate > RunBalance.playtest.highClearRate &&
    report.averageFinalHealthRatio !== null &&
    report.averageFinalHealthRatio > RunBalance.playtest.highFinalHealthRatio
  ) {
    actions.push({
      id: "increaseLatePressure",
      message: "通关容错偏高，可以削弱补给或提高中后段夜潮。",
      reason: "可靠样本下通关率和最终血量都偏高，后半局威胁不足。",
      balancePaths: [
        "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
        "RunBalance.nightTide.pressures.nightlord.enemyHealthMultiplier",
      ],
      adjustment: "优先提高终更血量倍率；如果终战也偏轻，再提高夜主夜潮血量倍率。",
      suggestedChanges: [],
      priority: 2,
    });
  }

  return actions.length > 0
    ? actions.sort((a, b) => a.priority - b.priority).map(withSuggestedChanges)
    : [
        withSuggestedChanges({
          id: "holdBalance",
          message: "当前节奏接近目标，继续扩充样本后再微调。",
          reason: "局长、节点、夜主和通关率没有明显越界。",
          balancePaths: ["RunBalance"],
          adjustment: "暂不调数值，继续扩大样本。",
          suggestedChanges: [],
          priority: 3,
        }),
      ];
}

export function parseRunTuningSamples(raw: string | null): RunTuningSample[] {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRunTuningSample).map(normalizeRunTuningSample);
  } catch {
    return [];
  }
}

function normalizeRunTuningSample(
  sample: RunTuningSample | (Omit<RunTuningSample, "balancePresetId"> & { balancePresetId?: string }),
): RunTuningSample {
  return {
    ...sample,
    balancePresetId: parseRunBalancePresetId(sample.balancePresetId),
    pressureFeel: parsePressureFeel(sample.pressureFeel),
    replayIntent: typeof sample.replayIntent === "boolean" ? sample.replayIntent : undefined,
  };
}

function withSuggestedChanges(action: RunTuningAction): RunTuningAction {
  return {
    ...action,
    suggestedChanges: createSuggestedChangesForAction(action.id),
  };
}

function createSuggestedChangesForAction(id: RunTuningActionId): RunBalanceSuggestedChange[] {
  switch (id) {
    case "increaseRunPressure":
      return [
        createSuggestedChange(
          "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
          0.05,
          "拉长终更节点并提高后半局压力。",
        ),
        createSuggestedChange("RunBalance.nightlord.bossHealthMultiplier", 0.05, "让终战保留足够验证时间。"),
      ];
    case "reduceRunPressure":
      return [
        createSuggestedChange(
          "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
          -0.04,
          "缩短二更消耗时间。",
        ),
        createSuggestedChange(
          "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
          -0.05,
          "缩短终更消耗时间。",
        ),
        createSuggestedChange("RunBalance.nightlord.bossHealthMultiplier", -0.05, "若主要卡在终战，先削一点夜主血量。"),
      ];
    case "increaseRoutePressure":
      return [
        createSuggestedChange(
          "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
          0.04,
          "让二更路线更有阻力。",
        ),
        createSuggestedChange(
          "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
          0.05,
          "让终更路线更接近高潮前压力。",
        ),
        createSuggestedChange("RunBalance.encounter.riskPressureMultiplier.3", 0.05, "只强化高风险节点。"),
      ];
    case "reduceRoutePressure":
      return [
        createSuggestedChange(
          "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
          -0.04,
          "降低二更节点拖时。",
        ),
        createSuggestedChange(
          "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier",
          -0.05,
          "降低终更节点拖时。",
        ),
        createSuggestedChange("RunBalance.encounter.riskPressureMultiplier.3", -0.05, "只减轻高风险节点。"),
      ];
    case "increaseNightlordPressure":
      return [
        createSuggestedChange("RunBalance.nightlord.bossHealthMultiplier", 0.08, "优先保证夜主战时长。"),
        createSuggestedChange(
          "RunBalance.nightTide.pressures.nightlord.enemyHealthMultiplier",
          0.05,
          "提高夜主阶段整体敌方耐久。",
        ),
        createSuggestedChange(
          "RunBalance.nightTide.pressures.nightlord.attackDelayMultiplier",
          -0.03,
          "缩短夜主阶段敌人出手间隔。",
        ),
      ];
    case "reduceNightlordPressure":
      return [
        createSuggestedChange("RunBalance.nightlord.bossHealthMultiplier", -0.08, "优先缩短夜主战。"),
        createSuggestedChange(
          "RunBalance.nightTide.pressures.nightlord.enemyHealthMultiplier",
          -0.05,
          "如果仍然太久，再降低夜主阶段耐久。",
        ),
      ];
    case "reduceEarlyPressure":
      return [
        createSuggestedChange(
          "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier",
          -0.05,
          "降低二更前后死亡率。",
        ),
        createSuggestedChange(
          "RunBalance.nightTide.pressures.rising.attackDelayMultiplier",
          0.03,
          "放慢二更敌人出手，增加容错。",
        ),
      ];
    case "increaseLatePressure":
      return [
        createSuggestedChange("RunBalance.nightTide.pressures.surging.enemyHealthMultiplier", 0.05, "提高终更威胁。"),
        createSuggestedChange(
          "RunBalance.nightTide.pressures.nightlord.enemyHealthMultiplier",
          0.04,
          "如果终战也偏轻，再提高夜主阶段耐久。",
        ),
      ];
    default:
      return [];
  }
}

function createSuggestedChange(path: string, delta: number, note: string): RunBalanceSuggestedChange {
  const currentValue = getRunBalanceNumber(path);
  const suggestedValue = currentValue === null ? null : round(Math.max(0.05, currentValue + delta), 3);

  return {
    path,
    currentValue,
    suggestedValue,
    delta: currentValue === null || suggestedValue === null ? null : round(suggestedValue - currentValue, 3),
    note,
  };
}

function getRunBalanceNumber(path: string): number | null {
  switch (path) {
    case "RunBalance.nightTide.pressures.rising.enemyHealthMultiplier":
      return getRunBalanceNightTidePressure("rising").enemyHealthMultiplier;
    case "RunBalance.nightTide.pressures.rising.attackDelayMultiplier":
      return getRunBalanceNightTidePressure("rising").attackDelayMultiplier;
    case "RunBalance.nightTide.pressures.surging.enemyHealthMultiplier":
      return getRunBalanceNightTidePressure("surging").enemyHealthMultiplier;
    case "RunBalance.nightTide.pressures.nightlord.enemyHealthMultiplier":
      return getRunBalanceNightTidePressure("nightlord").enemyHealthMultiplier;
    case "RunBalance.nightTide.pressures.nightlord.attackDelayMultiplier":
      return getRunBalanceNightTidePressure("nightlord").attackDelayMultiplier;
    case "RunBalance.encounter.riskPressureMultiplier.3":
      return getEncounterRiskPressureMultiplier(3);
    case "RunBalance.nightlord.bossHealthMultiplier":
      return getNightlordBossHealthMultiplier();
    default:
      return null;
  }
}

export function createRunTuningScoreBreakdown(
  report: RunTuningReport,
  samples: readonly RunTuningSample[],
): RunTuningScoreBreakdown {
  const runCenterMs = (RunBalance.targets.standardRun.minMs + RunBalance.targets.standardRun.maxMs) / 2;
  const runHalfRangeMs = (RunBalance.targets.standardRun.maxMs - RunBalance.targets.standardRun.minMs) / 2;
  const routeCenterMs = (RunBalance.targets.routeEncounter.minMs + RunBalance.targets.routeEncounter.maxMs) / 2;
  const nightlordCenterMs = (RunBalance.targets.nightlord.minMs + RunBalance.targets.nightlord.maxMs) / 2;
  const clearRateCenter = (RunBalance.playtest.lowClearRate + RunBalance.playtest.highClearRate) / 2;

  const runScore = createDurationScoreFactor(
    "runDuration",
    "局长",
    report.averageElapsedMs,
    runCenterMs,
    runHalfRangeMs,
    3,
  );
  const routeScore = createDurationScoreFactor(
    "routeDuration",
    "节点",
    report.averageRouteDurationMs,
    routeCenterMs,
    routeCenterMs,
    1,
  );
  const nightlordScore = createDurationScoreFactor(
    "nightlordDuration",
    "夜主",
    report.averageNightlordDurationMs,
    nightlordCenterMs,
    nightlordCenterMs,
    1,
  );
  const clearRateScore = createRatioScoreFactor(
    "clearRate",
    "通关率",
    report.clearRate,
    clearRateCenter,
    Math.max(0.01, clearRateCenter),
    1.5,
  );
  const feedbackScores = createSubjectiveFeedbackScoreFactors(samples);
  const factors = [runScore, routeScore, nightlordScore, clearRateScore, ...feedbackScores];
  const totalScore = round(
    factors.reduce((sum, factor) => sum + factor.contribution, 0),
    3,
  );

  return {
    totalScore,
    factors,
    reasons: createScoreReasons(factors),
  };
}

export function formatRunTuningScoreBreakdownSummary(breakdown: RunTuningScoreBreakdown): string {
  return `分数 ${formatNullableNumber(breakdown.totalScore)} · ${breakdown.reasons.join("；")}`;
}

function createDurationScoreFactor(
  id: Extract<RunTuningScoreFactorId, "runDuration" | "routeDuration" | "nightlordDuration">,
  label: string,
  value: number | null,
  targetCenterMs: number,
  divisorMs: number,
  weight: number,
): RunTuningScoreFactor {
  const rawScore = value === null ? (id === "runDuration" ? 2 : 1) : Math.abs(value - targetCenterMs) / divisorMs;
  const contribution = round(rawScore * weight, 3);
  const valueText = formatNullableDurationMs(value);
  const targetText = `接近 ${formatDurationMs(targetCenterMs)}`;

  return {
    id,
    label,
    value,
    target: targetText,
    contribution,
    message: value === null ? `${label}缺少样本，暂按高风险计分。` : `${label} ${valueText}，目标${targetText}。`,
  };
}

function createRatioScoreFactor(
  id: Extract<RunTuningScoreFactorId, "clearRate">,
  label: string,
  value: number | null,
  targetCenter: number,
  divisor: number,
  weight: number,
): RunTuningScoreFactor {
  const rawScore = value === null ? 1 : Math.abs(value - targetCenter) / divisor;
  const contribution = round(rawScore * weight, 3);
  const targetText = `接近 ${formatPercent(targetCenter)}`;

  return {
    id,
    label,
    value,
    target: targetText,
    contribution,
    message:
      value === null ? `${label}缺少样本，暂按高风险计分。` : `${label} ${formatPercent(value)}，目标${targetText}。`,
  };
}

function createSubjectiveFeedbackScoreFactors(samples: readonly RunTuningSample[]): RunTuningScoreFactor[] {
  const pressureSamples = samples.filter((sample) => sample.pressureFeel);
  const replaySamples = samples.filter((sample) => typeof sample.replayIntent === "boolean");
  const factors: RunTuningScoreFactor[] = [];

  if (pressureSamples.length > 0) {
    const rightCount = pressureSamples.filter((sample) => sample.pressureFeel === "right").length;
    const missRatio = (pressureSamples.length - rightCount) / pressureSamples.length;
    const rightRatio = rightCount / pressureSamples.length;
    const contribution = round(missRatio * 0.8 - rightRatio * 0.2, 3);
    factors.push({
      id: "pressureFeel",
      label: "压力体感",
      value: rightRatio,
      target: "合适占比越高越好",
      contribution,
      message: `压力体感合适 ${rightCount}/${pressureSamples.length}。`,
    });
  }

  if (replaySamples.length > 0) {
    const replayYes = replaySamples.filter((sample) => sample.replayIntent).length;
    const replayNoRatio = (replaySamples.length - replayYes) / replaySamples.length;
    const replayYesRatio = replayYes / replaySamples.length;
    const contribution = round(replayNoRatio * 1.2 - replayYesRatio * 0.4, 3);
    factors.push({
      id: "replayIntent",
      label: "再开意愿",
      value: replayYesRatio,
      target: "想再开占比越高越好",
      contribution,
      message: `想再开 ${replayYes}/${replaySamples.length}。`,
    });
  }

  return factors;
}

function createScoreReasons(factors: readonly RunTuningScoreFactor[]): string[] {
  const positiveReasons = factors
    .filter((factor) => factor.contribution <= getGoodContributionThreshold(factor.id))
    .map((factor) => factor.message);

  if (positiveReasons.length > 0) {
    return positiveReasons.slice(0, 3);
  }

  return [...factors]
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 3)
    .map((factor) => factor.message);
}

function getGoodContributionThreshold(id: RunTuningScoreFactorId): number {
  switch (id) {
    case "runDuration":
      return 0.6;
    case "routeDuration":
    case "nightlordDuration":
      return 0.25;
    case "clearRate":
      return 0.35;
    case "pressureFeel":
    case "replayIntent":
      return -0.01;
  }
}

function findLatestSampleIndexForPreset(
  samples: readonly RunTuningSample[],
  balancePresetId: RunBalancePresetId,
): number {
  for (let i = samples.length - 1; i >= 0; i--) {
    if (samples[i].balancePresetId === balancePresetId) return i;
  }
  return -1;
}

function formatFeedbackSummary(samples: readonly RunTuningSample[]): string {
  const light = samples.filter((sample) => sample.pressureFeel === "light").length;
  const right = samples.filter((sample) => sample.pressureFeel === "right").length;
  const heavy = samples.filter((sample) => sample.pressureFeel === "heavy").length;
  const replaySamples = samples.filter((sample) => typeof sample.replayIntent === "boolean");
  const replayYes = replaySamples.filter((sample) => sample.replayIntent).length;
  const pressureCount = light + right + heavy;
  const parts = [];

  if (pressureCount > 0) {
    parts.push(`压力 轻${light}/合${right}/重${heavy}`);
  }
  if (replaySamples.length > 0) {
    parts.push(`想再开 ${replayYes}/${replaySamples.length}`);
  }
  return parts.join(" · ");
}

function parsePressureFeel(value: unknown): RunTuningPressureFeel | undefined {
  return value === "light" || value === "right" || value === "heavy" ? value : undefined;
}

export function serializeRunTuningSamples(samples: readonly RunTuningSample[]): string {
  return JSON.stringify(samples);
}

export function formatRunTuningLine(diagnostics: RunDiagnosticsSummary): string {
  const routeAverage =
    diagnostics.averageRouteDurationMs === null ? "--" : formatDurationMs(diagnostics.averageRouteDurationMs);
  const nightlord = diagnostics.nightlordDurationMs === null ? "--" : formatDurationMs(diagnostics.nightlordDurationMs);

  return `本局 ${formatDurationMs(diagnostics.elapsedMs)} · 节点均 ${routeAverage} · 夜主 ${nightlord}`;
}

function isRunTuningSample(value: unknown): value is RunTuningSample {
  if (!value || typeof value !== "object") return false;
  const sample = value as Partial<RunTuningSample>;
  return (
    typeof sample.recordedAtMs === "number" &&
    (sample.outcome === "cleared" || sample.outcome === "defeated") &&
    typeof sample.elapsedMs === "number" &&
    Array.isArray(sample.routeDurationsMs)
  );
}

function average(values: ReadonlyArray<number | null>): number | null {
  const valid = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((sum, value) => sum + value, 0) / valid.length);
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatDurationMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatNullableDurationMs(ms: number | null): string {
  return ms === null ? "--" : formatDurationMs(ms);
}

function formatNullableNumber(value: number | null): string {
  return value === null ? "--" : String(round(value, 3));
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
