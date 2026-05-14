import { getSkillRewardMetadata, type SkillRewardCategory } from "../combat/SkillLoadout";
import type { PlayerArtVariantId } from "../assets/PlayerArt";
import { EnemyConfigs, SkillConfigs, WeaponConfigs, type EnemyKind, type SkillId } from "../config/GameConfig";
import { SectBuildList, type SectId } from "../progression/SectBuilds";
import { getCharacterIdentityForSect, type BuildFantasyLabel } from "./CharacterIdentity";

export interface CharacterFixedSkillBaselineSkillRow {
  skillId: SkillId;
  label: string;
  damageScore: number;
  controlScore: number;
  survivalScore: number;
  mobilityScore: number;
  rangeScore: number;
  qiPressure: number;
}

export interface CharacterFixedSkillBaselineRoleRow {
  sectId: SectId;
  characterId: PlayerArtVariantId;
  label: string;
  role: string;
  characterRoleLabel: string;
  difficultyLabel: string;
  weaponLabel: string;
  fixedSkillIds: readonly [SkillId, SkillId, SkillId];
  buildFantasyLabels: BuildFantasyLabel[];
  passiveLabel: string;
  primaryRoute: SkillRewardCategory;
  damageScore: number;
  controlScore: number;
  survivalScore: number;
  mobilityScore: number;
  rangeScore: number;
  qiPressure: number;
  estimatedClearTimeMs: number;
  skillRows: CharacterFixedSkillBaselineSkillRow[];
  flags: string[];
  recommendation: string;
}

export interface CharacterFixedSkillBaselineReport {
  version: 1;
  generatedAtMs: number;
  enemyBudget: {
    label: string;
    health: number;
    poise: number;
    kinds: Array<{ kind: EnemyKind; count: number }>;
  };
  roleRows: CharacterFixedSkillBaselineRoleRow[];
  recommendations: string[];
}

interface FixedSkillTrait {
  route: SkillRewardCategory;
  damageBonus?: number;
  controlBonus?: number;
  survivalBonus?: number;
  mobilityBonus?: number;
  rangeBonus?: number;
}

const BaselineEnemyGroup: Array<{ kind: EnemyKind; count: number }> = [
  { kind: "raider", count: 3 },
  { kind: "brute", count: 1 },
  { kind: "archer", count: 2 },
  { kind: "assassin", count: 1 },
];

const FixedSkillTraits: Partial<Record<SkillId, FixedSkillTrait>> = {
  swordDash: { route: "attack", mobilityBonus: 18, damageBonus: 8 },
  swordBreak: { route: "attack", controlBonus: 12, damageBonus: 16 },
  swordRain: { route: "attack", rangeBonus: 18, damageBonus: 22 },
  flowerStep: { route: "mobility", mobilityBonus: 28, damageBonus: 8 },
  windPierce: { route: "attack", rangeBonus: 14, damageBonus: 12 },
  petalFlurry: { route: "mobility", mobilityBonus: 24, survivalBonus: 12, damageBonus: 14 },
  vajraStep: { route: "defense", mobilityBonus: 12, survivalBonus: 20, controlBonus: 18 },
  arhatQuake: { route: "control", controlBonus: 28, survivalBonus: 8 },
  demonSubdue: { route: "defense", survivalBonus: 34, controlBonus: 22 },
  lotusStep: { route: "sustain", mobilityBonus: 18, survivalBonus: 26 },
  meridianSeal: { route: "control", controlBonus: 24, rangeBonus: 12 },
  lotusSanctuary: { route: "sustain", survivalBonus: 36, controlBonus: 8 },
  boltVolley: { route: "attack", rangeBonus: 32, damageBonus: 14 },
  smokeTrap: { route: "control", controlBonus: 30, survivalBonus: 10 },
  pearBlossom: { route: "attack", rangeBonus: 34, damageBonus: 18 },
  guBell: { route: "special", controlBonus: 18, rangeBonus: 18 },
  poisonMistStep: { route: "special", mobilityBonus: 18, survivalBonus: 8, controlBonus: 8 },
  guSwarm: { route: "special", damageBonus: 24, controlBonus: 10 },
};

