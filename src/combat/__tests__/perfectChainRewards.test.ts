import { describe, it, expect } from "vitest";
import {
  createChainState,
  recordPerfectParry,
  recordPerfectDodge,
  decayChains,
  getChainReward,
  getChainDamageBonus,
  getChainPeaks,
  isChainSpecialActive,
} from "../PerfectChainRewards";

describe("PerfectChainRewards", () => {
  it("creates empty chain state", () => {
    const state = createChainState();
    expect(state.parryChain).toBe(0);
    expect(state.dodgeChain).toBe(0);
  });

  it("records perfect parry and builds chain", () => {
    let state = createChainState();
    state = recordPerfectParry(state, 1000);
    expect(state.parryChain).toBe(1);

    state = recordPerfectParry(state, 2000);
    expect(state.parryChain).toBe(2);

    state = recordPerfectParry(state, 3000);
    expect(state.parryChain).toBe(3);
  });

  it("parry chain breaks when window expires", () => {
    let state = createChainState();
    state = recordPerfectParry(state, 1000);
    state = recordPerfectParry(state, 2000);
    expect(state.parryChain).toBe(2);

    state = recordPerfectParry(state, 6000);
    expect(state.parryChain).toBe(1);
  });

  it("records perfect dodge chain independently", () => {
    let state = createChainState();
    state = recordPerfectParry(state, 1000);
    state = recordPerfectDodge(state, 1200);
    expect(state.parryChain).toBe(1);
    expect(state.dodgeChain).toBe(1);

    state = recordPerfectDodge(state, 2000);
    expect(state.parryChain).toBe(1);
    expect(state.dodgeChain).toBe(2);
  });

  it("decayChains resets expired chains", () => {
    let state = createChainState();
    state = recordPerfectParry(state, 1000);
    state = recordPerfectParry(state, 2000);
    state = decayChains(state, 6000);
    expect(state.parryChain).toBe(0);
  });

  it("getChainReward returns tier info", () => {
    let state = createChainState();
    state = recordPerfectParry(state, 1000);
    state = recordPerfectParry(state, 2000);
    state = recordPerfectParry(state, 3000);

    const reward = getChainReward(state, "perfectParry");
    expect(reward.chainCount).toBe(3);
    expect(reward.tier).toBe("iron");
    expect(reward.label).toBe("铁壁连防");
  });

  it("steel tier has special effect", () => {
    let state = createChainState();
    for (let i = 0; i < 5; i++) {
      state = recordPerfectDodge(state, 1000 + i * 500);
    }
    const reward = getChainReward(state, "perfectDodge");
    expect(reward.tier).toBe("steel");
    expect(reward.effect).toBe("nextHeavyFree");
    expect(reward.effectLabel).toBe("下一重击免费");
    expect(isChainSpecialActive(state, "perfectDodge")).toBe(true);
  });

  it("diamond tier at 7+ chain", () => {
    let state = createChainState();
    for (let i = 0; i < 7; i++) {
      state = recordPerfectParry(state, 1000 + i * 500);
    }
    const reward = getChainReward(state, "perfectParry");
    expect(reward.tier).toBe("diamond");
    expect(reward.label).toBe("天衣无缝");
    expect(reward.effect).toBe("timeSlow2s");
    expect(reward.effectLabel).toBe("时缓 2s");
  });

  it("getChainDamageBonus accumulates from both chains", () => {
    let state = createChainState();
    for (let i = 0; i < 3; i++) {
      state = recordPerfectParry(state, 1000 + i * 500);
    }
    expect(getChainDamageBonus(state)).toBeGreaterThan(0);
  });

  it("getChainPeaks tracks highest chains", () => {
    let state = createChainState();
    state = recordPerfectParry(state, 1000);
    state = recordPerfectParry(state, 2000);
    state = recordPerfectParry(state, 3000);
    state = recordPerfectParry(state, 4000);
    state = recordPerfectParry(state, 8000);

    const peaks = getChainPeaks(state);
    expect(peaks.parryPeak).toBe(4);
  });
});
