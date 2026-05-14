import { getSkillStatRewardOption, type SkillStatRewardId } from "../combat/SkillLoadout";
import { ItemConfigs, type ItemId } from "../config/GameConfig";
import { getRunTreasureLabel, type RunTreasureId } from "../progression/RunTreasures";
import {
  EncounterNodeList,
  EncounterNodes,
  type EncounterNodeConfig,
  type EncounterNodeId,
  type EnemySpawn,
} from "./EncounterConfig";
import { getDistanceFromSafeZoneEdge, type SafeZoneSnapshot } from "./SafeZone";

export type OpportunityRewardEffect =
  | { kind: "healPercent"; ratio: number }
  | { kind: "restoreQiPercent"; ratio: number }
  | { kind: "item"; itemId: ItemId; count: number }
  | { kind: "stat"; statId: SkillStatRewardId }
  | { kind: "treasure"; treasureId: RunTreasureId }
  | { kind: "upgradeRandomSkill" };

export type PoiEventTypeId =
  | "shrineBargain"
  | "woundedScout"
  | "trappedCaravan"
  | "cursedCache"
  | "duelMarker"
  | "ambushCamp"
  | "canalShortcut";

export interface PoiEventTypeConfig {
  id: PoiEventTypeId;
  label: string;
  routeBadgeLabel: string;
  costLabel: string;
  worldHintLabel: string;
  propArtPath: string;
  ambushCount: 0 | 1 | 2 | 3;
  color: number;
}

export interface PoiServiceConfig {
  nodeId: EncounterNodeId;
  eventTypeId: PoiEventTypeId;
  eventTypeLabel: string;
  label: string;
  summaryLabel: string;
  routeBadgeLabel: string;
  costLabel: string;
  worldHintLabel: string;
  propArtPath: string;
  ambushCount: 0 | 1 | 2 | 3;
  color: number;
  effect: OpportunityRewardEffect;
}

export type MapMutationId = "swordTombRises" | "dragonVeinSurge" | "imperialLockdown";

export interface MapMutationConfig {
  id: MapMutationId;
  label: string;
  description: string;
  routeBadgeLabel: string;
  targetNodeIds: readonly EncounterNodeId[];
  rewardEffect: OpportunityRewardEffect;
  extraSpawns: readonly EnemySpawn[];
}

export interface ActiveMapMutation {
  config: MapMutationConfig;
  targetNodeId: EncounterNodeId;
}

export interface TideEdgeOpportunity {
  active: boolean;
  riskLevel: 2 | 3;
  edgeDistance: number;
  label: string;
  routeBadgeLabel: string;
  detailLabel: string;
}

interface PoiServiceNodeConfig {
  nodeId: EncounterNodeId;
  label: string;
  summaryLabel: string;
  effect: OpportunityRewardEffect;
}

export const PoiEventTypeConfigs: Record<PoiEventTypeId, PoiEventTypeConfig> = {
  shrineBargain: {
    id: "shrineBargain",
    label: "荒祠交易",
    routeBadgeLabel: "荒祠",
    costLabel: "代价: 祭拜耗时",
    worldHintLabel: "破败路边小祠",
    propArtPath: "public/assets/inbox/image2/poi-shrine-bargain.webp",
    ambushCount: 0,
    color: 0xd8bd83,
  },
  woundedScout: {
    id: "woundedScout",
    label: "负伤斥候",
    routeBadgeLabel: "斥候",
    costLabel: "代价: 护送风险",
    worldHintLabel: "信使挎包与信号灯",
    propArtPath: "public/assets/inbox/image2/poi-wounded-scout.webp",
    ambushCount: 1,
    color: 0xa8d28d,
  },
  trappedCaravan: {
    id: "trappedCaravan",
    label: "困厄车队",
    routeBadgeLabel: "车队",
    costLabel: "代价: 伏击 +1",
    worldHintLabel: "留有穿行缺口的破车",
    propArtPath: "public/assets/inbox/image2/poi-trapped-caravan.webp",
    ambushCount: 1,
    color: 0xb9c9a6,
  },
  cursedCache: {
    id: "cursedCache",
    label: "咒封宝箱",
    routeBadgeLabel: "咒箱",
    costLabel: "代价: 咒箱伏击 +2",
    worldHintLabel: "贴满残符的裂石箱",
    propArtPath: "public/assets/inbox/image2/poi-cursed-cache.webp",
    ambushCount: 2,
    color: 0xd8a4d6,
  },
  duelMarker: {
    id: "duelMarker",
    label: "决斗标记",
    routeBadgeLabel: "决斗",
    costLabel: "代价: 精英决斗",
    worldHintLabel: "空旷练武圈与插地剑桩",
    propArtPath: "public/assets/inbox/image2/poi-duel-marker.webp",
    ambushCount: 2,
    color: 0xf0a66a,
  },
  ambushCamp: {
    id: "ambushCamp",
    label: "伏击营地",
    routeBadgeLabel: "营地",
    costLabel: "代价: 伏击 +2",
    worldHintLabel: "低矮帐篷与清晰进场线",
    propArtPath: "public/assets/inbox/image2/poi-ambush-camp.webp",
    ambushCount: 2,
    color: 0xb94a3d,
  },
  canalShortcut: {
    id: "canalShortcut",
    label: "运河捷径",
    routeBadgeLabel: "运河",
    costLabel: "代价: 窄桥伏击 +1",
    worldHintLabel: "市棚与木板桥捷径",
    propArtPath: "public/assets/inbox/image2/poi-rain-canal-shortcut.webp",
    ambushCount: 1,
    color: 0x5aa897,
  },
};

