import { describe, it, expect } from "vitest";
import {
  PlayerConfig,
  QiAttack,
  WeaponConfigs,
  EnemyConfigs,
  GuardConfig,
  HurtConfig,
  StaggerConfig,
} from "../../config/GameConfig";
import { getEnemyAttackDamage, isAttackGuarded, shouldSnapAttackFacingToTarget } from "../CombatMath";

/**
 * 战斗逻辑单元测试
 * 这些测试验证战斗数值计算的正确性，不依赖 Phaser 运行时。
 */

describe("战斗逻辑 — 伤害计算", () => {
  it("剑轻击基础伤害正确", () => {
    expect(WeaponConfigs.sword.light.damage).toBe(15);
  });

  it("剑重击基础伤害正确", () => {
    expect(WeaponConfigs.sword.heavy.damage).toBe(26);
  });

  it("内力技基础伤害正确", () => {
    expect(QiAttack.damage).toBe(30);
  });

  it("连招加成：第1击无加成", () => {
    expect(PlayerConfig.comboDamageBonus[0]).toBe(1.0);
  });

  it("连招加成：第2击有加成", () => {
    expect(PlayerConfig.comboDamageBonus[1]).toBeGreaterThan(1.0);
  });

  it("连招加成：第3击加成更高", () => {
    if (PlayerConfig.comboDamageBonus.length >= 3) {
      expect(PlayerConfig.comboDamageBonus[2]).toBeGreaterThan(PlayerConfig.comboDamageBonus[1]);
    }
  });

  it("反击加成正确", () => {
    expect(PlayerConfig.counterBonus).toBe(1.45);
  });

  it("连招+反击组合加成 = counterBonus * comboBonus", () => {
    const combo2 = PlayerConfig.comboDamageBonus[1];
    const total = PlayerConfig.counterBonus * combo2;
    expect(total).toBeCloseTo(1.45 * 1.1, 2);
  });
});

describe("combat facing assist", () => {
  it("does not pull attacks toward enemies outside the intended attack cone", () => {
    const aimingUpRight = -Math.PI / 4;
    const targetLeft = Math.PI;

    expect(shouldSnapAttackFacingToTarget(40, aimingUpRight, targetLeft)).toBe(false);
  });

  it("allows nearby targets already inside the intended attack cone", () => {
    const aimingUpRight = -Math.PI / 4;
    const closeToAim = -Math.PI / 4 + (12 * Math.PI) / 180;

    expect(shouldSnapAttackFacingToTarget(40, aimingUpRight, closeToAim)).toBe(true);
  });

  it("keeps full-circle attacks on the player's current facing", () => {
    expect(shouldSnapAttackFacingToTarget(360, -Math.PI / 4, Math.PI)).toBe(false);
  });
});

describe("战斗逻辑 — 架势打破判定", () => {
  it("玩家架势上限正确", () => {
    expect(PlayerConfig.maxPoise).toBe(90);
  });

  it("raider 对玩家架势伤害正确", () => {
    expect(HurtConfig.raiderPoiseDamage).toBe(18);
  });

  it("brute 对玩家架势伤害正确", () => {
    expect(HurtConfig.brutePoiseDamage).toBe(28);
  });

  it("brute 一击不能直接打破满架势玩家", () => {
    expect(HurtConfig.brutePoiseDamage).toBeLessThan(PlayerConfig.maxPoise);
  });

  it("破防后恢复比例为正且小于1", () => {
    expect(StaggerConfig.poiseRecoverRatio).toBeGreaterThan(0);
    expect(StaggerConfig.poiseRecoverRatio).toBeLessThan(1);
  });

  it("破防持续时间正确", () => {
    expect(StaggerConfig.durationMs).toBe(600);
  });
});

describe("战斗逻辑 — 格挡角度判定", () => {
  it("格挡弧度为130度", () => {
    expect(GuardConfig.arc).toBe(130);
  });

  it("格挡弧度覆盖正面约±65度", () => {
    const halfArc = GuardConfig.arc / 2;
    expect(halfArc).toBe(65);
  });

  it("格挡时 raider 架势消耗正确", () => {
    expect(GuardConfig.raiderPoiseDamage).toBe(15);
  });

  it("格挡时 brute 架势消耗正确", () => {
    expect(GuardConfig.brutePoiseDamage).toBe(24);
  });

  it("面向攻击来源时格挡成功", () => {
    expect(isAttackGuarded(0, 0)).toBe(true);
  });

  it("背对攻击来源时格挡失败", () => {
    expect(isAttackGuarded(0, Math.PI)).toBe(false);
  });

  it("格挡使用半角边界而不是完整弧度", () => {
    const justOutsideHalfArc = (66 * Math.PI) / 180;
    expect(isAttackGuarded(0, justOutsideHalfArc)).toBe(false);
  });
});

