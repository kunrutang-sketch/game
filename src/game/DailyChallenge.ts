import {
  EncounterNodes,
  EncounterRewardLabels,
  getWatchStageForEncounterIndex,
  type EncounterNodeId,
  type RouteOption,
} from "./EncounterConfig";
import { getNightlordConfig, type NightlordId } from "./NightlordConfig";
import type { ScoreGrade } from "./RunScoring";
import type { SafeZoneConfig } from "./SafeZone";

export type DailyChallengeKind = "daily" | "seeded";

export interface DailyChallengeConfig {
  id: string;
  kind: DailyChallengeKind;
  dateKey: string | null;
  seedInput: string | null;
  routeSeed: number;
  label: string;
  subtitle: string;
  description: string;
  modifierId: string;
  modifierLabel: string;
  modifierDetail: string;
  rewardPreviewLabel: string;
  routeFocusNodeIds: readonly EncounterNodeId[];
  routeFocusLabels: readonly string[];
  nightlordId: NightlordId;
  nightlordLabel: string;
  safeZoneDurationMultiplier: number;
  safeZoneDamageMultiplier: number;
}

export interface DailyChallengeStatus {
  attempts: number;
  completed: boolean;
  bestGrade: ScoreGrade | null;
  statusLine: string;
}

export interface DailyChallengeHudState {
  active: boolean;
  id: string;
  kind: DailyChallengeKind | "";
  dateKey: string | null;
  seedInput: string | null;
  routeSeed: number | null;
  label: string;
  subtitle: string;
  description: string;
  modifierLabel: string;
  modifierDetail: string;
  rewardPreviewLabel: string;
  routeFocusLabels: readonly string[];
  nightlordId: NightlordId | null;
  nightlordLabel: string;
  status: DailyChallengeStatus | null;
  summaryLine: string;
}

interface DailyChallengeTemplate {
  id: string;
  label: string;
  subtitle: string;
  description: string;
  modifierLabel: string;
  modifierDetail: string;
  rewardPreviewLabel: string;
  routeFocusNodeIds: readonly EncounterNodeId[];
  nightlordId: NightlordId;
  safeZoneDurationMultiplier: number;
  safeZoneDamageMultiplier: number;
}

interface StoredDailyChallengeAttempt {
  id: string;
  attempts: number;
  completed: boolean;
  bestGrade: ScoreGrade | null;
  lastPlayedAt: string;
}

const DailyChallengeAttemptStorageKey = "ink-wuxia-daily-challenge-attempts-v1";
const SeedModulo = 100_000;

const GradeScore: Record<ScoreGrade, number> = {
  S: 4,
  A: 3,
  B: 2,
  C: 1,
};

