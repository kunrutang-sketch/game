import { ItemConfigs, type ItemId } from "../config/GameConfig";

export const ItemIconTextureKeyPrefix = "item-icon-";
const ItemIconBaseUrl = "/assets/ui/item-icons";

export interface ItemIconArtConfig {
  readonly itemId: ItemId;
  readonly textureKey: string;
  readonly url: string;
}

export function getItemIconTextureKey(itemId: ItemId): string {
  return `${ItemIconTextureKeyPrefix}${itemId}`;
}

export function getItemIconUrl(itemId: ItemId): string {
  return `${ItemIconBaseUrl}/${itemId}.png`;
}

export const ItemIconArtConfigs: readonly ItemIconArtConfig[] = (Object.keys(ItemConfigs) as ItemId[]).map(
  (itemId) => ({
    itemId,
    textureKey: getItemIconTextureKey(itemId),
    url: getItemIconUrl(itemId),
  }),
);
