import { SkillConfigs, type SkillId, type SkillSlot } from "../config/GameConfig";
import { getSkillUpgradeLevel, getSkillUpgradeRuntime, type SkillLevels } from "./SkillLoadout";
import { getSkillSynergyRuntime } from "./SkillSynergies";

export const ShadowStepConfig = {
  distance: 150,
  arenaPadding: 24,
  invulnerableMs: 200,
} as const;

export interface SkillCastState {
  qi: number;
  skillBar: SkillSlot[];
  skillLevels?: SkillLevels;
  skillCooldowns: number[];
  ironWallUntil: number;
  invulnerableUntil: number;
  insightSkillCooldownReduction?: number;
  relicSkillCooldownReduction?: number;
  runTreasureSkillCooldownReduction?: number;
}

export interface SkillCastResult {
  casted: boolean;
  skillId: SkillId | null;
  qi: number;
  skillCooldowns: number[];
  ironWallUntil: number;
  invulnerableUntil: number;
}

export interface ShadowStepArena {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ShadowStepTarget {
  x: number;
  y: number;
}

const InvulnerableSkillIds = new Set<SkillId>([
  "shadowStep",
  "swordDash",
  "flowerStep",
  "lotusStep",
  "poisonMistStep",
  "windStep",
]);
const ArmorSkillIds = new Set<SkillId>(["ironWall", "vajraStep", "demonSubdue"]);

export function castSkillState(state: SkillCastState, slot: number, time: number): SkillCastResult {
  const skillId = state.skillBar[slot];
  if (!skillId) {
    return {
      casted: false,
      skillId: null,
      qi: state.qi,
      skillCooldowns: state.skillCooldowns,
      ironWallUntil: state.ironWallUntil,
      invulnerableUntil: state.invulnerableUntil,
    };
  }

  const config = SkillConfigs[skillId];
  const cooldownUntil = state.skillCooldowns[slot] ?? 0;
  if (time < cooldownUntil || state.qi < config.qiCost) {
    return {
      casted: false,
      skillId,
      qi: state.qi,
      skillCooldowns: state.skillCooldowns,
      ironWallUntil: state.ironWallUntil,
      invulnerableUntil: state.invulnerableUntil,
    };
  }

  const skillCooldowns = [...state.skillCooldowns];
  const upgradeLevel = getSkillUpgradeLevel(state.skillLevels ?? {}, skillId);
  const upgradeRuntime = getSkillUpgradeRuntime(skillId, upgradeLevel);
  const synergyRuntime = getSkillSynergyRuntime(state.skillBar);
  const cooldownReduction = Math.min(
    0.5,
    Math.max(
      0,
      (state.insightSkillCooldownReduction ?? 0) +
        (state.relicSkillCooldownReduction ?? 0) +
        (state.runTreasureSkillCooldownReduction ?? 0) +
        upgradeRuntime.cooldownReduction +
        synergyRuntime.skillCooldownReduction,
    ),
  );
  skillCooldowns[slot] = time + Math.max(0, Math.round(config.cooldownMs * (1 - cooldownReduction)));
  const armorDuration = config.duration + (skillId === "ironWall" ? upgradeLevel * 400 : 0);
  const invulnerableMs =
    ShadowStepConfig.invulnerableMs +
    (skillId === "shadowStep" ? upgradeLevel * 35 : 0) +
    (skillId === "windStep" && upgradeLevel >= 2 ? 120 : 0);

  return {
    casted: true,
    skillId,
    qi: state.qi - config.qiCost,
    skillCooldowns,
    ironWallUntil: ArmorSkillIds.has(skillId) ? time + armorDuration : state.ironWallUntil,
    invulnerableUntil: InvulnerableSkillIds.has(skillId) ? time + invulnerableMs : state.invulnerableUntil,
  };
}

export function getShadowStepTarget(
  x: number,
  y: number,
  facing: number,
  arena: ShadowStepArena,
  distance: number = ShadowStepConfig.distance,
  padding: number = ShadowStepConfig.arenaPadding,
): ShadowStepTarget {
  return {
    x: Math.max(arena.left + padding, Math.min(arena.right - padding, x + Math.cos(facing) * distance)),
    y: Math.max(arena.top + padding, Math.min(arena.bottom - padding, y + Math.sin(facing) * distance)),
  };
}
