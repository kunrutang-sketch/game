import { describe, expect, it } from "vitest";
import { DefaultItemBar, ItemConfigs } from "../../config/GameConfig";
import {
  pickupInventoryItem,
  useInventorySlot,
  type InventoryItemTimers,
  type InventorySlot,
} from "../PlayerInventory";

const inactiveTimers: InventoryItemTimers = {
  attackBonusUntil: 0,
  speedBonusUntil: 0,
  shieldReductionUntil: 0,
};

function makeSlot(overrides: Partial<InventorySlot> = {}): InventorySlot {
  return {
    id: "healthPotion",
    count: 1,
    ...overrides,
  };
}

describe("玩家背包使用规则", () => {
  it("使用即时物品会消耗对应格子且不修改输入背包", () => {
    const itemBar = [makeSlot({ count: 2 }), makeSlot({ id: "qiPotion", count: 1 })];
    const result = useInventorySlot(itemBar, 0, 1000, inactiveTimers);

    expect(result.used).toBe(true);
    expect(result.itemBar[0].count).toBe(1);
    expect(result.itemBar[1].count).toBe(1);
    expect(itemBar[0].count).toBe(2);
  });

  it("空格子和越界格子不能使用", () => {
    const itemBar = [makeSlot({ count: 0 })];

    expect(useInventorySlot(itemBar, 0, 1000, inactiveTimers).used).toBe(false);
    expect(useInventorySlot(itemBar, -1, 1000, inactiveTimers).used).toBe(false);
    expect(useInventorySlot(itemBar, 3, 1000, inactiveTimers).used).toBe(false);
    expect(itemBar[0].count).toBe(0);
  });

  it("同类卷轴仍在生效时不能重复消耗", () => {
    const itemBar = [makeSlot({ id: "attackScroll", count: 1 })];
    const result = useInventorySlot(itemBar, 0, 1000, { ...inactiveTimers, attackBonusUntil: 2000 });

    expect(result.used).toBe(false);
    expect(result.itemBar[0].count).toBe(1);
  });

  it("同类卷轴到期后可以再次消耗", () => {
    const itemBar = [makeSlot({ id: "attackScroll", count: 1 })];
    const result = useInventorySlot(itemBar, 0, 2000, { ...inactiveTimers, attackBonusUntil: 2000 });

    expect(result.used).toBe(true);
    expect(result.itemBar[0].count).toBe(0);
  });
});

describe("玩家背包拾取规则", () => {
  it("拾取物品会先补满已有堆叠，再放入空格", () => {
    const stackMax = ItemConfigs.healthPotion.stackMax;
    const itemBar = [makeSlot({ id: "healthPotion", count: stackMax - 1 }), makeSlot({ id: "qiPotion", count: 0 })];
    const result = pickupInventoryItem(itemBar, "healthPotion", 3);

    expect(result.picked).toBe(true);
    expect(result.pickedCount).toBe(3);
    expect(result.remainingCount).toBe(0);
    expect(result.itemBar[0]).toEqual({ id: "healthPotion", count: stackMax });
    expect(result.itemBar[1]).toEqual({ id: "healthPotion", count: 2 });
    expect(itemBar[0].count).toBe(stackMax - 1);
    expect(itemBar[1].id).toBe("qiPotion");
  });

  it("背包空间不足时只拾取可容纳数量并返回剩余数量", () => {
    const stackMax = ItemConfigs.healthPotion.stackMax;
    const itemBar = [makeSlot({ id: "healthPotion", count: stackMax - 1 })];
    const result = pickupInventoryItem(itemBar, "healthPotion", 3);

    expect(result.picked).toBe(true);
    expect(result.pickedCount).toBe(1);
    expect(result.remainingCount).toBe(2);
    expect(result.itemBar[0].count).toBe(stackMax);
  });

  it("背包已满且没有同类可堆叠时拾取失败", () => {
    const itemBar = [
      makeSlot({ id: "healthPotion", count: ItemConfigs.healthPotion.stackMax }),
      makeSlot({ id: "qiPotion", count: ItemConfigs.qiPotion.stackMax }),
    ];
    const result = pickupInventoryItem(itemBar, "poisePotion", 1);

    expect(result.picked).toBe(false);
    expect(result.pickedCount).toBe(0);
    expect(result.remainingCount).toBe(1);
    expect(result.itemBar).toBe(itemBar);
  });

  it("非正数拾取数量会被拒绝，避免负数减少已有堆叠", () => {
    const itemBar = [makeSlot({ id: "healthPotion", count: 2 })];
    const result = pickupInventoryItem(itemBar, "healthPotion", -1);

    expect(result.picked).toBe(false);
    expect(result.pickedCount).toBe(0);
    expect(result.remainingCount).toBe(-1);
    expect(result.itemBar[0].count).toBe(2);
  });

  it("混合物品栏会保留前三个基础补给固定格", () => {
    const itemBar = DefaultItemBar.map((slot) => ({ ...slot, count: 0 }));
    const result = pickupInventoryItem(itemBar, "healthPotion", 2);

    expect(result.picked).toBe(true);
    expect(result.itemBar.slice(0, 3)).toEqual([
      { id: "healthPotion", count: 2 },
      { id: "qiPotion", count: 0 },
      { id: "poisePotion", count: 0 },
    ]);
    expect(result.itemBar.slice(3).map((slot) => slot.id)).toEqual(["attackScroll", "speedScroll", "shieldScroll"]);
  });

  it("混合物品栏会把新战术道具放入后三个随机格", () => {
    const itemBar = DefaultItemBar.map((slot) => ({ ...slot, count: 0 }));
    const result = pickupInventoryItem(itemBar, "poisonDart", 1);

    expect(result.picked).toBe(true);
    expect(result.itemBar.slice(0, 3).map((slot) => slot.id)).toEqual(["healthPotion", "qiPotion", "poisePotion"]);
    expect(result.itemBar[3]).toEqual({ id: "poisonDart", count: 1 });
  });

  it("战术格满时会用新战术道具替换数量最少的旧道具", () => {
    const itemBar = [
      { id: "healthPotion", count: 3 },
      { id: "qiPotion", count: 2 },
      { id: "poisePotion", count: 2 },
      { id: "attackScroll", count: 3 },
      { id: "speedScroll", count: 1 },
      { id: "shieldScroll", count: 2 },
    ] as InventorySlot[];
    const result = pickupInventoryItem(itemBar, "thunderPellet", 1);

    expect(result.picked).toBe(true);
    expect(result.itemBar[4]).toEqual({ id: "thunderPellet", count: 1 });
    expect(result.itemBar[0]).toEqual({ id: "healthPotion", count: 3 });
  });
});
