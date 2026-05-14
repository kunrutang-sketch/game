import { describe, expect, it } from "vitest";
import { GrowthConfig, ItemConfigs, ItemEffects, PlayerConfig, SkillConfigs } from "../../config/GameConfig";
import {
  getActiveDamageMultiplier,
  getActiveDamageReduction,
  getActiveMoveSpeed,
  hasSuperArmor,
  type PlayerEffectState,
} from "../PlayerEffects";
import {
  applyBuffState,
  applyItemEffectState,
  getRestedHealth,
  type PlayerBuffState,
  type PlayerItemEffectState,
} from "../PlayerProgression";

function makeItemState(overrides: Partial<PlayerItemEffectState> = {}): PlayerItemEffectState {
  return {
    health: 50,
    maxHealth: PlayerConfig.health,
    qi: 30,
    maxQi: PlayerConfig.maxQi,
    poise: 20,
    maxPoise: PlayerConfig.maxPoise,
    attackBonusUntil: 0,
    attackBonusValue: 0,
    speedBonusUntil: 0,
    speedBonusValue: 0,
    shieldReductionUntil: 0,
    shieldReductionValue: 0,
    ...overrides,
  };
}

function makeEffectState(overrides: Partial<PlayerEffectState> = {}): PlayerEffectState {
  return {
    damageMultiplier: 1,
    attackBonusUntil: 0,
    attackBonusValue: 0,
    speedBonusUntil: 0,
    speedBonusValue: 0,
    shieldReductionUntil: 0,
    shieldReductionValue: 0,
    ironWallUntil: 0,
    ...overrides,
  };
}

function makeBuffState(overrides: Partial<PlayerBuffState> = {}): PlayerBuffState {
  return {
    buffs: [],
    damageMultiplier: 1,
    poiseMultiplier: 1,
    qiRegenMultiplier: 1,
    poise: PlayerConfig.maxPoise,
    maxPoise: PlayerConfig.maxPoise,
    ...overrides,
  };
}

describe("玩家成长/物品规则", () => {
  it("休息回血按比例恢复且不超过上限", () => {
    expect(getRestedHealth(60, 120, 0.3)).toBe(96);
    expect(getRestedHealth(100, 120, 0.3)).toBe(120);
  });

  it("回血药恢复气血且不超过上限", () => {
    const result = applyItemEffectState(makeItemState({ health: 100 }), "healthPotion", 1000);
    expect(result.health).toBe(140);
    // cap at maxHealth
    const capped = applyItemEffectState(makeItemState({ health: PlayerConfig.health - 5 }), "healthPotion", 1000);
    expect(capped.health).toBe(PlayerConfig.health);
  });

  it("内力药恢复内力且不超过上限", () => {
    const result = applyItemEffectState(makeItemState({ qi: 80 }), "qiPotion", 1000);
    expect(result.qi).toBe(115);
    // cap at maxQi
    const capped = applyItemEffectState(makeItemState({ qi: PlayerConfig.maxQi - 5 }), "qiPotion", 1000);
    expect(capped.qi).toBe(PlayerConfig.maxQi);
  });

  it("架势药恢复架势且不超过上限", () => {
    const result = applyItemEffectState(makeItemState({ poise: 70 }), "poisePotion", 1000);
    expect(result.poise).toBe(PlayerConfig.maxPoise);
  });

  it("破军符写入攻击加成和截止时间", () => {
    const now = 1000;
    const health = applyItemEffectState(makeItemState({ health: 40, insightItemHealBonus: 0.2 }), "healthPotion", 1000);
    const qi = applyItemEffectState(makeItemState({ qi: 20, insightItemHealBonus: 0.2 }), "qiPotion", 1000);
    const poise = applyItemEffectState(makeItemState({ poise: 20, insightItemHealBonus: 0.2 }), "poisePotion", 1000);
    const treasure = applyItemEffectState(
      makeItemState({ health: 40, insightItemHealBonus: 0.2, runTreasureItemHealBonus: 0.18 }),
      "healthPotion",
      1000,
    );
    const relic = applyItemEffectState(
      makeItemState({ health: 40, insightItemHealBonus: 0.2, relicItemHealBonus: 0.12 }),
      "healthPotion",
      1000,
    );

    expect(health.health).toBe(40 + Math.round(ItemEffects.healthPotion.healHealth * 1.2));
    expect(qi.qi).toBe(20 + Math.round(ItemEffects.qiPotion.healQi * 1.2));
    expect(poise.poise).toBe(20 + Math.round(ItemEffects.poisePotion.healPoise * 1.2));
    expect(treasure.health).toBe(40 + Math.round(ItemEffects.healthPotion.healHealth * 1.38));
    expect(relic.health).toBe(40 + Math.round(ItemEffects.healthPotion.healHealth * 1.32));

    const result = applyItemEffectState(makeItemState(), "attackScroll", now);
    expect(result.attackBonusUntil).toBe(now + ItemConfigs.attackScroll.durationMs);
    expect(result.attackBonusValue).toBe(ItemEffects.attackScroll.damageBonus);
  });

  it("疾风符写入移速加成和截止时间", () => {
    const now = 1000;
    const result = applyItemEffectState(makeItemState(), "speedScroll", now);
    expect(result.speedBonusUntil).toBe(now + ItemConfigs.speedScroll.durationMs);
    expect(result.speedBonusValue).toBe(ItemEffects.speedScroll.speedBonus);
  });

  it("护身符写入减伤和截止时间", () => {
    const now = 1000;
    const result = applyItemEffectState(makeItemState(), "shieldScroll", now);
    expect(result.shieldReductionUntil).toBe(now + ItemConfigs.shieldScroll.durationMs);
    expect(result.shieldReductionValue).toBe(ItemEffects.shieldScroll.damageReduction);
  });

  it("烟遁弹写入短暂无敌和移速加成", () => {
    const now = 1000;
    const result = applyItemEffectState(makeItemState(), "smokeBomb", now);
    expect(result.invulnerableUntil).toBe(now + ItemEffects.smokeBomb.invulnerableMs);
    expect(result.speedBonusUntil).toBe(now + ItemConfigs.smokeBomb.durationMs);
    expect(result.speedBonusValue).toBe(ItemEffects.smokeBomb.speedBonus);
  });
});

