import { PlayerArtVariants, type PlayerArtVariantId } from "../assets/PlayerArt";
import type { SkillRewardCategory } from "../combat/SkillLoadout";
import { getUltimateSkillForSect } from "../combat/UltimateSkills";
import { SkillConfigs, WeaponConfigs, type SkillId, type WeaponKind } from "../config/GameConfig";
import type { RunTreasureTag } from "../progression/RunTreasures";
import { SectBuildConfigs, type SectId } from "../progression/SectBuilds";

export type BuildFantasyLabel = "burst" | "sustain" | "poison" | "guard" | "mobility" | "ranged" | "control";

export interface CharacterIdentityRewardPreference {
  readonly categories: Readonly<Partial<Record<SkillRewardCategory, number>>>;
  readonly skills: Readonly<Partial<Record<SkillId, number>>>;
  readonly treasureTags: Readonly<Partial<Record<RunTreasureTag, number>>>;
}

export interface CharacterIdentityConfig {
  readonly id: PlayerArtVariantId;
  readonly sectId: SectId;
  readonly roleLabel: string;
  readonly playstyleLabel: string;
  readonly difficultyRank: 1 | 2 | 3;
  readonly difficultyLabel: string;
  readonly startingWeaponId: WeaponKind;
  readonly fixedSkillIds: readonly [SkillId, SkillId, SkillId];
  readonly buildFantasyLabels: readonly BuildFantasyLabel[];
  readonly passiveLabel: string;
  readonly rewardPreference: CharacterIdentityRewardPreference;
}

const CharacterIdentityConfigs: Record<PlayerArtVariantId, CharacterIdentityConfig> = {
  default: {
    id: "default",
    sectId: "wanderingSword",
    roleLabel: "balanced swordsman",
    playstyleLabel: "balanced burst and clean melee routing",
    difficultyRank: 1,
    difficultyLabel: "easy",
    startingWeaponId: "sword",
    fixedSkillIds: ["swordDash", "swordBreak", "swordRain"],
    buildFantasyLabels: ["burst", "mobility", "control"],
    passiveLabel: "Wandering Sword: +4% damage and +2% movement speed.",
    rewardPreference: {
      categories: { attack: 1.4, special: 1.0, defense: 0.65 },
      skills: { bladeStorm: 1.0, phantomBlade: 0.8, bloodBlade: 0.65, ironWall: 0.45 },
      treasureTags: { attack: 1.25, skill: 1.05, poise: 0.7 },
    },
  },
  female: {
    id: "female",
    sectId: "cloudStep",
    roleLabel: "mobile duelist",
    playstyleLabel: "fast repositioning, pierce windows, and dodge tempo",
    difficultyRank: 2,
    difficultyLabel: "medium",
    startingWeaponId: "spear",
    fixedSkillIds: ["flowerStep", "windPierce", "petalFlurry"],
    buildFantasyLabels: ["mobility", "burst"],
    passiveLabel: "Cloud Step: +8% qi regeneration and +3% movement speed.",
    rewardPreference: {
      categories: { mobility: 1.45, attack: 1.0, special: 0.75 },
      skills: { windStep: 1.15, shadowStep: 0.95, bloodBlade: 0.7, soulDart: 0.45 },
      treasureTags: { mobility: 1.35, skill: 0.95, attack: 0.65 },
    },
  },
  monk: {
    id: "monk",
    sectId: "ironTemple",
    roleLabel: "poise breaker",
    playstyleLabel: "guard pressure, stagger control, and elite trading",
    difficultyRank: 1,
    difficultyLabel: "easy",
    startingWeaponId: "saber",
    fixedSkillIds: ["vajraStep", "arhatQuake", "demonSubdue"],
    buildFantasyLabels: ["guard", "control"],
    passiveLabel: "Iron Temple: +8% maximum poise.",
    rewardPreference: {
      categories: { control: 1.35, defense: 1.25, attack: 0.7 },
      skills: { shockPalm: 1.15, silkBind: 0.95, ironWall: 0.9, bladeStorm: 0.45 },
      treasureTags: { defense: 1.25, poise: 1.2, sustain: 0.65 },
    },
  },
  nun: {
    id: "nun",
    sectId: "lotusHealer",
    roleLabel: "guard healer",
    playstyleLabel: "long-fight sustain, guard safety, and seal control",
    difficultyRank: 1,
    difficultyLabel: "easy",
    startingWeaponId: "whisk",
    fixedSkillIds: ["lotusStep", "meridianSeal", "lotusSanctuary"],
    buildFantasyLabels: ["sustain", "guard", "control"],
    passiveLabel: "Lotus Healer: +6% qi regeneration and +4% maximum poise.",
    rewardPreference: {
      categories: { sustain: 1.35, defense: 1.15, control: 0.85, mobility: 0.45 },
      skills: { rejuvenation: 1.25, ironWall: 0.8, silkBind: 0.65, windStep: 0.45 },
      treasureTags: { sustain: 1.35, defense: 1.05, qi: 0.7 },
    },
  },
  tangmen: {
    id: "tangmen",
    sectId: "tangMechanism",
    roleLabel: "ranged controller",
    playstyleLabel: "crossbow spacing, trap control, and tactical kiting",
    difficultyRank: 2,
    difficultyLabel: "medium",
    startingWeaponId: "crossbow",
    fixedSkillIds: ["boltVolley", "smokeTrap", "pearBlossom"],
    buildFantasyLabels: ["ranged", "control", "mobility"],
    passiveLabel: "Tang Mechanism: +3% damage and +2% movement speed.",
    rewardPreference: {
      categories: { attack: 1.15, control: 1.25, mobility: 1.0 },
      skills: { soulDart: 1.25, silkBind: 1.7, windStep: 0.85, shadowStep: 0.7, inkRain: 0.55 },
      treasureTags: { control: 1.3, mobility: 1.05, skill: 0.85 },
    },
  },
  wudu: {
    id: "wudu",
    sectId: "fiveVenom",
    roleLabel: "poison attrition",
    playstyleLabel: "status pressure, life-steal sustain, and delayed burst",
    difficultyRank: 3,
    difficultyLabel: "hard",
    startingWeaponId: "bell",
    fixedSkillIds: ["guBell", "poisonMistStep", "guSwarm"],
    buildFantasyLabels: ["poison", "sustain", "control"],
    passiveLabel: "Five Venom: +2% damage and +5% qi regeneration.",
    rewardPreference: {
      categories: { special: 1.3, sustain: 1.05, control: 0.95, attack: 0.45 },
      skills: { bloodBlade: 1.15, rejuvenation: 0.95, silkBind: 0.85, phantomBlade: 0.7, shockPalm: 0.45 },
      treasureTags: { poison: 1.45, sustain: 0.95, control: 0.85 },
    },
  },
};

