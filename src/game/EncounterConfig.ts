import {
  EnemyTacticalFamilies,
  GrowthConfig,
  getEnemyEliteVariantConfig,
  getEnemyTacticalProfile,
  isEliteEnemyKind,
  type EnemyKind,
  type EnemyTacticalFamily,
} from "../config/GameConfig";
import { RunBalance, getNightlordWaveNumber } from "./RunBalance";

export const RunEncounterCount = RunBalance.structure.routeEncounterCount;
export const NightlordWaveNumber = getNightlordWaveNumber();

export type WatchStageId = "firstWatch" | "secondWatch" | "thirdWatch" | "finalWatch";

export interface WatchStageConfig {
  id: WatchStageId;
  label: string;
  shortLabel: string;
}

export const WatchStages: readonly WatchStageConfig[] = [
  { id: "firstWatch", label: "初更", shortLabel: "一更" },
  { id: "secondWatch", label: "二更", shortLabel: "二更" },
  { id: "thirdWatch", label: "三更", shortLabel: "三更" },
  { id: "finalWatch", label: "终更", shortLabel: "终更" },
];

export type EncounterRewardKind = "attack" | "defense" | "qi" | "mobility" | "supply" | "rare";

export const EncounterRewardLabels: Record<EncounterRewardKind, string> = {
  attack: "攻势",
  defense: "守势",
  qi: "内功",
  mobility: "身法",
  supply: "补给",
  rare: "奇遇",
};

export type EncounterRisk = 1 | 2 | 3;

export type EncounterNodeId =
  | "mountainStronghold"
  | "oldTemple"
  | "medicineShop"
  | "oreCave"
  | "ferryCrossing"
  | "rainCanalTown"
  | "graveField"
  | "nightMarket"
  | "hundredTrades";

export type EnemySpawn = readonly [EnemyKind, number, number];

export interface EncounterCombatProfile {
  nodeId: EncounterNodeId;
  encounterIndex: number;
  variantId: EncounterVariantId;
  variantLabel: string;
  variantDetailLabel: string;
  compositionId: EncounterCompositionId;
  compositionLabel: string;
  compositionDetailLabel: string;
  compositionCounterplayLabel: string;
  familyCounts: Record<EnemyTacticalFamily, number>;
  primaryFamilyLabel: string;
  eliteVariantCount: number;
  eliteVariantLabels: string[];
  baseSpawnCount: number;
  spawnCount: number;
  eliteCount: number;
  addedEliteCount: number;
  densityBonusCount: number;
  supplySoftened: boolean;
  formationLabel: string;
  operationPressureLabel: string;
}

export type EncounterVariantId = "standard" | "frontline" | "flank" | "spread";
export type EncounterCompositionId =
  | "assaultVanguard"
  | "shieldLine"
  | "marksmanCrossfire"
  | "disruptorPincer"
  | "canalCrossfire"
  | "summoningRitual"
  | "eliteCommand";

interface EncounterVariantConfig {
  id: EncounterVariantId;
  label: string;
  detailLabel: string;
}

interface EncounterCompositionConfig {
  id: EncounterCompositionId;
  label: string;
  detailLabel: string;
  counterplayLabel: string;
  reinforcementPool: readonly EnemyKind[];
}

export interface EncounterNodeConfig {
  id: EncounterNodeId;
  label: string;
  description: string;
  risk: EncounterRisk;
  rewardKind: EncounterRewardKind;
  enemyTheme: readonly EnemyKind[];
  spawns: readonly [readonly EnemySpawn[], readonly EnemySpawn[], readonly EnemySpawn[]];
  nightlordAddSpawns: readonly EnemySpawn[];
}

export interface RouteOption {
  node: EncounterNodeConfig;
  watch: WatchStageConfig;
  rewardLabel: string;
  riskLabel: string;
}

const riskLabels: Record<EncounterRisk, string> = {
  1: "低危",
  2: "险地",
  3: "死局",
};