describe("玩家成长强化规则", () => {
  it("锋刃和气海按配置累计攻击与内力恢复倍率", () => {
    const withBlade = applyBuffState(makeBuffState(), "blade");
    const result = applyBuffState(withBlade, "qiSea");

    expect(result.buffs).toEqual(["blade", "qiSea"]);
    expect(result.damageMultiplier).toBeCloseTo(1 + GrowthConfig.bladeDamageBonus, 4);
    expect(result.qiRegenMultiplier).toBeCloseTo(1 + GrowthConfig.qiSeaRegenBonus, 4);
    expect(result.poiseMultiplier).toBe(1);
  });

  it("铁骨提升架势上限并按原比例补足当前架势", () => {
    const result = applyBuffState(makeBuffState({ poise: 40, maxPoise: 80 }), "iron");

    expect(result.poiseMultiplier).toBeCloseTo(1 + GrowthConfig.ironPoiseBonus, 4);
    expect(result.maxPoise).toBe(Math.round(PlayerConfig.maxPoise * (1 + GrowthConfig.ironPoiseBonus)));
    expect(result.poise).toBeCloseTo(result.maxPoise * 0.5, 4);
  });

  it("composes sect poise bonus with active poise buffs", () => {
    const result = applyBuffState(makeBuffState({ poise: 40, maxPoise: 86, sectMaxPoiseBonus: 0.08 }), "iron");

    expect(result.maxPoise).toBe(Math.round(PlayerConfig.maxPoise * 1.08 * (1 + GrowthConfig.ironPoiseBonus)));
    expect(result.poise).toBeCloseTo(result.maxPoise * (40 / 86), 4);
  });

  it("重复选择同类强化会叠加且不修改输入状态", () => {
    const state = makeBuffState({ buffs: ["blade"] });
    const result = applyBuffState(state, "blade");

    expect(state.buffs).toEqual(["blade"]);
    expect(result.buffs).toEqual(["blade", "blade"]);
    expect(result.damageMultiplier).toBeCloseTo(1 + GrowthConfig.bladeDamageBonus * 2, 4);
  });
});

