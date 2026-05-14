import type { ChainTier } from "../combat/PerfectChainRewards";

export type CombatJuiceEventKind =
  | "perfectParry"
  | "perfectDodge"
  | "stagger"
  | "chainTier"
  | "ultimate"
  | "bossSpecial"
  | "punishWindow"
  | "nightlordPhase"
  | "clutch";

export interface CombatJuiceCue {
  kind: CombatJuiceEventKind;
  label: string;
  detail: string;
  color: number;
  textColor: string;
  pulseRadius: number;
  pulseDurationMs: number;
  shakeDurationMs: number;
  shakeIntensity: number;
  screenWashAlpha: number;
  screenWashDurationMs: number;
  hitStopMs: number;
  hitStopScale: number;
}

export interface CombatJuiceCueInput {
  kind: CombatJuiceEventKind;
  label?: string;
  detail?: string;
  chainCount?: number;
  chainTier?: ChainTier;
}

export interface BuildIdentitySummary {
  title: string;
  subtitle: string;
  detail: string;
  shortLine: string;
  maturityLabel: string;
  archetypeLabel: string;
  behaviorLine: string;
  pressureLine: string;
  nextDecisionLine: string;
  tags: readonly string[];
  accentColor: string;
  accent: number;
}

export interface BuildIdentityInput {
  sectLabel: string;
  sectRole: string;
  weaponLabel: string;
  ultimateLabel?: string;
  characterFantasyLabels?: readonly string[];
  hybridLabels?: readonly string[];
  runTreasureSynergyLabels?: readonly string[];
  skillSynergyLabels?: readonly string[];
  triggerLabels?: readonly string[];
  insightLabels?: readonly string[];
  chainLabels?: readonly string[];
  clutchActive?: boolean;
}

const TierBoost: Record<ChainTier, number> = {
  none: 0,
  iron: 0.28,
  steel: 0.56,
  diamond: 0.86,
};

