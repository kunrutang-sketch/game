import type { PlayerArtVariantId } from "../assets/PlayerArt";
import type { MapArtSurfaceThemeId } from "../assets/MapArt";
import type { WeaponKind } from "../config/GameConfig";
import {
  EncounterNodes,
  EncounterRewardLabels,
  RunEncounterCount,
  getRouteOptions,
  getWatchStageForEncounterIndex,
  type EncounterNodeConfig,
  type EncounterNodeId,
  type RouteOption,
} from "./EncounterConfig";
import { getNightlordConfig, type NightlordId } from "./NightlordConfig";
import { RunBalance } from "./RunBalance";
import { describeBiomeRouteIdentity } from "./BiomeRouteIdentity";
import { describeRouteEventChains } from "./RouteEventChains";

export type RunPresetId = "standard" | "verticalSlice";

export interface RunPresetRouteStep {
  encounterIndex: number;
  recommendedNodeId: EncounterNodeId;
  branchNodeIds: readonly EncounterNodeId[];
  identityLabel: string;
  previewLine: string;
}

export interface RunPresetConfig {
  id: RunPresetId;
  label: string;
  description: string;
  seed: number;
  focus: {
    character: PlayerArtVariantId;
    weapon: WeaponKind;
    biome: MapArtSurfaceThemeId;
    nightlord: NightlordId;
  };
  routeSteps: readonly RunPresetRouteStep[];
}

export const DefaultRunPresetId: RunPresetId = "standard";

export const RunPresets: Record<RunPresetId, RunPresetConfig> = {
  standard: {
    id: "standard",
    label: "标准",
    description: "默认随机远征。",
    seed: 0,
    focus: {
      character: "default",
      weapon: "sword",
      biome: "grass",
      nightlord: "inkBlade",
    },
    routeSteps: [],
  },
  verticalSlice: {
    id: "verticalSlice",
    label: "纵切体验",
    description: "固定剑路流程，从草地图推进到墨刃夜主。",
    seed: 9109,
    focus: {
      character: "default",
      weapon: "sword",
      biome: "grass",
      nightlord: "inkBlade",
    },
    routeSteps: [
      {
        encounterIndex: 0,
        recommendedNodeId: "mountainStronghold",
        branchNodeIds: ["mountainStronghold", "medicineShop", "oldTemple"],
        identityLabel: "开局：剑路节奏或安全恢复",
        previewLine: "山寨路线拉起攻击成长，药铺路线更稳。",
      },
      {
        encounterIndex: 1,
        recommendedNodeId: "medicineShop",
        branchNodeIds: ["medicineShop", "ferryCrossing", "oreCave"],
        identityLabel: "中段：压力上升前先稳住",
        previewLine: "药铺保容错，渡口或矿洞用安全换节奏。",
      },
      {
        encounterIndex: 2,
        recommendedNodeId: "ferryCrossing",
        branchNodeIds: ["ferryCrossing", "nightMarket", "oldTemple"],
        identityLabel: "后段分叉：身法压力或稀有构筑爆点",
        previewLine: "渡口强化身法压力，夜市在终战前拓宽构筑。",
      },
      {
        encounterIndex: 3,
        recommendedNodeId: "graveField",
        branchNodeIds: ["graveField", "hundredTrades", "nightMarket"],
        identityLabel: "终局前哨：用安全换夜主爆点",
        previewLine: "乱坟岗是终局赌注，百业路提供更宽的稀有备选。",
      },
    ],
  },
};

export function getRunPreset(id: RunPresetId = DefaultRunPresetId): RunPresetConfig {
  return RunPresets[id] ?? RunPresets[DefaultRunPresetId];
}

export function parseRunPresetId(value: string | null | undefined): RunPresetId {
  return value === "verticalSlice" ? "verticalSlice" : DefaultRunPresetId;
}

export function getSelectedRunPresetId(search = getCurrentSearch()): RunPresetId {
  if (!search) return DefaultRunPresetId;
  const params = new URLSearchParams(search);
  return parseRunPresetId(params.get("runPreset") ?? params.get("preset"));
}

export function getPresetRouteOptions(
  presetId: RunPresetId,
  encounterIndex: number,
  seed = 0,
  selectedNodeIds: readonly EncounterNodeId[] = [],
): RouteOption[] {
  if (presetId === "standard") return getRouteOptions(encounterIndex, seed, selectedNodeIds);

  const step = getVerticalSliceStep(encounterIndex);
  if (!step) return getRouteOptions(encounterIndex, seed, selectedNodeIds);

  const watch = getWatchStageForEncounterIndex(encounterIndex);
  const nodes = fillPresetRouteNodes(step.branchNodeIds, seed, encounterIndex, selectedNodeIds);

  return nodes.map((node) => ({
    node,
    watch,
    rewardLabel: EncounterRewardLabels[node.rewardKind],
    riskLabel: getRiskLabel(node),
  }));
}

export function getRunPresetRouteSteps(presetId: RunPresetId): RunPresetRouteStep[] {
  return getRunPreset(presetId).routeSteps.map((step) => ({
    ...step,
    branchNodeIds: [...step.branchNodeIds],
  }));
}

export function getRunPresetRoutePlanSummary(presetId: RunPresetId): string {
  const preset = getRunPreset(presetId);
  if (preset.id === "standard" || preset.routeSteps.length === 0) return "标准随机路线规划。";

  const mainPath = preset.routeSteps.map((step) => EncounterNodes[step.recommendedNodeId].label).join(" -> ");
  return `${preset.label}：${mainPath} -> ${getNightlordConfig(preset.focus.nightlord).label}`;
}

