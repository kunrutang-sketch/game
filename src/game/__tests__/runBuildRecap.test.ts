import { describe, expect, it } from "vitest";
import { createRunBuildRecap } from "../RunBuildRecap";

describe("run build recap", () => {
  it("summarizes the player build for the end of a run", () => {
    expect(
      createRunBuildRecap({
        sectLabel: "云步内路",
        weaponLabel: "长枪",
        routeLabels: ["山寨", "药铺", "古寺"],
        insightLabels: ["气息绵长", "临水步"],
        relicLabels: ["老药葫芦"],
      }),
    ).toBe("构筑回顾：云步内路 · 长枪\n路线：山寨 / 药铺 / 古寺\n顿悟：气息绵长 / 临水步 · 信物：老药葫芦");
  });

  it("keeps long runs compact enough for the game over message", () => {
    expect(
      createRunBuildRecap({
        sectLabel: "游侠剑路",
        weaponLabel: "剑",
        routeLabels: ["山寨", "药铺", "古寺", "矿洞", "渡口"],
        insightLabels: ["锋刃入骨", "破势重斩", "踏雪提纵", "血勇", "断拍"],
        relicLabels: ["老药葫芦", "断剑穗", "无名心法", "踏风履"],
      }),
    ).toContain("路线：山寨 / 药铺 / 古寺 / 矿洞 / 另1项");
    expect(
      createRunBuildRecap({
        sectLabel: "铁寺守路",
        weaponLabel: "刀",
        routeLabels: [],
        insightLabels: [],
        relicLabels: [],
      }),
    ).toContain("路线：未入路线\n顿悟：未顿悟 · 信物：未装备");
  });

  it("includes high-risk gains and event spoils when present", () => {
    expect(
      createRunBuildRecap({
        sectLabel: "游侠剑路",
        weaponLabel: "剑",
        routeLabels: ["乱葬岗"],
        insightLabels: ["断拍"],
        relicLabels: ["断剑穗"],
        highRiskGainLabels: ["乱葬岗：稀有顿悟权重提高"],
        runEventRewardLabels: ["高险收益：夜封裂纹"],
        highRiskSpoilsEchoLabels: ["乱葬岗赌约已兑现 -> 选择夜封裂纹 -> 夜封已被乱葬岗战果改写"],
        routeWagerSettlementLabels: ["乱葬岗赌约：✓ 高险收益：已兑现 / ✓ 稀有顿悟偏置：已触发"],
      }),
    ).toContain(
      "赌约兑现：乱葬岗赌约：✓ 高险收益：已兑现 / ✓ 稀有顿悟偏置：已触发\n高险收益：乱葬岗：稀有顿悟权重提高\n额外战利：高险收益：夜封裂纹\n高险回响：乱葬岗赌约已兑现 -> 选择夜封裂纹 -> 夜封已被乱葬岗战果改写",
    );
  });

  it("adds vertical-slice route, build, highlight, and outcome identity lines", () => {
    const recap = createRunBuildRecap({
      sectLabel: "游侠剑路",
      weaponLabel: "剑",
      routeLabels: ["山寨", "渡口", "夜市", "乱葬岗"],
      routePlanLabel: "纵切体验：山寨 -> 墨刃夜枭",
      routeIdentityLine: "剑路节奏路线：攻击成长配合身法压制。",
      buildIdentityLine: "攻势身法剑",
      bestCombatHighlightLabel: "完美闪避连段",
      outcomeReasonLabel: "击败墨刃夜枭",
      insightLabels: ["剑路节奏"],
      relicLabels: ["老药葫芦"],
    });

    expect(recap).toContain("纵切：");
    expect(recap).toContain("纵切体验");
    expect(recap).toContain("路线 剑路节奏路线");
    expect(recap).toContain("构筑 攻势身法剑");
    expect(recap).toContain("高光 完美闪避连段");
    expect(recap).toContain("结果 击败墨刃夜枭");
  });
});
