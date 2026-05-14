import { getMartialInsightLabel, MartialInsightConfigs, type MartialInsightId } from "../combat/MartialInsights";
import { EncounterNodes, type EncounterNodeId } from "./EncounterConfig";
import type { ScoreGrade } from "./RunScoring";
import { computeLongTermPursuit, type LongTermPursuit } from "./RetentionLoop";

export interface AsyncSocialStats {
  mostPopularInsight: string;
  mostPopularRoute: string;
  topBuildSchool: string;
  globalClearRate: string;
  localClearRate: string;
  longTermPursuit: LongTermPursuit;
  historyDigest: AsyncHistoryDigest;
  weeklyStatusLine: string;
  weeklyChallenge: WeeklyChallenge;
  localRankings: LocalRankEntry[];
}

export interface AsyncHistoryDigest {
  title: string;
  summaryLine: string;
  recentRunLine: string;
  rivalryLine: string;
  nextRunHook: string;
}

export interface WeeklyChallenge {
  label: string;
  description: string;
  condition: string;
  rewardLabel: string;
  completed: boolean;
}

export interface LocalRankEntry {
  rank: number;
  buildName: string;
  grade: ScoreGrade;
  nightlordDefeated: boolean;
  depthTier: number;
  dateLabel: string;
  routeLine: string;
  summaryLine: string;
}

export interface LocalRunRecord {
  cleared: boolean;
  insightIds: readonly MartialInsightId[];
  routeIds: readonly EncounterNodeId[];
  nightlordId: string;
  grade: ScoreGrade;
  depthTier: number;
  dateLabel: string;
}

const WeeklyChallengePool: WeeklyChallenge[] = [
  {
    label: "纯以身法通关",
    description: "仅选择身法倾向的顿悟，完成一次远征",
    condition: "所有顿悟均为 mobility 倾向",
    rewardLabel: "额外残页 +30",
    completed: false,
  },
  {
    label: "药王",
    description: "一局内使用 5 次以上药品",
    condition: "使用药品 ≥ 5 次",
    rewardLabel: "额外残页 +20",
    completed: false,
  },
  {
    label: "无伤夜主",
    description: "夜主战中不受任何伤害",
    condition: "夜主战受伤为 0",
    rewardLabel: "稀有信物碎片 +1",
    completed: false,
  },
  {
    label: "速通",
    description: "6 分钟内完成一局远征",
    condition: "总时长 < 6 分钟",
    rewardLabel: "额外残页 +25",
    completed: false,
  },
  {
    label: "弹反大师",
    description: "一局内完美弹反 10 次以上",
    condition: "完美弹反 ≥ 10 次",
    rewardLabel: "额外残页 +15",
    completed: false,
  },
];

const LocalRunHistoryKey = "ink-wuxia-run-history-v1";
const LocalWeeklyChallengeKey = "ink-wuxia-weekly-challenge-v1";
const MaxLocalRunHistory = 50;

export function recordRunToHistory(run: LocalRunRecord): void {
  try {
    const history = loadRunHistory();
    history.unshift(run);
    if (history.length > MaxLocalRunHistory) history.length = MaxLocalRunHistory;
    localStorage.setItem(LocalRunHistoryKey, JSON.stringify(history));
  } catch {
    // localStorage unavailable, skip
  }
}