export const RouteRestHealRatios: Record<EncounterRewardKind, number> = {
  attack: GrowthConfig.restHealRatio,
  defense: GrowthConfig.restHealRatio + 0.04,
  qi: GrowthConfig.restHealRatio,
  mobility: GrowthConfig.restHealRatio,
  supply: GrowthConfig.restHealRatio + 0.15,
  rare: GrowthConfig.restHealRatio,
};

const HighRiskEliteAmbushes: Partial<Record<EncounterNodeId, readonly [EnemySpawn, EnemySpawn, EnemySpawn]>> = {
  graveField: [
    ["eliteBellCultist", 0, 310],
    ["shaolinTraitor", 340, -40],
    ["elitePoisonHermit", 0, -360],
  ],
};

const EncounterVariants: readonly EncounterVariantConfig[] = [
  {
    id: "standard",
    label: "常规阵",
    detailLabel: "按原始站位压进",
  },
  {
    id: "frontline",
    label: "压前阵",
    detailLabel: "前排更密，逼你先拆正面",
  },
  {
    id: "flank",
    label: "夹击阵",
    detailLabel: "侧翼拉开，要求先读角度",
  },
  {
    id: "spread",
    label: "散线阵",
    detailLabel: "站位更散，要求补追击和转身",
  },
];

const EncounterCompositions: Record<EncounterNodeId, EncounterCompositionConfig> = {
  mountainStronghold: {
    id: "assaultVanguard",
    label: "突击前锋",
    detailLabel: "冲锋敌逼迫早移动，旗官或铁卫压住阵心",
    counterplayLabel: "先拉开冲锋，再破阵心精英",
    reinforcementPool: ["rogueSwordsman", "eliteBannerCaptain", "eliteIronGuard", "jinyiGuard"],
  },
  oldTemple: {
    id: "shieldLine",
    label: "盾线压阵",
    detailLabel: "护卫与武僧替术士撑开空间",
    counterplayLabel: "先打架势伤害，再换血",
    reinforcementPool: ["fallenMonk", "shaolinTraitor", "eliteIronGuard", "talismanDaoist"],
  },
  medicineShop: {
    id: "disruptorPincer",
    label: "扰袭夹击",
    detailLabel: "轻敌会把注意力从补给目标上拉走",
    counterplayLabel: "先清侧翼，再拿补给",
    reinforcementPool: ["flowerThief", "boatHookRogue", "elitePoisonHermit", "raider"],
  },
  oreCave: {
    id: "marksmanCrossfire",
    label: "远程交叉火力",
    detailLabel: "远程线惩罚直线突进，蛮兵堵住中路",
    counterplayLabel: "斜线进场，先压弓手",
    reinforcementPool: ["archer", "tangmenDefector", "eliteRedArcher", "brute"],
  },
  ferryCrossing: {
    id: "disruptorPincer",
    label: "影袭夹击",
    detailLabel: "刺客与游斗敌从分裂角度进攻",
    counterplayLabel: "吃过第一刺后立刻移动",
    reinforcementPool: ["assassin", "tombTraitor", "eliteShadowAssassin", "emeiRenegade"],
  },
  rainCanalTown: {
    id: "canalCrossfire",
    label: "运河桥交叉火力",
    detailLabel: "钩手和长视线会压缩湿桥入口",
    counterplayLabel: "斜穿桥面，先破远程，再打钩手收招",
    reinforcementPool: ["boatHookRogue", "qinStringKiller", "eliteRedArcher", "eliteShadowAssassin"],
  },
  graveField: {
    id: "summoningRitual",
    label: "仪式压场",
    detailLabel: "召魂者和毒系精英若放任，会把战斗滚大",
    counterplayLabel: "先断铃声和符术",
    reinforcementPool: ["wuxingAcolyte", "talismanDaoist", "eliteBellCultist", "elitePoisonHermit"],
  },
  nightMarket: {
    id: "summoningRitual",
    label: "夜市咒圈",
    detailLabel: "机关、铃声与刺客叠出多层压力",
    counterplayLabel: "先断铃，再追面具",
    reinforcementPool: ["miaoBellGushi", "operaMaskAssassin", "eliteBellCultist", "eliteShadowAssassin"],
  },
  hundredTrades: {
    id: "eliteCommand",
    label: "指挥亲卫",
    detailLabel: "旗官会加速远程与护卫的混合压力",
    counterplayLabel: "先拆旗，再打正线",
    reinforcementPool: ["eliteBannerCaptain", "eliteRedArcher", "mechanismBoxAgent", "saltPoleFighter"],
  },
};

