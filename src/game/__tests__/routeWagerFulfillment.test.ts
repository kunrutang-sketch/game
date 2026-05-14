import { describe, expect, it } from "vitest";
import { EncounterNodes } from "../EncounterConfig";
import { getRouteRiskRewardPreview } from "../RouteChoicePreview";
import {
  createRouteWagerRecord,
  formatRouteWagerCompactLabel,
  formatRouteWagerSettlementLabel,
  fulfillRouteWagerRecord,
  getRouteWagerChecklistItems,
} from "../RouteWagerFulfillment";

describe("route wager fulfillment", () => {
  it("records the wager shown before a high-risk route and checks it off after combat", () => {
    const preview = getRouteRiskRewardPreview(EncounterNodes.graveField, "cloudStep", 2);
    const record = createRouteWagerRecord({
      encounterIndex: 2,
      routeLabel: EncounterNodes.graveField.label,
      wager: preview.wager,
    });

    expect(record).not.toBeNull();
    expect(record?.items.map((item) => item.id)).toEqual(["highRiskReward", "rareInsightBias", "nightlordSealRewrite"]);
    expect(formatRouteWagerCompactLabel(record!)).toContain("· 高险收益：待兑现");

    const fulfilled = fulfillRouteWagerRecord(record!, {
      highRiskReward: true,
      rareInsightBias: true,
      nightlordSealRewrite: true,
    });

    expect(formatRouteWagerSettlementLabel(fulfilled)).toContain("✓ 高险收益：已兑现");
    expect(formatRouteWagerSettlementLabel(fulfilled)).toContain("✓ 稀有顿悟偏置：已触发");
    expect(formatRouteWagerSettlementLabel(fulfilled)).toContain("✓ 夜主封印改写：已记录");
  });

  it("formats checklist rows for the combat reward popup", () => {
    const preview = getRouteRiskRewardPreview(EncounterNodes.graveField, "cloudStep", 2);
    const record = createRouteWagerRecord({
      encounterIndex: 2,
      routeLabel: EncounterNodes.graveField.label,
      wager: preview.wager,
    });
    const fulfilled = fulfillRouteWagerRecord(record!, {
      highRiskReward: true,
      nightlordSealRewrite: true,
    });

    expect(getRouteWagerChecklistItems(fulfilled)).toEqual([
      expect.objectContaining({ marker: "✓", statusLabel: "高险收益：已兑现", status: "fulfilled" }),
      expect.objectContaining({ marker: "·", statusLabel: "稀有顿悟偏置：待触发", status: "pending" }),
      expect.objectContaining({ marker: "✓", statusLabel: "夜主封印改写：已记录", status: "fulfilled" }),
    ]);
  });

  it("does not create a tracked wager for a stable supply route", () => {
    const preview = getRouteRiskRewardPreview(EncounterNodes.medicineShop, "cloudStep", 0);

    expect(
      createRouteWagerRecord({
        encounterIndex: 0,
        routeLabel: EncounterNodes.medicineShop.label,
        wager: preview.wager,
      }),
    ).toBeNull();
  });
});
