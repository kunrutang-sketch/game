import { getRunBalancePresetOptions, type RunBalancePresetId } from "./RunBalance";
import {
  createRunTuningComparison,
  formatRunTuningComparisonSummary,
  type RunTuningActionId,
  type RunTuningComparison,
  type RunTuningPressureFeel,
  type RunTuningSample,
} from "./RunTuning";

export type RunTuningSimulationScenarioId =
  | "balancedStandard"
  | "needsFaster"
  | "needsPressure"
  | "nightlordTooLong"
  | "lowClearRate"
  | "replayPenalty";

type ProfileValue<T> = T | readonly T[];

export interface RunTuningSimulationPresetProfile {
  elapsedMs: number;
  routeAverageMs: number;
  nightlordMs: number;
  clearCount: number;
  finalHealthRatio: number;
  finalHealthPotions: number;
  pressureFeel?: ProfileValue<RunTuningPressureFeel>;
  replayIntent?: ProfileValue<boolean>;
  jitterMs?: number;
}

export interface RunTuningSimulationExpectation {
  recommendedPresetId?: RunBalancePresetId;
  topActions?: Partial<Record<RunBalancePresetId, RunTuningActionId>>;
}

export interface RunTuningSimulationScenario {
  id: RunTuningSimulationScenarioId;
  label: string;
  purpose: string;
  profiles: Record<RunBalancePresetId, RunTuningSimulationPresetProfile>;
  expectation: RunTuningSimulationExpectation;
}

export interface RunTuningSimulationCheck {
  label: string;
  passed: boolean;
  expected: string;
  actual: string;
}

export interface RunTuningSimulationResult {
  scenario: RunTuningSimulationScenario;
  samples: RunTuningSample[];
  comparison: RunTuningComparison;
  checks: RunTuningSimulationCheck[];
}

const DefaultSamplesPerPreset = 3;
const RouteDurationSpreadMs = 8_000;

