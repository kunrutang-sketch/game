import type { SkillRewardOfferHistory, SkillRewardOption } from "../combat/SkillLoadout";
import { EncounterNodes, type EncounterNodeId, type EncounterRewardKind } from "./EncounterConfig";
import { getNightlordConfig, type NightlordId } from "./NightlordConfig";
import { getNightlordMechanic, getNightlordRouteEchoLabels } from "./NightlordMechanics";

export const OpeningHookDurationMs = 30_000;

export interface OpeningHookState {
  active: boolean;
  title: string;
  objective: string;
  payoff: string;
  nextStep: string;
  countdown: string;
}

export interface OpeningHookInput {
  elapsedMs: number;
  enabled?: boolean;
  sectLabel: string;
  sectRole: string;
  weaponLabel: string;
  ultimateLabel: string;
  nightlordLabel: string;
  routeLabel?: string;
}

export type CombatMomentKind =
  | "perfectParry"
  | "perfectDodge"
  | "stagger"
  | "punishWindow"
  | "ultimate"
  | "bossSpecial"
  | "nightlordPhase";

export interface CombatMomentCue {
  kind: CombatMomentKind;
  label: string;
  detail: string;
  color: string;
  priority: number;
  durationMs: number;
}

export type RunTensionBand = "opening" | "pressing" | "peak" | "clutch" | "finale";

export interface RunTensionState {
  active: boolean;
  band: RunTensionBand;
  title: string;
  label: string;
  detail: string;
  nextAction: string;
  color: string;
  intensity: number;
}

export interface RunTensionInput {
  elapsedMs: number;
  healthRatio: number;
  safeZoneInside: boolean;
  nightTideLabel: string;
  nightlordLabel: string;
  isNightlord: boolean;
  bossHealthRatio?: number | null;
  bossPhase?: number | null;
  decisionActive?: boolean;
  decisionLabel?: string;
  routePressureLabel?: string;
  combatCueActive?: boolean;
  openingHookActive?: boolean;
}

export interface RewardChoicePressureChoice {
  pressureLabel: string;
  pressureDetail: string;
  tradeoffLabel: string;
}

export interface RewardChoicePressureSummary {
  title: string;
  subtitle: string;
  choices: readonly RewardChoicePressureChoice[];
}

export interface NightlordMemorySummary {
  title: string;
  signatureLine: string;
  mechanicLine: string;
  counterLine: string;
  routeEchoLine: string;
}

export type LongTermGrade = "S" | "A" | "B" | "C";

export interface LongTermRunRecord {
  cleared: boolean;
  routeIds: readonly EncounterNodeId[];
  nightlordId: string;
  grade: LongTermGrade;
}

export interface LongTermPursuit {
  title: string;
  label: string;
  progress: string;
  nextGoal: string;
}

const EmptyOpeningHook: OpeningHookState = {
  active: false,
  title: "",
  objective: "",
  payoff: "",
  nextStep: "",
  countdown: "",
};

const NightlordMemoryProfiles: Record<NightlordId, { signature: string; counter: string }> = {
  inkBlade: {
    signature: "分身追刀，真身和影子会把视线切碎",
    counter: "先辨认分身位置，再把爆发交给破势窗口",
  },
  bloodMoonGeneral: {
    signature: "血旗护卫先落地，硬拼本体会被减伤拖死",
    counter: "先清血旗护卫，再贴脸打满重击和绝学",
  },
  emptyTempleAbbot: {
    signature: "封脉会锁住技能格，逼你用身法和弹反破封",
    counter: "先破封再输出，保留一段闪避处理掌印",
  },
};

const GradeRank: Record<LongTermGrade, number> = {
  C: 0,
  B: 1,
  A: 2,
  S: 3,
};

