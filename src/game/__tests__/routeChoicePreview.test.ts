import { describe, expect, it } from "vitest";
import { EncounterNodes } from "../EncounterConfig";
import { getRouteNightlordPreview, getRouteRiskRewardPreview } from "../RouteChoicePreview";
import { RunBalance } from "../RunBalance";

describe("route choice preview", () => {
  it("shows when a route will not add nightlord pressure", () => {
    expect(getRouteNightlordPreview(EncounterNodes.medicineShop)).toEqual({
      addedCount: 0,
      capped: false,
      badgeLabel: "夜主稳定",
      detailLabel: "终战不增援",
    });
  });

  it("summarizes added nightlord spawns before the cap", () => {
    expect(getRouteNightlordPreview(EncounterNodes.ferryCrossing)).toEqual({
      addedCount: 2,
      capped: false,
      badgeLabel: "夜主加压",
      detailLabel: "终战增援 +2",
    });
  });

  it("respects the global route add spawn limit", () => {
    const selected = Array.from({ length: RunBalance.nightlord.routeAddSpawnLimit }, () => "ferryCrossing" as const);

    expect(getRouteNightlordPreview(EncounterNodes.graveField, selected)).toEqual({
      addedCount: 0,
      capped: true,
      badgeLabel: "增援已满",
      detailLabel: "终战增援已达上限",
    });
  });

  it("scores routes differently for the current sect plan", () => {
    const swordStronghold = getRouteRiskRewardPreview(EncounterNodes.mountainStronghold, "wanderingSword", 0);
    const swordTemple = getRouteRiskRewardPreview(EncounterNodes.oldTemple, "wanderingSword", 0);
    const ironTemple = getRouteRiskRewardPreview(EncounterNodes.oldTemple, "ironTemple", 0);

    expect(swordStronghold.sectMatched).toBe(true);
    expect(swordStronghold.scoreBreakdown.sectScore).toBeGreaterThan(swordTemple.scoreBreakdown.sectScore);
    expect(ironTemple.scoreBreakdown.sectScore).toBeGreaterThan(swordTemple.scoreBreakdown.sectScore);
    expect(ironTemple.summaryLabel.length).toBeGreaterThan(0);
    expect(ironTemple.scoreBreakdownLabel).toContain("评分");
  });

  it("surfaces seed-based encounter variants in route previews", () => {
    const preview = getRouteRiskRewardPreview(EncounterNodes.oldTemple, "ironTemple", 1, [], 1);

    expect(preview.variantLabel).not.toBe("常规阵");
    expect(preview.summaryLabel).toContain(preview.variantLabel);
    expect(preview.detailLabel).toContain(preview.variantDetailLabel);
    expect(preview.badgeLabel).toContain(preview.variantLabel);
  });

  it("makes high-risk rare routes read as higher pressure than supply routes", () => {
    const medicine = getRouteRiskRewardPreview(EncounterNodes.medicineShop, "cloudStep", 0);
    const grave = getRouteRiskRewardPreview(EncounterNodes.graveField, "cloudStep", 2);

    expect(grave.scoreBreakdown.rewardScore).toBeGreaterThan(medicine.scoreBreakdown.rewardScore);
    expect(grave.scoreBreakdown.pressureScore).toBeGreaterThan(medicine.scoreBreakdown.pressureScore);
    expect(grave.scoreBreakdown.nightlordPressureScore).toBeGreaterThan(medicine.scoreBreakdown.nightlordPressureScore);
    expect(grave.recommendationLabel).toBe("高险高报");
    expect(grave.formationLabel).toBe("精英夹击");
    expect(grave.badgeLabel).toBe("赌约已立");
    expect(grave.wager.active).toBe(true);
    expect(grave.wager.stakeLabel).toContain("赌注");
    expect(grave.wager.promiseLabel).toContain("赌赢：高险收益");
    expect(grave.wager.promiseLabel).toContain("稀有顿悟偏置");
    expect(grave.wager.consequenceLabel).toContain("代价");
    expect(grave.wager.consequenceLabel).toContain("夜主");
    expect(grave.wager.settlementLabel).toBe("结算：高险收益");
    expect(grave.wager.commitments.map((commitment) => commitment.id)).toEqual([
      "highRiskReward",
      "rareInsightBias",
      "nightlordSealRewrite",
    ]);
    expect(medicine.recommendationLabel).toBe("稳血过渡");
    expect(medicine.formationLabel).toBe("补给小队");
    expect(medicine.wager.active).toBe(false);
    expect(medicine.wager.promiseLabel).toContain("稳拿：补给");
    expect(medicine.wager.consequenceLabel).toContain("成长较慢");
  });
});
