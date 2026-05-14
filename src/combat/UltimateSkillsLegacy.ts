/**
 * 兼容层：为旧代码提供兼容的绝学API
 * 映射旧字段名到新系统
 */

import {
  EmptyUltimateSkillState,
  addUltimateCharge as addCharge,
  castUltimateSkill,
  getUltimateSkillForSect,
  type UltimateSkillState as NewUltimateSkillState,
  type UltimateSkillConfig as NewUltimateSkillConfig,
  type UltimateChargeType,
} from "./UltimateSkills";
import type { SectId } from "../progression/SectBuilds";

// 扩展配置，添加旧代码期望的字段
export interface UltimateSkillConfig extends Omit<NewUltimateSkillConfig, "id"> {
  id: string; // Allow both old and new IDs
  maxCharge: number;
  chargeCondition?: string;
  effects: {
    damage: number;
    healing: number;
    duration: number;
    damageMultiplier: number;
    invincibleMs: number;
    radius: number;
    durationMs: number;
    knockbackDistance: number;
    slowDurationMs: number;
    healRatio: number;
  };
}

// 扩展新状态，添加旧代码期望的字段
export interface UltimateSkillState extends NewUltimateSkillState {
  currentCharge: number;
  maxCharge: number;
  isReady: boolean;
  lastCastAt: number;
  lastUsedAtMs: number;
}

// Re-export types
export type { UltimateChargeType };
export type UltimateConfig = UltimateSkillConfig;
export type UltimateState = UltimateSkillState;

// 将新状态转换为兼容旧字段的状态
function toLegacyState(state: NewUltimateSkillState, maxCharge: number): UltimateSkillState {
  const lastCastAt = state.ultimateCooldownUntil > 0 ? state.ultimateCooldownUntil - UltimateCooldownMs : 0;
  return {
    ...state,
    currentCharge: state.ultimateCharge,
    maxCharge: maxCharge,
    isReady: state.ultimateReady,
    lastCastAt: lastCastAt,
    lastUsedAtMs: lastCastAt,
  };
}

// 将兼容状态转换回新状态
function toNewState(state: UltimateSkillState): NewUltimateSkillState {
  return {
    ultimateCharge: state.currentCharge ?? state.ultimateCharge,
    ultimateReady: state.isReady ?? state.ultimateReady,
    ultimateCooldownUntil: state.ultimateCooldownUntil,
    ultimateActiveUntil: state.ultimateActiveUntil,
    ultimateCastingUntil: state.ultimateCastingUntil,
  };
}

// Constants
export const UltimateCooldownMs = 60000; // 60 seconds

// Legacy API
export function getUltimateForSect(sectId: string): UltimateSkillConfig | null {
  const config = getUltimateSkillForSect(sectId as SectId);
  if (!config) return null;

  // 添加旧字段和映射旧ID名称
  const legacyId = mapToLegacyId(config.id);
  return {
    ...config,
    id: legacyId,
    maxCharge: config.chargeThreshold,
    chargeCondition: config.chargeType,
    effects: {
      damage: 50,
      healing: 0,
      duration: config.effectDurationMs,
      durationMs: config.effectDurationMs,
      damageMultiplier: 1.5,
      invincibleMs: config.castDurationMs,
      radius: 300,
      knockbackDistance: 200,
      slowDurationMs: 3000,
      healRatio: 0.3,
    },
  };
}

// 映射新ID到旧ID
function mapToLegacyId(newId: string): string {
  const mapping: Record<string, string> = {
    tenThousandSwords: "tenThousandSwords",
    vajraShatter: "diamondShatter",
    dragonSevenStars: "dragonPierce",
    skyNet: "skyNetTrap",
    tenThousandVenoms: "venomBurst",
    universalCompassion: "mercifulLight",
  };
  return mapping[newId] || newId;
}

export function createUltimateState(maxCharge: number): UltimateSkillState {
  return toLegacyState(EmptyUltimateSkillState, maxCharge);
}

export function addUltimateCharge(
  state: UltimateSkillState,
  amount?: number,
  config?: UltimateSkillConfig,
  time?: number,
): UltimateSkillState {
  // 简化版：如果只传state，默认加10点充能
  if (amount === undefined) {
    const defaultAmount = 10;
    const newCharge = Math.min(state.maxCharge, state.currentCharge + defaultAmount);
    return {
      ...state,
      currentCharge: newCharge,
      ultimateCharge: newCharge,
      isReady: newCharge >= state.maxCharge,
      ultimateReady: newCharge >= state.maxCharge,
    };
  }

  // 完整版：使用新系统
  if (!config) {
    throw new Error("addUltimateCharge: config is required when amount is specified");
  }
  const currentTime = time ?? Date.now();
  const newState = addCharge(toNewState(state), config as NewUltimateSkillConfig, amount, currentTime);
  return toLegacyState(newState, config.chargeThreshold);
}

export function canUseUltimate(state: UltimateSkillState, config: UltimateSkillConfig, time: number): boolean {
  return state.ultimateReady && time >= state.ultimateCooldownUntil;
}

export function useUltimate(state: UltimateSkillState, config: UltimateSkillConfig, time: number): UltimateSkillState {
  const newState = castUltimateSkill(toNewState(state), config as NewUltimateSkillConfig, time);
  return toLegacyState(newState, config.chargeThreshold);
}

export function consumeUltimate(state: UltimateSkillState, time: number): UltimateSkillState {
  return {
    ...state,
    currentCharge: 0,
    ultimateCharge: 0,
    isReady: false,
    ultimateReady: false,
    lastCastAt: time,
    lastUsedAtMs: time,
    ultimateCooldownUntil: time + UltimateCooldownMs,
  };
}

export function isUltimateOnCooldown(state: UltimateSkillState, time: number): boolean {
  return time < state.ultimateCooldownUntil;
}

export function getUltimateChargeRatio(state: UltimateSkillState): number {
  return state.currentCharge / state.maxCharge;
}

export function resetUltimate(maxCharge: number): UltimateSkillState {
  return toLegacyState(EmptyUltimateSkillState, maxCharge);
}

export function getUltimateCooldownRemaining(state: UltimateSkillState, time: number): number {
  if (state.ultimateCooldownUntil === 0) return 0;
  return Math.max(0, state.ultimateCooldownUntil - time);
}
