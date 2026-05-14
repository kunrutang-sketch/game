import { describe, expect, it } from "vitest";
import {
  RelicStorageKey,
  applyLegacyTreasureReforgeOffer,
  autoEquipLegacyTreasures,
  awardRelicProgress,
  canReforgeLegacyTreasure,
  createLegacyTreasureReforgeOffer,
  createDefaultRelicSave,
  dismantleLegacyTreasure,
  equipRelicSelection,
  getCombinedRelicStats,
  getEquippedLegacyTreasures,
  getLegacyTreasureDropRuleLines,
  getLegacyTreasureAffixLabels,
  getLegacyTreasureDismantleDustValue,
  getLegacyTreasureRecommendationLabel,
  getLegacyTreasureReforgeCost,
  getLegacyTreasureRarityLabel,
  getLegacyTreasureResonanceLabels,
  getLegacyTreasureScoreGrade,
  getLegacyTreasureScoreValue,
  getLegacyTreasureSortModeLabel,
  getNextLegacyTreasureSortMode,
  getRelicItemGrants,
  getRelicSlotCount,
  getRelicStats,
  isLatestLegacyTreasure,
  normalizeRelicSave,
  parseRelicSave,
  reforgeLegacyTreasure,
  serializeRelicSave,
  sortLegacyTreasuresForCollection,
  toggleLegacyTreasureLock,
  toggleEquippedRelic,
  type LegacyTreasure,
} from "../Relics";

const TestOuterTreasure: LegacyTreasure = {
  uid: "legacy-test-outer",
  sourceTreasureId: "beaconWarToken",
  label: "烽烟遗宝",
  slot: "outer",
  rarity: "rare",
  affixIds: ["sharpEdge", "boneBreaker"],
  power: 1,
  foundAtRun: 1,
};

const TestPoisonTreasure: LegacyTreasure = {
  uid: "legacy-test-poison",
  sourceTreasureId: "hundredVenomSac",
  label: "毒囊遗宝",
  slot: "poison",
  rarity: "common",
  affixIds: ["poisonNeedleKit"],
  power: 1,
  foundAtRun: 1,
};

describe("局外信物存档", () => {
  it("默认存档会解锁并装备老药葫芦", () => {
    const save = createDefaultRelicSave();

    expect(save.unlocked).toEqual(["oldMedicineGourd"]);
    expect(save.equipped).toEqual(["oldMedicineGourd"]);
    expect(save.fragments).toBe(0);
    expect(save.legacyTreasures).toEqual([]);
    expect(save.equippedLegacyTreasureUids).toEqual([]);
    expect(save.lockedLegacyTreasureUids).toEqual([]);
    expect(save.legacyDust).toBe(0);
    expect(save.legacyLowRarityStreak).toBe(0);
    expect(RelicStorageKey).toBe("ink-wuxia-relics-v1");
  });

  it("会修正损坏或非法存档", () => {
    const save = normalizeRelicSave({
      unlocked: ["brokenSwordTassel", "bad-id", "brokenSwordTassel"],
      equipped: ["bad-id", "brokenSwordTassel"],
      fragments: 4.4,
      highestClear: 1,
    });

    expect(save.unlocked).toEqual(["oldMedicineGourd", "brokenSwordTassel"]);
    expect(save.equipped).toEqual(["brokenSwordTassel", "oldMedicineGourd"]);
    expect(save.fragments).toBe(4);
    expect(save.highestClear).toBe(1);
    expect(save.legacyTreasures).toEqual([]);
    expect(save.equippedLegacyTreasureUids).toEqual([]);
    expect(save.lockedLegacyTreasureUids).toEqual([]);
    expect(save.legacyDust).toBe(0);
    expect(save.legacyLowRarityStreak).toBe(0);
  });

  it("会钳制负数进度并自动补回默认信物", () => {
    const save = normalizeRelicSave({
      unlocked: [],
      equipped: [],
      fragments: -20,
      highestClear: -2,
    });

    expect(save.unlocked).toEqual(["oldMedicineGourd"]);
    expect(save.equipped).toEqual(["oldMedicineGourd"]);
    expect(save.fragments).toBe(0);
    expect(save.highestClear).toBe(0);
    expect(save.legacyDust).toBe(0);
    expect(save.legacyLowRarityStreak).toBe(0);
  });

  it("序列化和解析会保留规范化后的存档", () => {
    const save = normalizeRelicSave({
      unlocked: ["oldMedicineGourd", "brokenSwordTassel"],
      equipped: ["brokenSwordTassel"],
      fragments: 8,
      highestClear: 1,
    });

    expect(parseRelicSave(serializeRelicSave(save))).toEqual(save);
    expect(parseRelicSave("{bad json")).toEqual(createDefaultRelicSave());
  });
});

