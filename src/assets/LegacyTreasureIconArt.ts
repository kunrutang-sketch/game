import type { LegacyTreasureSlot } from "../progression/Relics";

export const LegacyTreasureIconTextureKeyPrefix = "legacy-treasure-icon-";
const LegacyTreasureIconBaseUrl = "/assets/ui/legacy-treasure-icons";

export const LegacyTreasureIconSlots = [
  "outer",
  "inner",
  "movement",
  "trick",
  "poison",
  "universal",
] as const satisfies readonly LegacyTreasureSlot[];

export interface LegacyTreasureIconArtConfig {
  readonly slot: LegacyTreasureSlot;
  readonly textureKey: string;
  readonly url: string;
}

export function getLegacyTreasureIconTextureKey(slot: LegacyTreasureSlot): string {
  return `${LegacyTreasureIconTextureKeyPrefix}${slot}`;
}

export function getLegacyTreasureIconUrl(slot: LegacyTreasureSlot): string {
  return `${LegacyTreasureIconBaseUrl}/${slot}.png`;
}

export const LegacyTreasureIconArtConfigs: readonly LegacyTreasureIconArtConfig[] = LegacyTreasureIconSlots.map(
  (slot) => ({
    slot,
    textureKey: getLegacyTreasureIconTextureKey(slot),
    url: getLegacyTreasureIconUrl(slot),
  }),
);
