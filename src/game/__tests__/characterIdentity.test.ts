import { describe, expect, it } from "vitest";
import { PlayerArtVariants } from "../../assets/PlayerArt";
import {
  CharacterIdentityList,
  getCharacterBuildFantasyLabels,
  getCharacterFixedSkillIds,
  getCharacterIdentity,
  getCharacterSelectionSummary,
  getCharacterStartingWeapon,
} from "../CharacterIdentity";

describe("character identity", () => {
  it("maps every selectable character to a unique sect, starting weapon, fixed kit, and build fantasy", () => {
    expect(CharacterIdentityList.map((identity) => identity.id)).toEqual(
      PlayerArtVariants.map((variant) => variant.id),
    );
    expect(new Set(CharacterIdentityList.map((identity) => identity.sectId)).size).toBe(PlayerArtVariants.length);

    expect(getCharacterIdentity("default")).toMatchObject({
      sectId: "wanderingSword",
      startingWeaponId: "sword",
      buildFantasyLabels: ["burst", "mobility", "control"],
    });
    expect(getCharacterIdentity("tangmen")).toMatchObject({
      sectId: "tangMechanism",
      startingWeaponId: "crossbow",
      buildFantasyLabels: ["ranged", "control", "mobility"],
    });
    expect(getCharacterIdentity("wudu")).toMatchObject({
      sectId: "fiveVenom",
      startingWeaponId: "bell",
      buildFantasyLabels: ["poison", "sustain", "control"],
    });

    expect(getCharacterStartingWeapon("nun")).toBe("whisk");
    expect(getCharacterFixedSkillIds("monk")).toEqual(["vajraStep", "arhatQuake", "demonSubdue"]);
    expect(getCharacterBuildFantasyLabels("female")).toEqual(["mobility", "burst"]);
  });

  it("creates selection summary lines from the shared identity source", () => {
    const tangmen = getCharacterSelectionSummary("tangmen");
    const wudu = getCharacterSelectionSummary("wudu");

    expect(tangmen.roleLine).toContain("medium");
    expect(tangmen.startingKitLine).toContain("/");
    expect(tangmen.fixedSkillLine.length).toBeGreaterThan(0);
    expect(tangmen.fantasyLine).toBe("ranged / control / mobility");
    expect(wudu.roleLine).toContain("hard");
    expect(wudu.fantasyLine).toBe("poison / sustain / control");
  });
});
