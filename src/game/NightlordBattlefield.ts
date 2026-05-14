import { EncounterNodes, type EncounterNodeId } from "./EncounterConfig";
import { getNightlordRoutePressureRuntime, type NightlordId } from "./NightlordConfig";

export type NightlordBattlefieldRuleId = "shadowAmbush" | "bloodMoonPressure" | "qiSeal";
export type NightlordPositioningPressureId = "inkCutLanes" | "heavyMoonRing" | "qiSealAnchor";

export interface NightlordPositioningPressure {
  readonly id: NightlordPositioningPressureId;
  readonly label: string;
  readonly intervalMs: number;
  readonly warningMs: number;
  readonly laneCount: number;
  readonly laneWidth: number;
  readonly damage: number;
  readonly poiseDamage: number;
}

export interface NightlordBattlefieldRule {
  readonly id: NightlordBattlefieldRuleId;
  readonly nightlordId: NightlordId;
  readonly label: string;
  readonly summaryLabel: string;
  readonly strategyLabel: string;
  readonly color: number;
  readonly playerQiRegenMultiplier: number;
  readonly bossChaseSpeedMultiplier: number;
  readonly bossStrikeSpeedMultiplier: number;
  readonly bossAttackDelayMultiplier: number;
  readonly addChaseSpeedMultiplier: number;
  readonly specialCooldownMultiplier: number;
  readonly battlefieldPulseMultiplier: number;
  readonly dangerRadiusMultiplier: number;
  readonly positioningPressure: NightlordPositioningPressure;
}

export interface NightlordBattlefieldRuntime extends NightlordBattlefieldRule {
  readonly selectedRouteCount: number;
  readonly routeRiskScore: number;
  readonly routeAddSpawnCount: number;
  readonly routeSpecialCooldownMultiplier: number;
  readonly routeBattlefieldPulseMultiplier: number;
  readonly routeFollowupDamageMultiplier: number;
  readonly routeFollowupRadiusMultiplier: number;
  readonly routePunishWindowMultiplier: number;
  readonly effectiveSpecialCooldownMultiplier: number;
  readonly effectiveBattlefieldPulseMultiplier: number;
  readonly effectiveDangerRadiusMultiplier: number;
  readonly finalPressureScore: number;
  readonly labels: readonly string[];
}

export const NightlordBattlefieldRules: Record<NightlordId, NightlordBattlefieldRule> = {
  inkBlade: {
    id: "shadowAmbush",
    nightlordId: "inkBlade",
    label: "影袭场",
    summaryLabel: "快速突袭，杂兵追击更紧，夜枭特招更频繁。",
    strategyLabel: "保持移动，先清快攻手，再抓夜枭突进后的空档。",
    color: 0x6f5fd6,
    playerQiRegenMultiplier: 1,
    bossChaseSpeedMultiplier: 1.08,
    bossStrikeSpeedMultiplier: 1.04,
    bossAttackDelayMultiplier: 0.96,
    addChaseSpeedMultiplier: 1.12,
    specialCooldownMultiplier: 0.9,
    battlefieldPulseMultiplier: 1.08,
    dangerRadiusMultiplier: 0.96,
    positioningPressure: {
      id: "inkCutLanes",
      label: "Ink cut lanes",
      intervalMs: 3400,
      warningMs: 760,
      laneCount: 3,
      laneWidth: 34,
      damage: 6,
      poiseDamage: 10,
    },
  },
  bloodMoonGeneral: {
    id: "bloodMoonPressure",
    nightlordId: "bloodMoonGeneral",
    label: "血月压阵",
    summaryLabel: "大范围重压，刀魁斩击更沉，危险圈更大。",
    strategyLabel: "别贪刀，围绕削韧和格挡窗口打，血月斩前先拉开。",
    color: 0xb94a3d,
    playerQiRegenMultiplier: 1,
    bossChaseSpeedMultiplier: 0.98,
    bossStrikeSpeedMultiplier: 1.16,
    bossAttackDelayMultiplier: 0.98,
    addChaseSpeedMultiplier: 0.98,
    specialCooldownMultiplier: 1,
    battlefieldPulseMultiplier: 1.16,
    dangerRadiusMultiplier: 1.18,
    positioningPressure: {
      id: "heavyMoonRing",
      label: "Heavy moon ring",
      intervalMs: 4200,
      warningMs: 920,
      laneCount: 1,
      laneWidth: 58,
      damage: 9,
      poiseDamage: 18,
    },
  },
  emptyTempleAbbot: {
    id: "qiSeal",
    nightlordId: "emptyTempleAbbot",
    label: "无相封息",
    summaryLabel: "内力恢复被压低，远近切换和封息节奏更明显。",
    strategyLabel: "把内力留给反击和脱身，等掌印后再交爆发。",
    color: 0xd8bd83,
    playerQiRegenMultiplier: 0.82,
    bossChaseSpeedMultiplier: 1.02,
    bossStrikeSpeedMultiplier: 1.02,
    bossAttackDelayMultiplier: 0.94,
    addChaseSpeedMultiplier: 1.04,
    specialCooldownMultiplier: 0.94,
    battlefieldPulseMultiplier: 1.12,
    dangerRadiusMultiplier: 1.08,
    positioningPressure: {
      id: "qiSealAnchor",
      label: "Qi seal anchor",
      intervalMs: 3600,
      warningMs: 860,
      laneCount: 1,
      laneWidth: 56,
      damage: 3,
      poiseDamage: 12,
    },
  },
};