export const EncounterNodes: Record<EncounterNodeId, EncounterNodeConfig> = {
  mountainStronghold: {
    id: "mountainStronghold",
    label: "山寨",
    description: "近战杂兵多，适合滚攻击类顿悟。",
    risk: 2,
    rewardKind: "attack",
    enemyTheme: ["raider", "rogueSwordsman", "brute", "beggarGangRogue", "wudangOutcast", "eliteBannerCaptain"],
    spawns: [
      [
        ["raider", -310, -120],
        ["raider", 290, -90],
        ["rogueSwordsman", 0, -260],
      ],
      [
        ["raider", -380, -80],
        ["raider", 360, -60],
        ["brute", 0, -270],
        ["wudangOutcast", -40, 220],
      ],
      [
        ["brute", -250, -170],
        ["rogueSwordsman", 260, -170],
        ["raider", -380, 120],
        ["raider", 380, 120],
        ["beggarGangRogue", 20, 260],
      ],
    ],
    nightlordAddSpawns: [
      ["raider", -230, 120],
      ["raider", 230, 120],
    ],
  },
  oldTemple: {
    id: "oldTemple",
    label: "古寺",
    description: "武僧重敌压架势，奖励偏防守和内功。",
    risk: 2,
    rewardKind: "defense",
    enemyTheme: ["fallenMonk", "shaolinTraitor", "brute", "wuxingAcolyte", "eliteIronGuard"],
    spawns: [
      [
        ["shaolinTraitor", -230, -160],
        ["raider", 260, -130],
        ["wuxingAcolyte", 0, 210],
      ],
      [
        ["shaolinTraitor", -270, -140],
        ["brute", 280, -120],
        ["wuxingAcolyte", -80, 230],
        ["raider", 220, 230],
      ],
      [
        ["shaolinTraitor", -300, -180],
        ["fallenMonk", 300, -150],
        ["brute", 0, -300],
        ["wuxingAcolyte", -260, 210],
        ["wuxingAcolyte", 260, 210],
      ],
    ],
    nightlordAddSpawns: [["shaolinTraitor", 0, 210]],
  },
  medicineShop: {
    id: "medicineShop",
    label: "药铺",
    description: "补给收益高，战斗压力较低。",
    risk: 1,
    rewardKind: "supply",
    enemyTheme: ["raider", "flowerThief", "beggarGangRogue", "elitePoisonHermit"],
    spawns: [
      [
        ["raider", -260, -120],
        ["flowerThief", 250, -90],
      ],
      [
        ["beggarGangRogue", -310, -130],
        ["raider", 320, -110],
        ["flowerThief", 0, 220],
      ],
      [
        ["flowerThief", -270, -140],
        ["flowerThief", 270, -130],
        ["raider", -120, 220],
        ["rogueSwordsman", 160, 230],
      ],
    ],
    nightlordAddSpawns: [],
  },
  oreCave: {
    id: "oreCave",
    label: "矿洞",
    description: "重敌和弓手混编，奖励偏武器强化。",
    risk: 2,
    rewardKind: "attack",
    enemyTheme: ["brute", "archer", "tangmenDefector", "raider", "eliteRedArcher"],
    spawns: [
      [
        ["brute", 0, -240],
        ["raider", -260, 80],
        ["tangmenDefector", 280, 120],
      ],
      [
        ["brute", -210, -180],
        ["brute", 210, -170],
        ["tangmenDefector", -330, 150],
        ["raider", 330, 130],
      ],
      [
        ["brute", -280, -180],
        ["brute", 280, -170],
        ["archer", -360, 170],
        ["archer", 360, 170],
        ["rogueSwordsman", 0, 250],
      ],
    ],
    nightlordAddSpawns: [["brute", 0, 240]],
  },
  ferryCrossing: {
    id: "ferryCrossing",
    label: "渡口",
    description: "快敌突袭多，奖励偏身法和爆发。",
    risk: 2,
    rewardKind: "mobility",
    enemyTheme: ["assassin", "flowerThief", "emeiRenegade", "tombTraitor", "rogueSwordsman", "eliteShadowAssassin"],
    spawns: [
      [
        ["emeiRenegade", -240, -140],
        ["assassin", 250, -110],
        ["raider", 0, 230],
      ],
      [
        ["assassin", -300, -150],
        ["tombTraitor", 300, -140],
        ["rogueSwordsman", -150, 230],
        ["raider", 170, 230],
      ],
      [
        ["assassin", -330, -170],
        ["assassin", 330, -150],
        ["emeiRenegade", -260, 180],
        ["tombTraitor", 260, 180],
        ["rogueSwordsman", 0, -300],
      ],
    ],
    nightlordAddSpawns: [
      ["assassin", -220, 160],
      ["flowerThief", 220, 160],
    ],
  },
  rainCanalTown: {
    id: "rainCanalTown",
    label: "雨巷运河",
    description: "湿石巷、窄桥和市棚视线交错，奖励偏身法、控制和补给奇遇。",
    risk: 2,
    rewardKind: "mobility",
    enemyTheme: [
      "boatHookRogue",
      "ironUmbrellaGuest",
      "qinStringKiller",
      "saltPoleFighter",
      "tangmenDefector",
      "mechanismBoxAgent",
      "eliteRedArcher",
      "eliteShadowAssassin",
    ],
    spawns: [
      [
        ["boatHookRogue", -260, -130],
        ["ironUmbrellaGuest", 260, -130],
        ["qinStringKiller", 0, 240],
      ],
      [
        ["boatHookRogue", -310, -150],
        ["saltPoleFighter", 300, -125],
        ["tangmenDefector", -90, 245],
        ["ironUmbrellaGuest", 240, 230],
      ],
      [
        ["saltPoleFighter", -280, -180],
        ["ironUmbrellaGuest", 260, -160],
        ["qinStringKiller", -360, 130],
        ["mechanismBoxAgent", 360, 150],
        ["boatHookRogue", 0, 270],
      ],
    ],
    nightlordAddSpawns: [
      ["boatHookRogue", -220, 160],
      ["qinStringKiller", 220, 160],
    ],
  },
  graveField: {
    id: "graveField",
    label: "乱葬岗",
    description: "混合精英和术士，风险最高但稀有奖励多。",
    risk: 3,
    rewardKind: "rare",
    enemyTheme: ["wuxingAcolyte", "tangmenDefector", "tombTraitor", "shaolinTraitor", "eliteBellCultist"],
    spawns: [
      [
        ["wuxingAcolyte", 0, -250],
        ["tombTraitor", -260, 110],
        ["raider", 270, 120],
      ],
      [
        ["wuxingAcolyte", -250, -160],
        ["wuxingAcolyte", 250, -140],
        ["tombTraitor", -290, 180],
        ["shaolinTraitor", 180, 220],
      ],
      [
        ["shaolinTraitor", -250, -190],
        ["wuxingAcolyte", 250, -190],
        ["tombTraitor", -350, 120],
        ["flowerThief", 350, 120],
        ["brute", 0, 260],
      ],
    ],
    nightlordAddSpawns: [
      ["wuxingAcolyte", -240, 180],
      ["tombTraitor", 240, 180],
    ],
  },
  nightMarket: {
    id: "nightMarket",
    label: "夜市",
    description: "奇门江湖客混杂，伞、钩、蛊、香与铁箱打法差异很大。",
    risk: 2,
    rewardKind: "rare",
    enemyTheme: [
      "ironUmbrellaGuest",
      "operaMaskAssassin",
      "miaoBellGushi",
      "boatHookRogue",
      "escortBoxBrute",
      "whiteLotusEnvoy",
      "eliteBellCultist",
      "eliteShadowAssassin",
    ],
    spawns: [
      [
        ["ironUmbrellaGuest", -280, -150],
        ["boatHookRogue", 280, -130],
        ["operaMaskAssassin", 0, 220],
      ],
      [
        ["miaoBellGushi", -330, -140],
        ["escortBoxBrute", 270, -120],
        ["whiteLotusEnvoy", -120, 230],
        ["boatHookRogue", 260, 230],
      ],
      [
        ["escortBoxBrute", -260, -180],
        ["ironUmbrellaGuest", 260, -170],
        ["operaMaskAssassin", -330, 150],
        ["boatHookRogue", 330, 150],
        ["miaoBellGushi", -120, 280],
        ["whiteLotusEnvoy", 120, 280],
      ],
    ],
    nightlordAddSpawns: [
      ["ironUmbrellaGuest", -220, 160],
      ["whiteLotusEnvoy", 220, 160],
    ],
  },
  hundredTrades: {
    id: "hundredTrades",
    label: "百业暗市",
    description: "缇骑、胡刀、机关、琴弦、盐帮和纸符同场压阵，轮廓与节奏差异明显。",
    risk: 2,
    rewardKind: "rare",
    enemyTheme: [
      "jinyiGuard",
      "xiyuBladeNomad",
      "mechanismBoxAgent",
      "qinStringKiller",
      "saltPoleFighter",
      "talismanDaoist",
      "eliteBannerCaptain",
      "eliteRedArcher",
    ],
    spawns: [
      [
        ["jinyiGuard", -280, -150],
        ["saltPoleFighter", 280, -130],
        ["qinStringKiller", 0, 220],
      ],
      [
        ["xiyuBladeNomad", -320, -150],
        ["mechanismBoxAgent", 300, -120],
        ["talismanDaoist", -110, 230],
        ["saltPoleFighter", 260, 230],
      ],
      [
        ["jinyiGuard", -320, -170],
        ["xiyuBladeNomad", 320, -150],
        ["mechanismBoxAgent", -260, 210],
        ["qinStringKiller", 280, 210],
        ["talismanDaoist", 0, -300],
      ],
    ],
    nightlordAddSpawns: [
      ["jinyiGuard", -220, 160],
      ["mechanismBoxAgent", 220, 160],
    ],
  },
};