export function createCombatJuiceCue(input: CombatJuiceCueInput): CombatJuiceCue {
  const chainCount = Math.max(0, Math.round(input.chainCount ?? 0));
  const tier = input.chainTier ?? "none";
  const tierBoost = TierBoost[tier];

  switch (input.kind) {
    case "perfectParry":
      return {
        kind: input.kind,
        label: input.label ?? (chainCount >= 3 ? "完美弹反!" : "弹反!"),
        detail: input.detail ?? formatChainJuiceDetail("反击窗口", chainCount),
        color: 0xf3dfab,
        textColor: "#f3dfab",
        pulseRadius: clamp(52 + chainCount * 5 + tierBoost * 28, 52, 96),
        pulseDurationMs: Math.round(260 + tierBoost * 140),
        shakeDurationMs: Math.round(46 + tierBoost * 38),
        shakeIntensity: 0.0015 + tierBoost * 0.0011,
        screenWashAlpha: chainCount >= 3 ? 0.045 + tierBoost * 0.035 : 0,
        screenWashDurationMs: 220,
        hitStopMs: Math.round(42 + tierBoost * 42),
        hitStopScale: 0.48,
      };
    case "perfectDodge":
      return {
        kind: input.kind,
        label: input.label ?? (chainCount >= 3 ? "极限闪避!" : "闪避!"),
        detail: input.detail ?? formatChainJuiceDetail("身法反打", chainCount),
        color: 0x8fc7d8,
        textColor: "#8fc7d8",
        pulseRadius: clamp(48 + chainCount * 5 + tierBoost * 26, 48, 92),
        pulseDurationMs: Math.round(240 + tierBoost * 130),
        shakeDurationMs: Math.round(36 + tierBoost * 34),
        shakeIntensity: 0.0012 + tierBoost * 0.001,
        screenWashAlpha: chainCount >= 3 ? 0.035 + tierBoost * 0.03 : 0,
        screenWashDurationMs: 210,
        hitStopMs: Math.round(34 + tierBoost * 34),
        hitStopScale: 0.56,
      };
    case "stagger":
      return {
        kind: input.kind,
        label: input.label ?? "破势窗口",
        detail: input.detail ?? "硬直已打开，重击和绝学收益最高",
        color: 0xd8bd83,
        textColor: "#f3dfab",
        pulseRadius: 92,
        pulseDurationMs: 380,
        shakeDurationMs: 70,
        shakeIntensity: 0.002,
        screenWashAlpha: 0.05,
        screenWashDurationMs: 240,
        hitStopMs: 68,
        hitStopScale: 0.46,
      };
    case "chainTier":
      return {
        kind: input.kind,
        label: input.label ?? "连锁升阶",
        detail: input.detail ?? `${Math.max(1, chainCount)} 连完美动作，收益已经滚起来`,
        color: tier === "diamond" ? 0xf8efdc : tier === "steel" ? 0xd8bd83 : 0xf3dfab,
        textColor: tier === "diamond" ? "#f8efdc" : "#f3dfab",
        pulseRadius: tier === "diamond" ? 132 : tier === "steel" ? 112 : 94,
        pulseDurationMs: tier === "diamond" ? 560 : 460,
        shakeDurationMs: tier === "diamond" ? 130 : 96,
        shakeIntensity: tier === "diamond" ? 0.003 : 0.0023,
        screenWashAlpha: tier === "diamond" ? 0.11 : 0.075,
        screenWashDurationMs: tier === "diamond" ? 360 : 300,
        hitStopMs: tier === "diamond" ? 110 : 84,
        hitStopScale: 0.38,
      };
    case "ultimate":
      return {
        kind: input.kind,
        label: input.label ?? "绝学爆发",
        detail: input.detail ?? "这一轮爆发会被写进结算高光",
        color: 0xf3dfab,
        textColor: "#f8efdc",
        pulseRadius: 172,
        pulseDurationMs: 560,
        shakeDurationMs: 150,
        shakeIntensity: 0.0032,
        screenWashAlpha: 0.09,
        screenWashDurationMs: 380,
        hitStopMs: 0,
        hitStopScale: 1,
      };
    case "bossSpecial":
      return {
        kind: input.kind,
        label: input.label ?? "夜主出手",
        detail: input.detail ?? "读前摇，选弹反、闪避或格挡",
        color: 0xd8a4d6,
        textColor: "#f3dfab",
        pulseRadius: 126,
        pulseDurationMs: 420,
        shakeDurationMs: 112,
        shakeIntensity: 0.0024,
        screenWashAlpha: 0.07,
        screenWashDurationMs: 320,
        hitStopMs: 0,
        hitStopScale: 1,
      };
    case "nightlordPhase":
      return {
        kind: input.kind,
        label: input.label ?? "夜主转阶段",
        detail: input.detail ?? "规则换挡，先活下来再抢破绽",
        color: 0xd8a4d6,
        textColor: "#f3dfab",
        pulseRadius: 148,
        pulseDurationMs: 540,
        shakeDurationMs: 150,
        shakeIntensity: 0.003,
        screenWashAlpha: 0.105,
        screenWashDurationMs: 380,
        hitStopMs: 0,
        hitStopScale: 1,
      };
    case "punishWindow":
      return {
        kind: input.kind,
        label: input.label ?? "惩罚窗口",
        detail: input.detail ?? "现在打满爆发",
        color: 0xf0a66a,
        textColor: "#ffdfae",
        pulseRadius: 98,
        pulseDurationMs: 360,
        shakeDurationMs: 58,
        shakeIntensity: 0.0018,
        screenWashAlpha: 0.055,
        screenWashDurationMs: 240,
        hitStopMs: 48,
        hitStopScale: 0.5,
      };
    case "clutch":
      return {
        kind: input.kind,
        label: input.label ?? "绝境回流",
        detail: input.detail ?? "残血进入高压收益，弹反窗口和伤害上扬",
        color: 0xff765f,
        textColor: "#ffb08a",
        pulseRadius: 118,
        pulseDurationMs: 520,
        shakeDurationMs: 130,
        shakeIntensity: 0.0026,
        screenWashAlpha: 0.12,
        screenWashDurationMs: 360,
        hitStopMs: 92,
        hitStopScale: 0.42,
      };
  }
}

export function shouldCelebrateChainTier(chainCount: number): boolean {
  return chainCount === 3 || chainCount === 5 || chainCount === 7;
}

