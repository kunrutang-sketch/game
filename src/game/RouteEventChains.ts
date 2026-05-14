import type { EncounterNodeId } from "./EncounterConfig";
import type { OpportunityRewardEffect } from "./WorldOpportunities";

export type RouteEventChainId = "canalSmuggler" | "templeOath" | "ironTrade";
export type RouteEventChainAmbushCount = 0 | 1 | 2 | 3;

export interface RouteEventChainStepConfig {
  readonly nodeId: EncounterNodeId;
  readonly label: string;
  readonly opportunityLabel: string;
  readonly previewLabel: string;
  readonly riskLabel: string;
  readonly rewardLabel: string;
  readonly detailLabel: string;
  readonly costLabel: string;
  readonly rewardEffect: OpportunityRewardEffect;
  readonly ambushCount: RouteEventChainAmbushCount;
  readonly expiresInMs: number;
  readonly color: number;
}

export interface RouteEventChainConfig {
  readonly id: RouteEventChainId;
  readonly label: string;
  readonly shortLabel: string;
  readonly themeLabel: string;
  readonly previewLabel: string;
  readonly recapLabel: string;
  readonly completionLabel: string;
  readonly steps: readonly RouteEventChainStepConfig[];
}

export interface RouteEventChainPreview {
  readonly chainId: RouteEventChainId;
  readonly chainLabel: string;
  readonly chainShortLabel: string;
  readonly themeLabel: string;
  readonly nodeId: EncounterNodeId;
  readonly stepIndex: number;
  readonly totalSteps: number;
  readonly stepLabel: string;
  readonly opportunityLabel: string;
  readonly progressLabel: string;
  readonly previewLabel: string;
  readonly riskLabel: string;
  readonly rewardLabel: string;
  readonly detailLabel: string;
  readonly costLabel: string;
  readonly summaryLabel: string;
  readonly completionLabel: string;
  readonly rewardEffect: OpportunityRewardEffect;
  readonly ambushCount: RouteEventChainAmbushCount;
  readonly expiresInMs: number;
  readonly color: number;
}

