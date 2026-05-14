import type { EncounterNodeConfig, EncounterRewardKind } from "./EncounterConfig";
import { EncounterRewardLabels } from "./EncounterConfig";
import { RunBalance } from "./RunBalance";
import { formatOpportunityRewardEffect, type OpportunityRewardEffect } from "./WorldOpportunities";

export type RouteOpportunityAmbushCount = 0 | 1 | 2 | 3;

export interface RoutePressureOpportunitySpec {
  id: string;
  typeLabel: string;
  label: string;
  summaryLabel: string;
  detailLabel: string;
  costLabel: string;
  rewardEffect: OpportunityRewardEffect;
  ambushCount: RouteOpportunityAmbushCount;
  expiresInMs: number;
  priority: number;
  color: number;
}

export interface RoutePressurePlan {
  badgeLabel: string;
  summaryLabel: string;
  detailLabel: string;
  opportunityCount: number;
  specs: readonly RoutePressureOpportunitySpec[];
}

export interface RoutePressureInput {
  node: Pick<EncounterNodeConfig, "id" | "risk" | "rewardKind">;
  encounterIndex: number;
  routeDepth: number;
  seed: number;
  healthRatio: number;
  hasUpgradeableRandomSkill: boolean;
  hasTideEdgeOpportunity: boolean;
  hasMapMutation: boolean;
}

export function createRoutePressurePlan(input: RoutePressureInput): RoutePressurePlan {
  const primary = createPrimaryPressureOpportunity(input);
  const specs: RoutePressureOpportunitySpec[] = [primary];

  if (shouldCreateSecondaryPressureOpportunity(input)) {
    specs.push(createSecondaryPressureOpportunity(input, primary));
  }
  if (shouldCreateForkPressureOpportunity(input)) {
    specs.push(createForkPressureOpportunity(input, primary));
  }

  const badgeLabel = getRoutePressureBadgeLabel(input, specs.length);
  const summaryLabel = formatRoutePressureSummaryLabel(badgeLabel, specs);
  const detailLabel = [
    ...specs.map((spec) => `${spec.typeLabel}: ${spec.detailLabel} / ${spec.costLabel}`),
    specs.length > 1 ? `选择压力: ${formatPressureForkCost(specs)}` : "",
  ]
    .filter((label) => label.length > 0)
    .join(" | ");

  return {
    badgeLabel,
    summaryLabel,
    detailLabel,
    opportunityCount: specs.length,
    specs,
  };
}

function createPrimaryPressureOpportunity(input: RoutePressureInput): RoutePressureOpportunitySpec {
  if (isLowHealthRoute(input)) {
    const rewardEffect = getStabilizeRewardEffect(input);
    return {
      id: "stabilize",
      typeLabel: "保命补给",
      label: "急救补给",
      summaryLabel: "保命机会",
      detailLabel: formatOpportunityRewardEffect(rewardEffect),
      costLabel: "代价: 无伏击 / 48s",
      rewardEffect,
      ambushCount: 0,
      expiresInMs: 48_000,
      priority: 72,
      color: 0xa8d28d,
    };
  }

  if (isRainCanalRoute(input)) {
    const rewardEffect = getRainCanalRewardEffect(input);
    const ambushCount = input.encounterIndex >= 2 || input.routeDepth >= 3 ? 2 : 1;
    const expiresInMs = 46_000 - Math.min(5_000, input.routeDepth * 650);
    return {
      id: "canalShortcut",
      typeLabel: "运河捷径",
      label: "湿石捷径",
      summaryLabel: "身法机会",
      detailLabel: formatOpportunityRewardEffect(rewardEffect),
      costLabel: `代价: 窄桥伏击 +${ambushCount} / ${Math.ceil(expiresInMs / 1000)}s`,
      rewardEffect,
      ambushCount: clampAmbushCount(ambushCount),
      expiresInMs,
      priority: 86,
      color: 0x5aa897,
    };
  }

  if (isHighPressureRoute(input)) {
    const rewardEffect = getHighPressureRewardEffect(input);
    const ambushCount = getHighPressureAmbushCount(input);
    return {
      id: "pressure",
      typeLabel: input.hasTideEdgeOpportunity ? "雾沿贪取" : "高危绕行",
      label: input.hasMapMutation ? "异变回声" : input.hasTideEdgeOpportunity ? "雾沿秘藏" : "险路绕行",
      summaryLabel: "高压机会",
      detailLabel: formatOpportunityRewardEffect(rewardEffect),
      costLabel: `代价: 伏击 +${ambushCount} / 44s`,
      rewardEffect,
      ambushCount,
      expiresInMs: 44_000,
      priority: 90,
      color: input.hasMapMutation ? 0x8a6d2e : 0xb94a3d,
    };
  }

  const rewardEffect = getStandardRouteRewardEffect(input);
  const expiresInMs = 54_000 - Math.min(6_000, input.routeDepth * 800);
  const ambushCount = getStandardRouteAmbushCount(input);
  return {
    id: "standard",
    typeLabel: "限时支线",
    label: `${EncounterRewardLabels[input.node.rewardKind]}支线`,
    summaryLabel: "限时机会",
    detailLabel: formatOpportunityRewardEffect(rewardEffect),
    costLabel: `代价: 伏击 +${ambushCount} / ${Math.ceil(expiresInMs / 1000)}s`,
    rewardEffect,
    ambushCount,
    expiresInMs,
    priority: 76,
    color: getRewardKindColor(input.node.rewardKind),
  };
}