export const EncounterNodeList: readonly EncounterNodeConfig[] = [
  EncounterNodes.mountainStronghold,
  EncounterNodes.oldTemple,
  EncounterNodes.medicineShop,
  EncounterNodes.oreCave,
  EncounterNodes.ferryCrossing,
  EncounterNodes.rainCanalTown,
  EncounterNodes.graveField,
  EncounterNodes.nightMarket,
  EncounterNodes.hundredTrades,
];

export function getWatchStageForEncounterIndex(encounterIndex: number): WatchStageConfig {
  const index = Math.max(0, Math.min(WatchStages.length - 1, Math.floor(encounterIndex)));
  return WatchStages[index];
}

export function getRouteOptions(
  encounterIndex: number,
  seed = 0,
  selectedNodeIds: readonly EncounterNodeId[] = [],
): RouteOption[] {
  const watch = getWatchStageForEncounterIndex(encounterIndex);
  const unused = EncounterNodeList.filter((node) => !selectedNodeIds.includes(node.id));
  const pool = unused.length >= RunBalance.structure.routeChoiceCount ? unused : EncounterNodeList;
  const offset = positiveModulo(seed + encounterIndex * 2 + selectedNodeIds.length, pool.length);
  const nodes: EncounterNodeConfig[] = [];

  for (let i = 0; nodes.length < RunBalance.structure.routeChoiceCount && i < pool.length * 2; i++) {
    const candidate = pool[(offset + i) % pool.length];
    if (!nodes.some((node) => node.id === candidate.id)) {
      nodes.push(candidate);
    }
  }

  return nodes.map((node) => ({
    node,
    watch,
    rewardLabel: EncounterRewardLabels[node.rewardKind],
    riskLabel: riskLabels[node.risk],
  }));
}