export const RouteEventChainConfigs: Record<RouteEventChainId, RouteEventChainConfig> = {
  canalSmuggler: {
    id: "canalSmuggler",
    label: "运河私货线",
    shortLabel: "私货",
    themeLabel: "运河私货、黑市交接、渡口脱身",
    previewLabel: "开启一条私货支线，把雨巷风险转成烟遁、身法和黑市人情。",
    recapLabel: "运河私货帮你打开湿石捷径和黑市退路。",
    completionLabel: "运河私货线完成：渡口封锁前已稳住烟遁退路。",
    steps: [
      {
        nodeId: "rainCanalTown",
        label: "运河账册",
        opportunityLabel: "私货账册",
        previewLabel: "在钩手封桥前找到运河账册。",
        riskLabel: "风险：窄桥伏击与远程运河标记。",
        rewardLabel: "奖励：烟遁弹与身法路线。",
        detailLabel: "运河接头 / 桥面追击 / 烟遁线索",
        costLabel: "代价: 窄桥伏击 +1 / 52s",
        rewardEffect: { kind: "item", itemId: "smokeBomb", count: 1 },
        ambushCount: 1,
        expiresInMs: 52_000,
        color: 0x5aa897,
      },
      {
        nodeId: "nightMarket",
        label: "黑市交接",
        opportunityLabel: "黑市交接",
        previewLabel: "在夜市摊间交出账册，甩开追踪者。",
        riskLabel: "风险：铃教追击与面具侧袭。",
        rewardLabel: "奖励：私烟账册奇宝。",
        detailLabel: "账册交接 / 市集追击 / 私货人情",
        costLabel: "代价: 市集追击伏击 +2 / 46s",
        rewardEffect: { kind: "treasure", treasureId: "smugglerSmokeLedger" },
        ambushCount: 2,
        expiresInMs: 46_000,
        color: 0xd8a4d6,
      },
      {
        nodeId: "ferryCrossing",
        label: "渡口突围",
        opportunityLabel: "渡口突围",
        previewLabel: "在渡口封锁前借私船脱身。",
        riskLabel: "风险：渡边夹击与刺客收口。",
        rewardLabel: "奖励：永久身法与更稳的脱身节奏。",
        detailLabel: "渡口脱身 / 夹击收口 / 路线节奏回报",
        costLabel: "代价: 渡口夹击伏击 +2 / 42s",
        rewardEffect: { kind: "stat", statId: "speed" },
        ambushCount: 2,
        expiresInMs: 42_000,
        color: 0x7fc7d9,
      },
    ],
  },
  templeOath: {
    id: "templeOath",
    label: "古寺誓约线",
    shortLabel: "誓约",
    themeLabel: "古寺立誓、荒冢回声、封脉代价",
    previewLabel: "接下古寺誓约，把内力压力换成荒冢防守回报。",
    recapLabel: "古寺誓约用内力压力换来守势祝福。",
    completionLabel: "古寺誓约线完成：荒冢回声回应了旧誓。",
    steps: [
      {
        nodeId: "oldTemple",
        label: "旧誓",
        opportunityLabel: "古寺立誓",
        previewLabel: "立下旧誓，让封脉压力进入下一段路线。",
        riskLabel: "风险：封脉耗内与武僧守势。",
        rewardLabel: "奖励：内力恢复与防守起手。",
        detailLabel: "古寺立誓 / 内力压制 / 守势架招",
        costLabel: "代价: 封脉守卫 +1 / 54s",
        rewardEffect: { kind: "restoreQiPercent", ratio: 0.36 },
        ambushCount: 1,
        expiresInMs: 54_000,
        color: 0xd8bd83,
      },
      {
        nodeId: "graveField",
        label: "荒冢回声",
        opportunityLabel: "荒冢回声",
        previewLabel: "在召魂者借誓反噬前回应荒冢回声。",
        riskLabel: "风险：召魂压制与夜主路线回响。",
        rewardLabel: "奖励：誓冢铃奇宝。",
        detailLabel: "荒冢回声 / 召魂压制 / 誓约护身",
        costLabel: "代价: 召魂伏击 +3 / 40s",
        rewardEffect: { kind: "treasure", treasureId: "oathGraveBell" },
        ambushCount: 3,
        expiresInMs: 40_000,
        color: 0xf0a66a,
      },
    ],
  },
  ironTrade: {
    id: "ironTrade",
    label: "铁契商路",
    shortLabel: "铁契",
    themeLabel: "矿契、工坊掮客、山寨截货",
    previewLabel: "开启一份矿契，把远程交叉火力转成武器伤害与控场节奏。",
    recapLabel: "铁契商路把矿契锻成武器压制和控场回报。",
    completionLabel: "铁契商路完成：山寨货队已被你截下。",
    steps: [
      {
        nodeId: "oreCave",
        label: "矿契",
        opportunityLabel: "矿契",
        previewLabel: "在弓手交叉火力下夺下标记矿契。",
        riskLabel: "风险：远程线与蛮兵护送压力。",
        rewardLabel: "奖励：随机秘籍升级。",
        detailLabel: "矿契 / 弓手线 / 武器路线线索",
        costLabel: "代价: 远程护送 +1 / 50s",
        rewardEffect: { kind: "upgradeRandomSkill" },
        ambushCount: 1,
        expiresInMs: 50_000,
        color: 0x8fc7d8,
      },
      {
        nodeId: "hundredTrades",
        label: "工坊掮客",
        opportunityLabel: "工坊掮客",
        previewLabel: "在旗官买走货队前找到工坊掮客。",
        riskLabel: "风险：精英护卫与工坊火线。",
        rewardLabel: "奖励：雷火丸控场爆发。",
        detailLabel: "工坊掮客 / 精英护送 / 控场爆发",
        costLabel: "代价: 指挥护送 +2 / 44s",
        rewardEffect: { kind: "item", itemId: "thunderPellet", count: 1 },
        ambushCount: 2,
        expiresInMs: 44_000,
        color: 0xf0a66a,
      },
      {
        nodeId: "mountainStronghold",
        label: "山寨截货",
        opportunityLabel: "货队截击",
        previewLabel: "在山寨守卫封道前截下货队。",
        riskLabel: "风险：精英护卫与密集混战。",
        rewardLabel: "奖励：矿炉钳奇宝。",
        detailLabel: "货队截击 / 精英守卫 / 锻刃回报",
        costLabel: "代价: 精英护送 +2 / 42s",
        rewardEffect: { kind: "treasure", treasureId: "oreForgeClamp" },
        ambushCount: 2,
        expiresInMs: 42_000,
        color: 0xb9c9a6,
      },
    ],
  },
};