function createSecondaryPressureOpportunity(
  input: RoutePressureInput,
  primary: RoutePressureOpportunitySpec,
): RoutePressureOpportunitySpec {
  const rewardEffect = getSecondaryPressureRewardEffect(input, primary.rewardEffect);
  const label = input.hasMapMutation
    ? "异变追击"
    : input.hasTideEdgeOpportunity
      ? "雾沿追击"
      : input.node.risk >= 3
        ? "险路追击"
        : "构筑回响";
  const expiresInMs = 42_000 - Math.min(5_000, input.routeDepth * 500);
  const ambushCount = getSecondaryAmbushCount(input);

  return {
    id: "surge",
    typeLabel: "时间压力",
    label,
    summaryLabel: "加压机会",
    detailLabel: formatOpportunityRewardEffect(rewardEffect),
    costLabel: `代价: 伏击 +${ambushCount} / ${Math.ceil(expiresInMs / 1000)}s`,
    rewardEffect,
    ambushCount,
    expiresInMs,
    priority: 88,
    color: input.hasMapMutation ? 0xd8a4d6 : 0x7fc7d9,
  };
}

function createForkPressureOpportunity(
  input: RoutePressureInput,
  primary: RoutePressureOpportunitySpec,
): RoutePressureOpportunitySpec {
  const rewardEffect = getForkPressureRewardEffect(input, primary.rewardEffect);
  const label = input.hasMapMutation
    ? "异变分岔"
    : input.hasTideEdgeOpportunity
      ? "雾沿分岔"
      : input.node.risk >= 3
        ? "夜路标记"
        : "回响残页";
  const expiresInMs = Math.max(28_000, 38_000 - input.routeDepth * 900);
  const ambushCount = getForkAmbushCount(input);

  return {
    id: "fork",
    typeLabel: "争夺奖励",
    label,
    summaryLabel: "分岔机会",
    detailLabel: formatOpportunityRewardEffect(rewardEffect),
    costLabel: `代价: 二选一 / 伏击 +${ambushCount} / ${Math.ceil(expiresInMs / 1000)}s`,
    rewardEffect,
    ambushCount,
    expiresInMs,
    priority: 86,
    color: input.hasMapMutation ? 0xd8a4d6 : 0xf0a66a,
  };
}

function getRoutePressureBadgeLabel(input: RoutePressureInput, opportunityCount: number): string {
  if (isLowHealthRoute(input)) return "保命机会";
  if (isHighPressureRoute(input)) return opportunityCount > 1 ? "高压路线" : "限时机会";
  return "限时机会";
}

function isLowHealthRoute(input: RoutePressureInput): boolean {
  return input.healthRatio <= 0.42;
}

function isHighPressureRoute(input: RoutePressureInput): boolean {
  return input.node.risk >= 3 || input.hasTideEdgeOpportunity || input.hasMapMutation;
}

function isRainCanalRoute(input: RoutePressureInput): boolean {
  return input.node.id === "rainCanalTown";
}