describe("玩家主动增益规则", () => {
  it("攻击倍率叠乘成长倍率和破军符", () => {
    const result = getActiveDamageMultiplier(
      makeEffectState({ damageMultiplier: 1.15, attackBonusUntil: 2000, attackBonusValue: 0.3 }),
      1000,
    );
    expect(result).toBeCloseTo(1.15 * 1.3, 4);
    expect(getActiveDamageMultiplier(makeEffectState({ insightDamageBonus: 0.12 }), 1000)).toBeCloseTo(1.12, 4);
    expect(
      getActiveDamageMultiplier(
        makeEffectState({ sectDamageBonus: 0.04, relicDamageBonus: 0.06, insightDamageBonus: 0.12 }),
        1000,
      ),
    ).toBeCloseTo(1.04 * 1.06 * 1.12, 4);
    expect(
      getActiveDamageMultiplier(
        makeEffectState({
          health: 40,
          maxHealth: 120,
          runTreasureDamageBonus: 0.05,
          runTreasureLowHealthDamageBonus: 0.18,
        }),
        1000,
      ),
    ).toBeCloseTo(1.05 * 1.18, 4);
    expect(
      getActiveDamageMultiplier(
        makeEffectState({
          lastDamageTakenAt: 0,
          runTreasureFlawlessDamageBonus: 0.08,
          runTreasureFlawlessWindowMs: 5000,
        }),
        6000,
      ),
    ).toBeCloseTo(1.08, 4);
    expect(
      getActiveDamageMultiplier(
        makeEffectState({
          lastDamageTakenAt: 0,
          runTreasureFlawlessDamageBonus: 0.08,
          runTreasureFlawlessWindowMs: 5000,
        }),
        4000,
      ),
    ).toBeCloseTo(1, 4);
    expect(
      getActiveDamageMultiplier(
        makeEffectState({
          skillBar: ["swordDash", "swordBreak", "swordRain", "inkBurst", "bladeStorm", "soulDart"],
        }),
        1000,
      ),
    ).toBeCloseTo(1.12, 4);
  });

  it("破军符过期后只保留成长攻击倍率", () => {
    const result = getActiveDamageMultiplier(
      makeEffectState({ damageMultiplier: 1.15, attackBonusUntil: 2000, attackBonusValue: 0.3 }),
      2000,
    );
    expect(result).toBeCloseTo(1.15, 4);
  });

  it("疾风符生效时提高移动速度", () => {
    const result = getActiveMoveSpeed(makeEffectState({ speedBonusUntil: 2000, speedBonusValue: 0.4 }), 1000);
    expect(result).toBeCloseTo(PlayerConfig.speed * 1.4, 4);
    expect(getActiveMoveSpeed(makeEffectState({ insightMoveSpeedBonus: 0.1 }), 1000)).toBeCloseTo(
      PlayerConfig.speed * 1.1,
      4,
    );
    expect(
      getActiveMoveSpeed(
        makeEffectState({
          sectMoveSpeedBonus: 0.03,
          relicMoveSpeedBonus: 0.06,
          runTreasureMoveSpeedBonus: 0.07,
          insightMoveSpeedBonus: 0.1,
        }),
        1000,
      ),
    ).toBeCloseTo(PlayerConfig.speed * 1.03 * 1.06 * 1.07 * 1.1, 4);
    expect(
      getActiveDamageReduction(
        makeEffectState({ insightDamageReduction: 0.08, runTreasureDamageReduction: 0.11 }),
        1000,
      ),
    ).toBe(0.11);
    expect(getActiveDamageReduction(makeEffectState({ relicDamageReduction: 0.13 }), 1000)).toBe(0.13);
    expect(
      getActiveMoveSpeed(
        makeEffectState({ skillBar: ["swordDash", "swordBreak", "swordRain", "shadowStep", "windStep", null] }),
        1000,
      ),
    ).toBeCloseTo(PlayerConfig.speed * 1.06, 4);
  });

  it("减伤取护身符和铁壁中的较大值", () => {
    const result = getActiveDamageReduction(
      makeEffectState({
        shieldReductionUntil: 2000,
        shieldReductionValue: 0.5,
        ironWallUntil: 2000,
      }),
      1000,
    );
    expect(result).toBe(0.5);
    expect(
      getActiveDamageReduction(
        makeEffectState({ skillBar: ["swordDash", "swordBreak", "swordRain", "ironWall", "shockPalm", null] }),
        1000,
      ),
    ).toBe(0.06);
  });

  it("减伤上限钳制在90%", () => {
    const result = getActiveDamageReduction(
      makeEffectState({ shieldReductionUntil: 2000, shieldReductionValue: 1.5 }),
      1000,
    );
    expect(result).toBe(0.9);
  });

  it("铁壁生效时提供霸体，过期后取消", () => {
    const state = makeEffectState({ ironWallUntil: 2000 });
    expect(SkillConfigs.ironWall.superArmor).toBe(true);
    expect(hasSuperArmor(state, 1000)).toBe(true);
    expect(hasSuperArmor(state, 2000)).toBe(false);
  });
});