export function createCharacterFixedSkillBaselineReport(
  generatedAtMs: number = Date.now(),
): CharacterFixedSkillBaselineReport {
  const enemyBudget = createEnemyBudget();
  const roleRows = SectBuildList.map((sect) => createRoleBaselineRow(sect.id, enemyBudget.health));

  return {
    version: 1,
    generatedAtMs,
    enemyBudget,
    roleRows,
    recommendations: createReportRecommendations(roleRows),
  };
}

export function serializeCharacterFixedSkillBaselineReport(report: CharacterFixedSkillBaselineReport): string {
  return JSON.stringify(report, null, 2);
}

export function formatCharacterFixedSkillBaselineSummary(report: CharacterFixedSkillBaselineReport): string {
  return [
    `固定技能基准 | 敌群血量 ${report.enemyBudget.health} | 架势 ${report.enemyBudget.poise}`,
    ...report.roleRows.map(
      (row) =>
        `${row.label}: 路线 ${row.primaryRoute} | 伤害 ${row.damageScore} | 控制 ${row.controlScore} | 生存 ${row.survivalScore} | 身法 ${row.mobilityScore} | 估清 ${formatDurationMs(
          row.estimatedClearTimeMs,
        )} | ${row.flags.length === 0 ? "OK" : row.flags.join("/")}`,
    ),
    "建议:",
    ...report.recommendations.map((line) => `- ${line}`),
  ].join("\n");
}

function createRoleBaselineRow(sectId: SectId, enemyHealthBudget: number): CharacterFixedSkillBaselineRoleRow {
  const sect = SectBuildList.find((entry) => entry.id === sectId) ?? SectBuildList[0];
  const identity = getCharacterIdentityForSect(sectId);
  const fixedSkillIds = identity.fixedSkillIds;
  const skillRows = fixedSkillIds.map(createSkillBaselineRow);
  const damageScore = round(sum(skillRows.map((row) => row.damageScore)), 1);
  const controlScore = round(sum(skillRows.map((row) => row.controlScore)), 1);
  const survivalScore = round(sum(skillRows.map((row) => row.survivalScore)), 1);
  const mobilityScore = round(sum(skillRows.map((row) => row.mobilityScore)), 1);
  const rangeScore = round(sum(skillRows.map((row) => row.rangeScore)) / fixedSkillIds.length, 1);
  const qiPressure = round(sum(skillRows.map((row) => row.qiPressure)), 1);
  const primaryRoute = getPrimaryRoute(fixedSkillIds);
  const estimatedClearTimeMs = estimateClearTimeMs(enemyHealthBudget, damageScore, controlScore, survivalScore);
  const flags = createRoleFlags(damageScore, controlScore, survivalScore, mobilityScore, estimatedClearTimeMs);

  return {
    sectId,
    characterId: identity.id,
    label: sect.label,
    role: sect.description,
    characterRoleLabel: identity.roleLabel,
    difficultyLabel: identity.difficultyLabel,
    weaponLabel: WeaponConfigs[identity.startingWeaponId].label,
    fixedSkillIds,
    buildFantasyLabels: [...identity.buildFantasyLabels],
    passiveLabel: identity.passiveLabel,
    primaryRoute,
    damageScore,
    controlScore,
    survivalScore,
    mobilityScore,
    rangeScore,
    qiPressure,
    estimatedClearTimeMs,
    skillRows,
    flags,
    recommendation: createRoleRecommendation(flags),
  };
}

