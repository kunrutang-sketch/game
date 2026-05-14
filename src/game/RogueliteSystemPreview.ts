import type { MartialInsightId } from "../combat/MartialInsights";
import type { PlayerArtVariantId } from "../assets/PlayerArt";
import { SkillConfigs, WeaponConfigs, type SkillId, type WeaponKind } from "../config/GameConfig";
import { RelicConfigs, type RelicId } from "../progression/Relics";
import {
  SectBuildList,
  getSectBuildStats,
  getSectMartialInsightOptions,
  type BuildTag,
  type SectId,
  type SectMinorStats,
} from "../progression/SectBuilds";
import { getCalamityAffixes, getCalamityTierConfig, type CalamityAffixId } from "./CalamityConfig";
import { getCharacterIdentityForSect, type BuildFantasyLabel } from "./CharacterIdentity";
import { EncounterRewardLabels, type EncounterNodeId, type EncounterRewardKind } from "./EncounterConfig";
import {
  NightlordConfigs,
  NightlordList,
  getNightlordRouteModifier,
  getNightlordRouteNodeIds,
  type NightlordId,
} from "./NightlordConfig";
import { RunBalance } from "./RunBalance";

export interface RogueliteSystemPreviewOptions {
  readonly calamityTiers?: readonly number[];
  readonly routeNodeIds?: readonly EncounterNodeId[];
  readonly insightPreviewRewardKind?: EncounterRewardKind;
  readonly insightPreviewSeed?: number;
  readonly insightPreviewCount?: number;
}

export interface RunTargetPreview {
  readonly minMinutes: number;
  readonly maxMinutes: number;
  readonly routeEncounterCount: number;
  readonly routeChoiceCount: number;
  readonly nightlordAddSpawnLimit: number;
}

export interface CalamityTierPreview {
  readonly tier: number;
  readonly label: string;
  readonly enemyHealthMultiplier: number;
  readonly enemyPoiseMultiplier: number;
  readonly attackDelayMultiplier: number;
  readonly extraRouteSpawnBudget: number;
  readonly affixIds: CalamityAffixId[];
  readonly affixLabels: string[];
}

export interface NightlordRoutePreview {
  readonly nodeId: EncounterNodeId;
  readonly label: string;
  readonly description: string;
  readonly addSpawnKinds: string[];
  readonly bossHealthMultiplier: number;
  readonly attackDelayMultiplier: number;
  readonly isFallback: boolean;
}

export interface NightlordPreview {
  readonly id: NightlordId;
  readonly label: string;
  readonly theme: string;
  readonly baseHealthMultiplier: number;
  readonly phaseThresholds: number[];
  readonly explicitRouteCount: number;
  readonly fallbackRouteCount: number;
  readonly routeModifiers: NightlordRoutePreview[];
}

export interface SectInsightPreview {
  readonly id: MartialInsightId;
  readonly label: string;
  readonly rewardKinds: EncounterRewardKind[];
}

export interface SectBuildPreview {
  readonly id: SectId;
  readonly characterId: PlayerArtVariantId;
  readonly label: string;
  readonly description: string;
  readonly combatRole: string;
  readonly characterRoleLabel: string;
  readonly difficultyLabel: string;
  readonly startingWeaponId: WeaponKind;
  readonly startingWeaponLabel: string;
  readonly fixedSkillIds: SkillId[];
  readonly fixedSkillLabels: string[];
  readonly buildFantasyLabels: BuildFantasyLabel[];
  readonly passiveLabel: string;
  readonly insightWeightTags: BuildTag[];
  readonly insightWeightLabels: string[];
  readonly startingRelicHints: RelicId[];
  readonly startingRelicLabels: string[];
  readonly minorStats: SectMinorStats;
  readonly sampleInsightRewardKind: EncounterRewardKind;
  readonly sampleInsights: SectInsightPreview[];
}

export interface RogueliteSystemPreview {
  readonly runTarget: RunTargetPreview;
  readonly calamityTiers: CalamityTierPreview[];
  readonly nightlords: NightlordPreview[];
  readonly sects: SectBuildPreview[];
}

const DefaultCalamityPreviewTiers = [0, 1, 3, 5, 7] as const;

export function createRogueliteSystemPreview(options: RogueliteSystemPreviewOptions = {}): RogueliteSystemPreview {
  const routeNodeIds = options.routeNodeIds ? [...options.routeNodeIds] : getNightlordRouteNodeIds();
  const insightRewardKind = options.insightPreviewRewardKind ?? "attack";

  return {
    runTarget: createRunTargetPreview(),
    calamityTiers: (options.calamityTiers ?? DefaultCalamityPreviewTiers).map(createCalamityTierPreview),
    nightlords: NightlordList.map((nightlord) => createNightlordPreview(nightlord.id, routeNodeIds)),
    sects: SectBuildList.map((sect) =>
      createSectBuildPreview(
        sect.id,
        insightRewardKind,
        options.insightPreviewSeed ?? 0,
        options.insightPreviewCount ?? 3,
      ),
    ),
  };
}

