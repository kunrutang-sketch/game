import { PlayerConfig } from "../config/GameConfig";

export interface PlayerResourceState {
  qi: number;
  maxQi: number;
  qiRegenMultiplier: number;
  sectQiRegenBonus?: number;
  relicQiRegenBonus?: number;
  insightQiRegenBonus?: number;
  poise: number;
  maxPoise: number;
}

export interface PlayerHealthState {
  health: number;
  maxHealth: number;
}

const FrameMs = 1000 / 60;

export function applyPlayerRegeneration(state: PlayerResourceState, deltaMs: number): PlayerResourceState {
  const frameScale = Math.max(0, deltaMs) / FrameMs;

  return {
    ...state,
    qi: Math.min(
      state.maxQi,
      Math.max(
        0,
        state.qi +
          PlayerConfig.qiRegenRate *
            state.qiRegenMultiplier *
            (1 + (state.sectQiRegenBonus ?? 0)) *
            (1 + (state.relicQiRegenBonus ?? 0)) *
            (1 + (state.insightQiRegenBonus ?? 0)) *
            frameScale,
      ),
    ),
    poise: Math.min(state.maxPoise, Math.max(0, state.poise + PlayerConfig.poiseRegenRate * frameScale)),
  };
}

export function applyKillQiRestore(state: PlayerResourceState): PlayerResourceState {
  const restore = PlayerConfig.killQiRestore ?? 10;
  return {
    ...state,
    qi: Math.min(state.maxQi, state.qi + restore),
  };
}

export function applyOutOfCombatRegen(state: PlayerHealthState, deltaMs: number, inCombat: boolean): PlayerHealthState {
  if (inCombat) return state;
  const frameScale = Math.max(0, deltaMs) / FrameMs;
  const healthPerSec = 3;
  const regenAmount = (healthPerSec / 60) * frameScale;

  return {
    ...state,
    health: Math.min(state.maxHealth, state.health + regenAmount),
  };
}