export function createOpeningHookState(input: OpeningHookInput): OpeningHookState {
  const remainingMs = OpeningHookDurationMs - Math.max(0, input.elapsedMs);
  if (input.enabled === false || remainingMs <= 0) return EmptyOpeningHook;

  const routePrefix = input.routeLabel ? `${input.routeLabel}: ` : "";
  return {
    active: true,
    title: "开局30秒钩子",
    objective: `${input.sectLabel} · ${input.sectRole}`,
    payoff: `${input.weaponLabel}先打第一轮节奏，绝学 ${input.ultimateLabel} 为终局铺垫`,
    nextStep: `${routePrefix}${getOpeningNextStep(input.sectRole, input.nightlordLabel)}`,
    countdown: `${Math.ceil(remainingMs / 1000)}s`,
  };
}

export function createCombatMomentCue(input: {
  kind: CombatMomentKind;
  label?: string;
  detail?: string;
  chainCount?: number;
}): CombatMomentCue {
  switch (input.kind) {
    case "perfectParry":
      return {
        kind: input.kind,
        label: input.label ?? "完美弹反",
        detail: input.detail ?? formatChainDetail("弹反", input.chainCount),
        color: "#f3dfab",
        priority: 3,
        durationMs: 980,
      };
    case "perfectDodge":
      return {
        kind: input.kind,
        label: input.label ?? "极限闪避",
        detail: input.detail ?? formatChainDetail("闪避", input.chainCount),
        color: "#8fc7d8",
        priority: 3,
        durationMs: 980,
      };
    case "stagger":
      return {
        kind: input.kind,
        label: input.label ?? "破势窗口",
        detail: input.detail ?? "对手硬直，主力输出现在进场",
        color: "#d8bd83",
        priority: 2,
        durationMs: 920,
      };
    case "punishWindow":
      return {
        kind: input.kind,
        label: input.label ?? "惩罚窗口",
        detail: input.detail ?? "现在爆发，窗口结束前打满",
        color: "#f0a66a",
        priority: 4,
        durationMs: 1320,
      };
    case "ultimate":
      return {
        kind: input.kind,
        label: input.label ?? "绝学爆发",
        detail: input.detail ?? "这一刻应该被玩家记住",
        color: "#f3dfab",
        priority: 5,
        durationMs: 1500,
      };
    case "bossSpecial":
      return {
        kind: input.kind,
        label: input.label ?? "夜主出手",
        detail: input.detail ?? "看清提示，再决定弹反、闪避或格挡",
        color: "#d8a4d6",
        priority: 4,
        durationMs: 1260,
      };
    case "nightlordPhase":
      return {
        kind: input.kind,
        label: input.label ?? "夜主转阶段",
        detail: input.detail ?? "机制换挡，先读本段再抢破绽",
        color: "#d8a4d6",
        priority: 5,
        durationMs: 1600,
      };
  }
}

