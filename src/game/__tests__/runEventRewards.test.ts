import { describe, expect, it } from "vitest";
import {
  HighRiskRewardSourceLabel,
  HighRiskWinPayoffLabel,
  NightlordSealRewritePayoffLabel,
  RareInsightBiasPayoffLabel,
  createHighRiskSpoilsEchoLabels,
  formatRunEventRewardEffect,
  getRunEventRewardOptions,
} from "../RunEventRewards";
import { RunTreasureConfigs } from "../../progression/RunTreasures";

describe("run event rewards", () => {
  it("offers three deterministic chest or event choices", () => {
    const first = getRunEventRewardOptions({ rewardKind: "attack", seed: 7, healthRatio: 1 });
    const second = getRunEventRewardOptions({ rewardKind: "attack", seed: 7, healthRatio: 1 });

    expect(first).toHaveLength(3);
    expect(first.map((option) => option.id)).toEqual(second.map((option) => option.id));
    expect(new Set(first.map((option) => option.kind))).toEqual(new Set(["chest", "event"]));
  });

  it("biases low health choices toward healing or max health", () => {
    const options = getRunEventRewardOptions({ rewardKind: "attack", seed: 3, healthRatio: 0.2 });

    expect(options.some((option) => option.effect.kind === "healPercent")).toBe(true);
    expect(
      options.some(
        (option) =>
          option.effect.kind === "item" || (option.effect.kind === "stat" && option.effect.statId === "maxHealth"),
      ),
    ).toBe(true);
  });

  it("removes upgrade events when no random manual can be upgraded", () => {
    const options = getRunEventRewardOptions({
      rewardKind: "rare",
      seed: 11,
      healthRatio: 1,
      hasUpgradeableRandomSkill: false,
    });

    expect(options.some((option) => option.effect.kind === "upgradeRandomSkill")).toBe(false);
  });

  it("turns a high-risk clear into explicit high-risk gain choices", () => {
    const options = getRunEventRewardOptions({
      rewardKind: "rare",
      routeRisk: 3,
      routeLabel: "\u4e71\u846c\u5c97",
      combatFormationLabel: "\u7cbe\u82f1\u5939\u51fb",
      seed: 19,
      healthRatio: 1,
    });

    expect(options[0].sourceLabel).toBe(HighRiskRewardSourceLabel);
    expect(options.some((option) => option.sourceLabel === HighRiskRewardSourceLabel)).toBe(true);
    expect(options.some((option) => option.effect.kind === "upgradeRandomSkill" || option.effect.kind === "stat")).toBe(
      true,
    );
  });

  it("labels high-risk choices by the wager payoff they cash out", () => {
    const options = getRunEventRewardOptions({
      rewardKind: "rare",
      routeRisk: 3,
      routeLabel: "\u4e71\u846c\u5c97",
      combatFormationLabel: "\u7cbe\u82f1\u5939\u51fb",
      seed: 19,
      healthRatio: 1,
    });
    const labelsById = Object.fromEntries(options.map((option) => [option.id, option.payoffLabel]));

    expect(labelsById.dangerSpoils).toBe(RareInsightBiasPayoffLabel);
    expect(labelsById.nightSealCrack).toBe(NightlordSealRewritePayoffLabel);
    expect(labelsById.forbiddenManualPage).toBe(HighRiskWinPayoffLabel);
  });

  it("keeps the night-seal payoff card when a high-risk treasure drop is also available", () => {
    const options = getRunEventRewardOptions({
      rewardKind: "rare",
      routeRisk: 3,
      routeLabel: "\u4e71\u846c\u5c97",
      combatFormationLabel: "\u7cbe\u82f1\u5939\u51fb",
      treasureDropTier: "highRisk",
      seed: 5,
      healthRatio: 1,
    });

    expect(options.map((option) => option.id)).toContain("nightSealCrack");
    expect(options.some((option) => option.effect.kind === "treasure")).toBe(true);
    expect(options.filter((option) => option.sourceLabel === HighRiskRewardSourceLabel)).toHaveLength(2);
  });

  it("does not leak high-risk labels into ordinary rare routes", () => {
    const options = getRunEventRewardOptions({ rewardKind: "rare", routeRisk: 2, seed: 19, healthRatio: 1 });

    expect(options.every((option) => option.sourceLabel !== HighRiskRewardSourceLabel)).toBe(true);
    expect(options.every((option) => !option.payoffLabel)).toBe(true);
  });

  it("echoes a selected night-seal high-risk spoil into insight, seal, and settlement text", () => {
    const echo = createHighRiskSpoilsEchoLabels({
      routeLabel: "乱葬岗",
      optionLabel: "夜封裂纹",
      payoffLabel: NightlordSealRewritePayoffLabel,
      appliedLabel: "飞鸿残卷 +1",
      nightlordRewriteLabel: "孤魂诵经（终战增援 +2 / 夜主体魄 +3% / 出手间隔 -3%）",
    });

    expect(echo.insightLabel).toBe(
      "高险战利生效：夜封改写收益 · 孤魂诵经（终战增援 +2 / 夜主体魄 +3% / 出手间隔 -3%）",
    );
    expect(echo.nightlordLabel).toBe("夜封已被乱葬岗战果改写：孤魂诵经（终战增援 +2 / 夜主体魄 +3% / 出手间隔 -3%）");
    expect(echo.settlementLabel).toContain("选择夜封裂纹 -> 飞鸿残卷 +1");
    expect(echo.settlementLabel).toContain("顿悟回响：夜封改写收益");
    expect(echo.settlementLabel).toContain("孤魂诵经");
    expect(echo.settlementLabel).toContain("出手间隔 -3%");
  });

  it("keeps non-seal high-risk spoils visible at the Nightlord seal", () => {
    const echo = createHighRiskSpoilsEchoLabels({
      routeLabel: "乱葬岗",
      optionLabel: "险胜秘匣",
      payoffLabel: RareInsightBiasPayoffLabel,
    });

    expect(echo.insightLabel).toBe("高险战利生效：稀有偏置已兑现");
    expect(echo.nightlordLabel).toBe("夜封回响：乱葬岗战利「稀有偏置已兑现」");
    expect(echo.settlementLabel).toContain("选择险胜秘匣");
    expect(echo.settlementLabel).toContain("夜封回响：乱葬岗战利");
  });

  it("adds unowned run treasures to the three-choice reward pool", () => {
    const options = getRunEventRewardOptions(
      { rewardKind: "mobility", seed: 21, healthRatio: 1, runTreasureIds: ["cloudTreadBoots"] },
      6,
    );

    expect(options.some((option) => option.effect.kind === "treasure")).toBe(true);
    expect(
      options.every((option) => option.effect.kind !== "treasure" || option.effect.treasureId !== "cloudTreadBoots"),
    ).toBe(true);
    expect(options.every((option) => option.recommendation !== undefined)).toBe(true);
  });

  it("explains treasure recommendations in reward options", () => {
    const options = getRunEventRewardOptions({
      rewardKind: "mobility",
      seed: 22,
      healthRatio: 1,
      runTreasureIds: ["windBellPendant"],
    });
    const treasure = options.find((option) => option.effect.kind === "treasure");

    expect(treasure?.recommendation).toBeTruthy();
    expect(treasure?.recommendation).toContain("x2");
  });

  it("guarantees a treasure choice when elite or higher routes cash out treasure spoils", () => {
    const options = getRunEventRewardOptions({
      rewardKind: "rare",
      routeRisk: 3,
      seed: 29,
      healthRatio: 0.92,
      treasureDropTier: "highRisk",
      performanceGrade: "clean",
    });
    const treasure = options.find((option) => option.effect.kind === "treasure");

    expect(options).toHaveLength(3);
    expect(treasure).toBeTruthy();
    expect(treasure?.recommendation).toBeTruthy();
    if (treasure?.effect.kind === "treasure") {
      expect(RunTreasureConfigs[treasure.effect.treasureId].rarity).not.toBe("common");
    }
  });

  it("keeps mid-run route rewards build-shaping by guaranteeing early treasure coverage", () => {
    const options = getRunEventRewardOptions({
      rewardKind: "defense",
      seed: 41,
      healthRatio: 1,
      treasureDropTier: "standard",
      performanceGrade: "normal",
      runTreasureIds: [],
      routeDepth: 2,
    });

    const treasure = options.find((option) => option.effect.kind === "treasure");
    expect(treasure).toBeTruthy();
    expect(treasure?.displaySourceLabel).toBe("成型宝物");
  });

  it("improves high-rarity treasure weight for high-risk clean clears without making standard drops all rare", () => {
    const standard = getRunEventRewardOptions(
      {
        rewardKind: "attack",
        seed: 31,
        healthRatio: 1,
        treasureDropTier: "standard",
        performanceGrade: "normal",
      },
      8,
    );
    const highRisk = getRunEventRewardOptions(
      {
        rewardKind: "attack",
        routeRisk: 3,
        seed: 31,
        healthRatio: 1,
        treasureDropTier: "highRisk",
        performanceGrade: "flawless",
      },
      8,
    );

    expect(getHighRarityTreasureCount(highRisk)).toBeGreaterThan(getHighRarityTreasureCount(standard));
    expect(getTreasureRarities(standard)).toContain("common");
  });

  it("formats runtime effects for compact UI text", () => {
    expect(formatRunEventRewardEffect({ kind: "healPercent", ratio: 0.28 })).toBe("气血 +28%");
    expect(formatRunEventRewardEffect({ kind: "item", itemId: "healthPotion", count: 1 })).toBe("金创药 x1");
    expect(formatRunEventRewardEffect({ kind: "treasure", treasureId: "cloudTreadBoots" })).toBe("宝物: 踏云");
  });
});

function getTreasureRarities(options: ReturnType<typeof getRunEventRewardOptions>) {
  return options.flatMap((option) =>
    option.effect.kind === "treasure" ? [RunTreasureConfigs[option.effect.treasureId].rarity] : [],
  );
}

function getHighRarityTreasureCount(options: ReturnType<typeof getRunEventRewardOptions>): number {
  return getTreasureRarities(options).filter((rarity) => rarity === "epic" || rarity === "legendary").length;
}
