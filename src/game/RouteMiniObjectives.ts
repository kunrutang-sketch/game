import type { ItemId } from "../config/GameConfig";
import { EncounterRewardLabels, type EncounterNodeConfig, type EncounterRewardKind } from "./EncounterConfig";
import { RunBalance } from "./RunBalance";
import type { RouteOpportunityAmbushCount } from "./RoutePressureEvents";
import { formatOpportunityRewardEffect, type OpportunityRewardEffect } from "./WorldOpportunities";

export interface RouteMiniObjectiveSpec {
  id: "routeObjective";
  typeLabel: string;
  label: string;
  summaryLabel: string;
  detailLabel: string;
  costLabel: string;
  rewardEffect: OpportunityRewardEffect;
  ambushCount: RouteOpportunityAmbushCount;
  expiresInMs: number;
  color: number;
}

export interface RouteMiniObjectiveInput {
  node: Pick<EncounterNodeConfig, "id" | "risk" | "rewardKind">;
  encounterIndex: number;
  routeDepth: number;
  seed: number;
  hasUpgradeableRandomSkill: boolean;
}

const ObjectiveLabels: Record<EncounterRewardKind, string> = {
  attack: "破阵",
  defense: "守旗",
  qi: "封息口",
  mobility: "截信使",
  supply: "夺回补给车",
  rare: "精英悬赏",
};

export function createRouteMiniObjectiveSpec(input: RouteMiniObjectiveInput): RouteMiniObjectiveSpec {
  const ambushCount = getMiniObjectiveAmbushCount(input);
  const rewardEffect = getMiniObjectiveRewardEffect(input);
  const rewardLabel = EncounterRewardLabels[input.node.rewardKind];
  const expiresInMs = 58_000 - Math.min(10_000, Math.max(0, input.routeDepth - 1) * 2_500);

  return {
    id: "routeObjective",
    typeLabel: "路线目标",
    label: getObjectiveLabel(input),
    summaryLabel: "路线目标",
    detailLabel: `${rewardLabel}目标 / 精英小队 +${ambushCount} / ${formatOpportunityRewardEffect(rewardEffect)}`,
    costLabel: `代价: 精英小队 +${ambushCount} / ${Math.ceil(expiresInMs / 1000)}s`,
    rewardEffect,
    ambushCount,
    expiresInMs,
    color: input.node.risk >= 3 ? 0xf0a66a : 0xf3dfab,
  };
}

function getObjectiveLabel(input: RouteMiniObjectiveInput): string {
  if (input.node.id === "rainCanalTown") return "断运河桥";
  return ObjectiveLabels[input.node.rewardKind];
}

function getMiniObjectiveAmbushCount(input: RouteMiniObjectiveInput): RouteOpportunityAmbushCount {
  if (input.node.rewardKind === "supply") return input.routeDepth >= 3 ? 2 : 1;
  if (input.node.risk >= 3 || input.encounterIndex >= 3)
    return RunBalance.contentDensity.maxRouteOpportunityAmbushCount;
  return input.routeDepth >= 2 ? 2 : 1;
}

function getMiniObjectiveRewardEffect(input: RouteMiniObjectiveInput): OpportunityRewardEffect {
  if (input.hasUpgradeableRandomSkill && input.node.rewardKind === "rare") return { kind: "upgradeRandomSkill" };

  switch (input.node.rewardKind) {
    case "attack":
      return { kind: "item", itemId: chooseItem(input, "thunderPellet", "attackScroll"), count: 1 };
    case "defense":
      return { kind: "item", itemId: "shieldScroll", count: 1 };
    case "qi":
      return { kind: "restoreQiPercent", ratio: input.routeDepth >= 3 ? 0.3 : 0.22 };
    case "mobility":
      return { kind: "item", itemId: chooseItem(input, "smokeBomb", "speedScroll"), count: 1 };
    case "supply":
      return { kind: "healPercent", ratio: input.routeDepth >= 3 ? 0.24 : 0.18 };
    case "rare":
    default:
      return { kind: "item", itemId: chooseItem(input, "poisonDart", "thunderPellet"), count: 1 };
  }
}

function chooseItem(input: RouteMiniObjectiveInput, first: ItemId, second: ItemId): ItemId {
  return positiveModulo(input.seed + input.encounterIndex * 13 + input.routeDepth * 7, 2) === 0 ? first : second;
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
