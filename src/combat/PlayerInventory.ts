import { ItemConfigs, isCoreSupplyItem, isTacticalItem, type ItemId } from "../config/GameConfig";

export interface InventorySlot {
  id: ItemId;
  count: number;
}

export interface InventoryItemTimers {
  attackBonusUntil: number;
  speedBonusUntil: number;
  shieldReductionUntil: number;
}

export interface InventoryUseResult {
  used: boolean;
  itemBar: InventorySlot[];
}

export interface InventoryPickupResult {
  picked: boolean;
  pickedCount: number;
  remainingCount: number;
  itemBar: InventorySlot[];
}

const CoreSupplySlotCount = 3;
const TacticalSlotStart = 3;
const HybridItemBarSize = 6;

function isTimedItemActive(id: ItemId, time: number, timers: InventoryItemTimers): boolean {
  if (id === "attackScroll") return time < timers.attackBonusUntil;
  if (id === "speedScroll") return time < timers.speedBonusUntil;
  if (id === "smokeBomb") return time < timers.speedBonusUntil;
  if (id === "shieldScroll") return time < timers.shieldReductionUntil;
  return false;
}

export function canUseInventorySlot(
  itemBar: readonly InventorySlot[],
  slot: number,
  time: number,
  timers: InventoryItemTimers,
): boolean {
  const item = itemBar[slot];
  if (!item || item.count <= 0) return false;

  const config = ItemConfigs[item.id];
  return config.instant || !isTimedItemActive(item.id, time, timers);
}

export function useInventorySlot(
  itemBar: InventorySlot[],
  slot: number,
  time: number,
  timers: InventoryItemTimers,
): InventoryUseResult {
  if (!canUseInventorySlot(itemBar, slot, time, timers)) {
    return { used: false, itemBar };
  }

  return {
    used: true,
    itemBar: itemBar.map((item, index) => (index === slot ? { ...item, count: item.count - 1 } : { ...item })),
  };
}

export function pickupInventoryItem(itemBar: InventorySlot[], id: ItemId, count = 1): InventoryPickupResult {
  if (count <= 0) {
    return { picked: false, pickedCount: 0, remainingCount: count, itemBar };
  }

  if (usesHybridItemBar(itemBar)) {
    return pickupHybridInventoryItem(itemBar, id, count);
  }

  const next = itemBar.map((item) => ({ ...item }));
  const stackMax = ItemConfigs[id].stackMax;
  let remaining = count;

  for (const slot of next) {
    if (remaining <= 0) break;
    if (slot.id !== id || slot.count >= stackMax) continue;

    const added = Math.min(remaining, stackMax - slot.count);
    slot.count += added;
    remaining -= added;
  }

  for (const slot of next) {
    if (remaining <= 0) break;
    if (slot.count > 0) continue;

    const added = Math.min(remaining, stackMax);
    slot.id = id;
    slot.count = added;
    remaining -= added;
  }

  const pickedCount = count - remaining;
  if (pickedCount <= 0) {
    return { picked: false, pickedCount: 0, remainingCount: count, itemBar };
  }

  return { picked: true, pickedCount, remainingCount: remaining, itemBar: next };
}

function usesHybridItemBar(itemBar: readonly InventorySlot[]): boolean {
  return itemBar.length >= HybridItemBarSize;
}

function pickupHybridInventoryItem(itemBar: InventorySlot[], id: ItemId, count: number): InventoryPickupResult {
  const next = itemBar.map((item) => ({ ...item }));
  const stackMax = ItemConfigs[id].stackMax;
  let remaining = count;

  if (isCoreSupplyItem(id)) {
    const slot = next.slice(0, CoreSupplySlotCount).find((entry) => entry.id === id);
    if (slot) {
      const added = Math.min(remaining, Math.max(0, stackMax - slot.count));
      slot.count += added;
      remaining -= added;
    }
  } else if (isTacticalItem(id)) {
    remaining = addToExistingStacks(next, id, remaining, getTacticalSlotIndexes(next));
    remaining = addToEmptySlots(next, id, remaining, getTacticalSlotIndexes(next));
    remaining = replaceTacticalSlots(next, id, remaining);
  }

  const pickedCount = count - remaining;
  if (pickedCount <= 0) {
    return { picked: false, pickedCount: 0, remainingCount: count, itemBar };
  }

  return { picked: true, pickedCount, remainingCount: remaining, itemBar: next };
}

function addToExistingStacks(
  itemBar: InventorySlot[],
  id: ItemId,
  count: number,
  slotIndexes: readonly number[],
): number {
  const stackMax = ItemConfigs[id].stackMax;
  let remaining = count;
  for (const index of slotIndexes) {
    if (remaining <= 0) break;
    const slot = itemBar[index];
    if (!slot || slot.id !== id || slot.count >= stackMax) continue;

    const added = Math.min(remaining, stackMax - slot.count);
    slot.count += added;
    remaining -= added;
  }
  return remaining;
}

function addToEmptySlots(itemBar: InventorySlot[], id: ItemId, count: number, slotIndexes: readonly number[]): number {
  const stackMax = ItemConfigs[id].stackMax;
  let remaining = count;
  for (const index of slotIndexes) {
    if (remaining <= 0) break;
    const slot = itemBar[index];
    if (!slot || slot.count > 0) continue;

    const added = Math.min(remaining, stackMax);
    slot.id = id;
    slot.count = added;
    remaining -= added;
  }
  return remaining;
}

function replaceTacticalSlots(itemBar: InventorySlot[], id: ItemId, count: number): number {
  const stackMax = ItemConfigs[id].stackMax;
  let remaining = count;
  const replacementIndexes = getTacticalSlotIndexes(itemBar)
    .filter((index) => itemBar[index]?.id !== id)
    .sort((a, b) => itemBar[a].count - itemBar[b].count || b - a);

  for (const index of replacementIndexes) {
    if (remaining <= 0) break;
    const added = Math.min(remaining, stackMax);
    itemBar[index] = { id, count: added };
    remaining -= added;
  }

  return remaining;
}

function getTacticalSlotIndexes(itemBar: readonly InventorySlot[]): number[] {
  return itemBar.map((_, index) => index).filter((index) => index >= TacticalSlotStart);
}
