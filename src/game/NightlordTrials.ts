import type { SkillId } from "../config/GameConfig";
import type { EncounterNodeId } from "./EncounterConfig";
import type { NightlordId } from "./NightlordConfig";

export type NightlordTrialId =
  | "inkBladeTrial"
  | "inkBladeP1Trial"
  | "inkBladeP2Trial"
  | "inkBladeP3Trial"
  | "bloodMoonTrial"
  | "bloodMoonP1Trial"
  | "bloodMoonP2Trial"
  | "bloodMoonP3Trial"
  | "abbotTrial"
  | "abbotP1Trial"
  | "abbotP2Trial"
  | "abbotP3Trial";

export interface NightlordTrialPreset {
  readonly id: NightlordTrialId;
  readonly label: string;
  readonly buttonLabel: string;
  readonly nightlordId: NightlordId;
  readonly phase: number;
  readonly routeNodeIds: readonly EncounterNodeId[];
  readonly buildSkills: readonly SkillId[];
  readonly intentLabel: string;
}

export const NightlordTrialPresets: Record<NightlordTrialId, NightlordTrialPreset> = {
  inkBladeTrial: {
    id: "inkBladeTrial",
    label: "墨刃渡口试炼",
    buttonLabel: "Ink Trial",
    nightlordId: "inkBlade",
    phase: 3,
    routeNodeIds: ["ferryCrossing", "graveField", "mountainStronghold"],
    buildSkills: ["ironWall", "shockPalm"],
    intentLabel: "看影袭贴脸密度与防/弹反收益",
  },
  inkBladeP1Trial: {
    id: "inkBladeP1Trial",
    label: "InkBlade P1 Lab",
    buttonLabel: "Ink P1",
    nightlordId: "inkBlade",
    phase: 1,
    routeNodeIds: ["mountainStronghold"],
    buildSkills: ["ironWall", "shockPalm"],
    intentLabel: "P1 Ink Step read, parry timing, first punish conversion",
  },
  inkBladeP2Trial: {
    id: "inkBladeP2Trial",
    label: "InkBlade P2 Lab",
    buttonLabel: "Ink P2",
    nightlordId: "inkBlade",
    phase: 2,
    routeNodeIds: ["mountainStronghold", "ferryCrossing"],
    buildSkills: ["ironWall", "shockPalm"],
    intentLabel: "P2 clone split, ferry flank route echo, punish after clone control",
  },
  inkBladeP3Trial: {
    id: "inkBladeP3Trial",
    label: "InkBlade P3 Lab",
    buttonLabel: "Ink P3",
    nightlordId: "inkBlade",
    phase: 3,
    routeNodeIds: ["mountainStronghold", "ferryCrossing", "graveField"],
    buildSkills: ["ironWall", "shockPalm"],
    intentLabel: "P3 thousand-cut lanes, shadow-chain followup, final punish timing",
  },
  bloodMoonTrial: {
    id: "bloodMoonTrial",
    label: "刀魁矿洞试炼",
    buttonLabel: "Blood Trial",
    nightlordId: "bloodMoonGeneral",
    phase: 3,
    routeNodeIds: ["oldTemple", "oreCave", "hundredTrades"],
    buildSkills: ["shadowStep", "windStep"],
    intentLabel: "看大斩可躲性与闪后追击收益",
  },
  bloodMoonP1Trial: {
    id: "bloodMoonP1Trial",
    label: "BloodMoon P1 Lab",
    buttonLabel: "Blood P1",
    nightlordId: "bloodMoonGeneral",
    phase: 1,
    routeNodeIds: ["oldTemple"],
    buildSkills: ["shadowStep", "windStep"],
    intentLabel: "P1 delayed cleave, late dodge timing, planted-blade punish",
  },
  bloodMoonP2Trial: {
    id: "bloodMoonP2Trial",
    label: "BloodMoon P2 Lab",
    buttonLabel: "Blood P2",
    nightlordId: "bloodMoonGeneral",
    phase: 2,
    routeNodeIds: ["oldTemple", "oreCave"],
    buildSkills: ["shadowStep", "windStep"],
    intentLabel: "P2 blood banner guards, ore echo ring, clear-before-punish rhythm",
  },
  bloodMoonP3Trial: {
    id: "bloodMoonP3Trial",
    label: "BloodMoon P3 Lab",
    buttonLabel: "Blood P3",
    nightlordId: "bloodMoonGeneral",
    phase: 3,
    routeNodeIds: ["oldTemple", "oreCave", "hundredTrades"],
    buildSkills: ["shadowStep", "windStep"],
    intentLabel: "P3 Red Moon aftershock, inner-safe ring, final punish timing",
  },
  abbotTrial: {
    id: "abbotTrial",
    label: "无相乱葬试炼",
    buttonLabel: "Abbot Trial",
    nightlordId: "emptyTempleAbbot",
    phase: 4,
    routeNodeIds: ["nightMarket", "hundredTrades", "graveField"],
    buildSkills: ["rejuvenation", "bloodBlade"],
    intentLabel: "看封息压力与守势回内力节奏",
  },
  abbotP1Trial: {
    id: "abbotP1Trial",
    label: "EmptyTemple P1 Lab",
    buttonLabel: "Abbot P1",
    nightlordId: "emptyTempleAbbot",
    phase: 1,
    routeNodeIds: ["oldTemple"],
    buildSkills: ["rejuvenation", "ironWall"],
    intentLabel: "P1 Temple Palm guard check, bell-anchor qi reserve, first punish conversion",
  },
  abbotP2Trial: {
    id: "abbotP2Trial",
    label: "EmptyTemple P2 Lab",
    buttonLabel: "Abbot P2",
    nightlordId: "emptyTempleAbbot",
    phase: 2,
    routeNodeIds: ["oldTemple", "graveField"],
    buildSkills: ["rejuvenation", "ironWall"],
    intentLabel: "P2 scripture wheel seal, grave route echo, reset qi before guard punish",
  },
  abbotP3Trial: {
    id: "abbotP3Trial",
    label: "EmptyTemple P3 Lab",
    buttonLabel: "Abbot P3",
    nightlordId: "emptyTempleAbbot",
    phase: 3,
    routeNodeIds: ["oldTemple", "graveField", "hundredTrades"],
    buildSkills: ["rejuvenation", "ironWall"],
    intentLabel: "P3 No-Self mandala, qi anchor spacing, cracked-mandala burst timing",
  },
};

export const NightlordTrialList: readonly NightlordTrialPreset[] = [
  NightlordTrialPresets.inkBladeTrial,
  NightlordTrialPresets.inkBladeP1Trial,
  NightlordTrialPresets.inkBladeP2Trial,
  NightlordTrialPresets.inkBladeP3Trial,
  NightlordTrialPresets.bloodMoonTrial,
  NightlordTrialPresets.bloodMoonP1Trial,
  NightlordTrialPresets.bloodMoonP2Trial,
  NightlordTrialPresets.bloodMoonP3Trial,
  NightlordTrialPresets.abbotTrial,
  NightlordTrialPresets.abbotP1Trial,
  NightlordTrialPresets.abbotP2Trial,
  NightlordTrialPresets.abbotP3Trial,
];

export function getNightlordTrialPreset(id: NightlordTrialId | string | undefined): NightlordTrialPreset {
  if (id && id in NightlordTrialPresets) return NightlordTrialPresets[id as NightlordTrialId];
  return NightlordTrialPresets.inkBladeTrial;
}
