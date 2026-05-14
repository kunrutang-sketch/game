import { describe, expect, it } from "vitest";
import type { SkillRewardOption } from "../../combat/SkillLoadout";
import {
  computeLongTermPursuit,
  createCombatMomentCue,
  createNightlordMemorySummary,
  createOpeningHookState,
  createRewardChoicePressureSummary,
  createRunTensionState,
} from "../RetentionLoop";

describe("RetentionLoop", () => {
  it("shows the opening hook only during the first 30 seconds", () => {
    const hook = createOpeningHookState({
      elapsedMs: 8_000,
      sectLabel: "游侠剑路",
      sectRole: "均衡清场",
      weaponLabel: "剑",
      ultimateLabel: "万剑归宗",
      nightlordLabel: "墨刃夜枭",
      routeLabel: "初更",
    });

    expect(hook.active).toBe(true);
    expect(hook.countdown).toBe("22s");
    expect(hook.objective).toContain("游侠剑路");

    expect(
      createOpeningHookState({
        ...hook,
        elapsedMs: 31_000,
        sectLabel: "游侠剑路",
        sectRole: "均衡清场",
        weaponLabel: "剑",
        ultimateLabel: "万剑归宗",
        nightlordLabel: "墨刃夜枭",
      }).active,
    ).toBe(false);
  });

  it("creates short combat cues for high-impact moments", () => {
    const cue = createCombatMomentCue({ kind: "perfectParry", chainCount: 3 });

    expect(cue.label).toBe("完美弹反");
    expect(cue.detail).toContain("3");
    expect(cue.priority).toBeGreaterThan(0);

    const phaseCue = createCombatMomentCue({ kind: "nightlordPhase", label: "墨影之现" });
    expect(phaseCue.priority).toBeGreaterThan(cue.priority);
    expect(phaseCue.label).toBe("墨影之现");
  });

  it("turns runtime pressure into a readable tension state", () => {
    const finale = createRunTensionState({
      elapsedMs: 180_000,
      healthRatio: 0.8,
      safeZoneInside: true,
      nightTideLabel: "黑夜君临",
      nightlordLabel: "墨刃夜枭",
      isNightlord: true,
      bossHealthRatio: 0.18,
      bossPhase: 4,
      routePressureLabel: "渡口斜袭",
    });

    expect(finale.band).toBe("finale");
    expect(finale.title).toBe("终局压迫");
    expect(finale.intensity).toBe(1);

    const clutch = createRunTensionState({
      elapsedMs: 60_000,
      healthRatio: 0.18,
      safeZoneInside: true,
      nightTideLabel: "夜潮渐起",
      nightlordLabel: "墨刃夜枭",
      isNightlord: false,
    });

    expect(clutch.band).toBe("clutch");
    expect(clutch.nextAction).toContain("反击");
  });

  it("labels reward cards as a painful but readable choice", () => {
    const options: SkillRewardOption[] = [
      {
        kind: "newSkill",
        skillId: "ironWall",
        label: "铁壁",
        description: "短时减伤",
        category: "defense",
        categoryLabel: "防御",
        recommendation: "抗压",
      },
      {
        kind: "upgradeSkill",
        skillId: "bladeStorm",
        nextLevel: 2,
        label: "旋风斩+2",
        description: "伤害提升",
        category: "attack",
        categoryLabel: "攻击",
        recommendation: "爆发",
      },
      {
        kind: "stat",
        statId: "damage",
        label: "攻势",
        description: "+5% 伤害",
        category: "stat",
        categoryLabel: "属性",
        recommendation: "兜底",
      },
    ];

    const pressure = createRewardChoicePressureSummary({
      options,
      rewardKind: "defense",
      randomSkillCount: 2,
      hasEmptyRandomSlot: true,
      healthRatio: 0.32,
    });

    expect(pressure.title).toBe("今晚三选一");
    expect(pressure.subtitle).toContain("血线");
    expect(pressure.subtitle).toContain("三张只取一张");
    expect(pressure.choices[0].pressureLabel).toBe("救命牌");
    expect(pressure.choices[1].pressureLabel).toBe("赌升级");
    expect(pressure.choices[1].tradeoffLabel).toContain("放弃");
  });

  it("creates a memorable nightlord line and counter line", () => {
    const memory = createNightlordMemorySummary({
      nightlordId: "bloodMoonGeneral",
      selectedRouteIds: ["mountainStronghold", "oldTemple"],
    });

    expect(memory.title).toBe("夜主记忆");
    expect(memory.signatureLine).toContain("血旗");
    expect(memory.counterLine.length).toBeGreaterThan(6);
    expect(memory.routeEchoLine).toContain("->");
  });

  it("turns local history into a long-term pursuit", () => {
    expect(computeLongTermPursuit([]).label).toContain("故事卡");

    const pursuit = computeLongTermPursuit([
      { cleared: true, routeIds: ["mountainStronghold"], nightlordId: "inkBlade", grade: "A" },
      { cleared: true, routeIds: ["oldTemple"], nightlordId: "bloodMoonGeneral", grade: "B" },
    ]);

    expect(pursuit.label).toBe("补齐夜主记忆");
    expect(pursuit.progress).toContain("2/3");
  });
});
