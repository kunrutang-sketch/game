import type { EncounterNodeConfig, EncounterNodeId, EncounterRewardKind, EncounterRisk } from "./EncounterConfig";
import { EncounterNodes, EncounterRewardLabels, getEncounterCombatProfile } from "./EncounterConfig";
import { RunBalance } from "./RunBalance";
import { getSectInsightWeightTags, getSectRouteMatchPreview, type SectId } from "../progression/SectBuilds";

export interface RouteNightlordPreview {
  addedCount: number;
  capped: boolean;
  badgeLabel: string;
  detailLabel: string;
}

export interface RouteRiskRewardScoreBreakdown {
  rewardScore: number;
  sectScore: number;
  pressureScore: number;
  timeCostScore: number;
  nightlordPressureScore: number;
  totalScore: number;
}

export type RouteWagerCommitmentId =
  | "highRiskReward"
  | "rareInsightBias"
  | "nightlordSealRewrite"
  | "nightlordStable"
  | "rareEventReward"
  | "supplyRecovery"
  | "routeGrowth";

export interface RouteWagerCommitmentPreview {
  id: RouteWagerCommitmentId;
  label: string;
  pendingLabel: string;
  fulfilledLabel: string;
}

export interface RouteWagerPreview {
  active: boolean;
  badgeLabel: string;
  stakeLabel: string;
  consequenceLabel: string;
  winLabel: string;
  promiseLabel: string;
  settlementLabel: string;
  commitments: readonly RouteWagerCommitmentPreview[];
}

export interface RouteRiskRewardPreview {
  sectMatched: boolean;
  badgeLabel: string;
  summaryLabel: string;
  detailLabel: string;
  variantLabel: string;
  variantDetailLabel: string;
  scoreBreakdownLabel: string;
  timeCostLabel: string;
  pressureLabel: string;
  rewardValueLabel: string;
  formationLabel: string;
  recommendationLabel: string;
  wager: RouteWagerPreview;
  scoreBreakdown: RouteRiskRewardScoreBreakdown;
  nightlord: RouteNightlordPreview;
}

const rewardBaseScores: Record<EncounterRewardKind, number> = {
  attack: 4,
  defense: 3,
  qi: 4,
  mobility: 4,
  supply: 2,
  rare: 5,
};

export function getRouteRiskRewardPreview(
  node: EncounterNodeConfig,
  sectId: SectId,
  encounterIndex: number,
  selectedNodeIds: readonly EncounterNodeId[] = [],
  seed = 0,
): RouteRiskRewardPreview {
  const routeMatch = getSectRouteMatchPreview(sectId, node.rewardKind);
  const nightlord = getRouteNightlordPreview(node, selectedNodeIds);
  const combatProfile = getEncounterCombatProfile(node.id, encounterIndex, seed);
  const scoreBreakdown = getRouteRiskRewardScoreBreakdown(node, sectId, encounterIndex, nightlord);
  const recommendationLabel = getRouteRecommendationLabel(node.risk, node.rewardKind, scoreBreakdown, nightlord);
  const timeCostLabel = getTimeCostLabel(scoreBreakdown.timeCostScore);
  const pressureLabel = getPressureLabel(scoreBreakdown.pressureScore);
  const rewardValueLabel = getRewardValueLabel(scoreBreakdown.rewardScore);
  const wager = getRouteWagerPreview(node, combatProfile.formationLabel, pressureLabel, nightlord);
  const variantDetail =
    combatProfile.variantId === "standard" ? "" : `${combatProfile.variantLabel} · ${combatProfile.variantDetailLabel}`;

  return {
    sectMatched: routeMatch.sectMatched,
    badgeLabel: `${wager.active ? wager.badgeLabel : routeMatch.sectMatched ? "顺势路线" : recommendationLabel}${
      combatProfile.variantId === "standard" ? "" : ` · ${combatProfile.variantLabel}`
    }`,
    summaryLabel: `${recommendationLabel} · ${timeCostLabel} · ${pressureLabel}${
      combatProfile.variantId === "standard" ? "" : ` · ${combatProfile.variantLabel}`
    }`,
    detailLabel: `${routeMatch.detailLabel} · ${combatProfile.formationLabel}${
      variantDetail ? ` · ${variantDetail}` : ""
    } · ${nightlord.detailLabel} · ${wager.settlementLabel}`,
    variantLabel: combatProfile.variantLabel,
    variantDetailLabel: combatProfile.variantDetailLabel,
    scoreBreakdownLabel: `评分 ${scoreBreakdown.totalScore}: 奖${scoreBreakdown.rewardScore}+派${scoreBreakdown.sectScore}-压${scoreBreakdown.pressureScore}-夜${scoreBreakdown.nightlordPressureScore}`,
    timeCostLabel,
    pressureLabel,
    rewardValueLabel,
    formationLabel: combatProfile.formationLabel,
    recommendationLabel,
    wager,
    scoreBreakdown,
    nightlord,
  };
}

