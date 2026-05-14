import { RunTreasureList, type RunTreasureId } from "../progression/RunTreasures";

export const RunTreasureIconTextureKeyPrefix = "run-treasure-icon-";
const RunTreasureIconBaseUrl = "/assets/ui/run-treasure-icons";

const RunTreasureIconFallbacks: Partial<Record<RunTreasureId, RunTreasureId>> = {
  smugglerSmokeLedger: "ghostMarketCoin",
  rainBridgeHook: "moonShadowNeedleBox",
  ferryLanternPass: "ghostMarketCoin",
  sealedMeridianSlip: "qiGatheringPendant",
  oathGraveBell: "lotusLifeLamp",
  monkCounterWraps: "mountainSealTalisman",
  oreForgeClamp: "formationBreakingToken",
  bannerbreakerHook: "beaconWarToken",
  hundredTradesLedger: "thunderSwordHeart",
  inkBladeMirrorShard: "nightKingAsh",
  bloodMoonWarDrum: "bloodJadePendant",
  emptyTempleSilentBell: "guMotherBell",
};

export interface RunTreasureIconArtConfig {
  readonly treasureId: RunTreasureId;
  readonly textureKey: string;
  readonly url: string;
}

export function getRunTreasureIconTextureKey(treasureId: RunTreasureId): string {
  return `${RunTreasureIconTextureKeyPrefix}${getRunTreasureIconSourceId(treasureId)}`;
}

export function getRunTreasureIconUrl(treasureId: RunTreasureId): string {
  return `${RunTreasureIconBaseUrl}/${getRunTreasureIconSourceId(treasureId)}.png`;
}

const RunTreasureIconSourceIds = [...new Set(RunTreasureList.map(getRunTreasureIconSourceId))] as RunTreasureId[];

export const RunTreasureIconArtConfigs: readonly RunTreasureIconArtConfig[] = RunTreasureIconSourceIds.map(
  (treasureId) => ({
    treasureId,
    textureKey: getRunTreasureIconTextureKey(treasureId),
    url: getRunTreasureIconUrl(treasureId),
  }),
);

function getRunTreasureIconSourceId(treasureId: RunTreasureId): RunTreasureId {
  return RunTreasureIconFallbacks[treasureId] ?? treasureId;
}