describe("局外信物装备", () => {
  it("装备选择只会保留已解锁信物且不超过槽位", () => {
    const save = normalizeRelicSave({
      unlocked: ["oldMedicineGourd", "brokenSwordTassel", "namelessManual"],
      equipped: ["oldMedicineGourd"],
      fragments: 8,
      highestClear: 1,
    });
    const result = equipRelicSelection(save, ["namelessManual", "windBoots", "brokenSwordTassel"]);

    expect(result.equipped).toEqual(["namelessManual", "brokenSwordTassel"]);
  });

  it("切换信物会替换满槽中的最早装备，且保留至少一个信物", () => {
    const save = normalizeRelicSave({
      unlocked: ["oldMedicineGourd", "brokenSwordTassel", "namelessManual"],
      equipped: ["oldMedicineGourd", "brokenSwordTassel"],
      fragments: 8,
      highestClear: 1,
    });
    const replaced = toggleEquippedRelic(save, "namelessManual");
    const keptOne = toggleEquippedRelic(createDefaultRelicSave(), "oldMedicineGourd");

    expect(replaced.equipped).toEqual(["brokenSwordTassel", "namelessManual"]);
    expect(keptOne.equipped).toEqual(["oldMedicineGourd"]);
  });
});

describe("局外信物奖励", () => {
  it("失败也会获得少量残页但不会解锁新信物", () => {
    const result = awardRelicProgress(createDefaultRelicSave(), false);

    expect(result.gainedFragments).toBe(3);
    expect(result.gainedLegacyDust).toBe(2);
    expect(result.unlockedRelic).toBeNull();
    expect(result.save.fragments).toBe(3);
    expect(result.save.legacyDust).toBe(2);
    expect(result.legacyTreasures).toHaveLength(1);
    expect(result.save.legacyTreasures).toHaveLength(1);
    expect(result.save.equippedLegacyTreasureUids).toHaveLength(1);
    expect(result.save.legacyLowRarityStreak).toBeGreaterThanOrEqual(0);
    expect(result.save.unlocked).toEqual(["oldMedicineGourd"]);
  });

  it("通关会获得更多残页并解锁下一个信物和第二槽", () => {
    const result = awardRelicProgress(createDefaultRelicSave(), true);

    expect(result.gainedFragments).toBe(8);
    expect(result.gainedLegacyDust).toBe(5);
    expect(result.unlockedRelic?.id).toBe("brokenSwordTassel");
    expect(result.save.fragments).toBe(8);
    expect(result.save.legacyDust).toBe(5);
    expect(result.save.highestClear).toBe(1);
    expect(getRelicSlotCount(result.save)).toBe(2);
    expect(result.save.equipped).toEqual(["oldMedicineGourd", "brokenSwordTassel"]);
    expect(result.legacyTreasures).toHaveLength(2);
    expect(result.save.equippedLegacyTreasureUids).toHaveLength(2);
    expect(result.save.legacyLowRarityStreak).toBe(0);
  });

  it("高劫数通关会推进下一层入口并给额外残页", () => {
    const result = awardRelicProgress(createDefaultRelicSave(), true, 3);

    expect(result.gainedFragments).toBe(14);
    expect(result.gainedLegacyDust).toBe(11);
    expect(result.save.highestClear).toBe(4);
    expect(result.summary).toContain("残页 +14");
    expect(result.summary).toContain("玄尘 +11");
  });

  it("连续通关按固定顺序逐个解锁，信物耗尽后仍给残页", () => {
    let save = createDefaultRelicSave();
    const unlockedRelics = [];

    for (let i = 0; i < 6; i++) {
      const result = awardRelicProgress(save, true);
      if (result.unlockedRelic) unlockedRelics.push(result.unlockedRelic.id);
      save = result.save;
    }

    expect(unlockedRelics).toEqual(["brokenSwordTassel", "namelessManual", "windBoots", "tideLantern"]);
    expect(save.unlocked).toEqual([
      "oldMedicineGourd",
      "brokenSwordTassel",
      "namelessManual",
      "windBoots",
      "tideLantern",
    ]);
    expect(save.fragments).toBe(48);
    expect(save.equipped).toHaveLength(2);
  });
});

