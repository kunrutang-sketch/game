export interface RunNextSuggestionInput {
  cleared: boolean;
  sectLabel: string;
  sectFocusLabels: readonly string[];
  routeRewardLabels: readonly string[];
  nightlordAddCount: number;
}

export function createRunNextSuggestion(input: RunNextSuggestionInput): string {
  const coreFocus = formatFocus(input.sectFocusLabels);
  const matchedFocusCount = countMatchedFocus(input.sectFocusLabels, input.routeRewardLabels);
  const missingFocus = input.sectFocusLabels.find((label) => !input.routeRewardLabels.includes(label));
  const plan = input.cleared
    ? createClearedPlan(input.sectLabel, matchedFocusCount, input.sectFocusLabels.length, missingFocus)
    : `下一局建议：继续${input.sectLabel}，前两更优先走${coreFocus}路线`;

  return `${plan}\n${createReplayReason(input.cleared, input.nightlordAddCount)}`;
}

function createClearedPlan(
  sectLabel: string,
  matchedFocusCount: number,
  focusCount: number,
  missingFocus: string | undefined,
): string {
  if (matchedFocusCount >= Math.min(2, focusCount)) {
    return `下一局建议：${sectLabel}已成型，下局试一条拓展路线`;
  }

  return `下一局建议：保留${sectLabel}，优先补${missingFocus ?? "门派契合"}路线`;
}

function createReplayReason(cleared: boolean, nightlordAddCount: number): string {
  if (nightlordAddCount >= 4) {
    return "再开理由：本局夜主增援偏多，下局少拿一条加压路线";
  }

  if (nightlordAddCount <= 0) {
    return cleared
      ? "再开理由：本局终战压力干净，下局可以贪高收益路线"
      : "再开理由：终战压力不是主因，优先改前两更路线";
  }

  return cleared
    ? "再开理由：本局压力适中，下局可以换阵型或高险路线追高分"
    : "再开理由：保留有效构筑，少拿一次夜主加压并优先读转阶段";
}

function formatFocus(labels: readonly string[]): string {
  const cleanLabels = labels.map((label) => label.trim()).filter((label) => label.length > 0);
  if (cleanLabels.length === 0) return "门派契合";
  return cleanLabels.slice(0, 2).join(" / ");
}

function countMatchedFocus(sectFocusLabels: readonly string[], routeRewardLabels: readonly string[]): number {
  const routeRewards = new Set(routeRewardLabels);
  return sectFocusLabels.filter((label) => routeRewards.has(label)).length;
}
