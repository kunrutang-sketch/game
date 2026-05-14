export interface ClutchFeedbackState {
  isLowHealth: boolean;
  lowHealthStartTime: number;
  consecutivePerfectParries: number;
  consecutiveDodges: number;
  lastPerfectParryTime: number;
  lastDodgeTime: number;
  shadowStepActiveUntil: number;
  guaranteedCritUntil: number;
}

export interface ClutchFeedbackRuntime {
  lowHealthBonus: {
    moveSpeedMultiplier: number;
    damageMultiplier: number;
    parryWindowBonus: number;
  };
  perfectParryChain: {
    active: boolean;
    count: number;
    guaranteedCrit: boolean;
    knockbackBonus: number;
  };
  dodgeChain: {
    active: boolean;
    count: number;
    shadowStepActive: boolean;
    moveSpeedMultiplier: number;
  };
}

export const ClutchFeedbackConfig = {
  lowHealthThreshold: 0.25,
  lowHealthMoveSpeedBonus: 0.05,
  lowHealthDamageBonus: 0.1,
  lowHealthParryWindowBonus: 2,
  perfectParryChainThreshold: 3,
  perfectParryChainWindowMs: 5000,
  perfectParryChainCritDuration: 3000,
  dodgeChainThreshold: 3,
  dodgeChainWindowMs: 4000,
  dodgeChainShadowStepDuration: 2500,
  dodgeChainMoveSpeedBonus: 0.25,
} as const;

export const EmptyClutchFeedbackState: ClutchFeedbackState = {
  isLowHealth: false,
  lowHealthStartTime: 0,
  consecutivePerfectParries: 0,
  consecutiveDodges: 0,
  lastPerfectParryTime: 0,
  lastDodgeTime: 0,
  shadowStepActiveUntil: 0,
  guaranteedCritUntil: 0,
};

export function updateClutchFeedbackHealth(
  state: ClutchFeedbackState,
  currentHealth: number,
  maxHealth: number,
  time: number,
): ClutchFeedbackState {
  const healthRatio = currentHealth / maxHealth;
  const isLowHealth = healthRatio < ClutchFeedbackConfig.lowHealthThreshold;

  if (isLowHealth && !state.isLowHealth) {
    return {
      ...state,
      isLowHealth: true,
      lowHealthStartTime: time,
    };
  }

  if (!isLowHealth && state.isLowHealth) {
    return {
      ...state,
      isLowHealth: false,
      lowHealthStartTime: 0,
    };
  }

  return state;
}

export function onPerfectParry(state: ClutchFeedbackState, time: number): ClutchFeedbackState {
  const timeSinceLastParry = time - state.lastPerfectParryTime;
  const isWithinWindow = timeSinceLastParry < ClutchFeedbackConfig.perfectParryChainWindowMs;

  const newCount = isWithinWindow ? state.consecutivePerfectParries + 1 : 1;
  const chainComplete = newCount >= ClutchFeedbackConfig.perfectParryChainThreshold;

  return {
    ...state,
    consecutivePerfectParries: chainComplete ? 0 : newCount,
    lastPerfectParryTime: time,
    guaranteedCritUntil: chainComplete
      ? time + ClutchFeedbackConfig.perfectParryChainCritDuration
      : state.guaranteedCritUntil,
  };
}

export function onDodgeThrough(state: ClutchFeedbackState, time: number): ClutchFeedbackState {
  const timeSinceLastDodge = time - state.lastDodgeTime;
  const isWithinWindow = timeSinceLastDodge < ClutchFeedbackConfig.dodgeChainWindowMs;

  const newCount = isWithinWindow ? state.consecutiveDodges + 1 : 1;
  const chainComplete = newCount >= ClutchFeedbackConfig.dodgeChainThreshold;

  return {
    ...state,
    consecutiveDodges: chainComplete ? 0 : newCount,
    lastDodgeTime: time,
    shadowStepActiveUntil: chainComplete
      ? time + ClutchFeedbackConfig.dodgeChainShadowStepDuration
      : state.shadowStepActiveUntil,
  };
}

export function onTakeDamage(state: ClutchFeedbackState): ClutchFeedbackState {
  return {
    ...state,
    consecutivePerfectParries: 0,
    consecutiveDodges: 0,
  };
}

export function getClutchFeedbackRuntime(state: ClutchFeedbackState, time: number): ClutchFeedbackRuntime {
  const lowHealthActive = state.isLowHealth;
  const perfectParryChainActive = state.consecutivePerfectParries > 0;
  const guaranteedCritActive = time < state.guaranteedCritUntil;
  const dodgeChainActive = state.consecutiveDodges > 0;
  const shadowStepActive = time < state.shadowStepActiveUntil;

  return {
    lowHealthBonus: {
      moveSpeedMultiplier: lowHealthActive ? 1 + ClutchFeedbackConfig.lowHealthMoveSpeedBonus : 1,
      damageMultiplier: lowHealthActive ? 1 + ClutchFeedbackConfig.lowHealthDamageBonus : 1,
      parryWindowBonus: lowHealthActive ? ClutchFeedbackConfig.lowHealthParryWindowBonus : 0,
    },
    perfectParryChain: {
      active: perfectParryChainActive,
      count: state.consecutivePerfectParries,
      guaranteedCrit: guaranteedCritActive,
      knockbackBonus: guaranteedCritActive ? 1.5 : 1,
    },
    dodgeChain: {
      active: dodgeChainActive,
      count: state.consecutiveDodges,
      shadowStepActive,
      moveSpeedMultiplier: shadowStepActive ? 1 + ClutchFeedbackConfig.dodgeChainMoveSpeedBonus : 1,
    },
  };
}