describe("局外信物效果", () => {
  it("会汇总装备信物的数值效果", () => {
    const stats = getRelicStats(["brokenSwordTassel", "namelessManual", "windBoots"]);

    expect(stats.relicDamageBonus).toBeCloseTo(0.06, 4);
    expect(stats.relicQiRegenBonus).toBeCloseTo(0.1, 4);
    expect(stats.relicMoveSpeedBonus).toBeCloseTo(0.06, 4);
  });

  it("会汇总开局物品赠予", () => {
    expect(getRelicItemGrants(["oldMedicineGourd"])).toEqual([{ id: "healthPotion", count: 1 }]);
  });
});

describe("局外遗宝玩法", () => {
  it("通关后会按本局宝物带出随机词缀遗宝并自动装备前三件", () => {
    const result = awardRelicProgress(createDefaultRelicSave(), true, 2, {
      seed: 42,
      runTreasureIds: ["hundredVenomSac", "cloudTreadBoots", "blackIronMirror"],
      routeDepth: 5,
    });

    expect(result.legacyTreasures).toHaveLength(4);
    expect(result.legacyTreasures.every((treasure) => treasure.affixIds.length >= 1)).toBe(true);
    expect(result.legacyTreasures.every((treasure) => treasure.foundAtRun >= 1)).toBe(true);
    expect(result.save.equippedLegacyTreasureUids).toHaveLength(3);
    expect(getEquippedLegacyTreasures(result.save)).toHaveLength(3);
  });

  it("会自动选择评分最高的三件遗宝", () => {
    const save = autoEquipLegacyTreasures(
      normalizeRelicSave({
        legacyTreasures: [
          { ...TestPoisonTreasure, uid: "legacy-low", rarity: "common", power: 0.9 },
          { ...TestOuterTreasure, uid: "legacy-mid", rarity: "rare", power: 1 },
          { ...TestOuterTreasure, uid: "legacy-high", rarity: "epic", power: 1.2 },
          { ...TestOuterTreasure, uid: "legacy-top", rarity: "legendary", power: 1.25 },
        ],
      }),
    );

    expect(save.equippedLegacyTreasureUids).toHaveLength(3);
    expect(save.equippedLegacyTreasureUids).toContain("legacy-top");
    expect(save.equippedLegacyTreasureUids).toContain("legacy-high");
  });

  it("会把遗宝词缀合并到开局属性", () => {
    const stats = getCombinedRelicStats(["brokenSwordTassel"], [TestOuterTreasure]);

    expect(stats.relicDamageBonus).toBeCloseTo(0.085, 4);
    expect(stats.relicPoiseDamageBonus).toBeCloseTo(0.05, 4);
  });

  it("会把遗宝词缀转成开局战术物品", () => {
    expect(getRelicItemGrants([], [TestPoisonTreasure])).toEqual([{ id: "poisonDart", count: 1 }]);
  });

  it("会按已装备遗宝槽位触发共鸣效果", () => {
    const secondOuter: LegacyTreasure = {
      ...TestOuterTreasure,
      uid: "legacy-test-outer-2",
      affixIds: ["openingFerocity"],
    };
    const stats = getCombinedRelicStats([], [TestOuterTreasure, secondOuter]);

    expect(getLegacyTreasureResonanceLabels([TestOuterTreasure, secondOuter])[0]).toContain("外功共鸣");
    expect(stats.relicDamageBonus).toBeGreaterThan(0.08);
    expect(stats.relicPoiseDamageBonus).toBeGreaterThan(0.1);
  });

  it("会提供遗宝展示和管理界面需要的文本与费用", () => {
    expect(getLegacyTreasureRarityLabel("rare")).toBe("珍稀");
    expect(getLegacyTreasureDismantleDustValue(TestOuterTreasure)).toBe(7);
    expect(getLegacyTreasureReforgeCost()).toBe(12);
    expect(getLegacyTreasureAffixLabels(TestOuterTreasure)).toEqual(["锋芒: 全伤害提高", "碎骨: 破势提高"]);
    expect(canReforgeLegacyTreasure({ ...createDefaultRelicSave(), legacyDust: 12 }, TestOuterTreasure)).toBe(true);
  });

  it("会显示遗宝掉落规则和保底进度", () => {
    const save = normalizeRelicSave({ legacyLowRarityStreak: 2 });

    expect(getLegacyTreasureDropRuleLines(save, 2, 4).join("\n")).toContain("保底已触发");
    expect(getLegacyTreasureDropRuleLines(createDefaultRelicSave(), 0, 0).join("\n")).toContain("保底进度");
  });

  it("会给遗宝收藏页提供评分、推荐标签和排序", () => {
    const latestOuter = { ...TestOuterTreasure, uid: "legacy-new", rarity: "legendary" as const, foundAtRun: 6 };
    const save = normalizeRelicSave({
      legacyTreasures: [
        { ...TestPoisonTreasure, uid: "legacy-old", foundAtRun: 2 },
        { ...TestOuterTreasure, uid: "legacy-mid", foundAtRun: 4 },
        latestOuter,
      ],
      equippedLegacyTreasureUids: ["legacy-mid"],
    });

    expect(getLegacyTreasureScoreValue(latestOuter)).toBeGreaterThan(getLegacyTreasureScoreValue(TestPoisonTreasure));
    expect(["甲", "乙", "丙", "丁"]).toContain(getLegacyTreasureScoreGrade(latestOuter));
    expect(getLegacyTreasureRecommendationLabel(save, save.legacyTreasures[1])).toBe("已携带");
    expect(isLatestLegacyTreasure(save, latestOuter)).toBe(true);
    expect(sortLegacyTreasuresForCollection(save, "newest")[0].uid).toBe("legacy-new");
    expect(sortLegacyTreasuresForCollection(save, "recommended")[0].uid).toBe("legacy-new");
    expect(getLegacyTreasureSortModeLabel("recommended")).toBe("推荐");
    expect(getNextLegacyTreasureSortMode("recommended")).toBe("newest");
  });

  it("锁定遗宝后不会被拆解", () => {
    const save = toggleLegacyTreasureLock(
      normalizeRelicSave({
        legacyTreasures: [TestOuterTreasure],
        equippedLegacyTreasureUids: [TestOuterTreasure.uid],
      }),
      TestOuterTreasure.uid,
    );
    const result = dismantleLegacyTreasure(save, TestOuterTreasure.uid);

    expect(save.lockedLegacyTreasureUids).toEqual([TestOuterTreasure.uid]);
    expect(result.legacyTreasures).toHaveLength(1);
    expect(result.legacyDust).toBe(0);
    expect(canReforgeLegacyTreasure({ ...save, legacyDust: 12 }, TestOuterTreasure)).toBe(false);
    expect(createLegacyTreasureReforgeOffer({ ...save, legacyDust: 12 }, TestOuterTreasure.uid, 1).offer).toBeNull();
  });

  it("拆解遗宝会移除收藏并返还玄尘", () => {
    const save = normalizeRelicSave({
      legacyTreasures: [TestOuterTreasure],
      equippedLegacyTreasureUids: [TestOuterTreasure.uid],
    });
    const result = dismantleLegacyTreasure(save, TestOuterTreasure.uid);

    expect(result.legacyTreasures).toEqual([]);
    expect(result.equippedLegacyTreasureUids).toEqual([]);
    expect(result.legacyDust).toBe(7);
  });

  it("重铸会消耗玄尘并替换一个词缀", () => {
    const save = normalizeRelicSave({
      legacyDust: 12,
      legacyTreasures: [{ ...TestOuterTreasure, uid: "legacy-reforge", rarity: "common", affixIds: ["sharpEdge"] }],
      equippedLegacyTreasureUids: ["legacy-reforge"],
    });
    const result = reforgeLegacyTreasure(save, "legacy-reforge", 5);
    const reforged = result.legacyTreasures.find((treasure) => treasure.uid === "legacy-reforge");

    expect(result.legacyDust).toBe(0);
    expect(reforged?.affixIds).toHaveLength(1);
    expect(reforged?.affixIds[0]).not.toBe("sharpEdge");
  });

  it("三选一重铸会先扣除玄尘，再按玩家选择替换词缀，也可以保留原词缀", () => {
    const save = normalizeRelicSave({
      legacyDust: 12,
      legacyTreasures: [{ ...TestOuterTreasure, uid: "legacy-choice", rarity: "common", affixIds: ["sharpEdge"] }],
      equippedLegacyTreasureUids: ["legacy-choice"],
    });
    const result = createLegacyTreasureReforgeOffer(save, "legacy-choice", 11);

    expect(result.save.legacyDust).toBe(0);
    expect(result.offer?.options).toHaveLength(3);

    const kept = applyLegacyTreasureReforgeOffer(result.save, result.offer!, null);
    expect(kept.legacyTreasures[0].affixIds).toEqual(["sharpEdge"]);

    const selected = result.offer!.options[1].affixId;
    const applied = applyLegacyTreasureReforgeOffer(result.save, result.offer!, selected);
    expect(applied.legacyTreasures[0].affixIds).toEqual([selected]);
  });
});
