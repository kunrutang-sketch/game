import { describe, expect, it } from "vitest";
import { PlayerConfig } from "../../config/GameConfig";
import {
  applyKillQiRestore,
  applyOutOfCombatRegen,
  applyPlayerRegeneration,
  type PlayerHealthState,
  type PlayerResourceState,
} from "../PlayerResources";

function makeResourceState(overrides: Partial<PlayerResourceState> = {}): PlayerResourceState {
  return {
    qi: 20,
    maxQi: PlayerConfig.maxQi,
    qiRegenMultiplier: 1,
    poise: 30,
    maxPoise: PlayerConfig.maxPoise,
    ...overrides,
  };
}

function makeHealthState(overrides: Partial<PlayerHealthState> = {}): PlayerHealthState {
  return {
    health: 80,
    maxHealth: PlayerConfig.health,
    ...overrides,
  };
}

describe("玩家资源恢复规则", () => {
  it("恢复量按 delta 缩放，60fps 与 30fps 的一秒总恢复一致", () => {
    const at60Fps = applyPlayerRegeneration(makeResourceState(), 1000 / 60);
    const at30Fps = applyPlayerRegeneration(makeResourceState(), 1000 / 30);

    expect(at30Fps.qi - 20).toBeCloseTo((at60Fps.qi - 20) * 2, 6);
    expect(at30Fps.poise - 30).toBeCloseTo((at60Fps.poise - 30) * 2, 6);
  });

  it("内力恢复倍率只影响内力，不影响架势", () => {
    const normal = applyPlayerRegeneration(makeResourceState(), 1000 / 60);
    const boosted = applyPlayerRegeneration(makeResourceState({ qiRegenMultiplier: 1.3 }), 1000 / 60);

    expect(boosted.qi - 20).toBeCloseTo((normal.qi - 20) * 1.3, 6);
    expect(boosted.poise).toBeCloseTo(normal.poise, 6);

    const insightBoosted = applyPlayerRegeneration(
      makeResourceState({ qiRegenMultiplier: 1.2, insightQiRegenBonus: 0.2 }),
      1000 / 60,
    );
    expect(insightBoosted.qi - 20).toBeCloseTo((normal.qi - 20) * 1.2 * 1.2, 6);
    expect(insightBoosted.poise).toBeCloseTo(normal.poise, 6);

    const relicBoosted = applyPlayerRegeneration(
      makeResourceState({ sectQiRegenBonus: 0.08, relicQiRegenBonus: 0.1, insightQiRegenBonus: 0.2 }),
      1000 / 60,
    );
    expect(relicBoosted.qi - 20).toBeCloseTo((normal.qi - 20) * 1.08 * 1.1 * 1.2, 6);
  });

  it("恢复不会超过各自上限", () => {
    const result = applyPlayerRegeneration(
      makeResourceState({
        qi: PlayerConfig.maxQi,
        poise: PlayerConfig.maxPoise,
      }),
      1000,
    );

    expect(result.qi).toBe(PlayerConfig.maxQi);
    expect(result.poise).toBe(PlayerConfig.maxPoise);
  });

  it("击杀回蓝恢复固定值且不超过上限", () => {
    const low = applyKillQiRestore(makeResourceState({ qi: 10 }));
    expect(low.qi).toBe(20);

    const nearCap = applyKillQiRestore(makeResourceState({ qi: PlayerConfig.maxQi - 3 }));
    expect(nearCap.qi).toBe(PlayerConfig.maxQi);
  });

  it("脱战回血只在非战斗状态触发", () => {
    const inCombat = applyOutOfCombatRegen(makeHealthState({ health: 60 }), 1000, true);
    expect(inCombat.health).toBe(60);

    const outOfCombat = applyOutOfCombatRegen(makeHealthState({ health: 60 }), 1000, false);
    expect(outOfCombat.health).toBeGreaterThan(60);
  });

  it("脱战回血不超过上限", () => {
    const result = applyOutOfCombatRegen(makeHealthState({ health: PlayerConfig.health }), 1000, false);
    expect(result.health).toBe(PlayerConfig.health);
  });
});
