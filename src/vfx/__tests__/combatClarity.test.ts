import { describe, expect, it } from "vitest";
import {
  createEnemyTelegraphCue,
  createHitConfirmationCue,
  getWeaponAttackReadabilityCue,
  shouldTriggerNearMissDodge,
} from "../CombatClarity";

describe("CombatClarity", () => {
  it("separates ranged, heavy, area, and boss-special enemy telegraphs", () => {
    const raider = createEnemyTelegraphCue({
      attackRange: 64,
      attackDamage: 14,
      attackArc: 36,
      windupMs: 440,
      poise: 42,
    });
    const archer = createEnemyTelegraphCue({
      attackRange: 200,
      attackDamage: 10,
      attackArc: 30,
      windupMs: 600,
      poise: 28,
    });
    const brute = createEnemyTelegraphCue({
      attackRange: 92,
      attackDamage: 26,
      attackArc: 54,
      windupMs: 780,
      poise: 86,
      isElite: true,
    });
    const areaSpecial = createEnemyTelegraphCue({
      attackRange: 118,
      attackDamage: 34,
      attackArc: 84,
      windupMs: 760,
      poise: 180,
      isBoss: true,
      bossSpecial: {
        counterWindow: "dodge",
        canBlock: false,
        hitRangeMultiplier: 1.78,
        hitArcDegrees: 360,
        damageMultiplier: 1.28,
      },
    });

    expect(raider.kind).toBe("quick");
    expect(archer.kind).toBe("ranged");
    expect(archer.shape).toBe("lane");
    expect(brute.dangerRank).toBeGreaterThan(raider.dangerRank);
    expect(areaSpecial.kind).toBe("bossSpecial");
    expect(areaSpecial.shape).toBe("area");
    expect(areaSpecial.dangerRank).toBe(4);
    expect(areaSpecial.warningAlpha).toBeGreaterThan(brute.warningAlpha);
  });

  it("labels tactical family and elite-variant telegraphs", () => {
    const charger = createEnemyTelegraphCue({
      attackRange: 72,
      attackDamage: 16,
      attackArc: 42,
      windupMs: 360,
      poise: 44,
      tacticalFamily: "charger",
      familyLabel: "Charger: Raider rush",
    });
    const summonerElite = createEnemyTelegraphCue({
      attackRange: 168,
      attackDamage: 13,
      attackArc: 360,
      windupMs: 700,
      poise: 66,
      isElite: true,
      tacticalFamily: "elite",
      familyLabel: "Elite: Bell Cultist",
      eliteVariantLabel: "Bell summon",
      eliteArchetype: "summoner",
    });

    expect(charger.kind).toBe("charger");
    expect(charger.label).toBe("Charger: Raider rush");
    expect(summonerElite.kind).toBe("elite");
    expect(summonerElite.shape).toBe("area");
    expect(summonerElite.label).toBe("Bell summon");
    expect(summonerElite.dangerRank).toBeGreaterThan(charger.dangerRank);
  });

  it("scales hit confirmation for heavy and poise-break impacts", () => {
    const lightHit = createHitConfirmationCue({ target: "enemy", damage: 12 });
    const heavyHit = createHitConfirmationCue({ target: "enemy", damage: 34, isBoss: true });
    const poiseBreak = createHitConfirmationCue({ target: "enemy", damage: 22, willBreakPoise: true });
    const playerBossHit = createHitConfirmationCue({
      target: "player",
      damage: 30,
      isBoss: true,
      isBossSpecial: true,
    });

    expect(heavyHit.sparkScale).toBeGreaterThan(lightHit.sparkScale);
    expect(poiseBreak.damageIntent).toBe("poiseBreak");
    expect(poiseBreak.hitStopMs).toBeGreaterThan(heavyHit.hitStopMs);
    expect(playerBossHit.damageIntent).toBe("playerHeavy");
    expect(playerBossHit.shakeIntensity).toBeGreaterThan(lightHit.shakeIntensity);
  });

  it("recognizes near-miss dodge only inside a narrow danger band", () => {
    expect(
      shouldTriggerNearMissDodge({
        isPlayerDodging: true,
        distance: 130,
        attackRange: 100,
        attackArc: 42,
        angleDeltaRadians: 0.2,
      }),
    ).toBe(true);
    expect(
      shouldTriggerNearMissDodge({
        isPlayerDodging: true,
        distance: 180,
        attackRange: 100,
        attackArc: 42,
        angleDeltaRadians: 0.2,
      }),
    ).toBe(false);
    expect(
      shouldTriggerNearMissDodge({
        isPlayerDodging: false,
        distance: 130,
        attackRange: 100,
        attackArc: 42,
        angleDeltaRadians: 0.2,
      }),
    ).toBe(false);
  });

  it("keeps weapon normal attacks visually and aurally distinct", () => {
    const sword = getWeaponAttackReadabilityCue("sword", "light");
    const crossbow = getWeaponAttackReadabilityCue("crossbow", "light");
    const bellHeavy = getWeaponAttackReadabilityCue("bell", "heavy");

    expect(sword.primitive).toBe("slash");
    expect(crossbow.primitive).toBe("shot");
    expect(bellHeavy.primitive).toBe("pulse");
    expect(bellHeavy.soundId).toBe("whoosh-heavy");
    expect(new Set([sword.color, crossbow.color, bellHeavy.color]).size).toBe(3);
  });
});