export function getEncounterSpawns(nodeId: EncounterNodeId, encounterIndex: number, seed = 0): EnemySpawn[] {
  const node = EncounterNodes[nodeId];
  const index = normalizeEncounterIndex(encounterIndex);
  return createEncounterCombatSpawns(node, index, seed);
}

export function getEncounterCombatProfile(
  nodeId: EncounterNodeId,
  encounterIndex: number,
  seed = 0,
): EncounterCombatProfile {
  const node = EncounterNodes[nodeId];
  const index = normalizeEncounterIndex(encounterIndex);
  const baseSpawns = getBaseEncounterSpawns(node, index);
  const variant = getEncounterVariant(nodeId, index, seed);
  const spawns = createEncounterCombatSpawns(node, index, seed);
  const addedElite = getHighRiskEliteAmbush(node, index);
  const densityBonusCount = getRouteDensityBonusCount(node, index);
  const composition = getEncounterComposition(node.id);
  const familyCounts = createFamilyCounts(spawns);
  const eliteVariantLabels = spawns
    .map(([kind]) => getEnemyEliteVariantConfig(kind)?.label)
    .filter((label): label is string => Boolean(label));

  return {
    nodeId,
    encounterIndex: index,
    variantId: variant.id,
    variantLabel: variant.label,
    variantDetailLabel: variant.detailLabel,
    compositionId: composition.id,
    compositionLabel: composition.label,
    compositionDetailLabel: composition.detailLabel,
    compositionCounterplayLabel: composition.counterplayLabel,
    familyCounts,
    primaryFamilyLabel: getPrimaryFamilyLabel(familyCounts),
    eliteVariantCount: eliteVariantLabels.length,
    eliteVariantLabels,
    baseSpawnCount: baseSpawns.length,
    spawnCount: spawns.length,
    eliteCount: spawns.filter(([kind]) => isEliteEnemyKind(kind)).length,
    addedEliteCount: addedElite ? 1 : 0,
    densityBonusCount,
    supplySoftened: node.rewardKind === "supply" && spawns.length < baseSpawns.length,
    formationLabel: getEncounterFormationLabel(node, addedElite, densityBonusCount, index),
    operationPressureLabel: getOperationPressureLabel(node, index, densityBonusCount, addedElite),
  };
}