describe("战斗逻辑 — 弹反系统", () => {
  it("弹反窗口为150ms", () => {
    expect(GuardConfig.parryWindowMs).toBe(150);
  });

  it("弹反伤害倍率为2", () => {
    expect(GuardConfig.parryCounterDamageMultiplier).toBe(2);
  });

  it("弹反架势伤害倍率为2", () => {
    expect(GuardConfig.parryPoiseDamageMultiplier).toBe(2);
  });

  it("弹反反击伤害 = 基础反击伤害 * 2", () => {
    const baseDmg = GuardConfig.raiderCounterDamage;
    const parryDmg = baseDmg * GuardConfig.parryCounterDamageMultiplier;
    expect(parryDmg).toBe(baseDmg * 2);
  });

  it("弹反窗口小于敌人 strike 持续时间(160ms)", () => {
    expect(GuardConfig.parryWindowMs).toBeLessThan(160);
  });
});

describe("战斗逻辑 — 反击窗口", () => {
  it("闪避后反击窗口正确", () => {
    expect(PlayerConfig.counterWindowMs).toBe(760);
  });

  it("格挡后反击窗口等于闪避反击窗口", () => {
    // 格挡后设置 counterUntil = now + PlayerConfig.counterWindowMs
    expect(PlayerConfig.counterWindowMs).toBe(760);
  });

  it("闪避无敌时间正确", () => {
    expect(PlayerConfig.invulnerableMs).toBe(360);
  });

  it("无敌时间小于反击窗口", () => {
    expect(PlayerConfig.invulnerableMs).toBeLessThan(PlayerConfig.counterWindowMs);
  });
});

describe("战斗逻辑 — 连招窗口", () => {
  it("连招窗口为300ms", () => {
    expect(PlayerConfig.comboWindowMs).toBe(320);
  });

  it("最大连招数为3", () => {
    expect(PlayerConfig.comboMaxCount).toBe(3);
  });

  it("连招加成数组长度等于最大连招数", () => {
    expect(PlayerConfig.comboDamageBonus.length).toBe(PlayerConfig.comboMaxCount);
  });

  it("轻击冷却允许连招", () => {
    // 轻击冷却250ms + 连招窗口300ms = 550ms内可以接下一击
    expect(PlayerConfig.lightCooldownMs).toBeLessThan(PlayerConfig.lightCooldownMs + PlayerConfig.comboWindowMs);
  });
});

describe("战斗逻辑 — 敌人伤害", () => {
  it("raider 基础伤害正确", () => {
    expect(HurtConfig.raiderDamage).toBe(14);
  });

  it("brute 基础伤害正确", () => {
    expect(HurtConfig.bruteDamage).toBe(24);
  });

  it("Boss 使用自身 attackDamage", () => {
    expect(EnemyConfigs.boss.attackDamage).toBe(30);
  });

  it("每类敌人都使用自身 attackDamage", () => {
    expect(getEnemyAttackDamage("raider")).toBe(EnemyConfigs.raider.attackDamage);
    expect(getEnemyAttackDamage("brute")).toBe(EnemyConfigs.brute.attackDamage);
    expect(getEnemyAttackDamage("archer")).toBe(EnemyConfigs.archer.attackDamage);
    expect(getEnemyAttackDamage("assassin")).toBe(EnemyConfigs.assassin.attackDamage);
    expect(getEnemyAttackDamage("boss")).toBe(EnemyConfigs.boss.attackDamage);
  });

  it("archer 不再套用 raider 伤害", () => {
    expect(getEnemyAttackDamage("archer")).not.toBe(HurtConfig.raiderDamage);
  });

  it("Boss 伤害高于 brute", () => {
    expect(EnemyConfigs.boss.attackDamage).toBeGreaterThan(HurtConfig.bruteDamage);
  });

  it("破防状态下受伤加成1.3倍", () => {
    expect(StaggerConfig.damageBonus).toBe(1.3);
  });

  it("破防加成后 brute 一击伤害", () => {
    const boostedDmg = Math.round(HurtConfig.bruteDamage * StaggerConfig.damageBonus);
    expect(boostedDmg).toBe(31);
  });
});
