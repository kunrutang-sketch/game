import { describe, it, expect } from "vitest";
import {
  TriggerInsightConfigs,
  isTriggerInsightBase,
  getTriggerInsightForBase,
  resolveTriggerInsightParams,
  getTriggerLabel,
  getTriggerDescription,
} from "../TriggerInsights";

describe("TriggerInsights", () => {
  it("every trigger insight has a valid required base insight", () => {
    for (const config of Object.values(TriggerInsightConfigs)) {
      expect(config.requiredInsight).toBeTruthy();
      expect(config.triggerType).toBeTruthy();
    }
  });

  it("isTriggerInsightBase identifies base insights that unlock triggers", () => {
    expect(isTriggerInsightBase("sharpEdge")).toBe(true);
    expect(isTriggerInsightBase("swiftStep")).toBe(true);
    expect(isTriggerInsightBase("guardingCrane")).toBe(true);
    expect(isTriggerInsightBase("riverFootwork")).toBe(true);
    expect(isTriggerInsightBase("sunderStance")).toBe(true);
    expect(isTriggerInsightBase("bloodCourage")).toBe(true);
    expect(isTriggerInsightBase("breakingRhythm")).toBe(true);
    expect(isTriggerInsightBase("ironSkin")).toBe(true);
    expect(isTriggerInsightBase("coolMind")).toBe(true);
    expect(isTriggerInsightBase("deepFocus")).toBe(true);

    expect(isTriggerInsightBase("qiBreath")).toBe(false);
    expect(isTriggerInsightBase("medicineLore")).toBe(false);
  });

  it("getTriggerInsightForBase returns the correct trigger config", () => {
    const trigger = getTriggerInsightForBase("sharpEdge");
    expect(trigger).not.toBeNull();
    expect(trigger!.id).toBe("bladeWave");
    expect(trigger!.triggerType).toBe("onLightCombo3");
  });

  it("getTriggerInsightForBase returns null for non-trigger base insight", () => {
    expect(getTriggerInsightForBase("qiBreath")).toBeNull();
  });

  it("resolveTriggerInsightParams returns defaults merged with config params", () => {
    const params = resolveTriggerInsightParams(TriggerInsightConfigs.bladeWave);
    expect(params.bladeWaveRange).toBe(180);
    expect(params.bladeWaveDamageMultiplier).toBe(0.55);
  });

  it("getTriggerLabel returns Chinese label", () => {
    expect(getTriggerLabel("bladeWave")).toBe("剑气外放");
    expect(getTriggerLabel("snowStep")).toBe("踏雪追魂");
    expect(getTriggerLabel("bloodStand")).toBe("血战不退");
  });

  it("getTriggerDescription returns description", () => {
    expect(getTriggerDescription("bladeWave")).toContain("剑气");
    expect(getTriggerDescription("shatterCombo")).toContain("暴击");
  });

  it("all trigger types are covered by at least one config", () => {
    const types = new Set(Object.values(TriggerInsightConfigs).map((c) => c.triggerType));
    expect(types.size).toBeGreaterThanOrEqual(8);
  });
});