export const RouteEventChainList: readonly RouteEventChainConfig[] = Object.values(RouteEventChainConfigs);

export function getRouteEventChainPreview(
  selectedNodeIds: readonly EncounterNodeId[],
  candidateNodeId: EncounterNodeId,
): RouteEventChainPreview | null {
  for (const chain of RouteEventChainList) {
    const progress = getRouteEventChainProgress(chain, selectedNodeIds);
    const step = chain.steps[progress];
    if (step?.nodeId === candidateNodeId) {
      return createRouteEventChainPreview(chain, progress, step);
    }
  }

  return null;
}

export function getActiveRouteEventChainStep(input: {
  selectedNodeIds: readonly EncounterNodeId[];
  currentNodeId: EncounterNodeId | null;
}): RouteEventChainPreview | null {
  if (!input.currentNodeId || input.selectedNodeIds.length === 0) return null;

  for (const chain of RouteEventChainList) {
    const progress = getRouteEventChainProgress(chain, input.selectedNodeIds);
    if (progress <= 0) continue;
    const stepIndex = progress - 1;
    const step = chain.steps[stepIndex];
    if (step?.nodeId === input.currentNodeId) {
      return createRouteEventChainPreview(chain, stepIndex, step);
    }
  }

  return null;
}

export function getRunRouteEventChainLabels(nodeIds: readonly EncounterNodeId[]): string[] {
  return RouteEventChainList.map((chain) => formatRunRouteEventChainLabel(chain, nodeIds)).filter(
    (label): label is string => Boolean(label),
  );
}

export function describeRouteEventChains(nodeIds: readonly EncounterNodeId[]): string {
  return getRunRouteEventChainLabels(nodeIds).join(" / ");
}

function createRouteEventChainPreview(
  chain: RouteEventChainConfig,
  stepIndex: number,
  step: RouteEventChainStepConfig,
): RouteEventChainPreview {
  const totalSteps = chain.steps.length;
  const progressLabel = `${chain.label} ${stepIndex + 1}/${totalSteps}: ${step.label}`;
  const isCompleteStep = stepIndex + 1 >= totalSteps;
  const summaryLabel = `${progressLabel} / ${step.rewardLabel}`;

  return {
    chainId: chain.id,
    chainLabel: chain.label,
    chainShortLabel: chain.shortLabel,
    themeLabel: chain.themeLabel,
    nodeId: step.nodeId,
    stepIndex,
    totalSteps,
    stepLabel: step.label,
    opportunityLabel: step.opportunityLabel,
    progressLabel,
    previewLabel: `${chain.previewLabel} ${step.previewLabel}`,
    riskLabel: step.riskLabel,
    rewardLabel: step.rewardLabel,
    detailLabel: `${step.detailLabel} / ${step.riskLabel} / ${step.rewardLabel}`,
    costLabel: step.costLabel,
    summaryLabel: isCompleteStep ? `${summaryLabel} / 终点奖励` : summaryLabel,
    completionLabel: chain.completionLabel,
    rewardEffect: step.rewardEffect,
    ambushCount: step.ambushCount,
    expiresInMs: step.expiresInMs,
    color: step.color,
  };
}

function formatRunRouteEventChainLabel(chain: RouteEventChainConfig, nodeIds: readonly EncounterNodeId[]): string {
  const progress = getRouteEventChainProgress(chain, nodeIds);
  if (progress <= 0) return "";
  if (progress >= chain.steps.length) return chain.completionLabel;

  const currentStep = chain.steps[progress - 1];
  const nextStep = chain.steps[progress];
  return `${chain.label} ${progress}/${chain.steps.length}: 已完成${currentStep.label}，下一步${nextStep.label}`;
}

function getRouteEventChainProgress(chain: RouteEventChainConfig, nodeIds: readonly EncounterNodeId[]): number {
  let progress = 0;
  for (const nodeId of nodeIds) {
    if (chain.steps[progress]?.nodeId === nodeId) {
      progress += 1;
    }
    if (progress >= chain.steps.length) break;
  }
  return progress;
}