export function createBuildIdentitySummary(input: BuildIdentityInput): BuildIdentitySummary {
  const characterFantasyLabels = cleanLabels(input.characterFantasyLabels, 12);
  const hybridLabels = cleanLabels(input.hybridLabels);
  const treasureLabels = cleanLabels(input.runTreasureSynergyLabels);
  const skillSynergyLabels = cleanLabels(input.skillSynergyLabels);
  const triggerLabels = cleanLabels(input.triggerLabels);
  const chainLabels = cleanLabels(input.chainLabels);
  const insightLabels = cleanLabels(input.insightLabels, 14);
  const clutchLabels = input.clutchActive ? ["绝境回流"] : [];

  const focusTags = uniqueLabels([
    ...hybridLabels,
    ...characterFantasyLabels,
    ...treasureLabels,
    ...skillSynergyLabels,
    ...chainLabels,
    ...triggerLabels,
    ...clutchLabels,
    ...insightLabels,
  ]).slice(0, 5);
  const layerCount = [
    hybridLabels,
    treasureLabels,
    skillSynergyLabels,
    triggerLabels,
    chainLabels,
    clutchLabels,
  ].filter((labels) => labels.length > 0).length;
  const maturityLabel = layerCount >= 4 ? "完全成型" : layerCount >= 2 ? "成型中" : "起手底盘";
  const title = focusTags[0] ?? compactLabel(input.sectRole || input.sectLabel || "未定流派", 16);
  const subtitle = uniqueLabels([
    compactLabel(input.sectLabel, 14),
    compactLabel(input.sectRole, 14),
    compactLabel(input.weaponLabel, 10),
    input.ultimateLabel ? `绝学 ${compactLabel(input.ultimateLabel, 10)}` : "",
  ]).join(" · ");
  const detail =
    focusTags.length > 0 ? `主轴 ${focusTags.slice(0, 3).join(" / ")}` : "主轴还在寻找，先把门派和武器节奏打稳";
  const shortTags = focusTags.length > 0 ? focusTags.slice(0, 3).join(" / ") : compactLabel(input.sectRole, 14);
  const shortLine = `${maturityLabel}: ${shortTags} · ${compactLabel(input.weaponLabel, 10)}`;
  const archetypeLabel = getBuildArchetypeLabel({
    hybridLabels,
    treasureLabels,
    skillSynergyLabels,
    triggerLabels,
    chainLabels,
    clutchLabels,
    sectRole: input.sectRole,
  });
  const behaviorLine = getBuildBehaviorLine({
    archetypeLabel,
    hybridLabels,
    treasureLabels,
    skillSynergyLabels,
    triggerLabels,
    chainLabels,
    clutchActive: input.clutchActive ?? false,
  });
  const pressureLine = getBuildPressureLine({
    archetypeLabel,
    hybridLabels,
    treasureLabels,
    skillSynergyLabels,
    triggerLabels,
    chainLabels,
    focusTags,
  });
  const nextDecisionLine = getBuildNextDecisionLine({
    archetypeLabel,
    hybridLabels,
    treasureLabels,
    skillSynergyLabels,
    triggerLabels,
    chainLabels,
    focusTags,
    sectLabel: input.sectLabel,
    sectRole: input.sectRole,
  });
  const { accentColor, accent } = chooseBuildAccent({
    clutchActive: input.clutchActive ?? false,
    hybridCount: hybridLabels.length,
    treasureCount: treasureLabels.length,
    skillSynergyCount: skillSynergyLabels.length,
    triggerCount: triggerLabels.length,
  });

  return {
    title,
    subtitle,
    detail,
    shortLine,
    maturityLabel,
    archetypeLabel,
    behaviorLine,
    pressureLine,
    nextDecisionLine,
    tags: focusTags,
    accentColor,
    accent,
  };
}

function getBuildArchetypeLabel(input: {
  hybridLabels: readonly string[];
  treasureLabels: readonly string[];
  skillSynergyLabels: readonly string[];
  triggerLabels: readonly string[];
  chainLabels: readonly string[];
  clutchLabels: readonly string[];
  sectRole: string;
}): string {
  if (input.clutchLabels.length > 0) return "残血反打型";
  if (input.hybridLabels.length > 0) return "杂交联动型";
  if (input.triggerLabels.length > 0) return "触发爆发型";
  if (input.skillSynergyLabels.length > 0) return "技能循环型";
  if (input.treasureLabels.length > 0) return "宝物共鸣型";
  if (input.chainLabels.length > 0) return "完美连锁型";
  if (input.sectRole.includes("清场")) return "清场成型型";
  if (input.sectRole.includes("抗压") || input.sectRole.includes("守势")) return "守势反击型";
  if (input.sectRole.includes("机动") || input.sectRole.includes("远程")) return "身法游击型";
  if (input.sectRole.includes("控制")) return "控场压制型";
  return "门派底盘型";
}