export const CharacterIdentityList: readonly CharacterIdentityConfig[] = PlayerArtVariants.map(
  (variant) => CharacterIdentityConfigs[variant.id],
);

export function getCharacterIdentity(id: PlayerArtVariantId): CharacterIdentityConfig {
  return CharacterIdentityConfigs[id] ?? CharacterIdentityConfigs.default;
}

export function getCharacterIdentityForSect(sectId: SectId): CharacterIdentityConfig {
  return CharacterIdentityList.find((identity) => identity.sectId === sectId) ?? CharacterIdentityConfigs.default;
}

export function getCharacterSectId(id: PlayerArtVariantId): SectId {
  return getCharacterIdentity(id).sectId;
}

export function getCharacterStartingWeapon(id: PlayerArtVariantId): WeaponKind {
  return getCharacterIdentity(id).startingWeaponId;
}

export function getCharacterFixedSkillIds(id: PlayerArtVariantId): readonly [SkillId, SkillId, SkillId] {
  return [...getCharacterIdentity(id).fixedSkillIds] as [SkillId, SkillId, SkillId];
}

export function getCharacterManualRewardPreference(id: PlayerArtVariantId): CharacterIdentityRewardPreference {
  const preference = getCharacterIdentity(id).rewardPreference;
  return {
    categories: { ...preference.categories },
    skills: { ...preference.skills },
    treasureTags: { ...preference.treasureTags },
  };
}

export function getCharacterTreasureTagWeight(id: PlayerArtVariantId | undefined, tag: RunTreasureTag): number {
  if (!id) return 0;
  return getCharacterIdentity(id).rewardPreference.treasureTags[tag] ?? 0;
}

export function getCharacterBuildFantasyLabels(id: PlayerArtVariantId): BuildFantasyLabel[] {
  return [...getCharacterIdentity(id).buildFantasyLabels];
}

export function getCharacterSelectionSummary(id: PlayerArtVariantId): {
  roleLine: string;
  startingKitLine: string;
  fixedSkillLine: string;
  passiveLine: string;
  fantasyLine: string;
} {
  const identity = getCharacterIdentity(id);
  const sect = SectBuildConfigs[identity.sectId];
  const ultimate = getUltimateSkillForSect(identity.sectId);
  return {
    roleLine: `${identity.roleLabel} / ${identity.difficultyLabel}`,
    startingKitLine: `${sect.label} / ${WeaponConfigs[identity.startingWeaponId].label}`,
    fixedSkillLine: identity.fixedSkillIds.map((skillId) => SkillConfigs[skillId].label).join(" / "),
    passiveLine: `${identity.passiveLabel}${ultimate ? ` Ultimate: ${ultimate.label}.` : ""}`,
    fantasyLine: identity.buildFantasyLabels.join(" / "),
  };
}