export function getRouteNightlordPreview(
  node: Pick<EncounterNodeConfig, "nightlordAddSpawns">,
  selectedNodeIds: readonly EncounterNodeId[] = [],
): RouteNightlordPreview {
  const usedSlots = selectedNodeIds.flatMap((id) => EncounterNodes[id].nightlordAddSpawns).length;
  const remainingSlots = Math.max(0, RunBalance.nightlord.routeAddSpawnLimit - usedSlots);
  const addSpawnCount = node.nightlordAddSpawns.length;
  const addedCount = Math.min(addSpawnCount, remainingSlots);
  const capped = addSpawnCount > addedCount;

  if (addSpawnCount === 0) {
    return {
      addedCount: 0,
      capped: false,
      badgeLabel: "夜主稳定",
      detailLabel: "终战不增援",
    };
  }

  if (addedCount === 0) {
    return {
      addedCount: 0,
      capped: true,
      badgeLabel: "增援已满",
      detailLabel: "终战增援已达上限",
    };
  }

  return {
    addedCount,
    capped,
    badgeLabel: addedCount >= 2 ? "夜主加压" : "夜主微压",
    detailLabel: capped ? `终战增援 +${addedCount}，其余被压制` : `终战增援 +${addedCount}`,
  };
}

function getRouteRiskRewardScoreBreakdown(
  node: EncounterNodeConfig,
  sectId: SectId,
  encounterIndex: number,
  nightlord: RouteNightlordPreview,
): RouteRiskRewardScoreBreakdown {
  const rewardScore = rewardBaseScores[node.rewardKind];
  const sectScore = getSectRouteRewardScore(sectId, node.rewardKind);
  const pressureScore = getRoutePressureScore(node, encounterIndex);
  const timeCostScore = getRouteTimeCostScore(node, encounterIndex);
  const nightlordPressureScore = nightlord.addedCount + (nightlord.capped ? 1 : 0);
  const totalScore = rewardScore + sectScore - pressureScore - nightlordPressureScore - Math.max(0, timeCostScore - 3);

  return {
    rewardScore,
    sectScore,
    pressureScore,
    timeCostScore,
    nightlordPressureScore,
    totalScore,
  };
}

function getSectRouteRewardScore(sectId: SectId, rewardKind: EncounterRewardKind): number {
  const tags = getSectInsightWeightTags(sectId);
  const index = tags.indexOf(rewardKind);
  if (index < 0) return 0;
  return tags.length - index;
}

function getRoutePressureScore(node: EncounterNodeConfig, encounterIndex: number): number {
  const profile = getEncounterCombatProfile(node.id, encounterIndex);
  const densityBonus = profile.spawnCount >= 5 ? 2 : profile.spawnCount >= 4 ? 1 : 0;
  const eliteBonus = profile.eliteCount >= 3 ? 2 : profile.eliteCount >= 2 ? 1 : 0;
  const supplyRelief = profile.supplySoftened ? -1 : 0;
  return clampScore(node.risk + densityBonus + eliteBonus + profile.addedEliteCount + supplyRelief);
}

function getRouteTimeCostScore(node: EncounterNodeConfig, encounterIndex: number): number {
  const profile = getEncounterCombatProfile(node.id, encounterIndex);
  const densityCost = Math.ceil(profile.spawnCount / 2) - 1;
  return clampScore(node.risk + densityCost - (profile.supplySoftened ? 1 : 0));
}

function getRouteRecommendationLabel(
  risk: EncounterRisk,
  rewardKind: EncounterRewardKind,
  scoreBreakdown: RouteRiskRewardScoreBreakdown,
  nightlord: RouteNightlordPreview,
): string {
  if (rewardKind === "supply" && risk <= 1) return "稳血过渡";
  if (scoreBreakdown.sectScore >= 2 && scoreBreakdown.pressureScore <= 4) return "顺势强化";
  if (rewardKind === "rare" || (scoreBreakdown.rewardScore >= 5 && risk >= 3)) return "高险高报";
  if (nightlord.addedCount >= 2) return "终战加压";
  return "补齐短板";
}