const DailyChallengeTemplates: readonly DailyChallengeTemplate[] = [
  {
    id: "rain-bridge-smoke",
    label: "雨桥烟令",
    subtitle: "窄桥、烟幕、抢路节奏",
    description: "今日路线会优先出现雨巷与渡口，夜圈收束更快，适合练习身法反打。",
    modifierLabel: "夜雾提前收拢",
    modifierDetail: "所有夜圈阶段时间 -12%，圈外伤害 +10%。",
    rewardPreviewLabel: "通关预览: 残页 +35 / 烟桥宝物权重提升",
    routeFocusNodeIds: ["rainCanalTown", "ferryCrossing", "nightMarket"],
    nightlordId: "inkBlade",
    safeZoneDurationMultiplier: 0.88,
    safeZoneDamageMultiplier: 1.1,
  },
  {
    id: "iron-blood-contract",
    label: "铁契血旗",
    subtitle: "矿洞、百业、血月压阵",
    description: "今日挑战偏向重压资源线，固定血月夜主，要求在高压路线里换到足够的破势资源。",
    modifierLabel: "血旗催阵",
    modifierDetail: "所有夜圈阶段时间 -8%，圈外伤害 +18%。",
    rewardPreviewLabel: "通关预览: 残页 +40 / 血旗与铁契宝物权重提升",
    routeFocusNodeIds: ["oreCave", "hundredTrades", "mountainStronghold"],
    nightlordId: "bloodMoonGeneral",
    safeZoneDurationMultiplier: 0.92,
    safeZoneDamageMultiplier: 1.18,
  },
  {
    id: "silent-temple-vow",
    label: "空寺静誓",
    subtitle: "古寺、乱葬、守势反制",
    description: "今日挑战偏向守势与封息压力，固定无相僧，路线会优先给出寺誓链条。",
    modifierLabel: "残灯封息",
    modifierDetail: "所有夜圈阶段时间 -10%，圈外伤害 +12%。",
    rewardPreviewLabel: "通关预览: 残页 +35 / 寺誓与反制宝物权重提升",
    routeFocusNodeIds: ["oldTemple", "graveField", "hundredTrades"],
    nightlordId: "emptyTempleAbbot",
    safeZoneDurationMultiplier: 0.9,
    safeZoneDamageMultiplier: 1.12,
  },
  {
    id: "market-ferry-gambit",
    label: "夜市渡筹",
    subtitle: "稀有构筑、渡口转线",
    description: "今日挑战把稀有构筑和渡口机动放到前排，适合冲一局高收益但路线代价更明显的远征。",
    modifierLabel: "灯筹限时",
    modifierDetail: "所有夜圈阶段时间 -15%，圈外伤害 +8%。",
    rewardPreviewLabel: "通关预览: 残页 +45 / 稀有路线宝物权重提升",
    routeFocusNodeIds: ["nightMarket", "ferryCrossing", "rainCanalTown"],
    nightlordId: "inkBlade",
    safeZoneDurationMultiplier: 0.85,
    safeZoneDamageMultiplier: 1.08,
  },
];

export function getTodaysDailyChallenge(now = new Date()): DailyChallengeConfig {
  return createDailyChallengeForDate(formatDateKey(now));
}

export function createDailyChallengeForDate(dateKey: string): DailyChallengeConfig {
  return createChallengeFromKey("daily", normalizeDateKey(dateKey), null);
}

export function createSeededChallenge(seedInput: string): DailyChallengeConfig {
  const normalized = normalizeSeedInput(seedInput);
  return createChallengeFromKey("seeded", normalized, normalized);
}

export function getSelectedDailyChallenge(search = getCurrentSearch(), now = new Date()): DailyChallengeConfig | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const challengeParam = (params.get("challenge") ?? "").trim().toLowerCase();
  const dailyFlag = (params.get("dailyChallenge") ?? "").trim().toLowerCase();
  const seededFlag = params.get("challengeSeed") ?? params.get("seededChallenge");
  const hasChallengeIntent = Boolean(
    challengeParam === "daily" ||
    challengeParam === "seeded" ||
    dailyFlag === "1" ||
    dailyFlag === "true" ||
    seededFlag,
  );
  if (!hasChallengeIntent && hasDebugRunOverride(params)) return null;

  if (challengeParam === "daily" || dailyFlag === "1" || dailyFlag === "true") {
    return createDailyChallengeForDate(params.get("challengeDate") ?? params.get("dailyDate") ?? formatDateKey(now));
  }

  if (challengeParam === "seeded" || seededFlag) {
    return createSeededChallenge(seededFlag ?? formatDateKey(now));
  }

  return null;
}