function formatRoutePressureSummaryLabel(badgeLabel: string, specs: readonly RoutePressureOpportunitySpec[]): string {
  if (specs.length === 0) return badgeLabel;

  const opportunityLabels = specs.map((spec) => spec.typeLabel).join(" / ");
  if (specs.length === 1) {
    return `${badgeLabel}: ${opportunityLabels}`;
  }

  const forkLabel = specs.length >= 3 ? "限选分岔" : "限时窗口";
  return `${badgeLabel}: ${specs.length} ${forkLabel} | ${opportunityLabels}`;
}

function shouldCreateSecondaryPressureOpportunity(input: RoutePressureInput): boolean {
  return (
    !isLowHealthRoute(input) &&
    (isRainCanalRoute(input) ||
      input.node.risk >= 3 ||
      input.hasTideEdgeOpportunity ||
      input.hasMapMutation ||
      input.routeDepth >= 2)
  );
}

function shouldCreateForkPressureOpportunity(input: RoutePressureInput): boolean {
  return (
    !isLowHealthRoute(input) &&
    (input.routeDepth >= 4 ||
      (input.routeDepth >= 3 && (input.node.risk >= 3 || (input.hasTideEdgeOpportunity && input.hasMapMutation))))
  );
}

function getHighPressureAmbushCount(input: RoutePressureInput): RouteOpportunityAmbushCount {
  if (input.node.risk >= 3) return clampAmbushCount(input.routeDepth >= 3 || input.encounterIndex >= 2 ? 3 : 2);
  return clampAmbushCount(input.encounterIndex >= 2 || input.routeDepth >= 3 ? 2 : 1);
}

function getStandardRouteAmbushCount(input: RoutePressureInput): RouteOpportunityAmbushCount {
  if (input.node.risk >= 2) return clampAmbushCount(input.encounterIndex >= 2 || input.routeDepth >= 3 ? 2 : 1);
  return clampAmbushCount(input.routeDepth >= 4 ? 1 : 0);
}

function getSecondaryAmbushCount(input: RoutePressureInput): RouteOpportunityAmbushCount {
  if (input.node.risk >= 3) return clampAmbushCount(input.routeDepth >= 2 ? 3 : 2);
  return clampAmbushCount(input.encounterIndex >= 2 || input.routeDepth >= 3 ? 2 : 1);
}

function getForkAmbushCount(input: RoutePressureInput): RouteOpportunityAmbushCount {
  return clampAmbushCount(input.node.risk >= 3 ? 3 : 2);
}

function clampAmbushCount(value: number): RouteOpportunityAmbushCount {
  return Math.max(
    0,
    Math.min(RunBalance.contentDensity.maxRouteOpportunityAmbushCount, Math.round(value)),
  ) as RouteOpportunityAmbushCount;
}

function getStabilizeRewardEffect(input: RoutePressureInput): OpportunityRewardEffect {
  switch (input.node.rewardKind) {
    case "defense":
      return { kind: "healPercent", ratio: 0.32 };
    case "qi":
      return { kind: "restoreQiPercent", ratio: 0.36 };
    case "mobility":
      return { kind: "item", itemId: "smokeBomb", count: 1 };
    case "rare":
      return { kind: "item", itemId: "healthPotion", count: 1 };
    case "supply":
      return { kind: "healPercent", ratio: 0.36 };
    case "attack":
    default:
      return { kind: "item", itemId: "healthPotion", count: 1 };
  }
}

function getHighPressureRewardEffect(input: RoutePressureInput): OpportunityRewardEffect {
  if (input.hasUpgradeableRandomSkill && input.node.rewardKind !== "supply") {
    return { kind: "upgradeRandomSkill" };
  }

  switch (input.node.rewardKind) {
    case "attack":
      return { kind: "item", itemId: "attackScroll", count: 1 };
    case "defense":
      return { kind: "item", itemId: "shieldScroll", count: 1 };
    case "qi":
      return { kind: "item", itemId: "qiPotion", count: 1 };
    case "mobility":
      return { kind: "item", itemId: "speedScroll", count: 1 };
    case "rare":
      return { kind: "item", itemId: "thunderPellet", count: 1 };
    case "supply":
    default:
      return { kind: "healPercent", ratio: 0.24 };
  }
}