export const PoiEventTypeList: readonly PoiEventTypeConfig[] = Object.values(PoiEventTypeConfigs);

const PoiEventTypesByNode: Record<EncounterNodeId, PoiEventTypeId> = {
  mountainStronghold: "ambushCamp",
  oldTemple: "shrineBargain",
  medicineShop: "woundedScout",
  oreCave: "cursedCache",
  ferryCrossing: "trappedCaravan",
  rainCanalTown: "canalShortcut",
  graveField: "duelMarker",
  nightMarket: "shrineBargain",
  hundredTrades: "woundedScout",
};

const PoiServiceNodes: Record<EncounterNodeId, PoiServiceNodeConfig> = {
  mountainStronghold: {
    nodeId: "mountainStronghold",
    label: "伏击营地暗藏",
    summaryLabel: "清掉营地，获得一枚雷火丸。",
    effect: { kind: "item", itemId: "thunderPellet", count: 1 },
  },
  oldTemple: {
    nodeId: "oldTemple",
    label: "荒祠调息",
    summaryLabel: "在荒祠献祭，恢复内力。",
    effect: { kind: "restoreQiPercent", ratio: 0.36 },
  },
  medicineShop: {
    nodeId: "medicineShop",
    label: "负伤斥候挎包",
    summaryLabel: "救下斥候，取回一份金创药。",
    effect: { kind: "item", itemId: "healthPotion", count: 1 },
  },
  oreCave: {
    nodeId: "oreCave",
    label: "咒封矿箱",
    summaryLabel: "破开矿箱，随机升级一本秘籍。",
    effect: { kind: "upgradeRandomSkill" },
  },
  ferryCrossing: {
    nodeId: "ferryCrossing",
    label: "困厄车队缺口",
    summaryLabel: "穿过车队残骸，获得一枚烟遁弹。",
    effect: { kind: "item", itemId: "smokeBomb", count: 1 },
  },
  rainCanalTown: {
    nodeId: "rainCanalTown",
    label: "运河市棚捷径",
    summaryLabel: "穿过市棚捷径，获得一枚烟遁弹。",
    effect: { kind: "item", itemId: "smokeBomb", count: 1 },
  },
  graveField: {
    nodeId: "graveField",
    label: "决斗标记誓约",
    summaryLabel: "赢下标记决斗，永久提升攻势。",
    effect: { kind: "stat", statId: "damage" },
  },
  nightMarket: {
    nodeId: "nightMarket",
    label: "夜祠交换",
    summaryLabel: "在夜祠交易，换取鬼市奇宝。",
    effect: { kind: "treasure", treasureId: "ghostMarketCoin" },
  },
  hundredTrades: {
    nodeId: "hundredTrades",
    label: "斥候情报",
    summaryLabel: "回收路线情报，提高内力上限。",
    effect: { kind: "stat", statId: "maxQi" },
  },
};

export const MapMutationConfigs: Record<MapMutationId, MapMutationConfig> = {
  swordTombRises: {
    id: "swordTombRises",
    label: "剑冢现世",
    description: "夜潮撕开古剑冢，高险路线会给秘籍质变。",
    routeBadgeLabel: "剑冢",
    targetNodeIds: ["oreCave", "graveField"],
    rewardEffect: { kind: "treasure", treasureId: "thunderSwordHeart" },
    extraSpawns: [
      ["tombTraitor", -210, 190],
      ["wuxingAcolyte", 210, 190],
    ],
  },
  dragonVeinSurge: {
    id: "dragonVeinSurge",
    label: "龙脉翻涌",
    description: "地脉短暂外露，内功路线收益提高但会引来术士。",
    routeBadgeLabel: "龙脉",
    targetNodeIds: ["oldTemple", "medicineShop"],
    rewardEffect: { kind: "restoreQiPercent", ratio: 0.5 },
    extraSpawns: [["wuxingAcolyte", 0, 245]],
  },
  imperialLockdown: {
    id: "imperialLockdown",
    label: "官府封山",
    description: "官府封锁商路，暗市路线压力更高但补给更好。",
    routeBadgeLabel: "封山",
    targetNodeIds: ["nightMarket", "hundredTrades", "ferryCrossing", "rainCanalTown"],
    rewardEffect: { kind: "item", itemId: "caltrops", count: 1 },
    extraSpawns: [
      ["jinyiGuard", -220, 180],
      ["mechanismBoxAgent", 220, 180],
    ],
  },
};

