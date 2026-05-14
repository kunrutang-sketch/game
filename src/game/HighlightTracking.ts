export interface HighlightMoment {
  type: HighlightType;
  timestamp: number;
  label: string;
  description: string;
  icon: string;
  value?: number;
}

export type HighlightType =
  | "perfectParryChain"
  | "clutchKill"
  | "ultimateMultiKill"
  | "maxCombo"
  | "maxDamage"
  | "bossNoHit"
  | "lastStand"
  | "routeObjective"
  | "routeOpportunity"
  | "eliteAmbush"
  | "killChain"
  | "eliteClear"
  | "buildSync"
  | "clutchSurvive"
  | "nearDeath"
  | "poiseBreak"
  | "perfectChain"
  | "ultimateUsed"
  | "bossPhaseBreak"
  | "nightlordMechanic";

export interface HighlightTrackingState {
  moments: HighlightMoment[];
  stats: HighlightStats;
  currentCombo: number;
  maxCombo: number;
  bossEncounterStartHealth: number;
  bossEncounterTookDamage: boolean;
}

export interface HighlightStats {
  totalPerfectParries: number;
  maxPerfectParryChain: number;
  totalClutchKills: number;
  totalUltimateKills: number;
  maxSingleDamage: number;
  totalBossesDefeated: number;
  totalBossesNoHit: number;
  totalLastStands: number;
}

export const EmptyHighlightTrackingState: HighlightTrackingState = {
  moments: [],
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
  currentCombo: 0,
  maxCombo: 0,
  bossEncounterStartHealth: 0,
  bossEncounterTookDamage: false,
};

export function recordPerfectParryChain(
  state: HighlightTrackingState,
  chainCount: number,
  time: number,
): HighlightTrackingState {
  if (chainCount < 3) return state;

  const newStats = {
    ...state.stats,
    totalPerfectParries: state.stats.totalPerfectParries + chainCount,
    maxPerfectParryChain: Math.max(state.stats.maxPerfectParryChain, chainCount),
  };

  const moment: HighlightMoment = {
    type: "perfectParryChain",
    timestamp: time,
    label: `连续弹反 ${chainCount} 次`,
    description: `完美弹反连击 ${chainCount} 次`,
    icon: "⚔️",
    value: chainCount,
  };

  return {
    ...state,
    stats: newStats,
    moments: [...state.moments, moment],
  };
}

export function recordClutchKill(
  state: HighlightTrackingState,
  healthRatio: number,
  enemyType: string,
  time: number,
): HighlightTrackingState {
  if (healthRatio > 0.15) return state;

  const newStats = {
    ...state.stats,
    totalClutchKills: state.stats.totalClutchKills + 1,
  };

  const moment: HighlightMoment = {
    type: "clutchKill",
    timestamp: time,
    label: `残血反杀${enemyType}`,
    description: `血量${Math.round(healthRatio * 100)}%时击杀${enemyType}`,
    icon: "💀",
    value: Math.round(healthRatio * 100),
  };

  return {
    ...state,
    stats: newStats,
    moments: [...state.moments, moment],
  };
}

export function recordUltimateKill(
  state: HighlightTrackingState,
  killCount: number,
  ultimateName: string,
  time: number,
): HighlightTrackingState {
  const newStats = {
    ...state.stats,
    totalUltimateKills: state.stats.totalUltimateKills + killCount,
  };

  const moment: HighlightMoment = {
    type: "ultimateMultiKill",
    timestamp: time,
    label: `${ultimateName} 击杀 ${killCount} 敌`,
    description: `使用${ultimateName}击杀${killCount}个敌人`,
    icon: "⚡",
    value: killCount,
  };

  return {
    ...state,
    stats: newStats,
    moments: [...state.moments, moment],
  };
}