export function formatRogueliteSystemPreviewSummary(preview: RogueliteSystemPreview): string {
  const run = preview.runTarget;
  const calamityLine = preview.calamityTiers
    .map((tier) => `${tier.label}: hp x${tier.enemyHealthMultiplier}, affixes ${formatList(tier.affixLabels)}`)
    .join(" | ");
  const nightlordLine = preview.nightlords
    .map((nightlord) => `${nightlord.label}: routes ${nightlord.explicitRouteCount}+${nightlord.fallbackRouteCount}`)
    .join(" | ");
  const sectLine = preview.sects
    .map(
      (sect) =>
        `${sect.label}: ${sect.characterId}, ${formatList(sect.buildFantasyLabels)}, ${sect.startingWeaponId}, ${formatList(sect.insightWeightLabels)}, sample ${formatList(
          sect.sampleInsights.map((insight) => insight.label),
        )}`,
    )
    .join(" | ");

  return [
    `Run target: ${run.minMinutes}-${run.maxMinutes} min, ${run.routeEncounterCount} routes, ${run.routeChoiceCount} choices.`,
    `Calamity: ${calamityLine}`,
    `Nightlords: ${nightlordLine}`,
    `Sects: ${sectLine}`,
  ].join("\n");
}

export function serializeRogueliteSystemPreview(preview: RogueliteSystemPreview): string {
  return JSON.stringify(preview, null, 2);
}

function createRunTargetPreview(): RunTargetPreview {
  return {
    minMinutes: RunBalance.targets.standardRun.minMs / 60_000,
    maxMinutes: RunBalance.targets.standardRun.maxMs / 60_000,
    routeEncounterCount: RunBalance.structure.routeEncounterCount,
    routeChoiceCount: RunBalance.structure.routeChoiceCount,
    nightlordAddSpawnLimit: RunBalance.nightlord.routeAddSpawnLimit,
  };
}

function createCalamityTierPreview(tier: number): CalamityTierPreview {
  const config = getCalamityTierConfig(tier);
  const affixes = getCalamityAffixes(config.affixIds);

  return {
    tier: config.tier,
    label: config.label,
    enemyHealthMultiplier: config.enemyHealthMultiplier,
    enemyPoiseMultiplier: config.enemyPoiseMultiplier,
    attackDelayMultiplier: config.attackDelayMultiplier,
    extraRouteSpawnBudget: config.extraRouteSpawnBudget,
    affixIds: [...config.affixIds],
    affixLabels: affixes.map((affix) => affix.label),
  };
}

function createNightlordPreview(nightlordId: NightlordId, routeNodeIds: readonly EncounterNodeId[]): NightlordPreview {
  const config = NightlordConfigs[nightlordId];
  const routeModifiers = routeNodeIds.map((nodeId) => createNightlordRoutePreview(nightlordId, nodeId));
  const fallbackRouteCount = routeModifiers.filter((modifier) => modifier.isFallback).length;

  return {
    id: config.id,
    label: config.label,
    theme: config.theme,
    baseHealthMultiplier: config.baseHealthMultiplier,
    phaseThresholds: [...config.phaseThresholds],
    explicitRouteCount: routeModifiers.length - fallbackRouteCount,
    fallbackRouteCount,
    routeModifiers,
  };
}

function createNightlordRoutePreview(nightlordId: NightlordId, nodeId: EncounterNodeId): NightlordRoutePreview {
  const modifier = getNightlordRouteModifier(nightlordId, nodeId);
  const isFallback = !NightlordConfigs[nightlordId].routeModifiers.some(
    (routeModifier) => routeModifier.nodeId === nodeId,
  );

  return {
    nodeId,
    label: modifier?.label ?? nodeId,
    description: modifier?.description ?? "",
    addSpawnKinds: (modifier?.addSpawns ?? []).map(([kind]) => kind),
    bossHealthMultiplier: modifier?.bossHealthMultiplier ?? 1,
    attackDelayMultiplier: modifier?.attackDelayMultiplier ?? 1,
    isFallback,
  };
}

function createSectBuildPreview(
  sectId: SectId,
  insightRewardKind: EncounterRewardKind,
  seed: number,
  insightCount: number,
): SectBuildPreview {
  const config = SectBuildList.find((sect) => sect.id === sectId);
  if (!config) {
    throw new Error(`Unknown sect build: ${sectId}`);
  }
  const identity = getCharacterIdentityForSect(sectId);

  const sampleInsights = getSectMartialInsightOptions(sectId, [], insightRewardKind, seed, insightCount).map(
    (insight) => ({
      id: insight.id,
      label: insight.label,
      rewardKinds: [...insight.rewardKinds],
    }),
  );

  return {
    id: config.id,
    characterId: identity.id,
    label: config.label,
    description: config.description,
    combatRole: config.combatRole,
    characterRoleLabel: identity.roleLabel,
    difficultyLabel: identity.difficultyLabel,
    startingWeaponId: identity.startingWeaponId,
    startingWeaponLabel: WeaponConfigs[identity.startingWeaponId].label,
    fixedSkillIds: [...identity.fixedSkillIds],
    fixedSkillLabels: identity.fixedSkillIds.map((skillId) => SkillConfigs[skillId].label),
    buildFantasyLabels: [...identity.buildFantasyLabels],
    passiveLabel: identity.passiveLabel,
    insightWeightTags: [...config.insightWeightTags],
    insightWeightLabels: config.insightWeightTags.map((tag) => EncounterRewardLabels[tag]),
    startingRelicHints: [...config.startingRelicHints],
    startingRelicLabels: config.startingRelicHints.map((relicId) => RelicConfigs[relicId].label),
    minorStats: getSectBuildStats(sectId),
    sampleInsightRewardKind: insightRewardKind,
    sampleInsights,
  };
}

function formatList(values: readonly string[]): string {
  return values.length > 0 ? values.join("/") : "none";
}