export function getRouteRestHealRatio(rewardKind: EncounterRewardKind): number {
  return RouteRestHealRatios[rewardKind] ?? GrowthConfig.restHealRatio;
}

export function getNightlordSpawns(selectedNodeIds: readonly EncounterNodeId[]): EnemySpawn[] {
  const adds = selectedNodeIds
    .flatMap((id) => EncounterNodes[id].nightlordAddSpawns)
    .slice(0, RunBalance.nightlord.routeAddSpawnLimit);
  return cloneSpawns([["boss", 0, -220], ...adds]);
}

function cloneSpawns(spawns: readonly EnemySpawn[]): EnemySpawn[] {
  return spawns.map(([kind, x, y]) => [kind, x, y]);
}

function createEncounterCombatSpawns(node: EncounterNodeConfig, encounterIndex: number, seed = 0): EnemySpawn[] {
  let spawns = cloneSpawns(getBaseEncounterSpawns(node, encounterIndex));

  if (node.rewardKind === "supply") {
    spawns = softenSupplySpawns(spawns);
  }

  const ambush = getHighRiskEliteAmbush(node, encounterIndex);
  if (ambush) spawns.push([...ambush]);
  spawns.push(...getRouteDensityBonusSpawns(node, encounterIndex, seed));

  return applyEncounterVariant(spawns, node, encounterIndex, seed);
}

