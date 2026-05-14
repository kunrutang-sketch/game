/**
 * Compatibility layer for legacy code that still builds RunRecapData in one call.
 */

import type { BuildIdentitySummary } from "./CombatJuice";
import { EncounterNodes, type EncounterNodeId } from "./EncounterConfig";
import type { HighlightMoment, HighlightType } from "./HighlightTracking";
import { getNightlordCommercialSlicePhases, getNightlordConfig } from "./NightlordConfig";
import type { RunRecapData, ScoreGrade } from "./RunRecap";
import { describeRunRouteIdentity } from "./RunPresets";
import { createNightlordMemorySummary } from "./RetentionLoop";

export function createHighlightMoment(
  type: HighlightType,
  label: string,
  description: string = label,
  icon = "*",
  value?: number,
): HighlightMoment {
  return {
    type,
    timestamp: Date.now(),
    label,
    description,
    icon,
    value,
  };
}

export function buildRunRecapData(params: {
  cleared: boolean;
  deathReason?: string;
  deathNarrative?: string;
  selectedRouteIds: string[];
  routeLabels: string[];
  insightIds: string[];
  activeTriggerIds: string[];
  activeHybridLabels: string[];
  sectLabel: string;
  sectRole: string;
  weaponLabel: string;
  ultimateLabel: string;
  buildIdentity: BuildIdentitySummary;
  nightlordId: string;
  highlightMoments: HighlightMoment[];
  overallGrade: string;
  earnedRelicLabels: string[];
  relicSummary: unknown;
}): RunRecapData {
  const routeNodes = params.selectedRouteIds.filter((id): id is EncounterNodeId => Object.hasOwn(EncounterNodes, id));
  const routeIdentity = describeRunRouteIdentity(routeNodes);
  const routeLine = params.routeLabels.length > 0 ? params.routeLabels.join(" -> ") : routeIdentity;
  const nightlord = getNightlordConfig(params.nightlordId as Parameters<typeof getNightlordConfig>[0]);
  const overallGrade = normalizeGrade(params.overallGrade);
  const bestHighlight = params.highlightMoments[0];
  const nightlordMemory = createNightlordMemorySummary({ nightlordId: nightlord.id, selectedRouteIds: routeNodes });
  const commercialMemoryLabels = getNightlordCommercialSlicePhases(nightlord.id).map(
    (phase) => phase.victoryMemoryLabel,
  );
  const nightlordMemoryLine =
    params.cleared && commercialMemoryLabels.length > 0
      ? commercialMemoryLabels.join(" / ")
      : `${nightlordMemory.mechanicLine} / ${nightlordMemory.routeEchoLine}`;

  return {
    sectId: "wudang" as RunRecapData["sectId"],
    sectLabel: params.sectLabel,
    sectRole: params.sectRole,
    weaponLabel: params.weaponLabel,
    ultimateLabel: params.ultimateLabel,
    routeNodes,
    routeLabels: params.routeLabels,
    routeLine,
    routeEchoes: [routeIdentity, nightlordMemory.routeEchoLine],
    martialInsights: params.insightIds as RunRecapData["martialInsights"],
    martialInsightLabels: params.insightIds,
    insightLabels: params.insightIds,
    triggerInsights: params.activeTriggerIds as RunRecapData["triggerInsights"],
    triggerInsightLabels: params.activeTriggerIds,
    triggerLabels: params.activeTriggerIds,
    hybridBonuses: params.activeHybridLabels,
    hybridLabels: params.activeHybridLabels,
    nightlordId: nightlord.id,
    nightlordLabel: nightlord.label,
    nightlordMechanic: nightlord.theme,
    nightlordRouteInfluences: [routeIdentity, nightlordMemory.routeEchoLine],
    nightlordMemoryLine,
    nightlordCounterLine: nightlordMemory.counterLine,
    highlights: params.highlightMoments,
    highlightMoments: params.highlightMoments,
    stats: {
      totalPerfectParries: 0,
      maxPerfectParryChain: 0,
      totalClutchKills: 0,
      totalUltimateKills: 0,
      maxSingleDamage: 0,
      totalBossesDefeated: 0,
      totalBossesNoHit: 0,
      totalLastStands: 0,
    },
    runStats: {
      totalDamageDealt: 0,
      totalDamageTaken: 0,
      totalEnemiesKilled: 0,
      totalElitesKilled: 0,
      totalBossesKilled: 0,
      survivalTimeMs: 0,
      perfectParries: 0,
      perfectDodges: 0,
      skillsCasted: 0,
      itemsUsed: 0,
    },
    scoring: {
      overall: overallGrade,
      offense: overallGrade,
      survival: overallGrade,
      mobility: overallGrade,
      build: overallGrade,
      offenseScore: 0,
      survivalScore: 0,
      mobilityScore: 0,
      buildScore: 0,
    },
    outcome: {
      victory: params.cleared,
      defeatedBy: params.deathReason,
      defeatedByLabel: params.deathReason,
      finalWaveReached: params.cleared ? 10 : 5,
      nightlordDefeated: params.cleared,
    },
    rewards: {
      fragmentsEarned: 0,
      relicsUnlocked: params.earnedRelicLabels,
      insightsUnlocked: [],
      calamityTierReached: 0,
    },
    recommendations: [],
    title: params.cleared ? "胜利" : "败北",
    gradeTitle: `评级：${overallGrade}`,
    buildName: params.buildIdentity.title || `${params.sectLabel} - ${params.weaponLabel}`,
    buildFantasyLabels: [...params.buildIdentity.tags],
    buildIdentityLine: params.buildIdentity.shortLine,
    buildIdentityBehaviorLine: params.buildIdentity.behaviorLine,
    buildIdentityPressureLine: params.buildIdentity.pressureLine,
    buildIdentityNextDecisionLine: params.buildIdentity.nextDecisionLine,
    deathNarrative:
      params.deathNarrative ?? (params.deathReason ? `败于${nightlord.label}：${params.deathReason}` : undefined),
    nextRunSuggestion: bestHighlight
      ? `下局围绕最有效的高光继续构筑：${bestHighlight.label}。`
      : `下局继续保持路线定位清晰：${routeIdentity}`,
    earnedRelics: params.earnedRelicLabels,
    relicProgress:
      params.relicSummary === undefined || params.relicSummary === null ? undefined : String(params.relicSummary),
  };
}

function normalizeGrade(value: string): ScoreGrade {
  return value === "S" || value === "A" || value === "B" || value === "C" ? value : "C";
}

export type { HighlightMoment, RunRecapData } from "./RunRecap";