export function createRunTensionState(input: RunTensionInput): RunTensionState {
  const healthRatio = clamp(input.healthRatio, 0, 1);
  const openingActive = input.openingHookActive ?? input.elapsedMs < OpeningHookDurationMs;
  const routePressureLabel = input.routePressureLabel?.trim() ?? "";
  const decisionActive = input.decisionActive ?? false;
  const decisionLabel = input.decisionLabel?.trim() ?? "";
  const routeLabel = routePressureLabel || decisionLabel;

  if (healthRatio > 0 && healthRatio <= 0.24) {
    return {
      active: true,
      band: "clutch",
      title: "绝境回流",
      label: input.nightlordLabel ? `${input.nightlordLabel} · 残血翻盘` : "残血翻盘",
      detail: "先抢弹反或闪避窗口，再把伤害和容错拉回来",
      nextAction: "优先打出反击窗口",
      color: "#ff765f",
      intensity: 0.96,
    };
  }

  if (input.isNightlord && (input.bossHealthRatio ?? 1) <= 0.28) {
    const phaseLabel = input.bossPhase ? `P${input.bossPhase}` : "终局";
    return {
      active: true,
      band: "finale",
      title: "终局压迫",
      label: routeLabel || `${phaseLabel} · ${input.nightlordLabel}`,
      detail: "夜主已经进入收口区间，每一次出手都在决定结算",
      nextAction: "盯住惩罚窗口，别空换血",
      color: "#d8a4d6",
      intensity: 1,
    };
  }

  if (input.isNightlord && (input.bossPhase ?? 0) >= 3) {
    return {
      active: true,
      band: "peak",
      title: "夜主压场",
      label: `${input.nightlordLabel} · P${input.bossPhase}`,
      detail: routeLabel ? `${routeLabel}，这一段必须边读机制边找输出窗` : "这一段正在抬高容错成本，别只盯血条",
      nextAction: "先读机制，再抢破绽",
      color: "#d8a4d6",
      intensity: 0.9,
    };
  }

  if (!input.safeZoneInside) {
    return {
      active: true,
      band: "peak",
      title: "地图压迫",
      label: input.nightTideLabel,
      detail: routeLabel ? `${routeLabel}，现在进场就是押注` : "当前站位已经把风险推到最前面",
      nextAction: "先回到安全圈",
      color: "#f0a66a",
      intensity: 0.72,
    };
  }

  if (decisionActive) {
    return {
      active: true,
      band: "pressing",
      title: "路线决断",
      label: routeLabel || "临时机会",
      detail: input.routePressureLabel
        ? `${input.routePressureLabel}，这一步会影响后两场的节奏`
        : "这一步会决定后两场怎么打",
      nextAction: "先拿当前收益，再想下一层",
      color: "#f3dfab",
      intensity: 0.56,
    };
  }

  if (openingActive) {
    return {
      active: true,
      band: "opening",
      title: "开场节奏",
      label: "先打稳",
      detail: routeLabel ? `${routeLabel}，先把第一波节奏立住` : "先把手感、站位和第一波节奏立住",
      nextAction: "先站稳，再决定加速",
      color: "#f3dfab",
      intensity: 0.34,
    };
  }

  return {
    active: true,
    band: "pressing",
    title: "节奏推进",
    label: routeLabel || input.nightTideLabel,
    detail: input.isNightlord ? "夜主已经开始挤压容错，接下来每一秒都更值钱" : "现在应该把前面的选择变成真正的构筑闭环",
    nextAction: "继续把打法滚起来",
    color: "#8fc7d8",
    intensity: 0.44,
  };
}

export function createRewardChoicePressureSummary(input: {
  options: readonly SkillRewardOption[];
  rewardKind: EncounterRewardKind;
  randomSkillCount: number;
  hasEmptyRandomSlot: boolean;
  healthRatio: number;
  offerHistory?: SkillRewardOfferHistory;
}): RewardChoicePressureSummary {
  const slotLine = input.hasEmptyRandomSlot
    ? `随机格 ${input.randomSkillCount}/3，新牌直接进构筑`
    : "随机格已满，新牌意味着替换旧路线";
  const urgency = getRewardPressureUrgency(input);

  return {
    title: "今晚三选一",
    subtitle: `${urgency} · 三张只取一张 · ${slotLine}`,
    choices: input.options.map((option) => createRewardChoicePressure(option, input, input.options)),
  };
}

export function createNightlordMemorySummary(input: {
  nightlordId: NightlordId;
  selectedRouteIds?: readonly EncounterNodeId[];
}): NightlordMemorySummary {
  const nightlord = getNightlordConfig(input.nightlordId);
  const mechanic = getNightlordMechanic(input.nightlordId);
  const profile = NightlordMemoryProfiles[input.nightlordId];
  const routeLabels = (input.selectedRouteIds ?? [])
    .map((id) => EncounterNodes[id]?.label ?? id)
    .filter((label) => label.length > 0);
  const routeEchoes = getNightlordRouteEchoLabels(input.nightlordId);
  const routePrefix = routeLabels.length > 0 ? routeLabels.slice(0, 3).join(" / ") : "未改写路线";
  const echoSuffix = routeEchoes.length > 0 ? routeEchoes.slice(0, 2).join(" / ") : "标准终局";

  return {
    title: "夜主记忆",
    signatureLine: `${nightlord.label}: ${profile.signature}`,
    mechanicLine: `${mechanic.keyword} · ${mechanic.label}`,
    counterLine: profile.counter,
    routeEchoLine: `${routePrefix} -> ${echoSuffix}`,
  };
}