export function createDailyChallengeHudState(challenge: DailyChallengeConfig | null): DailyChallengeHudState {
  if (!challenge) {
    return {
      active: false,
      id: "",
      kind: "",
      dateKey: null,
      seedInput: null,
      routeSeed: null,
      label: "",
      subtitle: "",
      description: "",
      modifierLabel: "",
      modifierDetail: "",
      rewardPreviewLabel: "",
      routeFocusLabels: [],
      nightlordId: null,
      nightlordLabel: "",
      status: null,
      summaryLine: "",
    };
  }

  const status = loadDailyChallengeStatus(challenge);
  return {
    active: true,
    id: challenge.id,
    kind: challenge.kind,
    dateKey: challenge.dateKey,
    seedInput: challenge.seedInput,
    routeSeed: challenge.routeSeed,
    label: challenge.label,
    subtitle: challenge.subtitle,
    description: challenge.description,
    modifierLabel: challenge.modifierLabel,
    modifierDetail: challenge.modifierDetail,
    rewardPreviewLabel: challenge.rewardPreviewLabel,
    routeFocusLabels: challenge.routeFocusLabels,
    nightlordId: challenge.nightlordId,
    nightlordLabel: challenge.nightlordLabel,
    status,
    summaryLine: `${challenge.label} · 路线种子 ${challenge.routeSeed} · ${challenge.modifierLabel}`,
  };
}

export function loadDailyChallengeStatus(challenge: DailyChallengeConfig): DailyChallengeStatus {
  const attempt = readStoredAttempts()[challenge.id];
  const attempts = Math.max(0, attempt?.attempts ?? 0);
  const completed = Boolean(attempt?.completed);
  const bestGrade = attempt?.bestGrade ?? null;
  const statusLine = formatDailyChallengeStatusLine(challenge, { attempts, completed, bestGrade });
  return { attempts, completed, bestGrade, statusLine };
}

export function recordDailyChallengeAttempt(
  challenge: DailyChallengeConfig | null,
  cleared: boolean,
  grade: ScoreGrade,
  now = new Date(),
): DailyChallengeStatus | null {
  if (!challenge) return null;

  const attempts = readStoredAttempts();
  const previous = attempts[challenge.id];
  const bestGrade = chooseBestGrade(previous?.bestGrade ?? null, grade);
  attempts[challenge.id] = {
    id: challenge.id,
    attempts: Math.max(0, previous?.attempts ?? 0) + 1,
    completed: Boolean(previous?.completed || cleared),
    bestGrade,
    lastPlayedAt: now.toISOString(),
  };
  writeStoredAttempts(attempts);
  return loadDailyChallengeStatus(challenge);
}

export function applyDailyChallengeSafeZoneModifier(
  config: SafeZoneConfig,
  challenge: DailyChallengeConfig | null,
): SafeZoneConfig {
  if (!challenge) return config;

  return {
    ...config,
    phases: config.phases.map((phase) => ({
      ...phase,
      durationMs: Math.max(30_000, Math.round(phase.durationMs * challenge.safeZoneDurationMultiplier)),
      damagePerSecond: roundOneDecimal(phase.damagePerSecond * challenge.safeZoneDamageMultiplier),
    })),
  };
}

export function applyDailyChallengeRouteFocus(
  options: readonly RouteOption[],
  challenge: DailyChallengeConfig | null,
  encounterIndex: number,
  selectedNodeIds: readonly EncounterNodeId[],
): RouteOption[] {
  if (!challenge || options.length === 0) return [...options];

  const selected = new Set(selectedNodeIds);
  const focusNodeId = challenge.routeFocusNodeIds.find((nodeId) => !selected.has(nodeId));
  if (!focusNodeId) return [...options];

  const optionCount = options.length;
  const existing = options.find((option) => option.node.id === focusNodeId);
  const focused = existing ?? createFocusedRouteOption(focusNodeId, encounterIndex);
  const remaining = options.filter((option) => option.node.id !== focusNodeId);
  return [focused, ...remaining].slice(0, optionCount);
}

