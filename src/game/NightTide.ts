import {
  RunBalance,
  getEncounterRiskPressureMultiplier,
  getRunBalanceNightTidePressure,
  type EncounterRiskLevel,
  type RunBalancePresetId,
} from "./RunBalance";

export type NightTideId = "quiet" | "rising" | "surging" | "nightlord";

export interface NightTidePressure {
  id: NightTideId;
  label: string;
  level: number;
  enemyHealthMultiplier: number;
  enemyPoiseMultiplier: number;
  attackDelayMultiplier: number;
}

export interface EnemyVitals {
  health: number;
  poise: number;
}

export const NightTidePressures: Record<NightTideId, NightTidePressure> = {
  quiet: {
    id: "quiet",
    label: "薄暮",
    ...RunBalance.nightTide.pressures.quiet,
  },
  rising: {
    id: "rising",
    label: "夜潮渐起",
    ...RunBalance.nightTide.pressures.rising,
  },
  surging: {
    id: "surging",
    label: "夜潮逼近",
    ...RunBalance.nightTide.pressures.surging,
  },
  nightlord: {
    id: "nightlord",
    label: "黑夜君临",
    ...RunBalance.nightTide.pressures.nightlord,
  },
};

export function getNightTidePressure(encounterIndex: number, isNightlord = false): NightTidePressure {
  if (isNightlord) return createNightTidePressure("nightlord");
  if (encounterIndex <= 0) return createNightTidePressure("quiet");
  if (encounterIndex === 1) return createNightTidePressure("rising");
  return createNightTidePressure("surging");
}

export function scaleEnemyVitals(vitals: EnemyVitals, pressure: NightTidePressure): EnemyVitals {
  return {
    health: Math.max(1, Math.round(vitals.health * pressure.enemyHealthMultiplier)),
    poise: Math.max(1, Math.round(vitals.poise * pressure.enemyPoiseMultiplier)),
  };
}

export function scaleRouteEnemyVitals(
  vitals: EnemyVitals,
  pressure: NightTidePressure,
  risk: EncounterRiskLevel,
  presetId?: RunBalancePresetId,
): EnemyVitals {
  const scaled = scaleEnemyVitals(vitals, pressure);
  const riskMultiplier = getEncounterRiskPressureMultiplier(risk, presetId);

  return {
    health: Math.max(1, Math.round(scaled.health * riskMultiplier)),
    poise: Math.max(1, Math.round(scaled.poise * riskMultiplier)),
  };
}

export function scaleAttackDelayMs(
  baseDelayMs: number,
  pressure: NightTidePressure,
  minDelayMs: number = RunBalance.nightTide.minAttackDelayMs,
): number {
  return Math.max(minDelayMs, Math.round(baseDelayMs * pressure.attackDelayMultiplier));
}

function createNightTidePressure(id: NightTideId): NightTidePressure {
  return {
    id,
    label: NightTidePressures[id].label,
    ...getRunBalanceNightTidePressure(id),
  };
}