function getStandardRouteRewardEffect(input: RoutePressureInput): OpportunityRewardEffect {
  const roll = getPressureRoll(input);
  switch (input.node.rewardKind) {
    case "attack":
      return { kind: "item", itemId: roll % 3 === 0 ? "thunderPellet" : "attackScroll", count: 1 };
    case "defense":
      return { kind: "item", itemId: roll % 2 === 0 ? "shieldScroll" : "caltrops", count: 1 };
    case "qi":
      return roll % 2 === 0
        ? { kind: "restoreQiPercent", ratio: 0.34 }
        : { kind: "item", itemId: "qiPotion", count: 1 };
    case "mobility":
      return { kind: "item", itemId: roll % 2 === 0 ? "speedScroll" : "smokeBomb", count: 1 };
    case "supply":
      return { kind: "healPercent", ratio: 0.28 };
    case "rare":
    default:
      return input.hasUpgradeableRandomSkill
        ? { kind: "upgradeRandomSkill" }
        : { kind: "item", itemId: "caltrops", count: 1 };
  }
}

function getRainCanalRewardEffect(input: RoutePressureInput): OpportunityRewardEffect {
  if (input.hasUpgradeableRandomSkill && input.routeDepth >= 3) return { kind: "upgradeRandomSkill" };
  return input.routeDepth >= 2
    ? { kind: "item", itemId: "smokeBomb", count: 1 }
    : { kind: "item", itemId: "speedScroll", count: 1 };
}

function getPressureRoll(input: RoutePressureInput): number {
  return positiveModulo(input.seed + input.encounterIndex * 19 + input.routeDepth * 37 + input.node.id.length * 11, 97);
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function getSecondaryPressureRewardEffect(
  input: RoutePressureInput,
  primaryEffect: OpportunityRewardEffect,
): OpportunityRewardEffect {
  if (input.hasMapMutation) {
    return input.node.rewardKind === "rare"
      ? { kind: "upgradeRandomSkill" }
      : { kind: "item", itemId: "caltrops", count: 1 };
  }

  if (input.hasTideEdgeOpportunity) {
    return input.node.rewardKind === "mobility"
      ? { kind: "item", itemId: "smokeBomb", count: 1 }
      : { kind: "item", itemId: "thunderPellet", count: 1 };
  }

  if (input.node.risk >= 3) {
    return primaryEffect.kind === "upgradeRandomSkill"
      ? { kind: "item", itemId: "thunderPellet", count: 1 }
      : { kind: "upgradeRandomSkill" };
  }

  return { kind: "item", itemId: "poisonDart", count: 1 };
}

function getForkPressureRewardEffect(
  input: RoutePressureInput,
  primaryEffect: OpportunityRewardEffect,
): OpportunityRewardEffect {
  if (input.hasUpgradeableRandomSkill && primaryEffect.kind !== "upgradeRandomSkill") {
    return { kind: "upgradeRandomSkill" };
  }

  switch (input.node.rewardKind) {
    case "attack":
      return { kind: "item", itemId: "thunderPellet", count: 1 };
    case "defense":
      return { kind: "item", itemId: "shieldScroll", count: 1 };
    case "qi":
      return { kind: "restoreQiPercent", ratio: 0.3 };
    case "mobility":
      return { kind: "item", itemId: "smokeBomb", count: 1 };
    case "rare":
      return { kind: "upgradeRandomSkill" };
    case "supply":
    default:
      return { kind: "item", itemId: "healthPotion", count: 1 };
  }
}

function formatPressureForkCost(specs: readonly RoutePressureOpportunitySpec[]): string {
  const labels = specs.map((spec) => spec.typeLabel).slice(0, 3);
  return labels.length > 1 ? `计时关闭前只能追一项：${labels.join(" / ")}` : "领取机会会承受额外伏击代价";
}

function getRewardKindColor(rewardKind: EncounterRewardKind): number {
  switch (rewardKind) {
    case "attack":
      return 0xf0a66a;
    case "defense":
      return 0xa8d28d;
    case "qi":
      return 0x8fc7d8;
    case "mobility":
      return 0xd8bd83;
    case "supply":
      return 0xb9c9a6;
    case "rare":
    default:
      return 0xd8a4d6;
  }
}
