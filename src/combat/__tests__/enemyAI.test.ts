import { describe, expect, it } from "vitest";
import {
  getAssassinAlpha,
  getBossAttackDelayMultiplier,
  getBossPhase,
  getBossPhaseLabel,
  getBossPhaseSummonKinds,
  getBossSpecialCounterReward,
  getBossSpecialFollowupForPhase,
  getBossSpecialMoveById,
  getBossSpecialMoveChance,
  getBossSpecialMoveDecision,
  getBossTelegraphScale,
  getEnemyAttackRangeMultiplier,
  getEnemyChaseMoveAngle,
  getEnemyFamilyDebugLabel,
  getEnemyFamilyRuntime,
  getEnemyIncomingDamageMultiplier,
  getEnemyPlayerHitEffect,
  getEnemyPoiseAfterRegen,
  getEnemyRallyPlan,
  getEnemySummonPlan,
  isStrikeRetreatEnemy,
  shouldArcherRetreat,
  shouldBossSummonRaider,
  shouldBossUseShockwave,
  shouldRaiderFeint,
} from "../EnemyAI";

describe("敌人 AI 决策规则", () => {
  it("Boss 阶段按生命比例切换", () => {
    expect(getBossPhase(181, 300)).toBe(1);
    expect(getBossPhase(120, 300)).toBe(2);
    expect(getBossPhase(90, 300)).toBe(3);
    expect(getBossPhase(50, 300, [0.7, 0.42, 0.18])).toBe(4);
  });

  it("Boss 只在二阶段且未召唤过时召唤小兵", () => {
    expect(shouldBossSummonRaider(true, 2, false)).toBe(true);
    expect(shouldBossSummonRaider(true, 2, true)).toBe(false);
    expect(shouldBossSummonRaider(true, 3, false)).toBe(false);
    expect(shouldBossSummonRaider(false, 2, false)).toBe(false);
  });

  it("刺客远距离追击时半隐，接近或非追击时恢复可见", () => {
    expect(getAssassinAlpha("assassin", "chase", 121, 60)).toBe(0.3);
    expect(getAssassinAlpha("tombTraitor", "chase", 121, 60)).toBe(0.3);
    expect(getAssassinAlpha("assassin", "chase", 120, 60)).toBe(1);
    expect(getAssassinAlpha("assassin", "windup", 200, 60)).toBe(1);
    expect(getAssassinAlpha("raider", "chase", 200, 60)).toBeNull();
  });

  it("弓手近身会后撤，并在更宽的危险距离内反向移动", () => {
    expect(shouldArcherRetreat("archer", 119, 200)).toBe(true);
    expect(shouldArcherRetreat("archer", 120, 200)).toBe(false);
    expect(shouldArcherRetreat("wuxingAcolyte", 109, 182)).toBe(true);
    expect(shouldArcherRetreat("tangmenDefector", 113, 190)).toBe(true);
    expect(shouldArcherRetreat("miaoBellGushi", 105, 176)).toBe(true);
    expect(shouldArcherRetreat("whiteLotusEnvoy", 103, 172)).toBe(true);
    expect(shouldArcherRetreat("mechanismBoxAgent", 110, 184)).toBe(true);
    expect(shouldArcherRetreat("qinStringKiller", 104, 174)).toBe(true);
    expect(shouldArcherRetreat("talismanDaoist", 101, 170)).toBe(true);

    const moveAngle = getEnemyChaseMoveAngle({
      kind: "archer",
      facing: 0,
      distance: 150,
      attackRange: 200,
      isFlanking: false,
      flankAngle: 0,
    });
    expect(moveAngle).toBeCloseTo(Math.PI, 6);

    const wuxingMoveAngle = getEnemyChaseMoveAngle({
      kind: "wuxingAcolyte",
      facing: 0,
      distance: 120,
      attackRange: 182,
      isFlanking: false,
      flankAngle: 0,
    });
    expect(wuxingMoveAngle).toBeCloseTo(Math.PI, 6);

    const tangmenMoveAngle = getEnemyChaseMoveAngle({
      kind: "tangmenDefector",
      facing: 0,
      distance: 120,
      attackRange: 190,
      isFlanking: false,
      flankAngle: 0,
    });
    expect(tangmenMoveAngle).toBeCloseTo(Math.PI, 6);

    const whiteLotusMoveAngle = getEnemyChaseMoveAngle({
      kind: "whiteLotusEnvoy",
      facing: 0,
      distance: 110,
      attackRange: 172,
      isFlanking: false,
      flankAngle: 0,
    });
    expect(whiteLotusMoveAngle).toBeCloseTo(Math.PI, 6);

    const mechanismMoveAngle = getEnemyChaseMoveAngle({
      kind: "mechanismBoxAgent",
      facing: 0,
      distance: 120,
      attackRange: 184,
      isFlanking: false,
      flankAngle: 0,
    });
    expect(mechanismMoveAngle).toBeCloseTo(Math.PI, 6);
  });

  it("侧翼 raider 在远距离绕行，接近攻击范围后直追", () => {
    const flanking = getEnemyChaseMoveAngle({
      kind: "raider",
      facing: 1,
      distance: 120,
      attackRange: 64,
      isFlanking: true,
      flankAngle: 0.5,
    });
    const close = getEnemyChaseMoveAngle({
      kind: "raider",
      facing: 1,
      distance: 95,
      attackRange: 64,
      isFlanking: true,
      flankAngle: 0.5,
    });

    expect(flanking).toBeCloseTo(1.5, 6);
    expect(close).toBeCloseTo(1, 6);
  });

  it("架势恢复按 delta 增长且不超过上限", () => {
    expect(getEnemyPoiseAfterRegen(10, 50, 100)).toBeCloseTo(10.8, 6);
    expect(getEnemyPoiseAfterRegen(49.9, 50, 100)).toBe(50);
    expect(getEnemyPoiseAfterRegen(10, 50, -100)).toBe(10);
  });

  it("假动作和 Boss 冲击波概率判断可被固定随机值测试", () => {
    expect(shouldRaiderFeint("raider", 0.1, 0.15)).toBe(true);
    expect(shouldRaiderFeint("raider", 0.15, 0.15)).toBe(false);
    expect(shouldRaiderFeint("rogueSwordsman", 0.1, 0.18)).toBe(true);
    expect(shouldRaiderFeint("flowerThief", 0.1, 0.22)).toBe(true);
    expect(shouldRaiderFeint("wudangOutcast", 0.1, 0.18)).toBe(true);
    expect(shouldRaiderFeint("emeiRenegade", 0.1, 0.22)).toBe(true);
    expect(shouldRaiderFeint("ironUmbrellaGuest", 0.1, 0.18)).toBe(true);
    expect(shouldRaiderFeint("operaMaskAssassin", 0.1, 0.22)).toBe(true);
    expect(shouldRaiderFeint("boatHookRogue", 0.1, 0.18)).toBe(true);
    expect(shouldRaiderFeint("jinyiGuard", 0.1, 0.18)).toBe(true);
    expect(shouldRaiderFeint("xiyuBladeNomad", 0.1, 0.22)).toBe(true);
    expect(shouldRaiderFeint("saltPoleFighter", 0.1, 0.15)).toBe(true);
    expect(shouldRaiderFeint("brute", 0.1, 0.15)).toBe(false);

    expect(isStrikeRetreatEnemy("xiyuBladeNomad")).toBe(true);
    expect(isStrikeRetreatEnemy("qinStringKiller")).toBe(true);
    expect(isStrikeRetreatEnemy("jinyiGuard")).toBe(false);

    expect(shouldBossUseShockwave(true, 1, 0.09)).toBe(true);
    expect(shouldBossUseShockwave(true, 1, 0.1)).toBe(false);
    expect(shouldBossUseShockwave(true, 3, 0.29)).toBe(true);
    expect(shouldBossUseShockwave(false, 3, 0)).toBe(false);
  });

  it("defines stronger runtime knobs for later boss phases", () => {
    expect(getBossPhaseLabel(1)).toBe("试探");
    expect(getBossPhaseLabel(2)).toBe("召援");
    expect(getBossPhaseLabel(3)).toBe("狂怒");
    expect(getBossPhaseLabel(4)).toBe("终局");
    expect(getBossPhaseSummonKinds(true, 2, false)).toEqual(["raider", "assassin"]);
    expect(getBossPhaseSummonKinds(true, 2, true)).toEqual([]);
    expect(getBossPhaseSummonKinds(true, 3, false, { 3: { summonKinds: ["wuxingAcolyte"] } })).toEqual([
      "wuxingAcolyte",
    ]);
    expect(getBossAttackDelayMultiplier(true, 3)).toBeLessThan(getBossAttackDelayMultiplier(true, 2));
    expect(getBossAttackDelayMultiplier(false, 3)).toBe(1);
    expect(getBossTelegraphScale(true, 3)).toBeGreaterThan(getBossTelegraphScale(true, 1));
    expect(getBossPhaseLabel(4, { 4: { specialCooldownMultiplier: 0.5 } })).toBe("终局");
  });

  it("gates dedicated Nightlord special moves by kind, cooldown, distance, and phase chance", () => {
    const inkStep = getBossSpecialMoveDecision({
      kind: "inkBladeNightlord",
      isBoss: true,
      bossPhase: 2,
      distance: 118,
      attackRange: 112,
      now: 3000,
      nextSpecialAt: 1200,
      randomValue: 0.01,
    });
    expect(inkStep?.id).toBe("inkShadowStep");

    expect(
      getBossSpecialMoveDecision({
        kind: "inkBladeNightlord",
        isBoss: true,
        bossPhase: 2,
        distance: 118,
        attackRange: 112,
        now: 1000,
        nextSpecialAt: 1200,
        randomValue: 0.01,
      }),
    ).toBeNull();
    expect(
      getBossSpecialMoveDecision({
        kind: "inkBladeNightlord",
        isBoss: true,
        bossPhase: 2,
        distance: 260,
        attackRange: 112,
        now: 3000,
        nextSpecialAt: 1200,
        randomValue: 0.01,
      }),
    ).toBeNull();
    expect(
      getBossSpecialMoveDecision({
        kind: "raider",
        isBoss: false,
        bossPhase: 4,
        distance: 50,
        attackRange: 64,
        now: 3000,
        nextSpecialAt: 0,
        randomValue: 0,
      }),
    ).toBeNull();

    const bloodCleave = getBossSpecialMoveById("bloodMoonCleave");
    const palmSeal = getBossSpecialMoveById("templePalmSeal");
    const inkStepRuntime = getBossSpecialMoveById("inkShadowStep");
    expect(inkStepRuntime?.counterWindow).toBe("parry");
    expect(inkStepRuntime?.canParry).toBe(true);
    expect(inkStepRuntime?.punishWindowMs).toBeGreaterThan(500);
    expect(inkStepRuntime?.punishDamageMultiplier).toBeGreaterThan(1);
    expect(inkStepRuntime?.punishPoiseMultiplier).toBeGreaterThan(inkStepRuntime?.punishDamageMultiplier ?? 1);
    expect(bloodCleave?.counterWindow).toBe("dodge");
    expect(bloodCleave?.canBlock).toBe(false);
    expect(bloodCleave?.hitArcDegrees).toBe(360);
    expect(bloodCleave?.punishWindowMs).toBeGreaterThan(inkStepRuntime?.punishWindowMs ?? 0);
    expect(bloodCleave?.punishPoiseMultiplier).toBeGreaterThan(palmSeal?.punishPoiseMultiplier ?? 0);
    expect(palmSeal?.counterWindow).toBe("guard");
    expect(palmSeal?.qiDamage).toBeGreaterThan(0);
    expect(palmSeal?.poiseDamageMultiplier).toBeGreaterThan(1);
    expect(palmSeal?.punishDamageMultiplier).toBeGreaterThan(1);
    expect(getBossSpecialMoveChance(bloodCleave!, 4)).toBeGreaterThan(getBossSpecialMoveChance(bloodCleave!, 1));
  });

  it("defines phase followups and correct-counter rewards for Nightlord specials", () => {
    const inkStep = getBossSpecialMoveById("inkShadowStep")!;
    const bloodCleave = getBossSpecialMoveById("bloodMoonCleave")!;
    const palmSeal = getBossSpecialMoveById("templePalmSeal")!;

    expect(getBossSpecialFollowupForPhase(inkStep, 2)).toBeNull();
    expect(getBossSpecialFollowupForPhase(inkStep, 3)?.id).toBe("shadowChain");
    expect(getBossSpecialFollowupForPhase(bloodCleave, 4)?.id).toBe("bloodAftershock");
    expect(getBossSpecialFollowupForPhase(palmSeal, 4)?.id).toBe("qiSealZone");

    expect(getBossSpecialCounterReward(inkStep, "parry")?.bonusPunishMs).toBeGreaterThan(0);
    expect(getBossSpecialCounterReward(inkStep, "guard")).toBeNull();
    expect(getBossSpecialCounterReward(bloodCleave, "dodge")?.poiseMultiplierBonus).toBeGreaterThan(0);
    expect(getBossSpecialCounterReward(bloodCleave, "parry")).toBeNull();
    expect(getBossSpecialCounterReward(palmSeal, "guard")?.qiRestore).toBeGreaterThan(0);
    expect(getBossSpecialCounterReward(palmSeal, "parry")?.qiRestore).toBeGreaterThan(0);
  });

  it("exposes tactical family runtime knobs and elite special plans", () => {
    expect(getEnemyFamilyRuntime("eliteIronGuard").incomingDamageMultiplier).toBeLessThan(1);
    expect(getEnemyAttackRangeMultiplier("eliteRedArcher")).toBeGreaterThan(getEnemyAttackRangeMultiplier("archer"));
    expect(getEnemyFamilyRuntime("eliteShadowAssassin").stealthAlpha).toBeLessThan(0.5);
    expect(isStrikeRetreatEnemy("eliteShadowAssassin")).toBe(true);

    const summonPlan = getEnemySummonPlan("eliteBellCultist");
    expect(summonPlan?.kinds).toEqual(["raider", "flowerThief"]);
    expect(summonPlan?.count).toBe(2);
    expect(summonPlan?.maxBursts).toBe(2);

    const rallyPlan = getEnemyRallyPlan("eliteBannerCaptain");
    expect(rallyPlan?.radius).toBeGreaterThan(200);
    expect(rallyPlan?.attackDelayReductionMs).toBeGreaterThan(0);
    expect(rallyPlan?.poiseRestore).toBeGreaterThan(0);

    const poisonEffect = getEnemyPlayerHitEffect("elitePoisonHermit");
    expect(poisonEffect?.qiDamage).toBeGreaterThan(0);
    expect(poisonEffect?.poiseDamage).toBeGreaterThan(0);
    expect(getEnemyIncomingDamageMultiplier("eliteIronGuard", "chase")).toBeLessThan(1);
    expect(getEnemyFamilyDebugLabel("eliteRedArcher")).toContain("Red Archer");
  });
});
