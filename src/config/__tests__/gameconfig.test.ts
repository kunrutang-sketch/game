import { describe, it, expect } from "vitest";
import {
  EnemyConfigs,
  PlayerConfig,
  QiAttack,
  WeaponConfigs,
  GuardConfig,
  HurtConfig,
  StaggerConfig,
  Levels,
  EnemyEliteVariantConfigs,
  EnemyTacticalFamilies,
  getEnemyEliteVariantConfig,
  getEnemyTacticalProfile,
  isEliteEnemyKind,
  type EnemyKind,
} from "../GameConfig";

const allKinds = Object.keys(EnemyConfigs) as EnemyKind[];

describe("GameConfig — 敌人配置", () => {
  it("所有 EnemyKind 在 EnemyConfigs 中有配置", () => {
    for (const kind of allKinds) {
      expect(EnemyConfigs[kind]).toBeDefined();
    }
  });

  it("所有敌人配置数值为正", () => {
    for (const kind of allKinds) {
      const cfg = EnemyConfigs[kind];
      expect(cfg.health).toBeGreaterThan(0);
      expect(cfg.poise).toBeGreaterThan(0);
      expect(cfg.speed).toBeGreaterThan(0);
      expect(cfg.attackRange).toBeGreaterThan(0);
      expect(cfg.attackDamage).toBeGreaterThan(0);
      expect(cfg.attackArc).toBeGreaterThan(0);
      expect(cfg.strikeSpeed).toBeGreaterThan(0);
      expect(cfg.windupMs).toBeGreaterThan(0);
      expect(cfg.recoverMs).toBeGreaterThan(0);
    }
  });

  it("Boss 血量远高于普通敌人", () => {
    const bossHp = EnemyConfigs.boss.health;
    for (const kind of allKinds.filter((k) => k !== "boss")) {
      expect(bossHp).toBeGreaterThan(EnemyConfigs[kind].health);
    }
  });

  it("Boss 架势远高于普通敌人", () => {
    const bossPoise = EnemyConfigs.boss.poise;
    for (const kind of allKinds.filter((k) => k !== "boss")) {
      expect(bossPoise).toBeGreaterThan(EnemyConfigs[kind].poise);
    }
  });
  it("defines tactical families and six Round 6 elite variants", () => {
    const seenFamilies = new Set(allKinds.map((kind) => getEnemyTacticalProfile(kind).family));
    for (const family of EnemyTacticalFamilies) {
      expect(seenFamilies).toContain(family);
    }

    const variants = Object.values(EnemyEliteVariantConfigs);
    expect(variants).toHaveLength(6);
    expect(variants.map((variant) => variant.kind)).toEqual([
      "eliteIronGuard",
      "eliteRedArcher",
      "eliteShadowAssassin",
      "eliteBellCultist",
      "elitePoisonHermit",
      "eliteBannerCaptain",
    ]);
    for (const variant of variants) {
      expect(isEliteEnemyKind(variant.kind)).toBe(true);
      expect(getEnemyEliteVariantConfig(variant.kind)?.id).toBe(variant.id);
      expect(variant.artTargetPath).toContain("public/assets/inbox/image2/enemy-elite-");
      expect(variant.deathBurstRadius).toBeGreaterThan(200);
      expect(variant.poiseBreakBurstPoiseDamage).toBeGreaterThan(0);
    }
  });
});

