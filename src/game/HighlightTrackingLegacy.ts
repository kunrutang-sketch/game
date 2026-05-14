/**
 * 兼容层：为旧代码提供简化的HighlightTracking API
 */

import {
  EmptyHighlightTrackingState,
  recordPerfectParryChain,
  recordClutchKill,
  recordUltimateKill,
  recordDamage,
  updateCombo,
  startBossEncounter,
  recordBossDamage,
  recordBossDefeat,
  recordLastStand,
  getTopHighlights,
  type HighlightTrackingState,
  type HighlightMoment,
  type HighlightType,
} from "./HighlightTracking";

export function createHighlightTrackingState(): HighlightTrackingState {
  return { ...EmptyHighlightTrackingState };
}

export function updateHighlightTracking(state: HighlightTrackingState, _time: number): HighlightTrackingState {
  // 简化版：不需要定期更新，所有更新都通过事件触发
  return state;
}

export function recordHighlightMoment(
  state: HighlightTrackingState,
  type: HighlightType,
  time: number,
  context?: { targetType?: string; skillId?: string; value?: number },
): HighlightTrackingState {
  // 根据类型调用相应的记录函数
  switch (type) {
    case "perfectParryChain":
      return recordPerfectParryChain(state, context?.value ?? 3, time);

    case "clutchKill":
      return recordClutchKill(state, 0.15, context?.targetType ?? "敌人", time);

    case "ultimateMultiKill":
    case "ultimateUsed":
      return recordUltimateKill(state, context?.value ?? 1, context?.skillId ?? "绝学", time);

    case "maxDamage":
      return recordDamage(state, context?.value ?? 0, time);

    case "bossNoHit":
    case "bossPhaseBreak":
      return recordBossDefeat(state, context?.targetType ?? "Boss", time);

    case "lastStand":
      return recordLastStand(state, context?.value ?? 0, time);

    default: {
      // 对于其他类型，直接添加到moments数组
      const moment: HighlightMoment = {
        type,
        timestamp: time,
        label: getDefaultLabel(type),
        description: getDefaultDescription(type),
        icon: getDefaultIcon(type),
        value: context?.value,
      };
      return {
        ...state,
        moments: [...state.moments, moment],
      };
    }
  }
}

function getDefaultLabel(type: HighlightType): string {
  const labels: Record<HighlightType, string> = {
    perfectParryChain: "完美弹反连击",
    clutchKill: "残血击杀",
    ultimateMultiKill: "绝学多杀",
    maxCombo: "最高连击",
    maxDamage: "最高伤害",
    bossNoHit: "Boss无伤",
    lastStand: "绝境求生",
    routeObjective: "路线目标",
    routeOpportunity: "路线机遇",
    eliteAmbush: "精英伏击",
    killChain: "击杀连锁",
    eliteClear: "精英清场",
    buildSync: "流派协同",
    clutchSurvive: "残血生还",
    nearDeath: "濒死",
    poiseBreak: "韧性破坏",
    perfectChain: "完美连锁",
    ultimateUsed: "绝学释放",
    bossPhaseBreak: "Boss转阶段",
    nightlordMechanic: "夜君机制",
  };
  return labels[type] || type;
}

function getDefaultDescription(type: HighlightType): string {
  return getDefaultLabel(type);
}

function getDefaultIcon(type: HighlightType): string {
  const icons: Record<HighlightType, string> = {
    perfectParryChain: "⚔️",
    clutchKill: "💀",
    ultimateMultiKill: "💥",
    maxCombo: "🔥",
    maxDamage: "⚡",
    bossNoHit: "👑",
    lastStand: "🛡️",
    routeObjective: "🎯",
    routeOpportunity: "✨",
    eliteAmbush: "⚠️",
    killChain: "🔗",
    eliteClear: "🏆",
    buildSync: "🎭",
    clutchSurvive: "💚",
    nearDeath: "💔",
    poiseBreak: "💢",
    perfectChain: "⭐",
    ultimateUsed: "🌟",
    bossPhaseBreak: "🔱",
    nightlordMechanic: "👹",
  };
  return icons[type] || "⭐";
}

// 重新导出类型和函数
export {
  getTopHighlights,
  recordPerfectParryChain,
  recordClutchKill,
  recordUltimateKill,
  recordDamage,
  updateCombo,
  startBossEncounter,
  recordBossDamage,
  recordBossDefeat,
  recordLastStand,
  type HighlightTrackingState,
  type HighlightMoment,
  type HighlightType,
};