export function computeLongTermPursuit(history: readonly LongTermRunRecord[]): LongTermPursuit {
  const runCount = history.length;
  if (runCount === 0) {
    return {
      title: "长期追求",
      label: "留下第一张故事卡",
      progress: "0/1 局",
      nextGoal: "先完整打一局，让结算记录门派、路线变体、夜主和高光",
    };
  }

  const clears = history.filter((run) => run.cleared);
  const clearCount = clears.length;
  const best = getBestGrade(history);

  if (clearCount === 0) {
    return {
      title: "长期追求",
      label: "冲出第一次夜尽天明",
      progress: `${runCount} 局记录 · 尚未通关`,
      nextGoal: `优先稳住 ${getMostCommonRouteLabel(history)} 路线，把终局容错和破绽转化拉起来`,
    };
  }

  const clearedNightlordCount = new Set(clears.map((run) => run.nightlordId)).size;
  if (clearedNightlordCount < 3) {
    return {
      title: "长期追求",
      label: "补齐夜主记忆",
      progress: `${clearedNightlordCount}/3 夜主首胜`,
      nextGoal: "下一次遇到新夜主时，优先记住机制关键词、转阶段规则和破法",
    };
  }

  if (best !== "S") {
    return {
      title: "长期追求",
      label: "冲一张 S 级故事卡",
      progress: `最佳评分 ${best}`,
      nextGoal: `用 ${getMostCommonRouteLabel(history)} 路线把输出、生存、构筑和终战反制同时拉高`,
    };
  }

  return {
    title: "长期追求",
    label: "稳定高分清场",
    progress: `清场 ${clearCount}/${runCount} · 最佳 S`,
    nextGoal: "换门派、换路线变体或换高险赌局，追另一张完全不同的 S 级故事卡",
  };
}

function getOpeningNextStep(sectRole: string, nightlordLabel: string): string {
  if (sectRole.includes("清场")) return `先清第一波杂兵，把连锁和绝学条铺起来，再想 ${nightlordLabel}`;
  if (sectRole.includes("抗压") || sectRole.includes("守势")) return "先稳气血和架势，用格挡或弹反换出反击窗口";
  if (sectRole.includes("机动") || sectRole.includes("远程")) return "先拉开距离，靠身法创造安全输出角度";
  if (sectRole.includes("控制")) return "先锁住精英或远程点，别让场面失控";
  if (sectRole.includes("续航") || sectRole.includes("异常")) return "先让技能循环转起来，别一次性把资源打空";
  return "先打出第一轮稳定节奏，再决定下一条路线赌什么";
}

function formatChainDetail(actionLabel: string, chainCount = 1): string {
  return chainCount > 1 ? `${actionLabel}连锁 ${chainCount}，下一拍收益变高` : `${actionLabel}成功，节奏已经回到你手里`;
}

function getRewardPressureUrgency(input: {
  healthRatio: number;
  offerHistory?: SkillRewardOfferHistory;
  rewardKind: EncounterRewardKind;
}): string {
  if (input.healthRatio > 0 && input.healthRatio <= 0.42) return "血线吃紧，保命牌价值上升";
  if ((input.offerHistory?.offersWithoutDefense ?? 0) >= 2) return "防御牌久未出现，系统在补短板";
  if ((input.offerHistory?.offersWithoutMobility ?? 0) >= 2) return "身法牌久未出现，下一层可能靠走位";
  if (input.rewardKind === "rare") return "稀有节点，适合赌一次方向";
  return "这次选择会决定后两场怎么打";
}

