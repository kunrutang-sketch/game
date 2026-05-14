import type { SectId } from "../progression/SectBuilds";

export type UltimateSkillId =
  | "tenThousandSwords"
  | "vajraShatter"
  | "dragonSevenStars"
  | "skyNet"
  | "tenThousandVenoms"
  | "universalCompassion";

export interface UltimateSkillConfig {
  readonly id: UltimateSkillId;
  readonly sectId: SectId;
  readonly label: string;
  readonly description: string;
  readonly chargeType: UltimateChargeType;
  readonly chargeThreshold: number;
  readonly castDurationMs: number;
  readonly effectDurationMs: number;
  readonly cooldownMs: number;
}

export type UltimateChargeType =
  | "perfectParry"
  | "damageTaken"
  | "dodgeThrough"
  | "keepDistance"
  | "statusCount"
  | "allyLowHealth";

export interface UltimateSkillState {
  ultimateCharge: number;
  ultimateReady: boolean;
  ultimateCooldownUntil: number;
  ultimateActiveUntil: number;
  ultimateCastingUntil: number;
}

export interface UltimateSkillRuntime {
  damageMultiplier: number;
  poiseMultiplier: number;
  rangeMultiplier: number;
  healAmount: number;
  invulnerable: boolean;
  hyperArmor: boolean;
  slowMotion: boolean;
  screenEffect: "inkWash" | "redTint" | "goldGlow" | null;
}

export const UltimateSkillConfigs: Record<UltimateSkillId, UltimateSkillConfig> = {
  tenThousandSwords: {
    id: "tenThousandSwords",
    sectId: "wanderingSword",
    label: "万剑归宗",
    description: "全屏剑气，每道剑气独立伤害",
    chargeType: "perfectParry",
    chargeThreshold: 3,
    castDurationMs: 1200,
    effectDurationMs: 2000,
    cooldownMs: 45000,
  },
  vajraShatter: {
    id: "vajraShatter",
    sectId: "ironTemple",
    label: "金刚碎岳",
    description: "霸体 + 重击范围3倍 + 击退",
    chargeType: "damageTaken",
    chargeThreshold: 0.6,
    castDurationMs: 800,
    effectDurationMs: 5000,
    cooldownMs: 50000,
  },
  dragonSevenStars: {
    id: "dragonSevenStars",
    sectId: "cloudStep",
    label: "龙穿七星",
    description: "贯穿直线所有敌人 + 额外一段",
    chargeType: "dodgeThrough",
    chargeThreshold: 5,
    castDurationMs: 600,
    effectDurationMs: 1500,
    cooldownMs: 40000,
  },
  skyNet: {
    id: "skyNet",
    sectId: "tangMechanism",
    label: "天罗地网",
    description: "全屏机关陷阱 + 减速 + 中毒",
    chargeType: "keepDistance",
    chargeThreshold: 4000,
    castDurationMs: 1000,
    effectDurationMs: 6000,
    cooldownMs: 55000,
  },
  tenThousandVenoms: {
    id: "tenThousandVenoms",
    sectId: "fiveVenom",
    label: "万蛊噬心",
    description: "引爆所有异常，每层额外伤害",
    chargeType: "statusCount",
    chargeThreshold: 3,
    castDurationMs: 900,
    effectDurationMs: 3000,
    cooldownMs: 42000,
  },
  universalCompassion: {
    id: "universalCompassion",
    sectId: "lotusHealer",
    label: "普度慈航",
    description: "大范围治疗 + 清除异常 + 短暂无敌",
    chargeType: "allyLowHealth",
    chargeThreshold: 0.3,
    castDurationMs: 1100,
    effectDurationMs: 4000,
    cooldownMs: 60000,
  },
};

export const EmptyUltimateSkillState: UltimateSkillState = {
  ultimateCharge: 0,
  ultimateReady: false,
  ultimateCooldownUntil: 0,
  ultimateActiveUntil: 0,
  ultimateCastingUntil: 0,
};

export function getUltimateSkillForSect(sectId: SectId | undefined): UltimateSkillConfig | null {
  if (!sectId) return null;
  const config = Object.values(UltimateSkillConfigs).find((c) => c.sectId === sectId);
  return config ?? null;
}

