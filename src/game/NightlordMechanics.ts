import type { NightlordId } from "./NightlordConfig";

export type NightlordMechanicId = "shadowClone" | "bloodSacrifice" | "skillSeal" | "none";

export interface NightlordMechanicConfig {
  id: NightlordMechanicId;
  label: string;
  description: string;
  keyword: string;
  unlockPhase: number;
  activePhases: number[];
  params: Partial<NightlordMechanicParams>;
}

export interface NightlordMechanicParams {
  cloneCount: number;
  cloneHealthRatio: number;
  cloneDamageRatio: number;
  sacrificeRequiredKills: number;
  sacrificeDamageReduction: number;
  sealedSlotCount: number;
  sealBreakCondition: string;
  sealBreakDurationMs: number;
}

export interface NightlordPhaseTransition {
  nightlordId: NightlordId;
  phase: number;
  fromHealthPercent: number;
  transitionLabel: string;
  transitionSubtitle: string;
  visualKeyword: string;
  durationMs: number;
  fieldChange: string;
}

export interface NightlordMechanicState {
  mechanicId: NightlordMechanicId;
  active: boolean;
  cloneAlive: boolean;
  sacrificesKilled: number;
  sealedSkillSlot: number | null;
  sealBrokenAtMs: number | null;
}

const _DefaultMechanicParams: NightlordMechanicParams = {
  cloneCount: 1,
  cloneHealthRatio: 0.35,
  cloneDamageRatio: 0.5,
  sacrificeRequiredKills: 3,
  sacrificeDamageReduction: 0.65,
  sealedSlotCount: 1,
  sealBreakCondition: "完美弹反 2 次",
  sealBreakDurationMs: 15000,
};

export const NightlordMechanicConfigs: Record<NightlordId, NightlordMechanicConfig> = {
  inkBlade: {
    id: "shadowClone",
    label: "墨影分身",
    description: "P2 开始分身，真身和分身共享血条但行为不同，分身放剑气、真身突进——需要识别并优先击杀分身",
    keyword: "识别",
    unlockPhase: 2,
    activePhases: [2, 3],
    params: {
      cloneCount: 1,
      cloneHealthRatio: 0.35,
      cloneDamageRatio: 0.5,
    },
  },
  bloodMoonGeneral: {
    id: "bloodSacrifice",
    label: "血祭军旗",
    description: "P2 召唤血旗护卫，护卫存活期间Boss减伤65%，击杀所有护卫后Boss进入破绽状态",
    keyword: "清场",
    unlockPhase: 2,
    activePhases: [2, 3, 4],
    params: {
      sacrificeRequiredKills: 3,
      sacrificeDamageReduction: 0.65,
    },
  },
  emptyTempleAbbot: {
    id: "skillSeal",
    label: "空禅封脉",
    description: "P2 封印玩家随机技能槽，需要用完美弹反/闪避突破封印，破封后 Boss 进入长破绽",
    keyword: "破封",
    unlockPhase: 2,
    activePhases: [2, 3, 4],
    params: {
      sealedSlotCount: 1,
      sealBreakCondition: "完美弹反 2 次",
      sealBreakDurationMs: 15000,
    },
  },
};

export const NightlordPhaseTransitions: NightlordPhaseTransition[] = [
  {
    nightlordId: "inkBlade",
    phase: 2,
    fromHealthPercent: 66,
    transitionLabel: "墨影乍现",
    transitionSubtitle: "夜枭分身潜入暗影",
    visualKeyword: "分身",
    durationMs: 1800,
    fieldChange: "地面墨痕流动加速",
  },
  {
    nightlordId: "inkBlade",
    phase: 3,
    fromHealthPercent: 33,
    transitionLabel: "千刃墨噬",
    transitionSubtitle: "夜枭与分身同步狂攻",
    visualKeyword: "狂攻",
    durationMs: 2000,
    fieldChange: "墨痕覆盖全场，视野短暂收缩",
  },
  {
    nightlordId: "bloodMoonGeneral",
    phase: 2,
    fromHealthPercent: 70,
    transitionLabel: "血旗招展",
    transitionSubtitle: "刀魁召唤血旗护卫",
    visualKeyword: "护卫",
    durationMs: 2200,
    fieldChange: "红色滤镜渐入，地面血纹扩散",
  },
  {
    nightlordId: "bloodMoonGeneral",
    phase: 3,
    fromHealthPercent: 42,
    transitionLabel: "月轮斩",
    transitionSubtitle: "刀魁进入月华强化状态",
    visualKeyword: "强化",
    durationMs: 1800,
    fieldChange: "月华光柱从天而降",
  },
  {
    nightlordId: "bloodMoonGeneral",
    phase: 4,
    fromHealthPercent: 18,
    transitionLabel: "不灭血铠",
    transitionSubtitle: "刀魁燃烧生命，攻速极限提升",
    visualKeyword: "燃烧",
    durationMs: 2400,
    fieldChange: "全场血光脉动，Boss身形巨大化",
  },
  {
    nightlordId: "emptyTempleAbbot",
    phase: 2,
    fromHealthPercent: 75,
    transitionLabel: "掌中佛国",
    transitionSubtitle: "无相僧结印封印技能",
    visualKeyword: "封印",
    durationMs: 2000,
    fieldChange: "场地边缘出现金钟虚影",
  },
  {
    nightlordId: "emptyTempleAbbot",
    phase: 3,
    fromHealthPercent: 50,
    transitionLabel: "经轮倒转",
    transitionSubtitle: "无相僧逆转经轮，内力反噬全场",
    visualKeyword: "反噬",
    durationMs: 2200,
    fieldChange: "金钟收缩，场地限制加剧",
  },
  {
    nightlordId: "emptyTempleAbbot",
    phase: 4,
    fromHealthPercent: 25,
    transitionLabel: "无我之境",
    transitionSubtitle: "无相僧进入无我状态，攻守一体",
    visualKeyword: "无我",
    durationMs: 2400,
    fieldChange: "金钟碎裂，Boss获得金身光环",
  },
];

export function getNightlordMechanic(nightlordId: NightlordId): NightlordMechanicConfig {
  return NightlordMechanicConfigs[nightlordId];
}

export function getNightlordPhaseTransition(nightlordId: NightlordId, phase: number): NightlordPhaseTransition | null {
  return (
    NightlordPhaseTransitions.find(
      (transition) => transition.nightlordId === nightlordId && transition.phase === phase,
    ) ?? null
  );
}

export function getNightlordTransitions(nightlordId: NightlordId): NightlordPhaseTransition[] {
  return NightlordPhaseTransitions.filter((transition) => transition.nightlordId === nightlordId);
}

export function createNightlordMechanicState(): NightlordMechanicState {
  return {
    mechanicId: "none",
    active: false,
    cloneAlive: false,
    sacrificesKilled: 0,
    sealedSkillSlot: null,
    sealBrokenAtMs: null,
  };
}

export function getNightlordMechanicLabel(nightlordId: NightlordId): string {
  const mechanic = NightlordMechanicConfigs[nightlordId];
  return mechanic ? `${mechanic.keyword}·${mechanic.label}` : "无机制";
}

export function getNightlordRouteEchoLabels(nightlordId: NightlordId): string[] {
  const transitions = getNightlordTransitions(nightlordId);
  return transitions.map((t) => `${t.visualKeyword}·${t.transitionLabel}`);
}