export function loadRunHistory(): LocalRunRecord[] {
  try {
    const raw = localStorage.getItem(LocalRunHistoryKey);
    if (!raw) return [];
    return normalizeRunHistory(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function normalizeRunHistory(value: unknown): LocalRunRecord[] {
  if (!Array.isArray(value)) return [];

  return value
    .flatMap((entry): LocalRunRecord[] => {
      if (!isRecord(entry)) return [];
      const insightIds = normalizeInsightIds(entry.insightIds);
      const routeIds = normalizeRouteIds(entry.routeIds);
      const grade = isScoreGrade(entry.grade) ? entry.grade : "C";
      const depthTier = Number.isFinite(entry.depthTier) ? Math.max(0, Math.round(Number(entry.depthTier))) : 0;
      const dateLabel =
        typeof entry.dateLabel === "string" && entry.dateLabel.trim().length > 0 ? entry.dateLabel.trim() : "unknown";
      const nightlordId =
        typeof entry.nightlordId === "string" && entry.nightlordId.trim().length > 0
          ? entry.nightlordId.trim()
          : "unknown";

      return [
        {
          cleared: Boolean(entry.cleared),
          insightIds,
          routeIds,
          nightlordId,
          grade,
          depthTier,
          dateLabel,
        },
      ];
    })
    .slice(0, MaxLocalRunHistory);
}

export function computeAsyncSocialStats(): AsyncSocialStats {
  return computeAsyncSocialStatsFromHistory(loadRunHistory(), getCurrentWeeklyChallenge());
}

export function computeAsyncSocialStatsFromHistory(
  history: readonly LocalRunRecord[],
  weeklyChallenge: WeeklyChallenge = getCurrentWeeklyChallenge(),
): AsyncSocialStats {
  const localClears = history.filter((r) => r.cleared).length;
  const localTotal = history.length;
  const longTermPursuit = computeLongTermPursuit(history);
  const localRankings = computeLocalRankings(history);

  return {
    mostPopularInsight: computePopularInsight(history),
    mostPopularRoute: computePopularRoute(history),
    topBuildSchool: computeTopSchool(history),
    globalClearRate: "~42%",
    localClearRate:
      localTotal > 0 ? `${Math.round((localClears / localTotal) * 100)}% (${localClears}/${localTotal})` : "0% (0/0)",
    longTermPursuit,
    historyDigest: createHistoryDigest(history, longTermPursuit, localRankings),
    weeklyStatusLine: formatWeeklyStatusLine(weeklyChallenge),
    weeklyChallenge,
    localRankings,
  };
}

export function getCurrentWeeklyChallenge(): WeeklyChallenge {
  try {
    const stored = localStorage.getItem(LocalWeeklyChallengeKey);
    if (stored) {
      const parsed = JSON.parse(stored) as { index: number; completed: boolean };
      const challenge = {
        ...WeeklyChallengePool[parsed.index % WeeklyChallengePool.length],
        completed: parsed.completed,
      };
      return challenge;
    }
  } catch {
    // ignore
  }

  const weekIndex = getWeekIndex();
  const challenge = WeeklyChallengePool[weekIndex % WeeklyChallengePool.length];
  const data = { index: weekIndex % WeeklyChallengePool.length, completed: false };
  try {
    localStorage.setItem(LocalWeeklyChallengeKey, JSON.stringify(data));
  } catch {
    // ignore
  }
  return { ...challenge, completed: false };
}

export function markWeeklyChallengeComplete(): void {
  try {
    const stored = localStorage.getItem(LocalWeeklyChallengeKey);
    if (stored) {
      const parsed = JSON.parse(stored) as { index: number; completed: boolean };
      parsed.completed = true;
      localStorage.setItem(LocalWeeklyChallengeKey, JSON.stringify(parsed));
    }
  } catch {
    // ignore
  }
}

function computePopularInsight(history: readonly LocalRunRecord[]): string {
  if (history.length === 0) return "暂无数据";
  const counts = new Map<string, number>();
  for (const run of history) {
    for (const id of run.insightIds) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  let max = 0;
  let mostPopular = "暂无数据";
  for (const [id, count] of counts) {
    if (count > max) {
      max = count;
      mostPopular = getMartialInsightLabel(id as MartialInsightId);
    }
  }
  return mostPopular;
}

function computePopularRoute(history: readonly LocalRunRecord[]): string {
  if (history.length === 0) return "暂无数据";
  const counts = new Map<string, number>();
  for (const run of history) {
    if (run.routeIds.length > 0) {
      const first = run.routeIds[0];
      counts.set(first, (counts.get(first) ?? 0) + 1);
    }
  }
  let max = 0;
  let mostPopular = "暂无数据";
  for (const [id, count] of counts) {
    if (count > max) {
      max = count;
      mostPopular = EncounterNodes[id as EncounterNodeId]?.label ?? id;
    }
  }
  return mostPopular;
}

function computeTopSchool(history: readonly LocalRunRecord[]): string {
  if (history.length === 0) return "暂无数据";
  const clears = history.filter((r) => r.cleared);
  if (clears.length === 0) return "暂无通关记录";

  const insightCounts = new Map<string, number>();
  for (const run of clears) {
    for (const id of run.insightIds) {
      insightCounts.set(id, (insightCounts.get(id) ?? 0) + 1);
    }
  }
  const attackIds = ["sharpEdge", "bloodCourage"];
  const defenseIds = ["guardingCrane", "ironSkin"];
  const mobilityIds = ["swiftStep", "riverFootwork"];
  const qiIds = ["qiBreath", "deepFocus", "coolMind"];

  let attackCount = 0,
    defenseCount = 0,
    mobilityCount = 0,
    qiCount = 0;
  for (const [id, count] of insightCounts) {
    if (attackIds.includes(id)) attackCount += count;
    if (defenseIds.includes(id)) defenseCount += count;
    if (mobilityIds.includes(id)) mobilityCount += count;
    if (qiIds.includes(id)) qiCount += count;
  }

  const max = Math.max(attackCount, defenseCount, mobilityCount, qiCount);
  if (max === attackCount) return "攻势流最受欢迎";
  if (max === defenseCount) return "守势流最受欢迎";
  if (max === mobilityCount) return "身法流最受欢迎";
  if (max === qiCount) return "内功流最受欢迎";
  return "均衡发展";
}

function computeLocalRankings(history: readonly LocalRunRecord[]): LocalRankEntry[] {
  return history
    .filter((r) => r.cleared)
    .slice(0, 10)
    .map((r, index) => ({
      rank: index + 1,
      buildName: deriveLocalBuildName(r),
      grade: r.grade,
      nightlordDefeated: r.cleared,
      depthTier: r.depthTier,
      dateLabel: r.dateLabel,
      routeLine: formatRouteLine(r.routeIds),
      summaryLine: formatRunSummaryLine(r),
    }));
}

function createHistoryDigest(
  history: readonly LocalRunRecord[],
  longTermPursuit: LongTermPursuit,
  localRankings: LocalRankEntry[],
): AsyncHistoryDigest {
  const recentRun = history[0] ?? null;
  const recentRunLine = recentRun ? formatRunSummaryLine(recentRun) : "最近一局: 还没有完整记录";
  const rivalryLine =
    localRankings.length > 0
      ? `本地榜首: #${localRankings[0].rank} ${localRankings[0].buildName} · ${localRankings[0].grade}`
      : "本地榜首: 还没有人留下可争的记录";
  const summaryLine =
    history.length > 0
      ? `履历 ${history.length} 局 · 通关 ${history.filter((run) => run.cleared).length} 局`
      : "履历还在起步";

  return {
    title: "局外履历",
    summaryLine,
    recentRunLine,
    rivalryLine,
    nextRunHook: longTermPursuit.nextGoal,
  };
}

function formatWeeklyStatusLine(challenge: WeeklyChallenge): string {
  return challenge.completed
    ? `本周挑战: 已完成 · ${challenge.rewardLabel}`
    : `本周挑战: ${challenge.label} · ${challenge.condition} · ${challenge.rewardLabel}`;
}

function deriveLocalBuildName(run: LocalRunRecord): string {
  const school = deriveLocalSchoolLabel(run.insightIds);
  const route = formatRouteLine(run.routeIds, 1);
  return route ? `${school} · ${route}` : school;
}

function deriveLocalSchoolLabel(insightIds: readonly MartialInsightId[]): string {
  const attackIds = ["sharpEdge", "bloodCourage"];
  const defenseIds = ["guardingCrane", "ironSkin"];
  const mobilityIds = ["swiftStep", "riverFootwork"];
  const qiIds = ["qiBreath", "deepFocus", "coolMind"];
  if (insightIds.some((id) => attackIds.includes(id))) return "攻势";
  if (insightIds.some((id) => defenseIds.includes(id))) return "守势";
  if (insightIds.some((id) => mobilityIds.includes(id))) return "身法";
  if (insightIds.some((id) => qiIds.includes(id))) return "内功";
  return "均衡";
}

function formatRunSummaryLine(run: LocalRunRecord): string {
  const routeLine = formatRouteLine(run.routeIds);
  const routePart = routeLine.length > 0 ? ` · ${routeLine}` : "";
  return `${run.cleared ? "通关" : "未通关"} · ${run.grade} · 深度${run.depthTier}${routePart}`;
}

function formatRouteLine(routeIds: readonly EncounterNodeId[], limit = 2): string {
  const labels = routeIds.map((id) => EncounterNodes[id]?.label ?? id).filter((label) => label.length > 0);
  if (labels.length === 0) return "";
  return labels.slice(0, limit).join(" -> ");
}

function getWeekIndex(): number {
  return Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
}

function normalizeInsightIds(value: unknown): MartialInsightId[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isMartialInsightId).filter(uniqueByIndex);
}

function normalizeRouteIds(value: unknown): EncounterNodeId[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isEncounterNodeId).filter(uniqueByIndex);
}

function isMartialInsightId(value: unknown): value is MartialInsightId {
  return typeof value === "string" && value in MartialInsightConfigs;
}

function isEncounterNodeId(value: unknown): value is EncounterNodeId {
  return typeof value === "string" && value in EncounterNodes;
}

function isScoreGrade(value: unknown): value is ScoreGrade {
  return value === "S" || value === "A" || value === "B" || value === "C";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function uniqueByIndex<T>(value: T, index: number, array: readonly T[]): boolean {
  return array.indexOf(value) === index;
}
