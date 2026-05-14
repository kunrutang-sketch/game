import { PlayerArtVariants, isPlayerArtVariantId, type PlayerArtVariantId } from "../assets/PlayerArt";
import { SkillConfigs, type SkillId } from "../config/GameConfig";
import {
  MaxSkillUpgradeLevel,
  RandomSkillPool,
  getSkillRewardMetadata,
  type SkillRewardCategory,
} from "../combat/SkillLoadout";
import { RunBalance } from "./RunBalance";
import type { RunTuningSample } from "./RunTuning";

export type CharacterBalanceFlagSeverity = "info" | "warning" | "danger";

export type CharacterBalanceRoleFlagId =
  | "sampleLow"
  | "tooStrong"
  | "tooWeak"
  | "tooFast"
  | "tooSlow"
  | "lowReplayIntent";

export type CharacterBalanceManualFlagId =
  | "sampleLow"
  | "underpicked"
  | "overpicked"
  | "weakWhenPicked"
  | "strongWhenPicked"
  | "upgradeNeglected";

export interface CharacterBalanceFlag<TFlagId extends string> {
  id: TFlagId;
  severity: CharacterBalanceFlagSeverity;
  label: string;
  message: string;
}

export interface CharacterBalanceRoleRow {
  roleId: PlayerArtVariantId;
  label: string;
  role: string;
  sampleCount: number;
  clearRate: number | null;
  averageElapsedMs: number | null;
  averageRouteDurationMs: number | null;
  averageNightlordDurationMs: number | null;
  averageFinalHealthRatio: number | null;
  averageRandomSkillCount: number | null;
  replayIntentRate: number | null;
  pressureFeelCounts: {
    light: number;
    right: number;
    heavy: number;
  };
  flags: Array<CharacterBalanceFlag<CharacterBalanceRoleFlagId>>;
  recommendation: string;
}

export interface CharacterBalanceManualRow {
  skillId: SkillId;
  label: string;
  category: SkillRewardCategory;
  categoryLabel: string;
  pickedSampleCount: number;
  pickRate: number | null;
  clearRate: number | null;
  averageFinalHealthRatio: number | null;
  averageUpgradeLevel: number | null;
  flags: Array<CharacterBalanceFlag<CharacterBalanceManualFlagId>>;
  recommendation: string;
}

export interface CharacterBalanceTable {
  version: 1;
  generatedAtMs: number;
  sampleCount: number;
  knownRoleSampleCount: number;
  knownBuildSampleCount: number;
  requiredSamplesPerRole: number;
  roleRows: CharacterBalanceRoleRow[];
  manualRows: CharacterBalanceManualRow[];
  recommendations: string[];
}

type RoleMetrics = Omit<CharacterBalanceRoleRow, "flags" | "recommendation">;
type ManualMetrics = Omit<CharacterBalanceManualRow, "flags" | "recommendation">;

const ManualUnderpickedRate = 0.12;
const ManualOverpickedRate = 0.55;
const UpgradeNeglectedLevel = 0.35;
const RoleLowFinalHealthRatio = 0.2;
const LowReplayIntentRate = 0.34;
const SkillIdSet = new Set<SkillId>(Object.keys(SkillConfigs) as SkillId[]);

export function createCharacterBalanceTable(
  samples: readonly RunTuningSample[],
  generatedAtMs: number = Date.now(),
): CharacterBalanceTable {
  const knownRoleSamples = samples.filter(hasKnownRoleSample);
  const knownBuildSamples = samples.filter(hasKnownBuildSample);
  const requiredSamplesPerRole = RunBalance.playtest.reliableSampleCount;
  const roleRows = PlayerArtVariants.map((variant) => createRoleRow(variant.id, samples, requiredSamplesPerRole));
  const manualRows = RandomSkillPool.map((skillId) =>
    createManualRow(skillId, knownBuildSamples, requiredSamplesPerRole),
  );

  return {
    version: 1,
    generatedAtMs,
    sampleCount: samples.length,
    knownRoleSampleCount: knownRoleSamples.length,
    knownBuildSampleCount: knownBuildSamples.length,
    requiredSamplesPerRole,
    roleRows,
    manualRows,
    recommendations: createTableRecommendations(roleRows, manualRows),
  };
}

export function serializeCharacterBalanceTable(table: CharacterBalanceTable): string {
  return JSON.stringify(table, null, 2);
}