const RunTuningSimulationScenarios: readonly RunTuningSimulationScenario[] = [
  {
    id: "balancedStandard",
    label: "标准节奏健康",
    purpose: "验证标准预设在 15-20 分钟窗口内、压力合适、仍想再开时会胜出。",
    profiles: {
      standard: createPresetProfile({
        elapsedMs: 960_000,
        routeAverageMs: 180_000,
        nightlordMs: 220_000,
        clearCount: 2,
        finalHealthRatio: 0.42,
        finalHealthPotions: 1,
        pressureFeel: "right",
        replayIntent: true,
      }),
      faster: createPresetProfile({
        elapsedMs: 780_000,
        routeAverageMs: 145_000,
        nightlordMs: 170_000,
        clearCount: 3,
        finalHealthRatio: 0.65,
        finalHealthPotions: 2,
        pressureFeel: "light",
        replayIntent: true,
      }),
      pressure: createPresetProfile({
        elapsedMs: 1_260_000,
        routeAverageMs: 250_000,
        nightlordMs: 310_000,
        clearCount: 1,
        finalHealthRatio: 0.16,
        finalHealthPotions: 0,
        pressureFeel: "heavy",
        replayIntent: false,
      }),
    },
    expectation: {
      recommendedPresetId: "standard",
      topActions: {
        standard: "holdBalance",
        faster: "increaseRunPressure",
        pressure: "reduceRunPressure",
      },
    },
  },
  {
    id: "needsFaster",
    label: "标准偏拖，快节奏胜出",
    purpose: "验证标准和强压力都偏长时，快节奏会成为优先候选。",
    profiles: {
      standard: createPresetProfile({
        elapsedMs: 1_320_000,
        routeAverageMs: 250_000,
        nightlordMs: 310_000,
        clearCount: 2,
        finalHealthRatio: 0.32,
        finalHealthPotions: 0,
        pressureFeel: "heavy",
        replayIntent: false,
      }),
      faster: createPresetProfile({
        elapsedMs: 960_000,
        routeAverageMs: 180_000,
        nightlordMs: 220_000,
        clearCount: 2,
        finalHealthRatio: 0.38,
        finalHealthPotions: 1,
        pressureFeel: "right",
        replayIntent: true,
      }),
      pressure: createPresetProfile({
        elapsedMs: 1_400_000,
        routeAverageMs: 270_000,
        nightlordMs: 330_000,
        clearCount: 1,
        finalHealthRatio: 0.12,
        finalHealthPotions: 0,
        pressureFeel: "heavy",
        replayIntent: false,
      }),
    },
    expectation: {
      recommendedPresetId: "faster",
      topActions: {
        standard: "reduceRunPressure",
        faster: "holdBalance",
        pressure: "reduceRunPressure",
      },
    },
  },
  {
    id: "needsPressure",
    label: "整体太轻，强压力胜出",
    purpose: "验证标准和快节奏都太短太轻时，强压力会成为优先候选。",
    profiles: {
      standard: createPresetProfile({
        elapsedMs: 780_000,
        routeAverageMs: 130_000,
        nightlordMs: 150_000,
        clearCount: 3,
        finalHealthRatio: 0.72,
        finalHealthPotions: 2,
        pressureFeel: "light",
        replayIntent: true,
      }),
      faster: createPresetProfile({
        elapsedMs: 700_000,
        routeAverageMs: 115_000,
        nightlordMs: 130_000,
        clearCount: 3,
        finalHealthRatio: 0.78,
        finalHealthPotions: 3,
        pressureFeel: "light",
        replayIntent: true,
      }),
      pressure: createPresetProfile({
        elapsedMs: 960_000,
        routeAverageMs: 180_000,
        nightlordMs: 220_000,
        clearCount: 2,
        finalHealthRatio: 0.36,
        finalHealthPotions: 1,
        pressureFeel: "right",
        replayIntent: true,
      }),
    },
    expectation: {
      recommendedPresetId: "pressure",
      topActions: {
        standard: "increaseRunPressure",
        faster: "increaseRunPressure",
        pressure: "holdBalance",
      },
    },
  },
  {
    id: "nightlordTooLong",
    label: "夜主太肉",
    purpose: "验证总局长还行但夜主过长时，会给出降低夜主压力的建议。",
    profiles: {
      standard: createPresetProfile({
        elapsedMs: 1_050_000,
        routeAverageMs: 175_000,
        nightlordMs: 340_000,
        clearCount: 2,
        finalHealthRatio: 0.28,
        finalHealthPotions: 0,
        pressureFeel: "heavy",
        replayIntent: false,
      }),
      faster: createPresetProfile({
        elapsedMs: 960_000,
        routeAverageMs: 180_000,
        nightlordMs: 220_000,
        clearCount: 2,
        finalHealthRatio: 0.4,
        finalHealthPotions: 1,
        pressureFeel: "right",
        replayIntent: true,
      }),
      pressure: createPresetProfile({
        elapsedMs: 1_130_000,
        routeAverageMs: 195_000,
        nightlordMs: 340_000,
        clearCount: 1,
        finalHealthRatio: 0.18,
        finalHealthPotions: 0,
        pressureFeel: "heavy",
        replayIntent: false,
      }),
    },
    expectation: {
      recommendedPresetId: "faster",
      topActions: {
        standard: "reduceNightlordPressure",
        pressure: "reduceNightlordPressure",
      },
    },
  },
  {
    id: "lowClearRate",
    label: "通关率过低",
    purpose: "验证节奏指标正常但连续失败时，会先建议降低二更前压力。",
    profiles: {
      standard: createPresetProfile({
        elapsedMs: 960_000,
        routeAverageMs: 180_000,
        nightlordMs: 220_000,
        clearCount: 0,
        finalHealthRatio: 0,
        finalHealthPotions: 0,
        pressureFeel: "heavy",
        replayIntent: false,
      }),
      faster: createPresetProfile({
        elapsedMs: 930_000,
        routeAverageMs: 170_000,
        nightlordMs: 210_000,
        clearCount: 1,
        finalHealthRatio: 0.12,
        finalHealthPotions: 0,
        pressureFeel: ["heavy", "right", "heavy"],
        replayIntent: [false, true, false],
      }),
      pressure: createPresetProfile({
        elapsedMs: 990_000,
        routeAverageMs: 185_000,
        nightlordMs: 230_000,
        clearCount: 0,
        finalHealthRatio: 0,
        finalHealthPotions: 0,
        pressureFeel: "heavy",
        replayIntent: false,
      }),
    },
    expectation: {
      recommendedPresetId: "faster",
      topActions: {
        standard: "reduceEarlyPressure",
        pressure: "reduceEarlyPressure",
      },
    },
  },
  {
    id: "replayPenalty",
    label: "指标好但不想再开",
    purpose: "验证局长很漂亮但玩家不想再开时，主观反馈会把候选让给更有再开意愿的预设。",
    profiles: {
      standard: createPresetProfile({
        elapsedMs: 960_000,
        routeAverageMs: 180_000,
        nightlordMs: 220_000,
        clearCount: 2,
        finalHealthRatio: 0.42,
        finalHealthPotions: 1,
        pressureFeel: "right",
        replayIntent: false,
      }),
      faster: createPresetProfile({
        elapsedMs: 940_000,
        routeAverageMs: 175_000,
        nightlordMs: 210_000,
        clearCount: 2,
        finalHealthRatio: 0.38,
        finalHealthPotions: 1,
        pressureFeel: "right",
        replayIntent: true,
      }),
      pressure: createPresetProfile({
        elapsedMs: 1_080_000,
        routeAverageMs: 210_000,
        nightlordMs: 260_000,
        clearCount: 1,
        finalHealthRatio: 0.18,
        finalHealthPotions: 0,
        pressureFeel: "heavy",
        replayIntent: false,
      }),
    },
    expectation: {
      recommendedPresetId: "faster",
      topActions: {
        standard: "holdBalance",
        faster: "holdBalance",
      },
    },
  },
];

export function getRunTuningSimulationScenarios(): RunTuningSimulationScenario[] {
  return [...RunTuningSimulationScenarios];
}