function softenSupplySpawns(spawns: EnemySpawn[]): EnemySpawn[] {
  if (spawns.length <= 2) return spawns;
  return spawns.slice(0, spawns.length - 1);
}

function getHighRiskEliteAmbush(node: EncounterNodeConfig, encounterIndex: number): EnemySpawn | null {
  if (node.risk < 3) return null;
  return HighRiskEliteAmbushes[node.id]?.[encounterIndex] ?? createFallbackEliteAmbush(node, encounterIndex);
}

function createFallbackEliteAmbush(node: EncounterNodeConfig, encounterIndex: number): EnemySpawn | null {
  const eliteKind = node.enemyTheme.find(isEliteEnemyKind);
  if (!eliteKind) return null;
  const side = encounterIndex % 2 === 0 ? -1 : 1;
  return [eliteKind, 320 * side, encounterIndex >= 2 ? -260 : 240];
}

function getEncounterFormationLabel(
  node: EncounterNodeConfig,
  addedElite: EnemySpawn | null,
  densityBonusCount: number,
  encounterIndex: number,
): string {
  if (node.id === "rainCanalTown") return "运河桥交叉火力";
  if (node.rewardKind === "supply") return "补给小队";
  if (encounterIndex >= 3) return "终战前密阵";
  if (addedElite) return "精英夹击";
  if (densityBonusCount >= RunBalance.contentDensity.lateRouteSpawnBudget) return "混编压场";
  if (node.risk >= 3) return "高压阵";
  if (node.rewardKind === "rare") return "奇门混阵";
  return "常规阵";
}

function getOperationPressureLabel(
  node: EncounterNodeConfig,
  encounterIndex: number,
  densityBonusCount: number,
  addedElite: EnemySpawn | null,
): string {
  if (node.id === "rainCanalTown") return "湿桥漏斗鼓励斜线穿插";
  if (node.rewardKind === "supply") return densityBonusCount > 0 ? "补给点带少量追兵" : "低压补给";
  if (encounterIndex >= 3) return "终战前高密度清场";
  if (addedElite) return "先读夹击再破精英";
  if (densityBonusCount > 0) return "混编增援逼走位";
  return "基础清场节奏";
}

function getBaseEncounterSpawns(node: EncounterNodeConfig, encounterIndex: number): readonly EnemySpawn[] {
  const index = Math.max(0, Math.min(node.spawns.length - 1, Math.floor(encounterIndex)));
  return node.spawns[index];
}

function getRouteDensityBonusCount(node: EncounterNodeConfig, encounterIndex: number): number {
  if (encounterIndex >= 3) {
    if (node.rewardKind === "supply") return 1;
    return node.risk >= 3 || node.rewardKind === "rare"
      ? RunBalance.contentDensity.finaleRouteSpawnBudget
      : RunBalance.contentDensity.lateRouteSpawnBudget;
  }

  if (encounterIndex >= 2) {
    if (node.rewardKind === "supply") return 0;
    return node.risk >= 3 ? RunBalance.contentDensity.lateRouteSpawnBudget : 1;
  }

  if (encounterIndex >= 1 && node.risk >= 3) return 1;
  return 0;
}

