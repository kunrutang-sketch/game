export interface RunBuildRecapInput {
  sectLabel: string;
  weaponLabel: string;
  routeLabels: readonly string[];
  routeIdentityLine?: string;
  routePlanLabel?: string;
  buildIdentityLine?: string;
  bestCombatHighlightLabel?: string;
  outcomeReasonLabel?: string;
  insightLabels: readonly string[];
  relicLabels: readonly string[];
  nightlordLabel?: string;
  calamityLabel?: string;
  mapMutationLabel?: string | null;
  highRiskGainLabels?: readonly string[];
  runEventRewardLabels?: readonly string[];
  highRiskSpoilsEchoLabels?: readonly string[];
  routeWagerSettlementLabels?: readonly string[];
}

export function createRunBuildRecap(input: RunBuildRecapInput): string {
  const lines = [
    `构筑回顾：${input.sectLabel} · ${input.weaponLabel}`,
    `路线：${formatLimitedList(input.routeLabels, "未入路线", 4)}`,
    `顿悟：${formatLimitedList(input.insightLabels, "未顿悟", 4)} · 信物：${formatLimitedList(input.relicLabels, "未装备", 3)}`,
  ];
  const nightLine = formatNightLine(input);
  if (nightLine) lines.splice(1, 0, `夜局：${nightLine}`);
  const identityLine = formatIdentityLine(input);
  if (identityLine) lines.splice(nightLine ? 3 : 2, 0, identityLine);
  const highRiskGains = formatLimitedList(input.highRiskGainLabels ?? [], "", 3);
  const eventRewards = formatLimitedList(input.runEventRewardLabels ?? [], "", 3);
  const highRiskEchoes = formatLimitedList(input.highRiskSpoilsEchoLabels ?? [], "", 3);
  const wagerSettlements = formatLimitedList(input.routeWagerSettlementLabels ?? [], "", 3);

  if (wagerSettlements.length > 0) lines.push(`赌约兑现：${wagerSettlements}`);
  if (highRiskGains.length > 0) lines.push(`高险收益：${highRiskGains}`);
  if (eventRewards.length > 0) lines.push(`额外战利：${eventRewards}`);

  if (highRiskEchoes.length > 0) lines.push(`\u9ad8\u9669\u56de\u54cd\uff1a${highRiskEchoes}`);

  return lines.join("\n");
}

function formatIdentityLine(input: RunBuildRecapInput): string {
  const routeIdentity = input.routeIdentityLine?.trim() ?? "";
  const buildIdentity = input.buildIdentityLine?.trim() ?? "";
  const highlight = input.bestCombatHighlightLabel?.trim() ?? "";
  const outcome = input.outcomeReasonLabel?.trim() ?? "";
  const routePlan = input.routePlanLabel?.trim() ?? "";
  const parts = [
    routeIdentity ? `路线 ${routeIdentity}` : "",
    buildIdentity ? `构筑 ${buildIdentity}` : "",
    highlight ? `高光 ${highlight}` : "",
    outcome ? `结果 ${outcome}` : "",
  ].filter((part) => part.length > 0);

  if (parts.length === 0 && routePlan.length === 0) return "";
  return `纵切：${[routePlan, ...parts].filter((part) => part.length > 0).join(" / ")}`;
}

function formatNightLine(input: RunBuildRecapInput): string {
  const parts = input.nightlordLabel ? [input.nightlordLabel] : [];
  if (input.calamityLabel && input.calamityLabel !== "无劫") parts.push(input.calamityLabel);
  if (input.mapMutationLabel) parts.push(input.mapMutationLabel);
  return parts.join(" / ");
}

function formatLimitedList(values: readonly string[], fallback: string, limit: number): string {
  const cleanValues = values.map((value) => value.trim()).filter((value) => value.length > 0);
  if (cleanValues.length === 0) return fallback;

  const shown = cleanValues.slice(0, limit);
  const hiddenCount = cleanValues.length - shown.length;
  const suffix = hiddenCount > 0 ? ` / 另${hiddenCount}项` : "";
  return shown.join(" / ") + suffix;
}