export const MapMutationList: readonly MapMutationConfig[] = Object.values(MapMutationConfigs);

export function getPoiService(nodeId: EncounterNodeId): PoiServiceConfig {
  const service = PoiServiceNodes[nodeId];
  const eventType = PoiEventTypeConfigs[PoiEventTypesByNode[nodeId]];
  return {
    ...service,
    eventTypeId: eventType.id,
    eventTypeLabel: eventType.label,
    routeBadgeLabel: eventType.routeBadgeLabel,
    costLabel: eventType.costLabel,
    worldHintLabel: eventType.worldHintLabel,
    propArtPath: eventType.propArtPath,
    ambushCount: eventType.ambushCount,
    color: eventType.color,
  };
}

export function getPoiEventTypeForNode(nodeId: EncounterNodeId): PoiEventTypeConfig {
  return PoiEventTypeConfigs[PoiEventTypesByNode[nodeId]];
}

export function createRunMapMutation(
  seed: number,
  nodeIds: readonly EncounterNodeId[] = getAllEncounterNodeIds(),
): ActiveMapMutation | null {
  if (nodeIds.length === 0) return null;

  const config = MapMutationList[positiveModulo(seed, MapMutationList.length)];
  const targetPool = config.targetNodeIds.filter((nodeId) => nodeIds.includes(nodeId));
  const fallbackPool = targetPool.length > 0 ? targetPool : nodeIds;
  const targetNodeId = fallbackPool[positiveModulo(seed + config.id.length, fallbackPool.length)];

  return {
    config,
    targetNodeId,
  };
}

export function getMapMutationRouteLabel(mutation: ActiveMapMutation | null, nodeId: EncounterNodeId): string {
  if (!mutation || mutation.targetNodeId !== nodeId) return "";
  return `${mutation.config.label}: ${mutation.config.description}`;
}

export function getMapMutationExtraSpawns(mutation: ActiveMapMutation | null, nodeId: EncounterNodeId): EnemySpawn[] {
  if (!mutation || mutation.targetNodeId !== nodeId) return [];
  return cloneSpawns(mutation.config.extraSpawns);
}

export function getTideEdgeOpportunity(
  node: EncounterNodeConfig,
  anchor: Pick<EncounterNodeConfig, "label"> & { x: number; y: number },
  safeZone: SafeZoneSnapshot | null,
): TideEdgeOpportunity | null {
  if (!safeZone) return null;

  const edgeDistance = getDistanceFromSafeZoneEdge(safeZone, anchor.x, anchor.y);
  const nearEdge = edgeDistance >= 0 && edgeDistance <= 420;
  const outside = edgeDistance < 0 && Math.abs(edgeDistance) <= 760;
  if (!nearEdge && !outside) return null;

  const riskLevel = outside || node.risk >= 3 ? 3 : 2;
  const distanceText = outside ? `圈外 ${Math.round(Math.abs(edgeDistance))}m` : `雾沿 ${Math.round(edgeDistance)}m`;

  return {
    active: true,
    riskLevel,
    edgeDistance,
    label: riskLevel >= 3 ? "雾沿高赏" : "雾沿机会",
    routeBadgeLabel: riskLevel >= 3 ? "雾沿高危" : "雾沿收益",
    detailLabel: `${distanceText}，在夜雾合拢前清掉，获得额外奖励`,
  };
}

export function getTideEdgeOpportunityRewardEffect(opportunity: TideEdgeOpportunity): OpportunityRewardEffect {
  return opportunity.riskLevel >= 3
    ? { kind: "treasure", treasureId: "nightKingAsh" }
    : { kind: "item", itemId: "qiPotion", count: 1 };
}

export function formatOpportunityRewardEffect(effect: OpportunityRewardEffect): string {
  switch (effect.kind) {
    case "healPercent":
      return `气血 +${Math.round(effect.ratio * 100)}%`;
    case "restoreQiPercent":
      return `内力 +${Math.round(effect.ratio * 100)}%`;
    case "item":
      return `${ItemConfigs[effect.itemId]?.label ?? effect.itemId} x${effect.count}`;
    case "stat":
      return `属性: ${getSkillStatRewardOption(effect.statId).label}`;
    case "treasure":
      return `奇宝: ${getRunTreasureLabel(effect.treasureId)}`;
    case "upgradeRandomSkill":
      return "随机秘籍升级";
  }
}

function getAllEncounterNodeIds(): EncounterNodeId[] {
  return EncounterNodeList.map((node) => node.id);
}

function cloneSpawns(spawns: readonly EnemySpawn[]): EnemySpawn[] {
  return spawns.map(([kind, x, y]) => [kind, x, y]);
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}

// Keeps the module anchored to the live node table so stale ids fail during type-checking.
void EncounterNodes;