function createRewardChoicePressure(
  option: SkillRewardOption,
  input: {
    hasEmptyRandomSlot: boolean;
    healthRatio: number;
  },
  options: readonly SkillRewardOption[],
): RewardChoicePressureChoice {
  const tradeoffLabel = getRewardTradeoffLabel(option, options);

  if (input.healthRatio > 0 && input.healthRatio <= 0.42 && isStabilizingReward(option)) {
    return {
      pressureLabel: "救命牌",
      pressureDetail: "先把血线和容错救回来，再谈爆发",
      tradeoffLabel,
    };
  }

  if (option.kind === "upgradeSkill") {
    return {
      pressureLabel: "赌升级",
      pressureDetail: "已经有底子，赌下一层倍率直接起飞",
      tradeoffLabel,
    };
  }

  if (option.kind === "newSkill" && !input.hasEmptyRandomSlot) {
    return {
      pressureLabel: "换路豪赌",
      pressureDetail: "要替换旧招，收益更大也更痛",
      tradeoffLabel,
    };
  }

  if (option.kind === "stat") {
    return {
      pressureLabel: "稳底盘",
      pressureDetail: "不占技能格，给整套构筑兜底",
      tradeoffLabel,
    };
  }

  switch (option.category) {
    case "attack":
      return { pressureLabel: "赌爆发", pressureDetail: "下一场清场速度会直接变快", tradeoffLabel };
    case "defense":
      return { pressureLabel: "补抗压", pressureDetail: "把失误成本降下来，适合打夜主", tradeoffLabel };
    case "mobility":
      return { pressureLabel: "赌身法", pressureDetail: "用位移把危险改成输出角度", tradeoffLabel };
    case "control":
      return { pressureLabel: "控场牌", pressureDetail: "让精英和小怪少打出一轮动作", tradeoffLabel };
    case "sustain":
      return { pressureLabel: "续航牌", pressureDetail: "把长线容错和换血能力做起来", tradeoffLabel };
    case "special":
      return { pressureLabel: "变招牌", pressureDetail: "给当前打法开一条新支线", tradeoffLabel };
    case "stat":
      return { pressureLabel: "稳底盘", pressureDetail: "不占技能格，给整套构筑兜底", tradeoffLabel };
  }
}

function getRewardTradeoffLabel(option: SkillRewardOption, options: readonly SkillRewardOption[]): string {
  const alternatives = options.filter((candidate) => candidate !== option).map((candidate) => candidate.categoryLabel);
  const alternativeLine = uniqueLabels(alternatives).slice(0, 2).join(" / ");

  if (option.kind === "upgradeSkill") {
    return alternativeLine ? `放弃 ${alternativeLine} 的新方向` : "放弃其他成长线";
  }

  if (option.kind === "newSkill") {
    return option.category === "defense" || option.category === "sustain" || option.category === "mobility"
      ? "换一张保命位，旧牌位可能被挤掉"
      : "新招会挤压旧路线的熟练度";
  }

  if (option.kind === "stat") {
    return "不占格，但会放慢一拍成型速度";
  }

  if (alternativeLine) {
    return `选它就要放弃 ${alternativeLine}`;
  }

  return "选它就要放弃其他路线";
}

function isStabilizingReward(option: SkillRewardOption): boolean {
  return option.category === "defense" || option.category === "sustain" || option.category === "mobility";
}

function getBestGrade(history: readonly LongTermRunRecord[]): LongTermGrade {
  let best: LongTermGrade = "C";
  for (const run of history) {
    if (GradeRank[run.grade] > GradeRank[best]) best = run.grade;
  }
  return best;
}

function getMostCommonRouteLabel(history: readonly LongTermRunRecord[]): string {
  const counts = new Map<EncounterNodeId, number>();
  for (const run of history) {
    const firstRoute = run.routeIds[0];
    if (firstRoute) counts.set(firstRoute, (counts.get(firstRoute) ?? 0) + 1);
  }

  let topRoute: EncounterNodeId | null = null;
  let topCount = 0;
  for (const [routeId, count] of counts) {
    if (count > topCount) {
      topRoute = routeId;
      topCount = count;
    }
  }

  return topRoute ? (EncounterNodes[topRoute]?.label ?? topRoute) : "首个成型";
}

function uniqueLabels(labels: readonly string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const label of labels) {
    const normalized = label.trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    output.push(normalized);
  }
  return output;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
