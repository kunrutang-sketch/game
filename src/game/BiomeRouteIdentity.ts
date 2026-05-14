import type { MapArtSurfaceThemeId } from "../assets/MapArt";
import type { EncounterNodeId } from "./EncounterConfig";

export type BiomeRouteIdentityId = "rainCanal";

export interface BiomeRouteIdentity {
  readonly id: BiomeRouteIdentityId;
  readonly nodeId: EncounterNodeId;
  readonly surfaceThemeId: MapArtSurfaceThemeId;
  readonly label: string;
  readonly shortLabel: string;
  readonly routeLabel: string;
  readonly previewLabel: string;
  readonly riskLabel: string;
  readonly rewardLabel: string;
  readonly pressureLabel: string;
  readonly recapLabel: string;
  readonly artTargetPath: string;
  readonly image2Prompt: string;
}

export interface BiomeRouteIdentityHudState {
  readonly active: boolean;
  readonly biomeId: BiomeRouteIdentityId | "";
  readonly surfaceThemeId: MapArtSurfaceThemeId | "";
  readonly label: string;
  readonly routeLabel: string;
  readonly previewLabel: string;
  readonly riskLabel: string;
  readonly rewardLabel: string;
  readonly pressureLabel: string;
  readonly recapLabel: string;
  readonly selectedRouteLabels: readonly string[];
  readonly runSummaryLabel: string;
  readonly artTargetPath: string;
}

const RainCanalTownIdentity: BiomeRouteIdentity = {
  id: "rainCanal",
  nodeId: "rainCanalTown",
  surfaceThemeId: "rainCanal",
  label: "雨巷运河镇",
  shortLabel: "雨巷",
  routeLabel: "雨巷运河: 湿石巷、窄桥、市棚捷径",
  previewLabel: "地貌：湿石巷道、运河捷径、窄桥和市棚绕行",
  riskLabel: "风险：湿滑窄桥、远程视线、涨水计时压力",
  rewardLabel: "奖励：身法路线、控场窗口、烟遁补给、黑市人情",
  pressureLabel: "运河压力：斜穿桥面，先破远程，再惩罚钩手收招",
  recapLabel: "雨巷运河路线: 用市棚和运河捷径换身法节奏，但窄桥与远程视线会抬高失误代价。",
  artTargetPath: "public/assets/inbox/image2/biome-rain-canal-town-key-art.png",
  image2Prompt:
    "Create original top-down wuxia survival map key art for a rainy canal town biome: wet stone lanes, narrow arched bridges, market awnings, canal shortcuts, readable combat paths, dusk rain reflections, no characters, no UI, no text, no logo, no copied IP, 16:9.",
};

const BiomeRouteIdentities: Partial<Record<EncounterNodeId, BiomeRouteIdentity>> = {
  rainCanalTown: RainCanalTownIdentity,
};

export function getEncounterBiomeIdentity(nodeId: EncounterNodeId): BiomeRouteIdentity | null {
  return BiomeRouteIdentities[nodeId] ?? null;
}

export function getEncounterBiomeIdentityPreviewLine(nodeId: EncounterNodeId): string {
  return getEncounterBiomeIdentity(nodeId)?.previewLabel ?? "";
}

export function getEncounterBiomeIdentityDetailLine(nodeId: EncounterNodeId): string {
  const identity = getEncounterBiomeIdentity(nodeId);
  if (!identity) return "";
  return `${identity.routeLabel} / ${identity.riskLabel} / ${identity.rewardLabel}`;
}

export function getRunBiomeIdentityLabels(nodeIds: readonly EncounterNodeId[]): string[] {
  const seen = new Set<BiomeRouteIdentityId>();
  const labels: string[] = [];
  for (const nodeId of nodeIds) {
    const identity = getEncounterBiomeIdentity(nodeId);
    if (!identity || seen.has(identity.id)) continue;
    seen.add(identity.id);
    labels.push(identity.routeLabel);
  }
  return labels;
}

export function describeBiomeRouteIdentity(nodeIds: readonly EncounterNodeId[]): string {
  const labels = getRunBiomeIdentityLabels(nodeIds);
  if (labels.length === 0) return "";
  if (labels.length === 1)
    return getEncounterBiomeIdentity(nodeIds.find((id) => getEncounterBiomeIdentity(id))!)?.recapLabel ?? labels[0];
  return labels.join(" / ");
}

export function createBiomeRouteIdentityHudState(input: {
  currentNodeId: EncounterNodeId | null;
  selectedNodeIds: readonly EncounterNodeId[];
  activeChoiceNodeIds: readonly EncounterNodeId[];
}): BiomeRouteIdentityHudState {
  const currentIdentity = input.currentNodeId ? getEncounterBiomeIdentity(input.currentNodeId) : null;
  const selectedIdentity = input.selectedNodeIds.map(getEncounterBiomeIdentity).find(Boolean) ?? null;
  const choiceIdentity = input.activeChoiceNodeIds.map(getEncounterBiomeIdentity).find(Boolean) ?? null;
  const identity = currentIdentity ?? selectedIdentity ?? choiceIdentity;
  const selectedRouteLabels = getRunBiomeIdentityLabels(input.selectedNodeIds);
  const runSummaryLabel = describeBiomeRouteIdentity(input.selectedNodeIds);

  return {
    active: Boolean(identity || selectedRouteLabels.length > 0),
    biomeId: identity?.id ?? "",
    surfaceThemeId: identity?.surfaceThemeId ?? "",
    label: identity?.label ?? "",
    routeLabel: identity?.routeLabel ?? "",
    previewLabel: identity?.previewLabel ?? "",
    riskLabel: identity?.riskLabel ?? "",
    rewardLabel: identity?.rewardLabel ?? "",
    pressureLabel: identity?.pressureLabel ?? "",
    recapLabel: identity?.recapLabel ?? "",
    selectedRouteLabels,
    runSummaryLabel,
    artTargetPath: identity?.artTargetPath ?? "",
  };
}