export function formatCharacterBalanceTableSummary(table: CharacterBalanceTable): string {
  const lines = [
    `实机平衡表 | 总样本 ${table.sampleCount} | 角色样本 ${table.knownRoleSampleCount} | 秘籍样本 ${table.knownBuildSampleCount}`,
    `目标：每个角色至少 ${table.requiredSamplesPerRole} 局`,
    "角色：",
    ...table.roleRows.map(
      (row) =>
        `${row.label} ${row.sampleCount}/${table.requiredSamplesPerRole} | 通关 ${formatPercent(
          row.clearRate,
        )} | 局长 ${formatDurationMs(row.averageElapsedMs)} | 血量 ${formatPercent(
          row.averageFinalHealthRatio,
        )} | ${formatFlags(row.flags)}`,
    ),
    "随机秘籍：",
    ...table.manualRows.map(
      (row) =>
        `${row.label} | 出现 ${formatPercent(row.pickRate)}(${row.pickedSampleCount}) | 通关 ${formatPercent(
          row.clearRate,
        )} | 升级 ${formatNullableNumber(row.averageUpgradeLevel)} | ${formatFlags(row.flags)}`,
    ),
    "建议：",
    ...table.recommendations.map((recommendation) => `- ${recommendation}`),
  ];

  return lines.join("\n");
}

function createRoleRow(
  roleId: PlayerArtVariantId,
  samples: readonly RunTuningSample[],
  requiredSamplesPerRole: number,
): CharacterBalanceRoleRow {
  const variant = PlayerArtVariants.find((entry) => entry.id === roleId) ?? PlayerArtVariants[0];
  const roleSamples = samples.filter((sample) => sample.playerVariantId === roleId);
  const knownBuildSamples = roleSamples.filter(hasKnownBuildSample);
  const metrics: RoleMetrics = {
    roleId,
    label: variant.label,
    role: variant.role,
    sampleCount: roleSamples.length,
    clearRate: createClearRate(roleSamples),
    averageElapsedMs: average(roleSamples.map((sample) => sample.elapsedMs)),
    averageRouteDurationMs: average(roleSamples.map((sample) => sample.averageRouteDurationMs)),
    averageNightlordDurationMs: average(roleSamples.map((sample) => sample.nightlordDurationMs)),
    averageFinalHealthRatio: average(roleSamples.map((sample) => sample.finalHealthRatio)),
    averageRandomSkillCount:
      knownBuildSamples.length === 0
        ? null
        : average(knownBuildSamples.map((sample) => getValidRandomSkillIds(sample).length)),
    replayIntentRate: createReplayIntentRate(roleSamples),
    pressureFeelCounts: {
      light: roleSamples.filter((sample) => sample.pressureFeel === "light").length,
      right: roleSamples.filter((sample) => sample.pressureFeel === "right").length,
      heavy: roleSamples.filter((sample) => sample.pressureFeel === "heavy").length,
    },
  };
  const flags = createRoleFlags(metrics, requiredSamplesPerRole);

  return {
    ...metrics,
    flags,
    recommendation: createRoleRecommendation(flags),
  };
}

function createManualRow(
  skillId: SkillId,
  knownBuildSamples: readonly RunTuningSample[],
  requiredSamplesPerRole: number,
): CharacterBalanceManualRow {
  const metadata = getSkillRewardMetadata(skillId);
  const pickedSamples = knownBuildSamples.filter((sample) => getValidRandomSkillIds(sample).includes(skillId));
  const metrics: ManualMetrics = {
    skillId,
    label: SkillConfigs[skillId].label,
    category: metadata.category,
    categoryLabel: metadata.categoryLabel,
    pickedSampleCount: pickedSamples.length,
    pickRate: knownBuildSamples.length === 0 ? null : round(pickedSamples.length / knownBuildSamples.length, 3),
    clearRate: createClearRate(pickedSamples),
    averageFinalHealthRatio: average(pickedSamples.map((sample) => sample.finalHealthRatio)),
    averageUpgradeLevel:
      pickedSamples.length === 0 ? null : average(pickedSamples.map((sample) => getSkillLevel(sample, skillId))),
  };
  const flags = createManualFlags(metrics, knownBuildSamples.length, requiredSamplesPerRole);

  return {
    ...metrics,
    flags,
    recommendation: createManualRecommendation(flags),
  };
}

