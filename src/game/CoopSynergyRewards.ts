export type CoopAction = "protectAlly" | "simultaneousHit" | "ultimateNearby" | "reviveAlly";

export interface CoopSynergyConfig {
  action: CoopAction;
  label: string;
  description: string;
  allyReward: CoopReward;
  selfReward: CoopReward;
  scoreValue: number;
}

export interface CoopReward {
  healPercent?: number;
  qiRestorePercent?: number;
  damageBuffPercent?: number;
  damageBuffDurationMs?: number;
  moveSpeedBuffPercent?: number;
  moveSpeedBuffDurationMs?: number;
}

export interface CoopEvent {
  action: CoopAction;
  playerId: string;
  allyId: string;
  timestampMs: number;
  label: string;
}

export interface CoopSynergyState {
  recentEvents: CoopEvent[];
  totalScore: number;
  partnerId: string | null;
  partnerLabel: string | null;
  protectCount: number;
  comboHitCount: number;
  ultimateSynergyCount: number;
  reviveCount: number;
}

export const CoopSynergyConfigs: CoopSynergyConfig[] = [
  {
    action: "protectAlly",
    label: "援护",
    description: "在队友残血时挡下攻击",
    allyReward: { healPercent: 0.08 },
    selfReward: { damageBuffPercent: 0.1, damageBuffDurationMs: 6000 },
    scoreValue: 15,
  },
  {
    action: "simultaneousHit",
    label: "合击",
    description: "两人同时命中同一敌人",
    allyReward: { damageBuffPercent: 0.12, damageBuffDurationMs: 4000 },
    selfReward: { damageBuffPercent: 0.12, damageBuffDurationMs: 4000 },
    scoreValue: 10,
  },
  {
    action: "ultimateNearby",
    label: "绝响共鸣",
    description: "队友释放绝学时你在附近",
    allyReward: { qiRestorePercent: 0.2 },
    selfReward: { moveSpeedBuffPercent: 0.15, moveSpeedBuffDurationMs: 8000 },
    scoreValue: 20,
  },
  {
    action: "reviveAlly",
    label: "舍身相救",
    description: "扶起倒地队友",
    allyReward: { healPercent: 0.45 },
    selfReward: { healPercent: 0.1, qiRestorePercent: 0.15 },
    scoreValue: 25,
  },
];

export function createCoopSynergyState(): CoopSynergyState {
  return {
    recentEvents: [],
    totalScore: 0,
    partnerId: null,
    partnerLabel: null,
    protectCount: 0,
    comboHitCount: 0,
    ultimateSynergyCount: 0,
    reviveCount: 0,
  };
}

export function recordCoopEvent(
  state: CoopSynergyState,
  action: CoopAction,
  playerId: string,
  allyId: string,
  timestampMs: number,
): CoopSynergyState {
  const config = CoopSynergyConfigs.find((c) => c.action === action);
  if (!config) return state;

  const event: CoopEvent = {
    action,
    playerId,
    allyId,
    timestampMs,
    label: config.label,
  };

  const recentEvents = [event, ...state.recentEvents].slice(0, 20);

  const counters: Partial<Record<CoopAction, keyof CoopSynergyState>> = {
    protectAlly: "protectCount",
    simultaneousHit: "comboHitCount",
    ultimateNearby: "ultimateSynergyCount",
    reviveAlly: "reviveCount",
  };

  const counterKey = counters[action] as keyof CoopSynergyState | undefined;
  const updated = { ...state, recentEvents, totalScore: state.totalScore + config.scoreValue };
  if (counterKey && typeof updated[counterKey] === "number") {
    (updated as Record<string, unknown>)[counterKey] = (state[counterKey] as number) + 1;
  }

  return updated;
}

export function getCoopAllyReward(action: CoopAction): CoopReward {
  return CoopSynergyConfigs.find((c) => c.action === action)?.allyReward ?? {};
}

export function getCoopSelfReward(action: CoopAction): CoopReward {
  return CoopSynergyConfigs.find((c) => c.action === action)?.selfReward ?? {};
}

export function getCoopSummary(state: CoopSynergyState): string[] {
  const lines: string[] = [];
  if (state.totalScore === 0) return ["本局无协同事件"];

  lines.push(`协同总分: ${state.totalScore}`);
  if (state.protectCount > 0) lines.push(`援护: ${state.protectCount}次`);
  if (state.comboHitCount > 0) lines.push(`合击: ${state.comboHitCount}次`);
  if (state.ultimateSynergyCount > 0) lines.push(`绝响共鸣: ${state.ultimateSynergyCount}次`);
  if (state.reviveCount > 0) lines.push(`舍身相救: ${state.reviveCount}次`);

  const topAction = Object.entries({
    protectAlly: state.protectCount,
    simultaneousHit: state.comboHitCount,
    ultimateNearby: state.ultimateSynergyCount,
    reviveAlly: state.reviveCount,
  }).sort(([, a], [, b]) => b - a)[0];

  if (topAction && topAction[1] > 0) {
    const config = CoopSynergyConfigs.find((c) => c.action === topAction[0]);
    if (config) lines.push(`最佳搭档动作: ${config.label}`);
  }

  return lines;
}
