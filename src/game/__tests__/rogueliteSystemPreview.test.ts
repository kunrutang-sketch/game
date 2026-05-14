import { describe, expect, it } from "vitest";
import { EncounterNodeList, type EncounterNodeId } from "../EncounterConfig";
import { NightlordConfigs } from "../NightlordConfig";
import {
  createRogueliteSystemPreview,
  formatRogueliteSystemPreviewSummary,
  serializeRogueliteSystemPreview,
} from "../RogueliteSystemPreview";

describe("roguelite system preview", () => {
  it("summarizes the current grass-map target and three system groups", () => {
    const preview = createRogueliteSystemPreview();

    expect(preview.runTarget).toMatchObject({
      minMinutes: 15,
      maxMinutes: 20,
      routeEncounterCount: 4,
      routeChoiceCount: 3,
      nightlordAddSpawnLimit: 3,
    });
    expect(preview.calamityTiers.map((tier) => tier.tier)).toEqual([0, 1, 3, 5, 7]);
    expect(preview.nightlords.map((nightlord) => nightlord.id)).toEqual([
      "inkBlade",
      "bloodMoonGeneral",
      "emptyTempleAbbot",
    ]);
    expect(preview.sects.map((sect) => sect.id)).toEqual([
      "wanderingSword",
      "ironTemple",
      "cloudStep",
      "tangMechanism",
      "fiveVenom",
      "lotusHealer",
    ]);
  });

  it("normalizes calamity tier preview rows and exposes active affixes", () => {
    const preview = createRogueliteSystemPreview({ calamityTiers: [-1, 3, 7.9] });

    expect(preview.calamityTiers.map((tier) => tier.tier)).toEqual([0, 3, 7]);
    expect(preview.calamityTiers[0].affixIds).toEqual([]);
    expect(preview.calamityTiers[1]).toMatchObject({
      enemyHealthMultiplier: 1.18,
      enemyPoiseMultiplier: 1.12,
      attackDelayMultiplier: 0.925,
      affixIds: ["wetRobes"],
    });
    expect(preview.calamityTiers[2].affixIds).toEqual(["wetRobes", "bloodMoon", "coldMeridians"]);
  });

  it("previews explicit and fallback nightlord route modifiers for current routes", () => {
    const routeIds = EncounterNodeList.map((node) => node.id);
    const preview = createRogueliteSystemPreview({ routeNodeIds: routeIds });

    for (const nightlord of preview.nightlords) {
      const explicitRouteIds = new Set<EncounterNodeId>(
        NightlordConfigs[nightlord.id].routeModifiers.map((modifier) => modifier.nodeId),
      );
      const fallbackRouteIds = routeIds.filter((nodeId) => !explicitRouteIds.has(nodeId));

      expect(nightlord.routeModifiers.map((modifier) => modifier.nodeId)).toEqual(routeIds);
      expect(nightlord.explicitRouteCount).toBe(routeIds.length - fallbackRouteIds.length);
      expect(nightlord.fallbackRouteCount).toBe(fallbackRouteIds.length);
      expect(
        nightlord.routeModifiers.filter((modifier) => modifier.isFallback).map((modifier) => modifier.nodeId),
      ).toEqual(fallbackRouteIds);
    }
  });

  it("previews sect weapons, weights, relic hints, and sample insights", () => {
    const preview = createRogueliteSystemPreview({ insightPreviewRewardKind: "defense", insightPreviewSeed: 0 });
    const ironTemple = preview.sects.find((sect) => sect.id === "ironTemple");
    const cloudStep = preview.sects.find((sect) => sect.id === "cloudStep");

    expect(ironTemple).toBeDefined();
    expect(cloudStep).toBeDefined();
    expect(ironTemple?.startingWeaponId).toBe("saber");
    expect(ironTemple?.characterId).toBe("monk");
    expect(ironTemple?.difficultyLabel).toBe("easy");
    expect(ironTemple?.fixedSkillIds).toEqual(["vajraStep", "arhatQuake", "demonSubdue"]);
    expect(ironTemple?.buildFantasyLabels).toEqual(["guard", "control"]);
    expect(ironTemple?.combatRole).toBe("霸体抗压");
    expect(ironTemple?.insightWeightTags).toEqual(["defense", "attack", "supply"]);
    expect(ironTemple?.startingRelicHints).toEqual(["oldMedicineGourd", "tideLantern"]);
    expect(ironTemple?.sampleInsights).toHaveLength(3);
    expect(ironTemple?.sampleInsights[0].id).not.toBe(cloudStep?.sampleInsights[0].id);
  });

  it("returns fresh arrays so preview consumers can safely mutate their copy", () => {
    const first = createRogueliteSystemPreview({ routeNodeIds: ["mountainStronghold"] });
    first.calamityTiers[0].affixIds.push("bloodMoon");
    first.nightlords[0].phaseThresholds.push(0.1);
    first.sects[0].insightWeightTags[0] = "rare";
    first.sects[0].buildFantasyLabels[0] = "poison";
    first.sects[0].fixedSkillIds[0] = "guBell";

    const second = createRogueliteSystemPreview({ routeNodeIds: ["mountainStronghold"] });
    expect(second.calamityTiers[0].affixIds).toEqual([]);
    expect(second.nightlords[0].phaseThresholds).not.toContain(0.1);
    expect(second.sects[0].insightWeightTags).toEqual(["attack", "mobility", "rare"]);
    expect(second.sects[0].buildFantasyLabels).toEqual(["burst", "mobility", "control"]);
    expect(second.sects[0].fixedSkillIds).toEqual(["swordDash", "swordBreak", "swordRain"]);
  });

  it("formats a compact text summary for a future dev panel", () => {
    const summary = formatRogueliteSystemPreviewSummary(
      createRogueliteSystemPreview({
        calamityTiers: [0, 3],
        routeNodeIds: ["mountainStronghold", "oldTemple"],
        insightPreviewRewardKind: "attack",
      }),
    );

    expect(summary).toContain("Run target");
    expect(summary).toContain("Calamity");
    expect(summary).toContain("Nightlords");
    expect(summary).toContain("Sects");
  });

  it("serializes the preview for browser devtools", () => {
    const preview = createRogueliteSystemPreview({ calamityTiers: [0], routeNodeIds: ["mountainStronghold"] });
    const parsed = JSON.parse(serializeRogueliteSystemPreview(preview)) as typeof preview;

    expect(parsed.runTarget.minMinutes).toBe(15);
    expect(parsed.calamityTiers[0].tier).toBe(0);
    expect(parsed.nightlords[0].routeModifiers[0].nodeId).toBe("mountainStronghold");
  });
});
