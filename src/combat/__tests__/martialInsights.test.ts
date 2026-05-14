import { describe, expect, it } from "vitest";
import { PlayerConfig } from "../../config/GameConfig";
import { EncounterRewardLabels } from "../../game/EncounterConfig";
import {
  EmptyMartialInsightStats,
  MartialInsightConfigs,
  applyMartialInsightState,
  getMartialInsightOptions,
  getMartialInsightStats,
  type MartialInsightState,
} from "../MartialInsights";

function makeInsightState(overrides: Partial<MartialInsightState> = {}): MartialInsightState {
  return {
    ...EmptyMartialInsightStats,
    martialInsights: [],
    poise: PlayerConfig.maxPoise,
    maxPoise: PlayerConfig.maxPoise,
    ...overrides,
  };
}

describe("武学顿悟配置", () => {
  it("每种路线奖励倾向都有中文标签", () => {
    expect(EncounterRewardLabels.attack).toBe("攻势");
    expect(EncounterRewardLabels.defense).toBe("守势");
    expect(EncounterRewardLabels.qi).toBe("内功");
    expect(EncounterRewardLabels.mobility).toBe("身法");
    expect(EncounterRewardLabels.supply).toBe("补给");
    expect(EncounterRewardLabels.rare).toBe("奇遇");
  });

  it("按路线倾向优先抽取匹配顿悟且不重复已拥有顿悟", () => {
    const options = getMartialInsightOptions(["sharpEdge"], "attack", 0);

    expect(options).toHaveLength(3);
    expect(options.map((option) => option.id)).not.toContain("sharpEdge");
    expect(options[0].rewardKinds).toContain("attack");
  });

  it("稀有路线会优先给稀有倾向顿悟", () => {
    const options = getMartialInsightOptions([], "rare", 0);

    expect(options[0].rewardKinds).toContain("rare");
  });

  it("顿悟池接近耗尽时仍保持不重复并少量返回", () => {
    const owned = Object.keys(MartialInsightConfigs).filter((id) => id !== "medicineLore") as Array<
      keyof typeof MartialInsightConfigs
    >;
    const options = getMartialInsightOptions(owned, "supply", 0);

    expect(options.map((option) => option.id)).toEqual(["medicineLore"]);
  });

  it("同一种路线倾向会随 seed 轮换首选顿悟", () => {
    const first = getMartialInsightOptions([], "attack", 0);
    const second = getMartialInsightOptions([], "attack", 1);

    expect(first[0].rewardKinds).toContain("attack");
    expect(second[0].rewardKinds).toContain("attack");
    expect(second[0].id).not.toBe(first[0].id);
  });
});

describe("武学顿悟数值", () => {
  it("会累加多个顿悟的数值效果", () => {
    const stats = getMartialInsightStats(["sharpEdge", "deepFocus"]);

    expect(stats.insightDamageBonus).toBeCloseTo(MartialInsightConfigs.sharpEdge.effects.insightDamageBonus ?? 0, 4);
    expect(stats.insightQiRegenBonus).toBeCloseTo(MartialInsightConfigs.deepFocus.effects.insightQiRegenBonus ?? 0, 4);
    expect(stats.insightSkillCooldownReduction).toBeCloseTo(
      MartialInsightConfigs.deepFocus.effects.insightSkillCooldownReduction ?? 0,
      4,
    );
  });

  it("应用顿悟会更新架势上限并按比例保留当前架势", () => {
    const result = applyMartialInsightState(makeInsightState({ poise: 40, maxPoise: 80 }), "ironSkin");

    expect(result.martialInsights).toEqual(["ironSkin"]);
    expect(result.insightMaxPoiseBonus).toBeCloseTo(0.15, 4);
    expect(result.maxPoise).toBe(Math.round(PlayerConfig.maxPoise * 1.15));
    expect(result.poise).toBeCloseTo(result.maxPoise * 0.5, 4);
  });

  it("composes sect poise bonus with martial insight poise bonus", () => {
    const result = applyMartialInsightState(
      makeInsightState({ poise: 43, maxPoise: 86, sectMaxPoiseBonus: 0.08 }),
      "ironSkin",
    );

    expect(result.maxPoise).toBe(Math.round(PlayerConfig.maxPoise * 1.08 * 1.15));
    expect(result.poise).toBeCloseTo(result.maxPoise * 0.5, 4);
  });

  it("重复应用同一个顿悟不会叠加", () => {
    const first = applyMartialInsightState(makeInsightState(), "sharpEdge");
    const second = applyMartialInsightState(first, "sharpEdge");

    expect(second).toBe(first);
    expect(second.insightDamageBonus).toBeCloseTo(0.12, 4);
  });
});
