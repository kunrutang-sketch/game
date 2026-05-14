/**
 * 兼容层：为旧代码提供兼容的残血反馈API
 * 映射旧字段名到新系统
 */

import {
  EmptyClutchFeedbackState,
  updateClutchFeedbackHealth,
  onPerfectParry as updateClutchFeedbackPerfectParry,
  onDodgeThrough as updateClutchFeedbackDodge,
  getClutchFeedbackRuntime,
  type ClutchFeedbackState as NewClutchFeedbackState,
  type ClutchFeedbackRuntime as NewClutchFeedbackRuntime,
} from "./ClutchFeedback";

// Re-export types
export type ClutchState = ClutchFeedbackState;

// 扩展新状态，添加旧代码期望的字段
export interface ClutchFeedbackState extends NewClutchFeedbackState {
  isActive: boolean;
  healthPulseIntensity: number;
}

// 扩展运行时数据，添加旧代码期望的字段
export interface ClutchFeedbackRuntime extends NewClutchFeedbackRuntime {
  moveSpeedBonus: number;
  damageBonus: number;
  parryWindowBonusMs: number;
  perfectActionBonus: {
    active: boolean;
    guaranteedCrit: boolean;
  };
}

// 将新状态转换为兼容旧字段的状态
function toLegacyState(state: NewClutchFeedbackState, time: number): ClutchFeedbackState {
  const isActive = state.isLowHealth || state.shadowStepActiveUntil > time || state.guaranteedCritUntil > time;
  const healthPulseIntensity = state.isLowHealth ? Math.min(1.0, (time - state.lowHealthStartTime) / 2000) : 0;

  return {
    ...state,
    isActive,
    healthPulseIntensity,
  };
}

// 将新运行时数据转换为兼容旧字段的运行时数据
function toLegacyRuntime(runtime: NewClutchFeedbackRuntime): ClutchFeedbackRuntime {
  return {
    ...runtime,
    moveSpeedBonus: runtime.lowHealthBonus.moveSpeedMultiplier - 1.0,
    damageBonus: runtime.lowHealthBonus.damageMultiplier - 1.0,
    parryWindowBonusMs: runtime.lowHealthBonus.parryWindowBonus,
    perfectActionBonus: {
      active: runtime.perfectParryChain.active || runtime.dodgeChain.active,
      guaranteedCrit: runtime.perfectParryChain.guaranteedCrit,
    },
  };
}

// 将兼容状态转换回新状态
function toNewState(state: ClutchFeedbackState): NewClutchFeedbackState {
  return {
    isLowHealth: state.isLowHealth,
    lowHealthStartTime: state.lowHealthStartTime,
    consecutivePerfectParries: state.consecutivePerfectParries,
    consecutiveDodges: state.consecutiveDodges,
    lastPerfectParryTime: state.lastPerfectParryTime,
    lastDodgeTime: state.lastDodgeTime,
    shadowStepActiveUntil: state.shadowStepActiveUntil,
    guaranteedCritUntil: state.guaranteedCritUntil,
  };
}

// Legacy API
export function createClutchState(): ClutchFeedbackState {
  return toLegacyState(EmptyClutchFeedbackState, 0);
}

export function updateClutchState(
  state: ClutchFeedbackState,
  currentHealthOrRatio: number,
  maxHealthOrTime: number,
  time?: number,
): ClutchFeedbackState {
  // 支持两种调用方式：
  // 1. updateClutchState(state, healthRatio, time) - 旧方式
  // 2. updateClutchState(state, currentHealth, maxHealth, time) - 新方式

  let currentHealth: number;
  let maxHealth: number;
  let currentTime: number;

  if (time === undefined) {
    // 旧方式：healthRatio, time
    const healthRatio = currentHealthOrRatio;
    currentTime = maxHealthOrTime;
    // 假设maxHealth为100来计算currentHealth
    maxHealth = 100;
    currentHealth = healthRatio * maxHealth;
  } else {
    // 新方式：currentHealth, maxHealth, time
    currentHealth = currentHealthOrRatio;
    maxHealth = maxHealthOrTime;
    currentTime = time;
  }

  const newState = updateClutchFeedbackHealth(toNewState(state), currentHealth, maxHealth, currentTime);
  return toLegacyState(newState, currentTime);
}

export function onPerfectParry(state: ClutchFeedbackState, time: number): ClutchFeedbackState {
  const newState = updateClutchFeedbackPerfectParry(toNewState(state), time);
  return toLegacyState(newState, time);
}

export function onDodge(state: ClutchFeedbackState, time: number): ClutchFeedbackState {
  const newState = updateClutchFeedbackDodge(toNewState(state), time);
  return toLegacyState(newState, time);
}

export function getClutchBonuses(state: ClutchFeedbackState, time?: number): ClutchFeedbackRuntime {
  const currentTime = time ?? Date.now();
  const runtime = getClutchFeedbackRuntime(toNewState(state), currentTime);
  return toLegacyRuntime(runtime);
}

export function resetClutchState(): ClutchFeedbackState {
  return toLegacyState(EmptyClutchFeedbackState, 0);
}

export function isClutchActive(state: ClutchFeedbackState): boolean {
  return state.isActive;
}
