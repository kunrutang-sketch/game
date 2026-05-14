import { describe, expect, it } from "vitest";
import { createRunNextSuggestion } from "../RunNextSuggestion";

describe("run next suggestion", () => {
  it("gives a focused retry plan after a failed run", () => {
    expect(
      createRunNextSuggestion({
        cleared: false,
        sectLabel: "云步内路",
        sectFocusLabels: ["内功", "身法", "奇遇"],
        routeRewardLabels: ["奇遇", "攻势"],
        nightlordAddCount: 2,
      }),
    ).toBe(
      "下一局建议：继续云步内路，前两更优先走内功 / 身法路线\n再开理由：保留有效构筑，少拿一次夜主加压并优先读转阶段",
    );
  });

  it("warns when the nightlord was overloaded by route choices", () => {
    expect(
      createRunNextSuggestion({
        cleared: false,
        sectLabel: "铁寺守路",
        sectFocusLabels: ["守势", "攻势", "补给"],
        routeRewardLabels: ["守势", "奇遇", "身法"],
        nightlordAddCount: 4,
      }),
    ).toContain("本局夜主增援偏多，下局少拿一条加压路线");
  });

  it("suggests an expansion route after a clean clear", () => {
    expect(
      createRunNextSuggestion({
        cleared: true,
        sectLabel: "游侠剑路",
        sectFocusLabels: ["攻势", "身法", "奇遇"],
        routeRewardLabels: ["攻势", "身法", "补给"],
        nightlordAddCount: 0,
      }),
    ).toBe("下一局建议：游侠剑路已成型，下局试一条拓展路线\n再开理由：本局终战压力干净，下局可以贪高收益路线");
  });
});