function getRouteWagerPreview(
  node: EncounterNodeConfig,
  formationLabel: string,
  pressureLabel: string,
  nightlord: RouteNightlordPreview,
): RouteWagerPreview {
  if (node.risk >= 3) {
    const nightlordCommitment =
      nightlord.addedCount > 0
        ? createWagerCommitment("nightlordSealRewrite", "夜主封印改写", "待记录", "已记录")
        : createWagerCommitment("nightlordStable", "夜主压力不增", "待记录", "已记录");
    const winLabel = `赌赢：高险收益 / 稀有顿悟偏置 / ${nightlordCommitment.label}`;

    return {
      active: true,
      badgeLabel: "赌约已立",
      stakeLabel: `赌注：${formationLabel} / ${pressureLabel}`,
      consequenceLabel: `代价：${nightlord.addedCount > 0 ? "终战夜封加压" : "高压阵容消耗"}，奖励越狠夜主回响越强`,
      winLabel,
      promiseLabel: winLabel,
      settlementLabel: "结算：高险收益",
      commitments: [
        createWagerCommitment("highRiskReward", "高险收益", "待兑现", "已兑现"),
        createWagerCommitment("rareInsightBias", "稀有顿悟偏置", "待触发", "已触发"),
        nightlordCommitment,
      ],
    };
  }

  if (node.rewardKind === "rare") {
    return {
      active: true,
      badgeLabel: "奇遇赌局",
      stakeLabel: `赌注：${formationLabel} / ${pressureLabel}`,
      consequenceLabel: "代价：奇门混阵更难读招，终战回响偏不可控",
      winLabel: "赌赢：奇遇奖励 / 稀有顿悟候选",
      promiseLabel: "赌赢：奇遇奖励 / 稀有顿悟候选",
      settlementLabel: "结算：奇遇收益",
      commitments: [
        createWagerCommitment("rareEventReward", "奇遇奖励", "待兑现", "已兑现"),
        createWagerCommitment("rareInsightBias", "稀有顿悟候选", "待触发", "已触发"),
      ],
    };
  }

  if (node.rewardKind === "supply") {
    return {
      active: false,
      badgeLabel: "稳线保底",
      stakeLabel: `压力：${formationLabel} / ${pressureLabel}`,
      consequenceLabel: "代价：成长较慢，换取补给和回血容错",
      winLabel: "稳拿：补给 / 更多休整回血",
      promiseLabel: "稳拿：补给 / 更多休整回血",
      settlementLabel: "结算：补给收益",
      commitments: [createWagerCommitment("supplyRecovery", "补给收益", "待结算", "已结算")],
    };
  }

  const rewardLabel = EncounterRewardLabels[node.rewardKind];
  return {
    active: false,
    badgeLabel: "成长路线",
    stakeLabel: `压力：${formationLabel} / ${pressureLabel}`,
    consequenceLabel: "代价：收益稳定，终战压力小幅可控",
    winLabel: `目标：${rewardLabel}成长 / 构筑补强`,
    promiseLabel: `目标：${rewardLabel}成长 / 构筑补强`,
    settlementLabel: `结算：${rewardLabel}收益`,
    commitments: [createWagerCommitment("routeGrowth", `${rewardLabel}成长`, "待结算", "已结算")],
  };
}

function createWagerCommitment(
  id: RouteWagerCommitmentId,
  label: string,
  pendingStatus: string,
  fulfilledStatus: string,
): RouteWagerCommitmentPreview {
  return {
    id,
    label,
    pendingLabel: `${label}：${pendingStatus}`,
    fulfilledLabel: `${label}：${fulfilledStatus}`,
  };
}

function getTimeCostLabel(score: number): string {
  if (score <= 2) return "快线";
  if (score >= 5) return "耗时";
  return "常规";
}

function getPressureLabel(score: number): string {
  if (score <= 2) return "轻压";
  if (score >= 5) return "恶战";
  return "稳战";
}

function getRewardValueLabel(score: number): string {
  if (score >= 5) return "高收益";
  if (score <= 2) return "保底";
  return "稳收益";
}

function clampScore(score: number): number {
  return Math.max(1, Math.min(5, Math.round(score)));
}
