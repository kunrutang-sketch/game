import { describe, expect, it } from "vitest";
import { getEncounterBiomeIdentityDetailLine, getEncounterBiomeIdentityPreviewLine } from "../BiomeRouteIdentity";
import { EncounterNodes, getEncounterCombatProfile } from "../EncounterConfig";
import { createRouteMiniObjectiveSpec } from "../RouteMiniObjectives";
import { createRoutePressurePlan } from "../RoutePressureEvents";
import { RouteEventChainConfigs, getRouteEventChainPreview } from "../RouteEventChains";
import { getSafeZonePressureReadability, type SafeZoneSnapshot } from "../SafeZone";
import {
  formatOpportunityRewardEffect,
  getPoiService,
  getTideEdgeOpportunity,
  type OpportunityRewardEffect,
} from "../WorldOpportunities";

const BlockedPublicFragments = [
  /Route objective/i,
  /Timed chance/i,
  /Timed side route/i,
  /High pressure/i,
  /Survival chance/i,
  /Canal Smuggler Chain/i,
  /Temple Oath Chain/i,
  /Iron Trade Chain/i,
  /Reward:/i,
  /Risk:/i,
  /\bcost:/i,
  /Manual upgrade/i,
  /chain finale/i,
  /Choice pressure/i,
  /Biome:/i,
  /Safe-zone greed/i,
  /Map mutation/i,
  /Disruptor pincer/i,
  /Marksman crossfire/i,
  /Market hex ring/i,
  /Inside circle/i,
  /collapse in/i,
  /elite\+/i,
];

function makeSafeZone(radius: number): SafeZoneSnapshot {
  return {
    center: { x: 0, y: 0 },
    radius,
    previousRadius: radius,
    targetRadius: radius,
    phaseIndex: 1,
    phaseId: "watch2",
    phaseLabel: "二更",
    phaseElapsedMs: 0,
    phaseDurationMs: 75_000,
    phaseRemainingMs: 75_000,
    progress: 0,
    damagePerSecond: 3,
    isFinalPhase: false,
  };
}

function collectPressureLabels(node: typeof EncounterNodes.graveField, routeDepth: number): string[] {
  const plan = createRoutePressurePlan({
    node,
    encounterIndex: 2,
    routeDepth,
    seed: 33,
    healthRatio: 0.86,
    hasUpgradeableRandomSkill: true,
    hasTideEdgeOpportunity: true,
    hasMapMutation: false,
  });

  return [
    plan.badgeLabel,
    plan.summaryLabel,
    plan.detailLabel,
    ...plan.specs.flatMap((spec) => [spec.typeLabel, spec.label, spec.summaryLabel, spec.detailLabel, spec.costLabel]),
  ];
}

function expectNoBlockedFragments(labels: readonly string[]): void {
  for (const label of labels) {
    for (const pattern of BlockedPublicFragments) {
      expect(label, `unexpected public fragment ${pattern} in ${label}`).not.toMatch(pattern);
    }
  }
}

describe("route public copy", () => {
  it("keeps route opportunity and chain text-state free of internal English fragments", () => {
    const miniObjective = createRouteMiniObjectiveSpec({
      node: EncounterNodes.graveField,
      encounterIndex: 3,
      routeDepth: 4,
      seed: 33,
      hasUpgradeableRandomSkill: true,
    });
    const chainPreview = getRouteEventChainPreview(["oreCave", "hundredTrades"], "mountainStronghold");
    expect(chainPreview).toBeTruthy();

    const publicLabels = [
      miniObjective.typeLabel,
      miniObjective.label,
      miniObjective.summaryLabel,
      miniObjective.detailLabel,
      miniObjective.costLabel,
      ...collectPressureLabels(EncounterNodes.graveField, 3),
      RouteEventChainConfigs.ironTrade.label,
      RouteEventChainConfigs.ironTrade.completionLabel,
      chainPreview?.chainLabel ?? "",
      chainPreview?.progressLabel ?? "",
      chainPreview?.previewLabel ?? "",
      chainPreview?.riskLabel ?? "",
      chainPreview?.rewardLabel ?? "",
      chainPreview?.detailLabel ?? "",
      chainPreview?.costLabel ?? "",
      chainPreview?.summaryLabel ?? "",
      chainPreview?.completionLabel ?? "",
      getEncounterCombatProfile("medicineShop", 1).compositionLabel,
      getEncounterCombatProfile("medicineShop", 1).compositionCounterplayLabel,
      getEncounterCombatProfile("oreCave", 1).compositionLabel,
      getEncounterCombatProfile("nightMarket", 1).compositionLabel,
      getEncounterBiomeIdentityPreviewLine("rainCanalTown"),
      getEncounterBiomeIdentityDetailLine("rainCanalTown"),
    ];

    expectNoBlockedFragments(publicLabels);
  });

  it("keeps POI and reward effect labels tester-facing", () => {
    const tideEdge = getTideEdgeOpportunity(
      EncounterNodes.graveField,
      { label: "雾沿", x: 1200, y: 0 },
      makeSafeZone(1000),
    );
    const rewardEffects: OpportunityRewardEffect[] = [
      { kind: "healPercent", ratio: 0.25 },
      { kind: "restoreQiPercent", ratio: 0.3 },
      { kind: "item", itemId: "smokeBomb", count: 1 },
      { kind: "stat", statId: "damage" },
      { kind: "treasure", treasureId: "oreForgeClamp" },
      { kind: "upgradeRandomSkill" },
    ];

    const publicLabels = [
      getPoiService("medicineShop").eventTypeLabel,
      getPoiService("medicineShop").label,
      getPoiService("medicineShop").summaryLabel,
      getPoiService("medicineShop").costLabel,
      getPoiService("rainCanalTown").eventTypeLabel,
      getPoiService("rainCanalTown").summaryLabel,
      tideEdge?.label ?? "",
      tideEdge?.routeBadgeLabel ?? "",
      tideEdge?.detailLabel ?? "",
      getSafeZonePressureReadability(makeSafeZone(1000), 0, 0).label,
      getSafeZonePressureReadability(makeSafeZone(1000), 0, 0).detailLabel,
      ...rewardEffects.map(formatOpportunityRewardEffect),
    ];

    expectNoBlockedFragments(publicLabels);
  });
});