function createRoleFlags(
  row: RoleMetrics,
  requiredSamplesPerRole: number,
): Array<CharacterBalanceFlag<CharacterBalanceRoleFlagId>> {
  if (row.sampleCount < requiredSamplesPerRole) {
    return [createFlag("sampleLow", "info", "样本少", `先补到 ${requiredSamplesPerRole} 局，再判断这个角色强弱。`)];
  }

  const flags: Array<CharacterBalanceFlag<CharacterBalanceRoleFlagId>> = [];
  if (
    row.clearRate !== null &&
    row.clearRate >= RunBalance.playtest.highClearRate &&
    (row.averageFinalHealthRatio ?? 0) >= RunBalance.playtest.highFinalHealthRatio
  ) {
    flags.push(createFlag("tooStrong", "warning", "偏强", "通关率和余血都偏高，可能压过其他角色。"));
  }
  if (
    (row.clearRate !== null && row.clearRate <= RunBalance.playtest.lowClearRate) ||
    (row.averageFinalHealthRatio !== null && row.averageFinalHealthRatio <= RoleLowFinalHealthRatio)
  ) {
    flags.push(createFlag("tooWeak", "danger", "偏弱", "通关率或余血偏低，容错可能不足。"));
  }
  if (row.averageElapsedMs !== null && row.averageElapsedMs < RunBalance.targets.standardRun.minMs) {
    flags.push(createFlag("tooFast", "warning", "过快", "局长低于目标下限，成长和取舍时间可能不够。"));
  }
  if (row.averageElapsedMs !== null && row.averageElapsedMs > RunBalance.targets.standardRun.maxMs) {
    flags.push(createFlag("tooSlow", "warning", "过慢", "局长高于目标上限，重复开局节奏会拖。"));
  }
  if (row.replayIntentRate !== null && row.replayIntentRate <= LowReplayIntentRate) {
    flags.push(createFlag("lowReplayIntent", "warning", "复玩低", "主观上不想再开，优先看手感或成长反馈。"));
  }
  return flags;
}

function createManualFlags(
  row: ManualMetrics,
  knownBuildSampleCount: number,
  requiredSamplesPerRole: number,
): Array<CharacterBalanceFlag<CharacterBalanceManualFlagId>> {
  if (knownBuildSampleCount < requiredSamplesPerRole) {
    return [createFlag("sampleLow", "info", "样本少", `先至少记录 ${requiredSamplesPerRole} 局带构筑数据的样本。`)];
  }

  const flags: Array<CharacterBalanceFlag<CharacterBalanceManualFlagId>> = [];
  if (row.pickRate !== null && row.pickRate <= ManualUnderpickedRate) {
    flags.push(createFlag("underpicked", "warning", "没人选", "出现率太低，可能是数值、描述或流派适配弱。"));
  }
  if (row.pickRate !== null && row.pickRate >= ManualOverpickedRate) {
    flags.push(createFlag("overpicked", "warning", "太常选", "出现率过高，可能挤压同类秘籍选择。"));
  }
  if (row.pickedSampleCount >= requiredSamplesPerRole && row.clearRate !== null) {
    if (row.clearRate <= RunBalance.playtest.lowClearRate) {
      flags.push(createFlag("weakWhenPicked", "danger", "选后弱", "被选后通关率仍低，收益可能不够。"));
    }
    if (
      row.clearRate >= RunBalance.playtest.highClearRate &&
      (row.averageFinalHealthRatio ?? 0) >= RunBalance.playtest.highFinalHealthRatio
    ) {
      flags.push(createFlag("strongWhenPicked", "warning", "选后强", "被选后胜率和余血都高，可能过强。"));
    }
  }
  if (
    row.pickedSampleCount >= requiredSamplesPerRole &&
    row.averageUpgradeLevel !== null &&
    row.averageUpgradeLevel <= UpgradeNeglectedLevel
  ) {
    flags.push(createFlag("upgradeNeglected", "warning", "少升级", "玩家拿了但不愿升级，升级路线吸引力可能不足。"));
  }
  return flags;
}

function createTableRecommendations(
  roleRows: readonly CharacterBalanceRoleRow[],
  manualRows: readonly CharacterBalanceManualRow[],
): string[] {
  const recommendations: string[] = [];
  const lowSampleRoles = roleRows.filter((row) => hasFlag(row.flags, "sampleLow"));
  const weakRoles = roleRows.filter((row) => hasFlag(row.flags, "tooWeak"));
  const strongRoles = roleRows.filter((row) => hasFlag(row.flags, "tooStrong"));
  const weakManuals = manualRows.filter(
    (row) => hasFlag(row.flags, "underpicked") || hasFlag(row.flags, "weakWhenPicked"),
  );
  const strongManuals = manualRows.filter(
    (row) => hasFlag(row.flags, "overpicked") || hasFlag(row.flags, "strongWhenPicked"),
  );

  if (lowSampleRoles.length > 0) {
    recommendations.push(`先补角色样本：${lowSampleRoles.map((row) => row.label).join(" / ")}。`);
  }
  if (weakRoles.length > 0) {
    recommendations.push(`优先增强偏弱角色：${weakRoles.map((row) => row.label).join(" / ")}。`);
  }
  if (strongRoles.length > 0) {
    recommendations.push(`检查偏强角色是否压过其他选择：${strongRoles.map((row) => row.label).join(" / ")}。`);
  }
  if (weakManuals.length > 0) {
    recommendations.push(
      `优先重看低吸引力秘籍：${weakManuals
        .map((row) => row.label)
        .slice(0, 4)
        .join(" / ")}。`,
    );
  }
  if (strongManuals.length > 0) {
    recommendations.push(
      `观察是否有必选秘籍：${strongManuals
        .map((row) => row.label)
        .slice(0, 4)
        .join(" / ")}。`,
    );
  }
  if (recommendations.length === 0) {
    recommendations.push("当前样本没有明显异常，继续扩大样本后再微调。");
  }
  return recommendations.slice(0, 5);
}