export function getNightlordBattlefieldRule(nightlordId: NightlordId): NightlordBattlefieldRule {
  return NightlordBattlefieldRules[nightlordId];
}

export function getNightlordBattlefieldRuntime(
  nightlordId: NightlordId,
  selectedNodeIds: readonly EncounterNodeId[] = [],
): NightlordBattlefieldRuntime {
  const rule = getNightlordBattlefieldRule(nightlordId);
  const routePressure = getNightlordRoutePressureRuntime(nightlordId, selectedNodeIds);
  const routeRiskScore = selectedNodeIds.reduce((sum, nodeId) => sum + EncounterNodes[nodeId].risk, 0);
  const routeEchoScalar = Math.min(0.18, selectedNodeIds.length * 0.03 + routePressure.addSpawnCount * 0.015);
  const effectiveSpecialCooldownMultiplier = round(
    clamp(
      rule.specialCooldownMultiplier * routePressure.specialCooldownMultiplier * (1 - routeEchoScalar * 0.25),
      0.62,
      1.18,
    ),
    3,
  );
  const effectiveBattlefieldPulseMultiplier = round(
    clamp(rule.battlefieldPulseMultiplier * routePressure.battlefieldPulseMultiplier, 0.82, 1.78),
    3,
  );
  const effectiveDangerRadiusMultiplier = round(
    clamp(rule.dangerRadiusMultiplier * (1 + routePressure.addSpawnCount * 0.02 + routeRiskScore * 0.006), 0.86, 1.42),
    3,
  );

  return {
    ...rule,
    selectedRouteCount: selectedNodeIds.length,
    routeRiskScore,
    routeAddSpawnCount: routePressure.addSpawnCount,
    routeSpecialCooldownMultiplier: routePressure.specialCooldownMultiplier,
    routeBattlefieldPulseMultiplier: routePressure.battlefieldPulseMultiplier,
    routeFollowupDamageMultiplier: routePressure.followupDamageMultiplier,
    routeFollowupRadiusMultiplier: routePressure.followupRadiusMultiplier,
    routePunishWindowMultiplier: routePressure.punishWindowMultiplier,
    effectiveSpecialCooldownMultiplier,
    effectiveBattlefieldPulseMultiplier,
    effectiveDangerRadiusMultiplier,
    finalPressureScore: getNightlordBattlefieldPressureScore(rule, {
      routeRiskScore,
      routeAddSpawnCount: routePressure.addSpawnCount,
      effectiveSpecialCooldownMultiplier,
      effectiveBattlefieldPulseMultiplier,
      effectiveDangerRadiusMultiplier,
      routeFollowupDamageMultiplier: routePressure.followupDamageMultiplier,
      routeFollowupRadiusMultiplier: routePressure.followupRadiusMultiplier,
      routePunishWindowMultiplier: routePressure.punishWindowMultiplier,
    }),
    labels: createBattlefieldLabels(rule, routePressure.labels, selectedNodeIds.length),
  };
}

function createBattlefieldLabels(
  rule: NightlordBattlefieldRule,
  routeLabels: readonly string[],
  selectedRouteCount: number,
): string[] {
  return [
    `${rule.label}: ${rule.summaryLabel}`,
    `应对: ${rule.strategyLabel}`,
    `Positioning: ${rule.positioningPressure.label}`,
    selectedRouteCount > 0 ? `路线回响 ${selectedRouteCount} 条` : "路线回响未叠加",
    ...routeLabels,
  ];
}

function getNightlordBattlefieldPressureScore(
  rule: NightlordBattlefieldRule,
  runtime: {
    routeRiskScore: number;
    routeAddSpawnCount: number;
    effectiveSpecialCooldownMultiplier: number;
    effectiveBattlefieldPulseMultiplier: number;
    effectiveDangerRadiusMultiplier: number;
    routeFollowupDamageMultiplier: number;
    routeFollowupRadiusMultiplier: number;
    routePunishWindowMultiplier: number;
  },
): number {
  const qiPressure = (1 / rule.playerQiRegenMultiplier - 1) * 5;
  const speedPressure = (rule.bossChaseSpeedMultiplier + rule.addChaseSpeedMultiplier - 2) * 4;
  const strikePressure = (rule.bossStrikeSpeedMultiplier - 1) * 5;
  const specialPressure = (1 / runtime.effectiveSpecialCooldownMultiplier - 1) * 7;
  const fieldPressure =
    (runtime.effectiveBattlefieldPulseMultiplier - 1) * 4 + (runtime.effectiveDangerRadiusMultiplier - 1) * 5;
  const positioningPressure =
    (1000 / Math.max(900, rule.positioningPressure.intervalMs)) * 0.55 +
    rule.positioningPressure.laneCount * 0.13 +
    rule.positioningPressure.damage * 0.028 +
    rule.positioningPressure.poiseDamage * 0.014;
  const routePressure = runtime.routeRiskScore * 0.45 + runtime.routeAddSpawnCount * 0.8;
  const followupPressure =
    (runtime.routeFollowupDamageMultiplier - 1) * 4 +
    (runtime.routeFollowupRadiusMultiplier - 1) * 3 +
    (1 / runtime.routePunishWindowMultiplier - 1) * 5;
  return round(
    Math.max(
      0,
      qiPressure +
        speedPressure +
        strikePressure +
        specialPressure +
        fieldPressure +
        positioningPressure +
        routePressure +
        followupPressure,
    ),
    2,
  );
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