function getRouteDensityBonusSpawns(node: EncounterNodeConfig, encounterIndex: number, seed: number): EnemySpawn[] {
  const count = getRouteDensityBonusCount(node, encounterIndex);
  if (count <= 0) return [];

  const composition = getEncounterComposition(node.id);
  const theme =
    encounterIndex >= 2 && composition.reinforcementPool.length > 0
      ? composition.reinforcementPool
      : node.enemyTheme.length > 0
        ? node.enemyTheme
        : (["raider"] as const);
  const slots = getRouteDensitySpawnSlots(encounterIndex);
  return Array.from({ length: count }, (_, index) => {
    const kind = theme[positiveModulo(seed + encounterIndex * 17 + index * 5 + node.id.length, theme.length)];
    const [x, y] = slots[index % slots.length];
    const side = index % 2 === 0 ? -1 : 1;
    return [kind, clampSpawnX(x + side * index * 18), clampSpawnY(y + index * 12)] as EnemySpawn;
  });
}

function getRouteDensitySpawnSlots(encounterIndex: number): readonly [number, number][] {
  if (encounterIndex >= 3) {
    return [
      [-410, -30],
      [410, -20],
      [-120, -315],
      [120, 305],
    ];
  }

  return [
    [-360, 260],
    [360, 245],
    [0, -320],
  ];
}

function getEncounterVariant(nodeId: EncounterNodeId, encounterIndex: number, seed: number): EncounterVariantConfig {
  if (seed === 0) return EncounterVariants[0];
  const offset = positiveModulo(seed + encounterIndex * 5 + nodeId.length * 3, EncounterVariants.length);
  return EncounterVariants[offset];
}

function applyEncounterVariant(
  spawns: EnemySpawn[],
  node: EncounterNodeConfig,
  encounterIndex: number,
  seed: number,
): EnemySpawn[] {
  const variant = getEncounterVariant(node.id, encounterIndex, seed);
  if (variant.id === "standard" || spawns.length === 0) return spawns;

  return spawns.map(([kind, x, y], index) => {
    const side = index % 2 === 0 ? -1 : 1;
    switch (variant.id) {
      case "frontline":
        return [kind, clampSpawnX(x * 0.92 + side * 18), clampSpawnY(y - 48 - index * 4)] as EnemySpawn;
      case "flank":
        return [kind, clampSpawnX(x + side * (72 + index * 10)), clampSpawnY(y + ((index % 3) - 1) * 22)] as EnemySpawn;
      case "spread":
        return [kind, clampSpawnX(x * 1.12 + side * 12), clampSpawnY(y + (index - 1) * 18)] as EnemySpawn;
      default:
        return [kind, x, y] as EnemySpawn;
    }
  });
}

function clampSpawnX(x: number): number {
  return Math.max(-420, Math.min(420, Math.round(x)));
}

function clampSpawnY(y: number): number {
  return Math.max(-320, Math.min(320, Math.round(y)));
}

function getEncounterComposition(nodeId: EncounterNodeId): EncounterCompositionConfig {
  return EncounterCompositions[nodeId];
}

function createFamilyCounts(spawns: readonly EnemySpawn[]): Record<EnemyTacticalFamily, number> {
  const counts = Object.fromEntries(EnemyTacticalFamilies.map((family) => [family, 0])) as Record<
    EnemyTacticalFamily,
    number
  >;
  for (const [kind] of spawns) {
    const profile = getEnemyTacticalProfile(kind);
    counts[profile.family] += 1;
  }
  return counts;
}

function getPrimaryFamilyLabel(counts: Record<EnemyTacticalFamily, number>): string {
  const [family, count] = EnemyTacticalFamilies.map((candidate) => [candidate, counts[candidate]] as const).sort(
    (a, b) => b[1] - a[1],
  )[0] ?? ["charger", 0];
  return count > 0 ? `${family} x${count}` : "none";
}

function normalizeEncounterIndex(encounterIndex: number): number {
  return Math.max(0, Math.min(RunEncounterCount - 1, Math.floor(encounterIndex)));
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}