function createRoleRecommendation(flags: readonly CharacterBalanceFlag<CharacterBalanceRoleFlagId>[]): string {
  if (hasFlag(flags, "sampleLow")) return "先补样本，不急着调数值。";
  if (hasFlag(flags, "tooWeak")) return "优先加生存、启动速度或专属技能收益。";
  if (hasFlag(flags, "tooStrong")) return "先检查专属技能冷却、范围和安全输出窗口。";
  if (hasFlag(flags, "tooSlow")) return "减少拖时间的敌方耐久或增强清场能力。";
  if (hasFlag(flags, "tooFast")) return "提高后半局压力，避免过早成型碾压。";
  if (hasFlag(flags, "lowReplayIntent")) return "数值可能还行，但手感或成长反馈要复查。";
  return "表现接近目标，继续收样本。";
}

function createManualRecommendation(flags: readonly CharacterBalanceFlag<CharacterBalanceManualFlagId>[]): string {
  if (hasFlag(flags, "sampleLow")) return "先补带构筑数据的样本。";
  if (hasFlag(flags, "weakWhenPicked")) return "增强基础效果或补一个明确触发反馈。";
  if (hasFlag(flags, "underpicked")) return "提高出现权重、文案吸引力或首级收益。";
  if (hasFlag(flags, "strongWhenPicked")) return "检查是否过于万能，必要时压低冷却或数值。";
  if (hasFlag(flags, "overpicked")) return "降低推荐权重或强化同类竞争项。";
  if (hasFlag(flags, "upgradeNeglected")) return "重做升级分支，让升级带来玩法变化。";
  return "表现正常，继续观察。";
}

function createFlag<TFlagId extends string>(
  id: TFlagId,
  severity: CharacterBalanceFlagSeverity,
  label: string,
  message: string,
): CharacterBalanceFlag<TFlagId> {
  return { id, severity, label, message };
}

function hasFlag<TFlagId extends string>(flags: readonly CharacterBalanceFlag<TFlagId>[], id: TFlagId): boolean {
  return flags.some((flag) => flag.id === id);
}

function hasKnownRoleSample(
  sample: RunTuningSample,
): sample is RunTuningSample & { playerVariantId: PlayerArtVariantId } {
  return isPlayerArtVariantId(sample.playerVariantId);
}

function hasKnownBuildSample(sample: RunTuningSample): boolean {
  return getValidRandomSkillIds(sample).length > 0;
}

function getValidRandomSkillIds(sample: RunTuningSample): SkillId[] {
  if (!Array.isArray(sample.randomSkillIds)) return [];
  const unique = new Set<SkillId>();
  for (const value of sample.randomSkillIds) {
    if (isSkillId(value)) unique.add(value);
  }
  return [...unique];
}

function isSkillId(value: unknown): value is SkillId {
  return typeof value === "string" && SkillIdSet.has(value as SkillId);
}

function getSkillLevel(sample: RunTuningSample, skillId: SkillId): number {
  const level = sample.skillLevels?.[skillId];
  if (typeof level !== "number" || !Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(MaxSkillUpgradeLevel, Math.floor(level)));
}

function createClearRate(samples: readonly RunTuningSample[]): number | null {
  if (samples.length === 0) return null;
  return round(samples.filter((sample) => sample.outcome === "cleared").length / samples.length, 3);
}

function createReplayIntentRate(samples: readonly RunTuningSample[]): number | null {
  const replaySamples = samples.filter((sample) => typeof sample.replayIntent === "boolean");
  if (replaySamples.length === 0) return null;
  return round(replaySamples.filter((sample) => sample.replayIntent).length / replaySamples.length, 3);
}

function average(values: ReadonlyArray<number | null | undefined>): number | null {
  const valid = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((sum, value) => sum + value, 0) / valid.length);
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatFlags(flags: readonly CharacterBalanceFlag<string>[]): string {
  return flags.length === 0 ? "OK" : flags.map((flag) => flag.label).join("/");
}

function formatDurationMs(ms: number | null): string {
  if (ms === null) return "--";
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatPercent(value: number | null): string {
  return value === null ? "--" : `${Math.round(value * 100)}%`;
}

function formatNullableNumber(value: number | null): string {
  return value === null ? "--" : String(round(value, 2));
}
