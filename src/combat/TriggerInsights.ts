import type { MartialInsightId } from "./MartialInsights";

export type TriggerInsightId =
  | "bladeWave"
  | "snowStep"
  | "returningWind"
  | "shadowTrail"
  | "shatterCombo"
  | "bloodStand"
  | "venomChain"
  | "ironThorns"
  | "dragonTail"
  | "flawlessRiposte"
  | "predatorPounce"
  | "inkEcho";

export interface TriggerInsightConfig {
  id: TriggerInsightId;
  label: string;
  description: string;
  requiredInsight: MartialInsightId;
  triggerType: TriggerType;
  params: Partial<TriggerInsightParams>;
}

export type TriggerType =
  | "onLightCombo3"
  | "onDodgeWindow"
  | "onPerfectParry"
  | "onShadowStepTrail"
  | "onConsecutiveHit"
  | "onLowHealthBlock"
  | "onStatusSpread"
  | "onGuardCounter"
  | "onCounterWindow"
  | "onRiposteKill"
  | "onEnemyStagger"
  | "onSkillCast";

export interface TriggerInsightParams {
  bladeWaveRange: number;
  bladeWaveDamageMultiplier: number;
  dodgeHeavySpeedMultiplier: number;
  dodgeHeavyWindowMs: number;
  parrySweepArc: number;
  parrySweepRange: number;
  trailDamage: number;
  trailDurationMs: number;
  comboRequiredHits: number;
  comboCritChance: number;
  lowHealthThreshold: number;
  statusSpreadRadius: number;
  thornsDamageRatio: number;
  counterWindowBonusMs: number;
  riposteCooldownRefundMs: number;
  staggerDamageMultiplier: number;
  skillEchoDamageRatio: number;
}

const DefaultTriggerParams: TriggerInsightParams = {
  bladeWaveRange: 180,
  bladeWaveDamageMultiplier: 0.55,
  dodgeHeavySpeedMultiplier: 0.5,
  dodgeHeavyWindowMs: 1500,
  parrySweepArc: 360,
  parrySweepRange: 140,
  trailDamage: 8,
  trailDurationMs: 1800,
  comboRequiredHits: 4,
  comboCritChance: 1,
  lowHealthThreshold: 0.3,
  statusSpreadRadius: 160,
  thornsDamageRatio: 0.35,
  counterWindowBonusMs: 160,
  riposteCooldownRefundMs: 3000,
  staggerDamageMultiplier: 1.45,
  skillEchoDamageRatio: 0.28,
};

export const TriggerInsightConfigs: Record<TriggerInsightId, TriggerInsightConfig> = {
  bladeWave: {
    id: "bladeWave",
    label: "剑气外放",
    description: "轻击第三段释放一道短距离剑气",
    requiredInsight: "sharpEdge",
    triggerType: "onLightCombo3",
    params: {},
  },
  snowStep: {
    id: "snowStep",
    label: "踏雪追魂",
    description: "闪避后 1.5 秒内重击前摇减半",
    requiredInsight: "swiftStep",
    triggerType: "onDodgeWindow",
    params: {},
  },
  returningWind: {
    id: "returningWind",
    label: "回风拂柳",
    description: "完美弹反后下一次轻击变为横扫",
    requiredInsight: "guardingCrane",
    triggerType: "onPerfectParry",
    params: {},
  },
  shadowTrail: {
    id: "shadowTrail",
    label: "影步残心",
    description: "影步穿过敌人时留下持续伤害的墨痕",
    requiredInsight: "riverFootwork",
    triggerType: "onShadowStepTrail",
    params: {},
  },
  shatterCombo: {
    id: "shatterCombo",
    label: "碎骨连打",
    description: "连续命中同一敌人 4 次后第 5 次必暴击",
    requiredInsight: "sunderStance",
    triggerType: "onConsecutiveHit",
    params: {},
  },
  bloodStand: {
    id: "bloodStand",
    label: "血战不退",
    description: "血量低于 30% 时格挡不再消耗架势",
    requiredInsight: "bloodCourage",
    triggerType: "onLowHealthBlock",
    params: {},
  },
  venomChain: {
    id: "venomChain",
    label: "蛊毒传染",
    description: "敌人异常状态结束时传染给最近敌人",
    requiredInsight: "breakingRhythm",
    triggerType: "onStatusSpread",
    params: {},
  },
  ironThorns: {
    id: "ironThorns",
    label: "铁壁荆棘",
    description: "铁壁期间被击中自动反伤",
    requiredInsight: "ironSkin",
    triggerType: "onGuardCounter",
    params: {},
  },
  dragonTail: {
    id: "dragonTail",
    label: "神龙摆尾",
    description: "反击命中后闪避冷却大幅缩减",
    requiredInsight: "guardingCrane",
    triggerType: "onRiposteKill",
    params: {},
  },
  flawlessRiposte: {
    id: "flawlessRiposte",
    label: "无隙反打",
    description: "完美弹反窗口 +160ms，反击伤害提升",
    requiredInsight: "coolMind",
    triggerType: "onCounterWindow",
    params: {},
  },
  predatorPounce: {
    id: "predatorPounce",
    label: "猛虎扑食",
    description: "敌人硬直时对其伤害 +45%",
    requiredInsight: "bloodCourage",
    triggerType: "onEnemyStagger",
    params: {},
  },
  inkEcho: {
    id: "inkEcho",
    label: "墨雨回响",
    description: "释放技能后短暂获得额外内力技伤害加成",
    requiredInsight: "deepFocus",
    triggerType: "onSkillCast",
    params: {},
  },
};

const triggerInsightIdSet = new Set<MartialInsightId>(
  Object.values(TriggerInsightConfigs).map((config) => config.requiredInsight),
);

export function isTriggerInsightBase(insightId: MartialInsightId): boolean {
  return triggerInsightIdSet.has(insightId);
}

export function getTriggerInsightForBase(insightId: MartialInsightId): TriggerInsightConfig | null {
  for (const config of Object.values(TriggerInsightConfigs)) {
    if (config.requiredInsight === insightId) return config;
  }
  return null;
}

export function resolveTriggerInsightParams(config: TriggerInsightConfig): TriggerInsightParams {
  return { ...DefaultTriggerParams, ...config.params };
}

export function getTriggerLabel(id: TriggerInsightId): string {
  return TriggerInsightConfigs[id].label;
}

export function getTriggerDescription(id: TriggerInsightId): string {
  return TriggerInsightConfigs[id].description;
}
