export type ChainType = "perfectParry" | "perfectDodge";

export interface ChainState {
  parryChain: number;
  dodgeChain: number;
  parryChainPeak: number;
  dodgeChainPeak: number;
  lastParryAtMs: number | null;
  lastDodgeAtMs: number | null;
}

export interface ChainReward {
  type: ChainType;
  chainCount: number;
  tier: ChainTier;
  label: string;
  effect: string;
  effectLabel: string;
}

export type ChainTier = "none" | "iron" | "steel" | "diamond";

export interface ChainConfig {
  chainWindowMs: number;
  tiers: Record<ChainTier, ChainTierConfig>;
}

export interface ChainTierConfig {
  requiredCount: number;
  label: string;
  damageBonus: number;
  poiseDamageBonus: number;
  specialEffect?: string;
}

const DefaultChainConfig: ChainConfig = {
  chainWindowMs: 3000,
  tiers: {
    none: { requiredCount: 0, label: "", damageBonus: 0, poiseDamageBonus: 0 },
    iron: { requiredCount: 3, label: "铁壁连防", damageBonus: 0.15, poiseDamageBonus: 0.1 },
    steel: {
      requiredCount: 5,
      label: "无隙通明",
      damageBonus: 0.3,
      poiseDamageBonus: 0.2,
      specialEffect: "nextHeavyFree",
    },
    diamond: {
      requiredCount: 7,
      label: "天衣无缝",
      damageBonus: 0.5,
      poiseDamageBonus: 0.35,
      specialEffect: "timeSlow2s",
    },
  },
};

export function createChainState(): ChainState {
  return {
    parryChain: 0,
    dodgeChain: 0,
    parryChainPeak: 0,
    dodgeChainPeak: 0,
    lastParryAtMs: null,
    lastDodgeAtMs: null,
  };
}

export function recordPerfectParry(state: ChainState, nowMs: number, config: Partial<ChainConfig> = {}): ChainState {
  const cfg = { ...DefaultChainConfig, ...config };
  const withinWindow = state.lastParryAtMs !== null && nowMs - state.lastParryAtMs < cfg.chainWindowMs;
  const chain = withinWindow ? state.parryChain + 1 : 1;
  return {
    ...state,
    parryChain: chain,
    parryChainPeak: Math.max(state.parryChainPeak, chain),
    lastParryAtMs: nowMs,
  };
}

export function recordPerfectDodge(state: ChainState, nowMs: number, config: Partial<ChainConfig> = {}): ChainState {
  const cfg = { ...DefaultChainConfig, ...config };
  const withinWindow = state.lastDodgeAtMs !== null && nowMs - state.lastDodgeAtMs < cfg.chainWindowMs;
  const chain = withinWindow ? state.dodgeChain + 1 : 1;
  return {
    ...state,
    dodgeChain: chain,
    dodgeChainPeak: Math.max(state.dodgeChainPeak, chain),
    lastDodgeAtMs: nowMs,
  };
}

export function decayChains(state: ChainState, nowMs: number, config: Partial<ChainConfig> = {}): ChainState {
  const cfg = { ...DefaultChainConfig, ...config };
  return {
    ...state,
    parryChain: state.lastParryAtMs !== null && nowMs - state.lastParryAtMs >= cfg.chainWindowMs ? 0 : state.parryChain,
    dodgeChain: state.lastDodgeAtMs !== null && nowMs - state.lastDodgeAtMs >= cfg.chainWindowMs ? 0 : state.dodgeChain,
  };
}

export function getChainReward(state: ChainState, type: ChainType, config: Partial<ChainConfig> = {}): ChainReward {
  const cfg = { ...DefaultChainConfig, ...config };
  const count = type === "perfectParry" ? state.parryChain : state.dodgeChain;
  const tier = getChainTier(count, cfg);
  const effect = cfg.tiers[tier].specialEffect ?? "";
  return {
    type,
    chainCount: count,
    tier,
    label: cfg.tiers[tier].label,
    effect,
    effectLabel: getChainEffectLabel(effect),
  };
}

export function getChainDamageBonus(state: ChainState, config: Partial<ChainConfig> = {}): number {
  const cfg = { ...DefaultChainConfig, ...config };
  const parryTier = getChainTier(state.parryChain, cfg);
  const dodgeTier = getChainTier(state.dodgeChain, cfg);
  return cfg.tiers[parryTier].damageBonus + cfg.tiers[dodgeTier].damageBonus;
}

export function getChainPeaks(state: ChainState): { parryPeak: number; dodgePeak: number } {
  return { parryPeak: state.parryChainPeak, dodgePeak: state.dodgeChainPeak };
}

export function isChainSpecialActive(state: ChainState, type: ChainType, config: Partial<ChainConfig> = {}): boolean {
  const reward = getChainReward(state, type, config);
  return reward.tier === "steel" || reward.tier === "diamond";
}

export function getChainEffectLabel(effect: string): string {
  switch (effect) {
    case "nextHeavyFree":
      return "下一重击免费";
    case "timeSlow2s":
      return "时缓 2s";
    default:
      return "";
  }
}

function getChainTier(count: number, config: ChainConfig): ChainTier {
  if (count >= config.tiers.diamond.requiredCount) return "diamond";
  if (count >= config.tiers.steel.requiredCount) return "steel";
  if (count >= config.tiers.iron.requiredCount) return "iron";
  return "none";
}