describe("GameConfig — 玩家配置", () => {
  it("玩家基础数值为正", () => {
    expect(PlayerConfig.health).toBeGreaterThan(0);
    expect(PlayerConfig.qi).toBeGreaterThan(0);
    expect(PlayerConfig.maxQi).toBeGreaterThan(0);
    expect(PlayerConfig.poise).toBeGreaterThan(0);
    expect(PlayerConfig.maxPoise).toBeGreaterThan(0);
    expect(PlayerConfig.speed).toBeGreaterThan(0);
  });

  it("内力不超过上限", () => {
    expect(PlayerConfig.qi).toBeLessThanOrEqual(PlayerConfig.maxQi);
  });

  it("架势不超过上限", () => {
    expect(PlayerConfig.poise).toBeLessThanOrEqual(PlayerConfig.maxPoise);
  });

  it("连招加成数组非空且递增", () => {
    expect(PlayerConfig.comboDamageBonus.length).toBeGreaterThan(0);
    for (let i = 1; i < PlayerConfig.comboDamageBonus.length; i++) {
      expect(PlayerConfig.comboDamageBonus[i]).toBeGreaterThanOrEqual(PlayerConfig.comboDamageBonus[i - 1]);
    }
  });
});

describe("GameConfig — 攻击配置", () => {
  it("每种武器轻击伤害低于重击", () => {
    for (const cfg of Object.values(WeaponConfigs)) {
      expect(cfg.light.damage).toBeLessThan(cfg.heavy.damage);
    }
  });

  it("每种武器重击范围大于轻击", () => {
    for (const cfg of Object.values(WeaponConfigs)) {
      expect(cfg.heavy.range).toBeGreaterThan(cfg.light.range);
    }
  });

  it("内力技为360度范围攻击", () => {
    expect(QiAttack.arc).toBe(360);
  });

  it("所有武器攻击配置数值为正", () => {
    for (const cfg of Object.values(WeaponConfigs)) {
      for (const spec of [cfg.light, cfg.heavy]) {
        expect(spec.range).toBeGreaterThan(0);
        expect(spec.damage).toBeGreaterThan(0);
        expect(spec.poiseDamage).toBeGreaterThan(0);
        expect(spec.knockback).toBeGreaterThan(0);
        expect(spec.duration).toBeGreaterThan(0);
      }
    }
    expect(QiAttack.range).toBeGreaterThan(0);
    expect(QiAttack.damage).toBeGreaterThan(0);
  });
});

describe("GameConfig — 格挡/受伤/破防配置", () => {
  it("格挡弧度为正", () => {
    expect(GuardConfig.arc).toBeGreaterThan(0);
  });

  it("弹反窗口为正", () => {
    expect(GuardConfig.parryWindowMs).toBeGreaterThan(0);
  });

  it("弹反伤害倍率大于1", () => {
    expect(GuardConfig.parryCounterDamageMultiplier).toBeGreaterThan(1);
    expect(GuardConfig.parryPoiseDamageMultiplier).toBeGreaterThan(1);
  });

  it("brute 伤害高于 raider", () => {
    expect(HurtConfig.bruteDamage).toBeGreaterThan(HurtConfig.raiderDamage);
    expect(HurtConfig.brutePoiseDamage).toBeGreaterThan(HurtConfig.raiderPoiseDamage);
  });

  it("破防加成大于1", () => {
    expect(StaggerConfig.damageBonus).toBeGreaterThan(1);
  });
});

describe("GameConfig — 关卡配置", () => {
  it("至少有1个关卡", () => {
    expect(Levels.length).toBeGreaterThan(0);
  });

  it("每个关卡至少有1波", () => {
    for (const level of Levels) {
      expect(level.waves.length).toBeGreaterThan(0);
    }
  });

  it("每波至少有1个敌人", () => {
    for (const level of Levels) {
      for (const wave of level.waves) {
        expect(wave.length).toBeGreaterThan(0);
      }
    }
  });

  it("波次中敌人类型都是有效 EnemyKind", () => {
    for (const level of Levels) {
      for (const wave of level.waves) {
        for (const [kind] of wave) {
          expect(allKinds).toContain(kind);
        }
      }
    }
  });

  it("最后一个关卡最后一波包含 Boss", () => {
    const lastLevel = Levels[Levels.length - 1];
    const lastWave = lastLevel.waves[lastLevel.waves.length - 1];
    const hasBoss = lastWave.some(([kind]) => kind === "boss");
    expect(hasBoss).toBe(true);
  });
});
