import { describe, expect, it } from "vitest";
import { MartialInsightList, type MartialInsightId } from "../../combat/MartialInsights";
import { WeaponConfigs } from "../../config/GameConfig";
import { EncounterRewardLabels } from "../../game/EncounterConfig";
import {
  DefaultSectId,
  SectBuildList,
  SectBuildStorageKey,
  applySectBuildState,
  formatSectInsightFocusLine,
  formatSectStatLine,
  getSectBuildStats,
  getSectInsightMatchPreview,
  getSectInsightScore,
  getSectInsightWeightTags,
  getSectMartialInsightOptions,
  getSectRouteMatchPreview,
  getSectStartingRelicHints,
  parseSectId,
} from "../SectBuilds";
import { RelicConfigs } from "../Relics";

describe("sect build config", () => {
  it("defines six valid sect build lanes", () => {
    expect(SectBuildList.map((sect) => sect.id)).toEqual([
      "wanderingSword",
      "ironTemple",
      "cloudStep",
      "tangMechanism",
      "fiveVenom",
      "lotusHealer",
    ]);
    expect(SectBuildStorageKey).toBe("ink-wuxia-sect-build-v1");

    for (const sect of SectBuildList) {
      expect(sect.label.length).toBeGreaterThan(0);
      expect(sect.description.length).toBeGreaterThan(0);
      expect(sect.combatRole.length).toBeGreaterThan(0);
      expect(sect.startingWeaponId in WeaponConfigs).toBe(true);
      expect(new Set(sect.insightWeightTags).size).toBe(sect.insightWeightTags.length);

      for (const tag of sect.insightWeightTags) {
        expect(tag in EncounterRewardLabels).toBe(true);
      }

      for (const relicId of sect.startingRelicHints) {
        expect(relicId in RelicConfigs).toBe(true);
      }
    }
  });

  it("keeps minor stats below a normal insight-sized bonus", () => {
    for (const sect of SectBuildList) {
      const stats = getSectBuildStats(sect.id);

      expect(stats.damageBonus).toBeLessThanOrEqual(0.06);
      expect(stats.qiRegenBonus).toBeLessThanOrEqual(0.1);
      expect(stats.moveSpeedBonus).toBeLessThanOrEqual(0.06);
      expect(stats.maxPoiseBonus).toBeLessThanOrEqual(0.1);
    }
  });

  it("normalizes invalid sect ids to the default lane", () => {
    expect(DefaultSectId).toBe("wanderingSword");
    expect(parseSectId("ironTemple")).toBe("ironTemple");
    expect(parseSectId("bad-sect")).toBe(DefaultSectId);
    expect(parseSectId(null)).toBe(DefaultSectId);
  });

  it("returns cloned helper data so callers cannot mutate the config", () => {
    const tags = getSectInsightWeightTags("wanderingSword");
    tags[0] = "rare";
    expect(getSectInsightWeightTags("wanderingSword")).toEqual(["attack", "mobility", "rare"]);

    const relicHints = getSectStartingRelicHints("cloudStep");
    relicHints[0] = "oldMedicineGourd";
    expect(getSectStartingRelicHints("cloudStep")).toEqual(["namelessManual", "windBoots"]);

    const stats = getSectBuildStats("ironTemple");
    stats.maxPoiseBonus = 1;
    expect(getSectBuildStats("ironTemple").maxPoiseBonus).toBe(0.08);
  });

  it("formats readable preview lines for selection UI", () => {
    expect(formatSectStatLine("wanderingSword")).toBe("伤害 +4% / 身法 +2%");
    expect(formatSectStatLine("ironTemple")).toBe("架势 +8%");
    expect(formatSectInsightFocusLine("cloudStep")).toBe("内功 / 身法 / 奇遇");
  });

  it("explains why an insight fits the current sect and route", () => {
    expect(getSectInsightMatchPreview("cloudStep", { rewardKinds: ["qi"] }, "qi")).toEqual({
      routeMatched: true,
      sectMatched: true,
      labels: ["门派契合", "路线契合"],
    });
    expect(getSectInsightMatchPreview("ironTemple", { rewardKinds: ["mobility"] }, "attack")).toEqual({
      routeMatched: false,
      sectMatched: false,
      labels: [],
    });
  });

  it("explains whether a route reward follows or expands the sect plan", () => {
    expect(getSectRouteMatchPreview("wanderingSword", "attack")).toEqual({
      sectMatched: true,
      badgeLabel: "门派契合",
      detailLabel: "顺势强化：攻势",
    });
    expect(getSectRouteMatchPreview("ironTemple", "mobility")).toEqual({
      sectMatched: false,
      badgeLabel: "拓展构筑",
      detailLabel: "补足方向：身法",
    });
  });
});