export function createRunTuningSimulationResult(
  scenarioId: RunTuningSimulationScenarioId,
  generatedAtMs: number = 1,
): RunTuningSimulationResult {
  const scenario = getRunTuningSimulationScenario(scenarioId);
  const samples = createRunTuningSimulationSamples(scenario, generatedAtMs);
  const comparison = createRunTuningComparison(samples, generatedAtMs);

  return {
    scenario,
    samples,
    comparison,
    checks: createRunTuningSimulationChecks(scenario, comparison),
  };
}

export function createRunTuningSimulationSamples(
  scenario: RunTuningSimulationScenario,
  recordedAtStartMs: number = 1,
): RunTuningSample[] {
  return getRunBalancePresetOptions().flatMap((preset, presetIndex) =>
    createPresetSamples(preset.id, scenario.profiles[preset.id], recordedAtStartMs + presetIndex * 100),
  );
}

export function formatRunTuningSimulationReport(result: RunTuningSimulationResult): string {
  const checkLines = result.checks.map(
    (check) => `${check.passed ? "OK" : "FAIL"} ${check.label}: ${check.actual} / 期望 ${check.expected}`,
  );

  return [
    `模拟场景：${result.scenario.label}`,
    `目的：${result.scenario.purpose}`,
    formatRunTuningComparisonSummary(result.comparison),
    "校验：",
    ...checkLines,
  ].join("\n");
}

function getRunTuningSimulationScenario(scenarioId: RunTuningSimulationScenarioId): RunTuningSimulationScenario {
  const scenario = RunTuningSimulationScenarios.find((entry) => entry.id === scenarioId);
  if (!scenario) {
    throw new Error(`Unknown run tuning simulation scenario: ${scenarioId}`);
  }
  return scenario;
}

function createRunTuningSimulationChecks(
  scenario: RunTuningSimulationScenario,
  comparison: RunTuningComparison,
): RunTuningSimulationCheck[] {
  const checks: RunTuningSimulationCheck[] = [];

  if (scenario.expectation.recommendedPresetId) {
    const actual = comparison.recommendedPreset?.id ?? "none";
    checks.push({
      label: "候选预设",
      passed: actual === scenario.expectation.recommendedPresetId,
      expected: scenario.expectation.recommendedPresetId,
      actual,
    });
  }

  for (const [presetId, expectedAction] of Object.entries(scenario.expectation.topActions ?? {}) as Array<
    [RunBalancePresetId, RunTuningActionId]
  >) {
    const entry = comparison.entries.find((comparisonEntry) => comparisonEntry.balancePreset.id === presetId);
    const actual = entry?.report.actions[0]?.id ?? "none";
    checks.push({
      label: `${presetId} 首条建议`,
      passed: actual === expectedAction,
      expected: expectedAction,
      actual,
    });
  }

  return checks;
}

function createPresetProfile(profile: RunTuningSimulationPresetProfile): RunTuningSimulationPresetProfile {
  return profile;
}

function createPresetSamples(
  balancePresetId: RunBalancePresetId,
  profile: RunTuningSimulationPresetProfile,
  recordedAtStartMs: number,
): RunTuningSample[] {
  return Array.from({ length: DefaultSamplesPerPreset }, (_, sampleIndex) => {
    const sampleOffset = sampleIndex - (DefaultSamplesPerPreset - 1) / 2;
    const jitterMs = profile.jitterMs ?? 8_000;
    const routeAverageMs = Math.max(0, Math.round(profile.routeAverageMs + sampleOffset * (jitterMs / 3)));
    const nightlordDurationMs = Math.max(0, Math.round(profile.nightlordMs + sampleOffset * (jitterMs / 2)));
    const outcome = sampleIndex < profile.clearCount ? "cleared" : "defeated";
    const finalHealthRatio = outcome === "cleared" ? clampRatio(profile.finalHealthRatio + sampleOffset * 0.03) : 0;

    return {
      recordedAtMs: recordedAtStartMs + sampleIndex,
      balancePresetId,
      outcome,
      elapsedMs: Math.max(0, Math.round(profile.elapsedMs + sampleOffset * jitterMs)),
      routeDurationsMs: [
        Math.max(0, routeAverageMs - RouteDurationSpreadMs * 1.5),
        Math.max(0, routeAverageMs - RouteDurationSpreadMs * 0.5),
        routeAverageMs + RouteDurationSpreadMs * 0.5,
        routeAverageMs + RouteDurationSpreadMs * 1.5,
      ],
      averageRouteDurationMs: routeAverageMs,
      nightlordDurationMs,
      finalHealthRatio,
      finalHealthPotions: outcome === "cleared" ? profile.finalHealthPotions : 0,
      pressureFeel: pickProfileValue(profile.pressureFeel, sampleIndex),
      replayIntent: pickProfileValue(profile.replayIntent, sampleIndex),
    };
  });
}

function pickProfileValue<T>(value: ProfileValue<T> | undefined, index: number): T | undefined {
  if (value === undefined) return undefined;
  if (isProfileValueArray(value)) return value[index % value.length];
  return value;
}

function isProfileValueArray<T>(value: ProfileValue<T>): value is readonly T[] {
  return Array.isArray(value);
}

function clampRatio(value: number): number {
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}
