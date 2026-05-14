import { describe, expect, it } from "vitest";
import {
  EmptySkillRewardOfferHistory,
  EmptySkillRewardStats,
  MaxSkillUpgradeLevel,
  RandomSkillPool,
  SectSkillLoadouts,
  applySectSkillLoadout,
  applySkillStatReward,
  createInitialSkillBar,
  equipRandomSkill,
  getFirstEmptyRandomSkillSlot,
  getNextSkillRewardOfferHistory,
  getRandomSkillSlots,
  getSkillRewardMetadata,
  getSkillRewardOptions,
  getSkillUpgradeDescription,
  getSkillUpgradeRuntime,
  replaceRandomSkill,
  upgradeSkillLevel,
} from "../SkillLoadout";
import type { SkillSlot } from "../../config/GameConfig";

describe("skill loadout", () => {
  it("starts each sect with three fixed skills and three empty random slots", () => {
    expect(Object.keys(SectSkillLoadouts)).toHaveLength(6);
    expect(SectSkillLoadouts.wanderingSword).toEqual(["swordDash", "swordBreak", "swordRain"]);
    expect(createInitialSkillBar("wanderingSword")).toEqual(["swordDash", "swordBreak", "swordRain", null, null, null]);
    expect(createInitialSkillBar("ironTemple")).toEqual(["vajraStep", "arhatQuake", "demonSubdue", null, null, null]);
    expect(createInitialSkillBar("cloudStep")).toEqual(["flowerStep", "windPierce", "petalFlurry", null, null, null]);
    expect(createInitialSkillBar("tangMechanism")).toEqual([
      "boltVolley",
      "smokeTrap",
      "pearBlossom",
      null,
      null,
      null,
    ]);
    expect(createInitialSkillBar("fiveVenom")).toEqual(["guBell", "poisonMistStep", "guSwarm", null, null, null]);
    expect(createInitialSkillBar("lotusHealer")).toEqual([
      "lotusStep",
      "meridianSeal",
      "lotusSanctuary",
      null,
      null,
      null,
    ]);
  });

  it("applies sect fixed skills without touching random slots", () => {
    expect(
      applySectSkillLoadout(["swordDash", "swordBreak", "swordRain", "inkBurst", null, "windStep"], "cloudStep"),
    ).toEqual(["flowerStep", "windPierce", "petalFlurry", "inkBurst", null, "windStep"]);
  });

  it("offers twelve random martial manuals", () => {
    expect(RandomSkillPool).toHaveLength(12);
    expect(new Set(RandomSkillPool).size).toBe(12);
    expect(RandomSkillPool).toEqual(
      expect.arrayContaining(["rejuvenation", "soulDart", "silkBind", "bloodBlade", "windStep", "shockPalm"]),
    );
    expect(getSkillRewardMetadata("silkBind")).toMatchObject({
      category: "control",
      categoryLabel: "\u63a7\u5236",
    });
    expect(getSkillRewardMetadata("rejuvenation")).toMatchObject({
      category: "sustain",
      categoryLabel: "\u7eed\u822a",
    });
  });

  it("fills random slots in order without touching fixed slots", () => {
    const first = equipRandomSkill(createInitialSkillBar(), "inkBurst");
    expect(first).toEqual(["swordDash", "swordBreak", "swordRain", "inkBurst", null, null]);
    expect(getFirstEmptyRandomSkillSlot(first ?? [])).toBe(4);
  });

  it("replaces only random slots", () => {
    const bar = ["swordDash", "swordBreak", "swordRain", "inkBurst", "shadowStep", "inkRain"] as const;

    expect(replaceRandomSkill(bar, 1, "ironWall")).toEqual([...bar]);
    expect(replaceRandomSkill(bar, 4, "ironWall")).toEqual([
      "swordDash",
      "swordBreak",
      "swordRain",
      "inkBurst",
      "ironWall",
      "inkRain",
    ]);
  });

  it("caps skill upgrades", () => {
    let levels = {};
    for (let i = 0; i < 8; i++) levels = upgradeSkillLevel(levels, "inkBurst");

    expect(levels).toEqual({ inkBurst: MaxSkillUpgradeLevel });
  });

  it("uses distinct upgrade routes for random martial manuals", () => {
    expect(getSkillUpgradeDescription("ironWall", 2)).toContain("\u53cd\u9707");
    expect(getSkillUpgradeDescription("soulDart", 3)).toContain("\u5f39\u5c04");
    expect(getSkillUpgradeDescription("bloodBlade", 1)).not.toBe("\u4f24\u5bb3 +15%\uff0c\u51b7\u5374 -8%");
    expect(getSkillUpgradeRuntime("silkBind", 3)).toMatchObject({
      attackRangeMultiplier: 1.22,
      attackPoiseMultiplier: 1.2,
      cooldownReduction: 0.08,
    });
  });

  it("offers new skills while empty slots remain", () => {
    const options = getSkillRewardOptions(
      {
        skillBar: createInitialSkillBar(),
        skillLevels: {},
        skillRewardStats: EmptySkillRewardStats,
      },
      "attack",
      1,
    );

    expect(options).toHaveLength(3);
    expect(options.every((option) => option.kind === "newSkill")).toBe(true);
    expect(options.every((option) => option.categoryLabel.length > 0 && option.recommendation.length > 0)).toBe(true);
  });

  it("adds build synergy hints to new manual recommendations", () => {
    const options = getSkillRewardOptions(
      {
        skillBar: ["swordDash", "swordBreak", "swordRain", "inkBurst", null, null],
        skillLevels: {},
        skillRewardStats: EmptySkillRewardStats,
        playerVariantId: "default",
      },
      "attack",
      1,
    );
    const attackOption = options.find((option) => option.kind === "newSkill" && option.category === "attack");

    expect(attackOption?.recommendation).toContain("\u5c0f\u6210");
  });

  it("biases new manuals by character style while preserving mixed choices", () => {
    const options = getSkillRewardOptions(
      {
        skillBar: createInitialSkillBar(),
        skillLevels: {},
        skillRewardStats: EmptySkillRewardStats,
        playerVariantId: "tangmen",
        healthRatio: 1,
        offerHistory: EmptySkillRewardOfferHistory,
      },
      "attack",
      3,
    );
    const categories = options.map((option) => option.category);

    expect(options.every((option) => option.kind === "newSkill")).toBe(true);
    expect(categories).toContain("attack");
    expect(categories).toContain("control");
    expect(categories).toContain("mobility");
    expect(new Set(categories).size).toBeGreaterThanOrEqual(2);
  });

  it("forces defensive and mobility choices after repeated misses", () => {
    const options = getSkillRewardOptions(
      {
        skillBar: createInitialSkillBar(),
        skillLevels: {},
        skillRewardStats: EmptySkillRewardStats,
        playerVariantId: "wudu",
        healthRatio: 1,
        offerHistory: { offersWithoutDefense: 2, offersWithoutMobility: 2 },
      },
      "attack",
      8,
    );
    const categories = options.map((option) => option.category);

    expect(categories).toContain("defense");
    expect(categories).toContain("mobility");
  });

  it("raises survival routes when health is low", () => {
    const options = getSkillRewardOptions(
      {
        skillBar: createInitialSkillBar(),
        skillLevels: {},
        skillRewardStats: EmptySkillRewardStats,
        playerVariantId: "default",
        healthRatio: 0.25,
        offerHistory: EmptySkillRewardOfferHistory,
      },
      "attack",
      5,
    );
    const categories = options.map((option) => option.category);

    expect(categories).toContain("defense");
    expect(categories.some((category) => category === "sustain" || category === "mobility")).toBe(true);
  });

  it("avoids three same-category new manual choices when alternatives exist", () => {
    const options = getSkillRewardOptions(
      {
        skillBar: createInitialSkillBar(),
        skillLevels: {},
        skillRewardStats: EmptySkillRewardStats,
        playerVariantId: "default",
        healthRatio: 1,
        offerHistory: EmptySkillRewardOfferHistory,
      },
      "attack",
      1,
    );
    const counts = options.reduce<Record<string, number>>((acc, option) => {
      acc[option.category] = (acc[option.category] ?? 0) + 1;
      return acc;
    }, {});

    expect(Object.keys(counts).length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(counts).length).toBeLessThanOrEqual(3);
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(2);
  });

  it("offers replace, upgrade, and stat directions when random slots are full", () => {
    const skillBar: SkillSlot[] = ["swordDash", "swordBreak", "swordRain", "inkBurst", "shadowStep", "inkRain"];
    const options = getSkillRewardOptions(
      {
        skillBar,
        skillLevels: { inkBurst: 1 },
        skillRewardStats: EmptySkillRewardStats,
      },
      "rare",
      2,
    );

    expect(options.map((option) => option.kind)).toContain("newSkill");
    expect(options.map((option) => option.kind)).toContain("upgradeSkill");
    expect(options.map((option) => option.kind)).toContain("stat");
    expect(options.find((option) => option.kind === "stat")).toMatchObject({ category: "stat" });
    expect(getRandomSkillSlots(skillBar)).toHaveLength(3);
  });

  it("converts full-slot rewards into stat growth", () => {
    const stats = applySkillStatReward(EmptySkillRewardStats, "maxHealth");

    expect(stats.skillMaxHealthBonus).toBe(18);
    expect(stats.skillMaxQiBonus).toBe(0);
  });

  it("tracks reward category misses for pity rules", () => {
    const next = getNextSkillRewardOfferHistory({ offersWithoutDefense: 2, offersWithoutMobility: 1 }, [
      {
        kind: "newSkill",
        skillId: "ironWall",
        label: "",
        description: "",
        category: "defense",
        categoryLabel: "\u9632\u5fa1",
        recommendation: "",
      },
    ]);

    expect(next).toEqual({ offersWithoutDefense: 0, offersWithoutMobility: 2 });
  });
});