function createChallengeFromKey(kind: DailyChallengeKind, key: string, seedInput: string | null): DailyChallengeConfig {
  const hash = hashString(`${kind}:${key}`);
  const template = DailyChallengeTemplates[hash % DailyChallengeTemplates.length];
  const routeSeed = hash % SeedModulo;
  const nightlord = getNightlordConfig(template.nightlordId);
  const routeFocusLabels = template.routeFocusNodeIds.map((nodeId) => EncounterNodes[nodeId].label);
  const labelPrefix = kind === "daily" ? "每日挑战" : "种子挑战";

  return {
    id: `${kind}-${key}-${template.id}`,
    kind,
    dateKey: kind === "daily" ? key : null,
    seedInput,
    routeSeed,
    label: `${labelPrefix}: ${template.label}`,
    subtitle: template.subtitle,
    description: template.description,
    modifierId: template.id,
    modifierLabel: template.modifierLabel,
    modifierDetail: template.modifierDetail,
    rewardPreviewLabel: template.rewardPreviewLabel,
    routeFocusNodeIds: template.routeFocusNodeIds,
    routeFocusLabels,
    nightlordId: template.nightlordId,
    nightlordLabel: nightlord.label,
    safeZoneDurationMultiplier: template.safeZoneDurationMultiplier,
    safeZoneDamageMultiplier: template.safeZoneDamageMultiplier,
  };
}

function createFocusedRouteOption(nodeId: EncounterNodeId, encounterIndex: number): RouteOption {
  const node = EncounterNodes[nodeId];
  return {
    node,
    watch: getWatchStageForEncounterIndex(encounterIndex),
    rewardLabel: EncounterRewardLabels[node.rewardKind],
    riskLabel: getRiskLabel(node.risk),
  };
}

function formatDailyChallengeStatusLine(
  challenge: DailyChallengeConfig,
  status: Pick<DailyChallengeStatus, "attempts" | "completed" | "bestGrade">,
): string {
  const prefix = challenge.kind === "daily" ? "今日挑战" : "种子挑战";
  if (status.completed) {
    return `${prefix}: 已完成 · 最佳 ${status.bestGrade ?? "C"} · ${challenge.rewardPreviewLabel}`;
  }
  if (status.attempts > 0) {
    return `${prefix}: ${status.attempts} 次尝试 · 最佳 ${status.bestGrade ?? "未通关"} · ${challenge.modifierLabel}`;
  }
  return `${prefix}: 未尝试 · ${challenge.modifierLabel} · 路线种子 ${challenge.routeSeed}`;
}

function chooseBestGrade(previous: ScoreGrade | null, next: ScoreGrade): ScoreGrade {
  if (!previous) return next;
  return GradeScore[next] > GradeScore[previous] ? next : previous;
}

function readStoredAttempts(): Record<string, StoredDailyChallengeAttempt> {
  try {
    const raw = localStorage.getItem(DailyChallengeAttemptStorageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<StoredDailyChallengeAttempt>>;
    const result: Record<string, StoredDailyChallengeAttempt> = {};
    for (const [id, attempt] of Object.entries(parsed)) {
      if (!id || typeof attempt !== "object" || !attempt) continue;
      result[id] = {
        id,
        attempts: Math.max(0, Math.floor(Number(attempt.attempts ?? 0))),
        completed: Boolean(attempt.completed),
        bestGrade: isScoreGrade(attempt.bestGrade) ? attempt.bestGrade : null,
        lastPlayedAt: typeof attempt.lastPlayedAt === "string" ? attempt.lastPlayedAt : "",
      };
    }
    return result;
  } catch {
    return {};
  }
}

function writeStoredAttempts(attempts: Record<string, StoredDailyChallengeAttempt>): void {
  try {
    localStorage.setItem(DailyChallengeAttemptStorageKey, JSON.stringify(attempts));
  } catch {
    // localStorage can be unavailable in embedded or hardened browser contexts.
  }
}

function isScoreGrade(value: unknown): value is ScoreGrade {
  return value === "S" || value === "A" || value === "B" || value === "C";
}

function hasDebugRunOverride(params: URLSearchParams): boolean {
  return ["routeSeed", "runSeed", "routeLevel", "level", "nightlordTrial", "trial", "nightlord"].some((key) =>
    params.has(key),
  );
}

function getRiskLabel(risk: number): string {
  if (risk <= 1) return "低危";
  if (risk >= 3) return "死局";
  return "险地";
}

function normalizeDateKey(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : formatDateKey(new Date());
}

function normalizeSeedInput(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 64) : formatDateKey(new Date());
}

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function getCurrentSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}