export function getUltimateSkillRuntime(
  skillId: UltimateSkillId,
  state: UltimateSkillState,
  time: number,
): UltimateSkillRuntime {
  const isActive = time < state.ultimateActiveUntil;
  const isCasting = time < state.ultimateCastingUntil;

  const baseRuntime: UltimateSkillRuntime = {
    damageMultiplier: 1,
    poiseMultiplier: 1,
    rangeMultiplier: 1,
    healAmount: 0,
    invulnerable: false,
    hyperArmor: false,
    slowMotion: false,
    screenEffect: null,
  };

  if (!isActive && !isCasting) return baseRuntime;

  switch (skillId) {
    case "tenThousandSwords":
      return {
        ...baseRuntime,
        damageMultiplier: 2.5,
        rangeMultiplier: 3.0,
        screenEffect: isCasting ? "inkWash" : null,
        slowMotion: isCasting,
      };
    case "vajraShatter":
      return {
        ...baseRuntime,
        damageMultiplier: 1.8,
        poiseMultiplier: 2.0,
        rangeMultiplier: 3.0,
        hyperArmor: isActive,
        screenEffect: isCasting ? "goldGlow" : null,
        slowMotion: isCasting,
      };
    case "dragonSevenStars":
      return {
        ...baseRuntime,
        damageMultiplier: 3.0,
        invulnerable: isActive,
        screenEffect: isCasting ? "inkWash" : null,
        slowMotion: isCasting,
      };
    case "skyNet":
      return {
        ...baseRuntime,
        damageMultiplier: 1.5,
        rangeMultiplier: 5.0,
        screenEffect: isCasting ? "inkWash" : null,
        slowMotion: isCasting,
      };
    case "tenThousandVenoms":
      return {
        ...baseRuntime,
        damageMultiplier: 2.2,
        rangeMultiplier: 2.5,
        screenEffect: isCasting ? "redTint" : null,
        slowMotion: isCasting,
      };
    case "universalCompassion":
      return {
        ...baseRuntime,
        healAmount: 80,
        rangeMultiplier: 4.0,
        invulnerable: isActive,
        screenEffect: isCasting ? "goldGlow" : null,
        slowMotion: isCasting,
      };
    default:
      return baseRuntime;
  }
}

export function addUltimateCharge(
  state: UltimateSkillState,
  config: UltimateSkillConfig,
  amount: number,
  time: number,
): UltimateSkillState {
  if (time < state.ultimateCooldownUntil || time < state.ultimateActiveUntil) {
    return state;
  }
  const newCharge = Math.min(100, state.ultimateCharge + amount);
  const ready = newCharge >= 100;
  return {
    ...state,
    ultimateCharge: newCharge,
    ultimateReady: ready,
  };
}

export function castUltimateSkill(
  state: UltimateSkillState,
  config: UltimateSkillConfig,
  time: number,
): UltimateSkillState {
  if (!state.ultimateReady || time < state.ultimateCooldownUntil) {
    return state;
  }
  return {
    ultimateCharge: 0,
    ultimateReady: false,
    ultimateCooldownUntil: time + config.cooldownMs,
    ultimateActiveUntil: time + config.castDurationMs + config.effectDurationMs,
    ultimateCastingUntil: time + config.castDurationMs,
  };
}

export function updateUltimateChargeFromGameplay(
  state: UltimateSkillState,
  config: UltimateSkillConfig,
  event: UltimateChargeEvent,
  time: number,
): UltimateSkillState {
  let chargeAmount = 0;
  switch (config.chargeType) {
    case "perfectParry":
      if (event.type === "perfectParry") chargeAmount = 100 / config.chargeThreshold;
      break;
    case "damageTaken":
      if (event.type === "damageTaken" && event.maxHealth) {
        const damageRatio = event.damage / event.maxHealth;
        chargeAmount = (damageRatio / config.chargeThreshold) * 100;
      }
      break;
    case "dodgeThrough":
      if (event.type === "dodgeThrough") chargeAmount = 100 / config.chargeThreshold;
      break;
    case "keepDistance":
      if (event.type === "keepDistanceTick" && event.durationMs) {
        chargeAmount = (event.durationMs / config.chargeThreshold) * 100;
      }
      break;
    case "statusCount":
      if (event.type === "statusCount" && event.count) {
        if (event.count >= config.chargeThreshold) chargeAmount = 100;
      }
      break;
    case "allyLowHealth":
      if (event.type === "allyLowHealth" && event.healthRatio !== undefined) {
        if (event.healthRatio <= config.chargeThreshold) chargeAmount = 100;
      }
      break;
  }
  if (chargeAmount > 0) {
    return addUltimateCharge(state, config, chargeAmount, time);
  }
  return state;
}

export type UltimateChargeEvent =
  | { type: "perfectParry" }
  | { type: "damageTaken"; damage: number; maxHealth: number }
  | { type: "dodgeThrough" }
  | { type: "keepDistanceTick"; durationMs: number }
  | { type: "statusCount"; count: number }
  | { type: "allyLowHealth"; healthRatio: number };