function getBuildBehaviorLine(input: {
  archetypeLabel: string;
  hybridLabels: readonly string[];
  treasureLabels: readonly string[];
  skillSynergyLabels: readonly string[];
  triggerLabels: readonly string[];
  chainLabels: readonly string[];
  clutchActive: boolean;
}): string {
  if (input.clutchActive) return "低血量把容错换成反击窗口，靠弹反和闪避翻盘";
  if (input.hybridLabels.length > 0) return `围绕 ${input.hybridLabels[0]} 串起多条收益线`;
  if (input.triggerLabels.length > 0) return `盯住 ${input.triggerLabels[0]} 的触发条件开爆发窗`;
  if (input.skillSynergyLabels.length > 0) return `用 ${input.skillSynergyLabels[0]} 把技能冷却和资源滚起来`;
  if (input.treasureLabels.length > 0) return `靠 ${input.treasureLabels[0]} 抬高本局上限`;
  if (input.chainLabels.length > 0) return `用 ${input.chainLabels[0]} 维持完美动作收益`;
  return `${input.archetypeLabel}，先把门派职责和武器节奏打稳`;
}

function getBuildPressureLine(input: {
  archetypeLabel: string;
  hybridLabels: readonly string[];
  treasureLabels: readonly string[];
  skillSynergyLabels: readonly string[];
  triggerLabels: readonly string[];
  chainLabels: readonly string[];
  focusTags: readonly string[];
}): string {
  if (input.hybridLabels.length > 0) return `压力点: 别让 ${input.hybridLabels[0]} 断线`;
  if (input.triggerLabels.length > 0) return `压力点: 触发窗一断，爆发就掉`;
  if (input.skillSynergyLabels.length > 0) return `压力点: 资源断档会让循环停摆`;
  if (input.treasureLabels.length > 0) return `压力点: 需要继续找能放大宝物的路线`;
  if (input.chainLabels.length > 0) return `压力点: 完美连锁断了就会掉节奏`;
  const focus = input.focusTags[0] ?? input.archetypeLabel;
  return `压力点: 继续把 ${focus} 变成稳定输出`;
}

function getBuildNextDecisionLine(input: {
  archetypeLabel: string;
  hybridLabels: readonly string[];
  treasureLabels: readonly string[];
  skillSynergyLabels: readonly string[];
  triggerLabels: readonly string[];
  chainLabels: readonly string[];
  focusTags: readonly string[];
  sectLabel: string;
  sectRole: string;
}): string {
  if (input.hybridLabels.length > 0) return `下一步优先补 ${input.hybridLabels[0]} 的后半块`;
  if (input.triggerLabels.length > 0) return `下一步找能稳定触发 ${input.triggerLabels[0]} 的路线`;
  if (input.skillSynergyLabels.length > 0) return `下一步补资源或冷却，让 ${input.skillSynergyLabels[0]} 不断档`;
  if (input.treasureLabels.length > 0) return `下一步找同色路线，继续放大 ${input.treasureLabels[0]}`;
  if (input.chainLabels.length > 0) return "下一步继续练弹反/闪避，让连锁进入高阶";
  const focus = input.focusTags[0] ?? compactLabel(input.sectRole || input.sectLabel, 14);
  return `下一步围绕 ${focus} 补第一条核心收益`;
}

function formatChainJuiceDetail(prefix: string, chainCount: number): string {
  if (chainCount <= 1) return prefix;
  return `${prefix} · ${chainCount} 连`;
}

function chooseBuildAccent(input: {
  clutchActive: boolean;
  hybridCount: number;
  treasureCount: number;
  skillSynergyCount: number;
  triggerCount: number;
}): { accentColor: string; accent: number } {
  if (input.clutchActive) return { accentColor: "#ffb08a", accent: 0xffb08a };
  if (input.hybridCount > 0) return { accentColor: "#f3dfab", accent: 0xf3dfab };
  if (input.treasureCount > 0) return { accentColor: "#d8bd83", accent: 0xd8bd83 };
  if (input.skillSynergyCount > 0) return { accentColor: "#8fc7d8", accent: 0x8fc7d8 };
  if (input.triggerCount > 0) return { accentColor: "#d8a4d6", accent: 0xd8a4d6 };
  return { accentColor: "#e9dfc9", accent: 0xe9dfc9 };
}

function cleanLabels(labels: readonly string[] | undefined, maxLength = 18): string[] {
  return uniqueLabels(
    (labels ?? []).map((label) => compactLabel(label, maxLength)).filter((label) => label.length > 0),
  );
}

function uniqueLabels(labels: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const label of labels) {
    const clean = label.replace(/\s+/g, " ").trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

function compactLabel(label: string, maxLength: number): string {
  const clean = label.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, Math.max(1, maxLength - 1))}…`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