export function getRouteBuildDirectionLine(nodeId: EncounterNodeId): string {
  const node = EncounterNodes[nodeId];
  if (nodeId === "rainCanalTown") {
    return "构筑方向：身法走位、控场反打、烟雾补给与窄桥拉扯。";
  }
  switch (node.rewardKind) {
    case "attack":
      return "构筑方向：武器伤害与更快清线。";
    case "defense":
      return "构筑方向：格挡、架势与更高容错。";
    case "qi":
      return "构筑方向：技能循环与内力爆发。";
    case "mobility":
      return "构筑方向：闪避节奏、走位与反打窗口。";
    case "supply":
      return "构筑方向：恢复缓冲与稳定生存。";
    case "rare":
      return node.risk >= 3 ? "构筑方向：高风险稀有爆点，但夜主压力更高。" : "构筑方向：稀有爆点与更宽的联动选择。";
  }
}

export function describeRunRouteIdentity(selectedNodeIds: readonly EncounterNodeId[]): string {
  if (selectedNodeIds.length === 0) return "尚未形成路线定位。";

  const counts = selectedNodeIds.reduce(
    (result, nodeId) => {
      const node = EncounterNodes[nodeId];
      result.totalRisk += node.risk;
      result.rewardCounts[node.rewardKind] = (result.rewardCounts[node.rewardKind] ?? 0) + 1;
      return result;
    },
    {
      totalRisk: 0,
      rewardCounts: {} as Partial<Record<keyof typeof EncounterRewardLabels, number>>,
    },
  );
  const highRiskCount = selectedNodeIds.filter((nodeId) => EncounterNodes[nodeId].risk >= 3).length;
  const rareCount = counts.rewardCounts.rare ?? 0;
  const attackCount = counts.rewardCounts.attack ?? 0;
  const supplyCount = counts.rewardCounts.supply ?? 0;
  const mobilityCount = counts.rewardCounts.mobility ?? 0;
  const biomeIdentity = describeBiomeRouteIdentity(selectedNodeIds);
  const routeEventChains = describeRouteEventChains(selectedNodeIds);

  if (biomeIdentity) {
    return routeEventChains ? `${biomeIdentity} / ${routeEventChains}` : biomeIdentity;
  }
  if (routeEventChains) return routeEventChains;

  if (highRiskCount >= 2 || (highRiskCount >= 1 && rareCount >= 2)) {
    return "高风险稀有路线：收益更高，夜主压力也更重。";
  }
  if (attackCount >= 1 && mobilityCount >= 1 && highRiskCount >= 1) {
    return "剑路节奏路线：攻击成长、恢复、身法，再接一个高风险终局。";
  }
  if (attackCount >= 2 && mobilityCount >= 1) {
    return "剑路节奏路线：攻击成长配合身法压制。";
  }
  if (supplyCount >= 1 && counts.totalRisk <= selectedNodeIds.length * 2) {
    return "稳定恢复路线：清场更稳，容错更高。";
  }
  if (rareCount >= 2) {
    return "稀有构筑路线：夜主前争取更多爆点。";
  }
  return "混合路线：均衡成长，夜主压力适中。";
}

export function getPresetRouteIdentityLine(presetId: RunPresetId, selectedNodeIds: readonly EncounterNodeId[]): string {
  const preset = getRunPreset(presetId);
  const identity = describeRunRouteIdentity(selectedNodeIds);
  return preset.id === "standard" ? identity : `${preset.label}: ${identity}`;
}

function getVerticalSliceStep(encounterIndex: number): RunPresetRouteStep | undefined {
  return RunPresets.verticalSlice.routeSteps.find(
    (step) => step.encounterIndex === normalizeEncounterIndex(encounterIndex),
  );
}

function fillPresetRouteNodes(
  branchNodeIds: readonly EncounterNodeId[],
  seed: number,
  encounterIndex: number,
  selectedNodeIds: readonly EncounterNodeId[],
): EncounterNodeConfig[] {
  const selected = new Set(selectedNodeIds);
  const nodes: EncounterNodeConfig[] = [];

  for (const nodeId of branchNodeIds) {
    if (nodes.length >= RunBalance.structure.routeChoiceCount) break;
    if (!Object.hasOwn(EncounterNodes, nodeId) || selected.has(nodeId)) continue;
    nodes.push(EncounterNodes[nodeId]);
  }

  if (nodes.length >= RunBalance.structure.routeChoiceCount) return nodes;

  const fallbackOptions = getRouteOptions(encounterIndex, seed, selectedNodeIds);
  for (const option of fallbackOptions) {
    if (nodes.length >= RunBalance.structure.routeChoiceCount) break;
    if (nodes.some((node) => node.id === option.node.id)) continue;
    nodes.push(option.node);
  }

  if (nodes.length >= RunBalance.structure.routeChoiceCount) return nodes;

  for (const node of Object.values(EncounterNodes)) {
    if (nodes.length >= RunBalance.structure.routeChoiceCount) break;
    if (nodes.some((existing) => existing.id === node.id)) continue;
    nodes.push(node);
  }

  return nodes;
}

function getRiskLabel(node: EncounterNodeConfig): string {
  if (node.risk === 1) return "低危";
  if (node.risk === 3) return "死局";
  return "险地";
}

function normalizeEncounterIndex(encounterIndex: number): number {
  return Math.max(0, Math.min(RunEncounterCount - 1, Math.floor(encounterIndex)));
}

function getCurrentSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}
