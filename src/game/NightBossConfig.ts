import type { EnemyKind } from "../config/GameConfig";
import { RunEncounterCount, type EncounterNodeId, type EnemySpawn } from "./EncounterConfig";
import type { NightlordId } from "./NightlordConfig";

export interface WatchBossProfile {
  readonly id: string;
  readonly label: string;
  readonly kind: EnemyKind;
  readonly supportPool: readonly EnemyKind[];
  readonly tint: number;
  readonly healthMultiplier: number;
  readonly poiseMultiplier: number;
}

export interface WatchBossEncounter {
  readonly id: string;
  readonly label: string;
  readonly kind: EnemyKind;
  readonly tint: number;
  readonly healthMultiplier: number;
  readonly poiseMultiplier: number;
  readonly bodyScaleMultiplier: number;
  readonly spawnDistance: number;
  readonly supportSpawns: readonly EnemySpawn[];
}

const WatchBossProfiles: Record<EncounterNodeId, WatchBossProfile> = {
  mountainStronghold: {
    id: "blackFortMarshal",
    label: "黑寨巡首",
    kind: "eliteBannerCaptain",
    supportPool: ["raider", "rogueSwordsman", "eliteIronGuard"],
    tint: 0xb68a4a,
    healthMultiplier: 1.42,
    poiseMultiplier: 1.28,
  },
  oldTemple: {
    id: "ironArhatWarden",
    label: "铁罗汉监院",
    kind: "eliteIronGuard",
    supportPool: ["fallenMonk", "wuxingAcolyte", "talismanDaoist"],
    tint: 0xd8bd83,
    healthMultiplier: 1.5,
    poiseMultiplier: 1.34,
  },
  medicineShop: {
    id: "stolenHerbDancer",
    label: "夺药花魁",
    kind: "flowerThief",
    supportPool: ["raider", "beggarGangRogue", "elitePoisonHermit"],
    tint: 0xd47a96,
    healthMultiplier: 1.35,
    poiseMultiplier: 1.16,
  },
  oreCave: {
    id: "oreBreaker",
    label: "矿洞破阵锤",
    kind: "eliteRedArcher",
    supportPool: ["archer", "tangmenDefector", "mechanismBoxAgent"],
    tint: 0x9a7a4d,
    healthMultiplier: 1.54,
    poiseMultiplier: 1.4,
  },
  ferryCrossing: {
    id: "ferryShadowHelm",
    label: "渡口影舵",
    kind: "eliteShadowAssassin",
    supportPool: ["emeiRenegade", "boatHookRogue", "xiyuBladeNomad"],
    tint: 0x8f6cc9,
    healthMultiplier: 1.34,
    poiseMultiplier: 1.18,
  },
  rainCanalTown: {
    id: "canalBridgeDuelist",
    label: "雨桥舵主",
    kind: "eliteRedArcher",
    supportPool: ["boatHookRogue", "ironUmbrellaGuest", "qinStringKiller"],
    tint: 0x5aa897,
    healthMultiplier: 1.4,
    poiseMultiplier: 1.2,
  },
  graveField: {
    id: "graveCaller",
    label: "乱葬招魂使",
    kind: "eliteBellCultist",
    supportPool: ["tombTraitor", "talismanDaoist", "elitePoisonHermit"],
    tint: 0x83a65a,
    healthMultiplier: 1.46,
    poiseMultiplier: 1.24,
  },
  nightMarket: {
    id: "operaUmbrellaChief",
    label: "戏楼伞头",
    kind: "ironUmbrellaGuest",
    supportPool: ["operaMaskAssassin", "whiteLotusEnvoy", "eliteBellCultist"],
    tint: 0xd6a15f,
    healthMultiplier: 1.42,
    poiseMultiplier: 1.24,
  },
  hundredTrades: {
    id: "imperialMarketCaptain",
    label: "暗市缇骑头目",
    kind: "eliteBannerCaptain",
    supportPool: ["mechanismBoxAgent", "eliteRedArcher", "saltPoleFighter"],
    tint: 0xc7674a,
    healthMultiplier: 1.48,
    poiseMultiplier: 1.28,
  },
};

const NightlordWatchPressure: Record<
  NightlordId,
  {
    readonly supportKind: EnemyKind;
    readonly healthMultiplier: number;
    readonly poiseMultiplier: number;
    readonly tintBlend: number;
  }
> = {
  inkBlade: {
    supportKind: "eliteShadowAssassin",
    healthMultiplier: 0.96,
    poiseMultiplier: 0.96,
    tintBlend: 0x6f5fd6,
  },
  bloodMoonGeneral: {
    supportKind: "eliteIronGuard",
    healthMultiplier: 1.08,
    poiseMultiplier: 1.1,
    tintBlend: 0xc84b3f,
  },
  emptyTempleAbbot: {
    supportKind: "eliteBellCultist",
    healthMultiplier: 1.02,
    poiseMultiplier: 1.04,
    tintBlend: 0xd8bd83,
  },
};

const SupportOffsets: ReadonlyArray<readonly [number, number]> = [
  [-150, 90],
  [150, 90],
  [0, 172],
];

export function shouldSpawnWatchBossForEncounter(encounterIndex: number): boolean {
  return encounterIndex >= 0 && encounterIndex < RunEncounterCount - 1;
}

export function getWatchBossEncounter(
  nodeId: EncounterNodeId,
  encounterIndex: number,
  seed: number,
  nightlordId: NightlordId,
): WatchBossEncounter | null {
  if (!shouldSpawnWatchBossForEncounter(encounterIndex)) return null;

  const profile = WatchBossProfiles[nodeId];
  const pressure = NightlordWatchPressure[nightlordId];
  const watchMultiplier = encounterIndex <= 0 ? 1 : 1.18;
  const supportCount = encounterIndex <= 0 ? 1 : 2;
  const supportKinds = pickSupportKinds(profile.supportPool, supportCount, seed + encounterIndex * 7);
  const supportSpawns = supportKinds.map((kind, index) => {
    const [x, y] = SupportOffsets[index] ?? [0, 160 + index * 40];
    return [kind, x, y] as EnemySpawn;
  });

  if (encounterIndex > 0) {
    const [x, y] = SupportOffsets[supportSpawns.length] ?? [0, 210];
    supportSpawns.push([pressure.supportKind, x, y]);
  }

  return {
    id: `${profile.id}:watch${encounterIndex + 1}`,
    label: `${encounterIndex + 1 === 1 ? "初夜" : "二夜"}·${profile.label}`,
    kind: profile.kind,
    tint: encounterIndex > 0 ? pressure.tintBlend : profile.tint,
    healthMultiplier: round(profile.healthMultiplier * watchMultiplier * pressure.healthMultiplier, 3),
    poiseMultiplier: round(profile.poiseMultiplier * watchMultiplier * pressure.poiseMultiplier, 3),
    bodyScaleMultiplier: encounterIndex > 0 ? 1.2 : 1.14,
    spawnDistance: encounterIndex > 0 ? 330 : 280,
    supportSpawns,
  };
}

export function getWatchBossProfile(nodeId: EncounterNodeId): WatchBossProfile {
  return WatchBossProfiles[nodeId];
}

function pickSupportKinds(pool: readonly EnemyKind[], count: number, seed: number): EnemyKind[] {
  if (pool.length === 0 || count <= 0) return [];

  const result: EnemyKind[] = [];
  for (let index = 0; index < count; index++) {
    result.push(pool[positiveModulo(seed + index, pool.length)]);
  }
  return result;
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