describe("sect build runtime state", () => {
  it("applies the starting weapon and minor stats without mutating the source state", () => {
    const state = {
      weapon: "sword" as const,
      poise: 40,
      maxPoise: 80,
    };

    const next = applySectBuildState(state, "ironTemple");

    expect(next).not.toBe(state);
    expect(state.weapon).toBe("sword");
    expect(next.weapon).toBe("saber");
    expect(next.sectId).toBe("ironTemple");
    expect(next.sectMaxPoiseBonus).toBe(0.08);
    expect(next.maxPoise).toBe(97);
    expect(next.poise).toBe(48.5);
  });

  it("clears previous sect bonuses when switching lanes", () => {
    const first = applySectBuildState({ weapon: "sword" as const, poise: 80, maxPoise: 80 }, "ironTemple");
    const second = applySectBuildState(first, "cloudStep");

    expect(second.weapon).toBe("spear");
    expect(second.sectMaxPoiseBonus).toBe(0);
    expect(second.sectQiRegenBonus).toBe(0.08);
    expect(second.sectMoveSpeedBonus).toBe(0.03);
    expect(second.sectDamageBonus).toBe(0);
    expect(second.maxPoise).toBe(90);
  });

  it("supports new weapon identities for specialist sects", () => {
    expect(applySectBuildState({ weapon: "sword" as const, poise: 80, maxPoise: 80 }, "tangMechanism").weapon).toBe(
      "crossbow",
    );
    expect(applySectBuildState({ weapon: "sword" as const, poise: 80, maxPoise: 80 }, "fiveVenom").weapon).toBe("bell");
    expect(applySectBuildState({ weapon: "sword" as const, poise: 80, maxPoise: 80 }, "lotusHealer").weapon).toBe(
      "whisk",
    );
  });
});

describe("sect build insight weighting", () => {
  it("prioritizes route reward first, then sect preference", () => {
    const options = getSectMartialInsightOptions("wanderingSword", [], "supply", 0);

    expect(options[0].id).toBe("medicineLore");
    expect(getSectInsightScore("wanderingSword", options[0], "supply")).toBeGreaterThan(
      getSectInsightScore("wanderingSword", { rewardKinds: ["attack", "rare"] }, "supply"),
    );
  });

  it("lets different sects prefer different insight orders for the same route", () => {
    const ironOptions = getSectMartialInsightOptions("ironTemple", [], "defense", 0);
    const cloudOptions = getSectMartialInsightOptions("cloudStep", [], "defense", 0);

    expect(ironOptions[0].id).toBe("sunderStance");
    expect(cloudOptions[0].id).toBe("riverFootwork");
  });

  it("does not remove off-style insight possibilities when asking for the full pool", () => {
    const owned: MartialInsightId[] = ["sharpEdge", "medicineLore"];
    const options = getSectMartialInsightOptions("cloudStep", owned, "qi", 2, MartialInsightList.length);
    const optionIds = options.map((option) => option.id);
    const availableIds = MartialInsightList.map((insight) => insight.id).filter((id) => !owned.includes(id));

    expect(new Set(optionIds)).toEqual(new Set(availableIds));
    expect(optionIds).not.toContain("sharpEdge");
    expect(optionIds).not.toContain("medicineLore");
  });

  it("respects owned insights and count limits", () => {
    const options = getSectMartialInsightOptions("wanderingSword", ["bloodCourage", "breakingRhythm"], "attack", 1, 2);

    expect(options).toHaveLength(2);
    expect(options.map((option) => option.id)).not.toContain("bloodCourage");
    expect(options.map((option) => option.id)).not.toContain("breakingRhythm");
    expect(
      options.every((option) => option.rewardKinds.includes("attack") || option.rewardKinds.includes("rare")),
    ).toBe(true);
  });
});