function createSkillBaselineRow(skillId: SkillId): CharacterFixedSkillBaselineSkillRow {
  const config = SkillConfigs[skillId];
  const trait = FixedSkillTraits[skillId] ?? { route: getSkillRewardMetadata(skillId).category };
  const attack = config.attack;
  const castsPerMinute = 60_000 / Math.max(1, config.cooldownMs);
  const areaFactor = attack ? 0.75 + (attack.arc / 360) * 0.7 + Math.min(attack.range, 280) / 420 : 0;
  const damageScore = round(
    (attack ? (attack.damage * castsPerMinute * areaFactor) / 10 : 0) + (trait.damageBonus ?? 0),
    1,
  );
  const controlScore = round(
    (attack ? (attack.poiseDamage * castsPerMinute * (0.6 + attack.arc / 360)) / 10 + attack.knockback / 18 : 0) +
      (trait.controlBonus ?? 0),
    1,
  );
  const survivalScore = round(
    (config.damageReduction ?? 0) * 90 + (config.superArmor ? 22 : 0) + (trait.survivalBonus ?? 0),
    1,
  );
  const mobilityScore = round((trait.mobilityBonus ?? 0) + (skillId.toLowerCase().includes("step") ? 10 : 0), 1);
  const rangeScore = round((attack?.range ?? 0) + (trait.rangeBonus ?? 0), 1);
  const qiPressure = round((config.qiCost / Math.max(1, config.cooldownMs)) * 60_000, 1);

  return {
    skillId,
    label: config.label,
    damageScore,
    controlScore,
    survivalScore,
    mobilityScore,
    rangeScore,
    qiPressure,
  };
}

function createEnemyBudget(): CharacterFixedSkillBaselineReport["enemyBudget"] {
  return {
    label: "3 raider / 1 brute / 2 archer / 1 assassin",
    health: BaselineEnemyGroup.reduce((sum, entry) => sum + EnemyConfigs[entry.kind].health * entry.count, 0),
    poise: BaselineEnemyGroup.reduce((sum, entry) => sum + EnemyConfigs[entry.kind].poise * entry.count, 0),
    kinds: BaselineEnemyGroup.map((entry) => ({ ...entry })),
  };
}

function getPrimaryRoute(skillIds: readonly SkillId[]): SkillRewardCategory {
  const scores = new Map<SkillRewardCategory, number>();
  for (const skillId of skillIds) {
    const route = FixedSkillTraits[skillId]?.route ?? getSkillRewardMetadata(skillId).category;
    scores.set(route, (scores.get(route) ?? 0) + 1);
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "special";
}

function estimateClearTimeMs(
  enemyHealthBudget: number,
  damageScore: number,
  controlScore: number,
  survivalScore: number,
): number {
  const pressureRelief = 1 + Math.min(0.22, (controlScore + survivalScore) / 520);
  const damagePerSecond = Math.max(4, (damageScore / 8) * pressureRelief);
  return Math.round((enemyHealthBudget / damagePerSecond) * 1000);
}

function createRoleFlags(
  damageScore: number,
  controlScore: number,
  survivalScore: number,
  mobilityScore: number,
  estimatedClearTimeMs: number,
): string[] {
  const flags: string[] = [];
  if (damageScore < 70) flags.push("damage-low");
  if (controlScore < 65 && survivalScore < 45) flags.push("pressure-tools-low");
  if (mobilityScore < 18 && survivalScore < 55) flags.push("escape-low");
  if (estimatedClearTimeMs < 34_000) flags.push("clear-fast");
  if (estimatedClearTimeMs > 70_000) flags.push("clear-slow");
  return flags;
}

function createRoleRecommendation(flags: readonly string[]): string {
  if (flags.includes("damage-low")) return "补专属技能伤害或缩短关键冷却。";
  if (flags.includes("pressure-tools-low")) return "补控制、霸体或安全窗口。";
  if (flags.includes("escape-low")) return "补位移或减伤，避免被围后无解。";
  if (flags.includes("clear-fast")) return "关注是否前期清场过快。";
  if (flags.includes("clear-slow")) return "关注是否清小怪拖沓。";
  return "固定技能身份清晰，可进入实机验证。";
}

function createReportRecommendations(roleRows: readonly CharacterFixedSkillBaselineRoleRow[]): string[] {
  const flagged = roleRows.filter((row) => row.flags.length > 0);
  if (flagged.length === 0) return ["6 个门派固定技能基准没有明显硬伤。"];
  return flagged.slice(0, 5).map((row) => `${row.label}: ${row.recommendation}`);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatDurationMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