export function recordDamage(state: HighlightTrackingState, damage: number, time: number): HighlightTrackingState {
  if (damage <= state.stats.maxSingleDamage) return state;

  const newStats = {
    ...state.stats,
    maxSingleDamage: damage,
  };

  const moment: HighlightMoment = {
    type: "maxDamage",
    timestamp: time,
    label: `最大单次伤害 ${Math.round(damage)}`,
    description: `造成${Math.round(damage)}点伤害`,
    icon: "💥",
    value: damage,
  };

  return {
    ...state,
    stats: newStats,
    moments: [...state.moments.filter((m) => m.type !== "maxDamage"), moment],
  };
}

export function updateCombo(state: HighlightTrackingState, comboCount: number): HighlightTrackingState {
  const newMaxCombo = Math.max(state.maxCombo, comboCount);
  return {
    ...state,
    currentCombo: comboCount,
    maxCombo: newMaxCombo,
  };
}

export function startBossEncounter(state: HighlightTrackingState, playerHealth: number): HighlightTrackingState {
  return {
    ...state,
    bossEncounterStartHealth: playerHealth,
    bossEncounterTookDamage: false,
  };
}

export function recordBossDamage(state: HighlightTrackingState): HighlightTrackingState {
  return {
    ...state,
    bossEncounterTookDamage: true,
  };
}

export function recordBossDefeat(
  state: HighlightTrackingState,
  bossName: string,
  time: number,
): HighlightTrackingState {
  const noHit = !state.bossEncounterTookDamage;

  const newStats = {
    ...state.stats,
    totalBossesDefeated: state.stats.totalBossesDefeated + 1,
    totalBossesNoHit: noHit ? state.stats.totalBossesNoHit + 1 : state.stats.totalBossesNoHit,
  };

  if (noHit) {
    const moment: HighlightMoment = {
      type: "bossNoHit",
      timestamp: time,
      label: `无伤击败${bossName}`,
      description: `完美击败${bossName}，未受任何伤害`,
      icon: "👑",
    };

    return {
      ...state,
      stats: newStats,
      moments: [...state.moments, moment],
      bossEncounterStartHealth: 0,
      bossEncounterTookDamage: false,
    };
  }

  return {
    ...state,
    stats: newStats,
    bossEncounterStartHealth: 0,
    bossEncounterTookDamage: false,
  };
}

export function recordLastStand(
  state: HighlightTrackingState,
  survivedDuration: number,
  time: number,
): HighlightTrackingState {
  const newStats = {
    ...state.stats,
    totalLastStands: state.stats.totalLastStands + 1,
  };

  const moment: HighlightMoment = {
    type: "lastStand",
    timestamp: time,
    label: `绝境坚持 ${Math.round(survivedDuration / 1000)}秒`,
    description: `在极低血量下坚持${Math.round(survivedDuration / 1000)}秒`,
    icon: "🔥",
    value: survivedDuration,
  };

  return {
    ...state,
    stats: newStats,
    moments: [...state.moments, moment],
  };
}

export function getTopHighlights(state: HighlightTrackingState, count: number = 5): HighlightMoment[] {
  const priorityOrder: Record<HighlightType, number> = {
    bossNoHit: 10,
    ultimateMultiKill: 9,
    clutchKill: 8,
    perfectParryChain: 7,
    lastStand: 6,
    maxCombo: 5,
    maxDamage: 4,
    routeObjective: 3,
    routeOpportunity: 3,
    eliteAmbush: 3,
    killChain: 3,
    eliteClear: 3,
    buildSync: 2,
    clutchSurvive: 2,
    nearDeath: 2,
    poiseBreak: 2,
    perfectChain: 2,
    ultimateUsed: 1,
    bossPhaseBreak: 1,
    nightlordMechanic: 1,
  };

  return state.moments
    .sort((a, b) => {
      const priorityDiff = priorityOrder[b.type] - priorityOrder[a.type];
      if (priorityDiff !== 0) return priorityDiff;
      return (b.value ?? 0) - (a.value ?? 0);
    })
    .slice(0, count);
}
