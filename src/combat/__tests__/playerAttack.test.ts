import { describe, expect, it } from "vitest";
import { ItemEffects, PlayerConfig, WeaponConfigs, WeaponKinds } from "../../config/GameConfig";
import {
  buildPlayerAttack,
  getComboDamageBonus,
  getCounterDamageBonus,
  getNextComboCount,
  type PlayerAttackState,
} from "../PlayerAttack";

function makeAttackState(overrides: Partial<PlayerAttackState> = {}): PlayerAttackState {
  return {
    weapon: "sword",
    comboCount: 0,
    comboWindowUntil: 0,
    counterUntil: 0,
    nextLightAt: 0,
    nextHeavyAt: 0,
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

describe("玩家攻击连招规则", () => {
  it("连招窗口内会推进连击数", () => {
    expect(getNextComboCount(1, 2000, 1000)).toBe(2);
  });

  it("连招窗口到期时重置为第一击", () => {
    expect(getNextComboCount(2, 1000, 1000)).toBe(1);
  });

  it("连击数达到上限后再次攻击会重置", () => {
    expect(getNextComboCount(PlayerConfig.comboMaxCount, 2000, 1000)).toBe(1);
  });

  it("连招伤害加成按连击数读取且超出时钳制到最后一档", () => {
    expect(getComboDamageBonus(1)).toBe(PlayerConfig.comboDamageBonus[0]);
    expect(getComboDamageBonus(2)).toBe(PlayerConfig.comboDamageBonus[1]);
    expect(getComboDamageBonus(999)).toBe(PlayerConfig.comboDamageBonus[PlayerConfig.comboDamageBonus.length - 1]);
  });
});

describe("玩家攻击伤害规则", () => {
  it("反击窗口内使用反击倍率，窗口到期后回到1倍", () => {
    expect(getCounterDamageBonus(2000, 1000)).toBe(PlayerConfig.counterBonus);
    expect(getCounterDamageBonus(1000, 1000)).toBe(1);
  });

  it("轻击会写入轻击冷却、连招窗口和倍率化伤害", () => {
    const now = 1000;
    const result = buildPlayerAttack(makeAttackState(), "light", now);
    const base = WeaponConfigs.sword.light;

    expect(result.comboCount).toBe(1);
    expect(result.nextLightAt).toBe(now + PlayerConfig.lightCooldownMs);
    expect(result.nextHeavyAt).toBe(0);
    expect(result.comboWindowUntil).toBe(now + base.duration + PlayerConfig.comboWindowMs);
    expect(result.attackSpec.damage).toBe(base.damage);
    expect(result.attackSpec.poiseDamage).toBe(base.poiseDamage);
  });

  it("重击会写入重击冷却且保留轻击冷却", () => {
    const now = 1000;
    const result = buildPlayerAttack(makeAttackState({ nextLightAt: 1500 }), "heavy", now);

    expect(result.nextLightAt).toBe(1500);
    expect(result.nextHeavyAt).toBe(now + PlayerConfig.heavyCooldownMs);
    expect(result.attackSpec.duration).toBe(WeaponConfigs.sword.heavy.duration);
  });

  it("applies weapon tempo rewards only to current weapon attack cooldowns", () => {
    const now = 1000;
    const result = buildPlayerAttack(makeAttackState({ skillWeaponCooldownReduction: 0.06 }), "light", now);

    expect(result.weaponCooldownReduction).toBeCloseTo(0.06, 4);
    expect(result.nextLightAt).toBe(now + Math.round(PlayerConfig.lightCooldownMs * 0.94));
    expect(result.nextHeavyAt).toBe(0);
  });

  it("反击、连招、成长和破军符加成会叠乘后四舍五入到伤害", () => {
    const now = 1000;
    const result = buildPlayerAttack(
      makeAttackState({
        comboCount: 1,
        comboWindowUntil: 2000,
        counterUntil: 2000,
        sectDamageBonus: 0.04,
        damageMultiplier: 1.15,
        attackBonusUntil: 2000,
        attackBonusValue: ItemEffects.attackScroll.damageBonus,
      }),
      "light",
      now,
    );
    const base = WeaponConfigs.sword.light;
    const totalBonus = PlayerConfig.counterBonus * PlayerConfig.comboDamageBonus[1] * 1.04 * 1.15 * 1.3;

    expect(result.comboCount).toBe(2);
    expect(result.counterBonus).toBe(PlayerConfig.counterBonus);
    expect(result.comboBonus).toBe(PlayerConfig.comboDamageBonus[1]);
    expect(result.activeDamageMultiplier).toBeCloseTo(1.04 * 1.15 * 1.3, 4);
    expect(result.attackSpec.damage).toBe(Math.round(base.damage * totalBonus));
    expect(result.attackSpec.poiseDamage).toBe(Math.round(base.poiseDamage * totalBonus));

    const treasure = buildPlayerAttack(makeAttackState({ runTreasurePoiseDamageBonus: 0.16 }), "light", now);
    expect(treasure.attackSpec.poiseDamage).toBe(Math.round(base.poiseDamage * 1.16));
    const relicPoise = buildPlayerAttack(makeAttackState({ relicPoiseDamageBonus: 0.05 }), "light", now);
    expect(relicPoise.attackSpec.poiseDamage).toBe(Math.round(base.poiseDamage * 1.05));
  });

  it("会按当前武器取对应攻击规格", () => {
    const insightNow = 1000;
    const insightLight = buildPlayerAttack(makeAttackState({ insightDamageBonus: 0.12 }), "light", insightNow);
    const insightHeavy = buildPlayerAttack(
      makeAttackState({ insightDamageBonus: 0.12, insightHeavyPoiseBonus: 0.22 }),
      "heavy",
      insightNow,
    );
    expect(insightLight.attackSpec.damage).toBe(Math.round(WeaponConfigs.sword.light.damage * 1.12));
    expect(insightLight.attackSpec.poiseDamage).toBe(Math.round(WeaponConfigs.sword.light.poiseDamage * 1.12));
    expect(insightHeavy.attackSpec.damage).toBe(Math.round(WeaponConfigs.sword.heavy.damage * 1.12));
    expect(insightHeavy.attackSpec.poiseDamage).toBe(Math.round(WeaponConfigs.sword.heavy.poiseDamage * 1.12 * 1.22));

    for (const weapon of WeaponKinds) {
      const result = buildPlayerAttack(makeAttackState({ weapon }), "heavy", 1000);
      expect(result.attackSpec.range).toBe(WeaponConfigs[weapon].heavy.range);
      expect(result.attackSpec.arc).toBe(WeaponConfigs[weapon].heavy.arc);
      expect(result.attackSpec.knockback).toBe(WeaponConfigs[weapon].heavy.knockback);
    }
  });

  it("构建攻击不会修改输入状态", () => {
    const state = makeAttackState({ comboCount: 1, comboWindowUntil: 2000 });
    const result = buildPlayerAttack(state, "light", 1000);

    expect(result.comboCount).toBe(2);
    expect(state.comboCount).toBe(1);
    expect(state.nextLightAt).toBe(0);
  });
});
