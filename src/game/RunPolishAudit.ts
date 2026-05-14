import { getBossSpecialMoveForKind } from "../combat/EnemyAI";
import { EnemyConfigs, Levels, type EnemyKind } from "../config/GameConfig";
import {
  EncounterNodeList,
  NightlordWaveNumber,
  type EncounterNodeId,
  type EncounterRewardKind,
} from "./EncounterConfig";
import {
  NightlordList,
  getNightlordAddSpawns,
  getNightlordAttackDelayMultiplierForRoutes,
  getNightlordBossHealthMultiplierForRoutes,
  getNightlordRouteModifierPreviewPanel,
  getNightlordRoutePressureRuntime,
  type NightlordId,
} from "./NightlordConfig";
import { RunBalance, getNightlordBossHealthMultiplier } from "./RunBalance";
import { formatRunEventRewardEffect, getRunEventRewardOptions } from "./RunEventRewards";
import { RunTreasureList } from "../progression/RunTreasures";
import { getNightlordBattlefieldRuntime } from "./NightlordBattlefield";

export interface RunPolishAuditReport {
  generatedAt: string;
  status: "pass" | "fail";
  summary: RunPolishAuditSummary;
  enemyApplication: EnemyApplicationAudit;
  nightlordRows: NightlordAuditRow[];
  rewardRows: RewardAuditRow[];
  textAudit: TextAuditSummary;
  failures: string[];
  warnings: string[];
}

export interface RunPolishAuditSummary {
  routeEncounterCount: number;
  routeChoiceCount: number;
  nightlordWaveNumber: number;
  enemyKindCount: number;
  appliedEnemyKindCount: number;
  nightlordCount: number;
  rewardScenarioCount: number;
}

export interface EnemyApplicationAudit {
  configuredKinds: EnemyKind[];
  appliedKinds: EnemyKind[];
  unreferencedKinds: EnemyKind[];
}

export interface NightlordAuditRow {
  nightlordId: NightlordId;
  nightlordLabel: string;
  bossKind: EnemyKind;
  specialLabel: string;
  scenarioId: string;
  routeNodeIds: EncounterNodeId[];
  routeRewriteSummary: string;
  actualAddCount: number;
  pressureAddCount: number;
  bossHealthMultiplier: number;
  estimatedBossHealth: number;
  attackDelayMultiplier: number;
  specialCooldownMultiplier: number;
  estimatedSpecialCooldownMs: number;
  battlefieldPulseMultiplier: number;
  battlefieldRuleLabel: string;
  battlefieldPressureScore: number;
}

export interface RewardAuditRow {
  scenarioId: string;
  rewardKind: EncounterRewardKind;
  routeDepth: number;
  seed: number;
  optionIds: string[];
  optionLabels: string[];
  effectLabels: string[];
  hasTreasure: boolean;
  hasBuildShapingChoice: boolean;
  highRiskCovered: boolean;
}

export interface TextAuditSummary {
  sampleCount: number;
  suspiciousCount: number;
  suspiciousSamples: TextAuditSample[];
}

export interface TextAuditSample {
  source: string;
  text: string;
}

const RewardKinds: readonly EncounterRewardKind[] = ["attack", "defense", "qi", "mobility", "supply", "rare"];

const MojibakeNeedles: readonly string[] = [
  "\u951B",
  "\u9225",
  "\u6FB6\u6EC3",
  "\u6FB6\u6EC0",
  "\u7F01\u5806",
  "\u7F01\u582F",
  "\u7A0B\u51B2",
  "\u93C0\u7470",
  "\u6D63\u64BB",
  "\u7039\u6A3F",
  "\u9351\u70D8",
  "\u95C2\u64AE",
  "\u701B\u6AE3",
  "\u6FC2\u56EC",
  "\u6942\u6A40",
  "\u9429\u6977",
  "\u7D31\uE218",
  "\u7027\uE215",
];

const RouteScenarios: readonly { id: string; routeNodeIds: readonly EncounterNodeId[] }[] = [
  { id: "clean", routeNodeIds: [] },
  { id: "frontline", routeNodeIds: ["mountainStronghold", "oldTemple", "medicineShop"] },
  { id: "pressure", routeNodeIds: ["ferryCrossing", "graveField", "oreCave"] },
  { id: "wide-roster", routeNodeIds: ["nightMarket", "hundredTrades", "graveField"] },
];

export function createRunPolishAuditReport(now: Date = new Date()): RunPolishAuditReport {
  const failures: string[] = [];
  const warnings: string[] = [];
  const enemyApplication = createEnemyApplicationAudit(warnings);
  const nightlordRows = createNightlordAuditRows(failures, warnings);
  const rewardRows = createRewardAuditRows(failures, warnings);
  const textAudit = createTextAudit(warnings);

  const report: RunPolishAuditReport = {
    generatedAt: now.toISOString(),
    status: failures.length > 0 ? "fail" : "pass",
    summary: {
      routeEncounterCount: RunBalance.structure.routeEncounterCount,
      routeChoiceCount: RunBalance.structure.routeChoiceCount,
      nightlordWaveNumber: NightlordWaveNumber,
      enemyKindCount: enemyApplication.configuredKinds.length,
      appliedEnemyKindCount: enemyApplication.appliedKinds.length,
      nightlordCount: NightlordList.length,
      rewardScenarioCount: rewardRows.length,
    },
    enemyApplication,
    nightlordRows,
    rewardRows,
    textAudit,
    failures,
    warnings,
  };

  return report;
}

export function formatRunPolishAuditSummary(report: RunPolishAuditReport): string {
  const outcome = report.status === "pass" ? "PASS" : "FAIL";
  return [
    `Run polish audit ${outcome}`,
    `${report.summary.nightlordCount} Nightlords, ${report.summary.enemyKindCount} enemy kinds, ${report.summary.rewardScenarioCount} reward scenarios`,
    `${report.failures.length} failures, ${report.warnings.length} warnings`,
  ].join(" | ");
}

export function formatRunPolishAuditMarkdown(report: RunPolishAuditReport): string {
  const lines: string[] = [
    "# Run Polish Audit",
    "",
    `Status: ${report.status.toUpperCase()}`,
    `Generated: ${report.generatedAt}`,
    "",
    "## Summary",
    "",
    `- Route structure: ${report.summary.routeEncounterCount} encounters, ${report.summary.routeChoiceCount} choices, Nightlord wave ${report.summary.nightlordWaveNumber}`,
    `- Enemy application: ${report.summary.appliedEnemyKindCount}/${report.summary.enemyKindCount} configured kinds referenced`,
    `- Reward scenarios checked: ${report.summary.rewardScenarioCount}`,
    "",
    "## Nightlords",
    "",
    "| Nightlord | Scenario | Boss | Special | Rule | Adds | HP x | Delay x | Special CD x | Field x |",
    "| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const row of report.nightlordRows) {
    lines.push(
      `| ${row.nightlordId} | ${row.scenarioId} | ${row.bossKind} | ${row.specialLabel} | ${row.battlefieldRuleLabel} | ${row.actualAddCount} | ${row.bossHealthMultiplier} | ${row.attackDelayMultiplier} | ${row.specialCooldownMultiplier} | ${row.battlefieldPulseMultiplier} |`,
    );
  }

  lines.push(
    "",
    "## Reward Coverage",
    "",
    "| Scenario | Reward | Depth | Options | Treasure | Build-shaping |",
    "| --- | --- | ---: | --- | --- | --- |",
  );

  for (const row of report.rewardRows) {
    lines.push(
      `| ${row.scenarioId} | ${row.rewardKind} | ${row.routeDepth} | ${row.optionIds.join(", ")} | ${
        row.hasTreasure ? "yes" : "no"
      } | ${row.hasBuildShapingChoice ? "yes" : "no"} |`,
    );
  }

  lines.push("", "## Text Audit", "");
  lines.push(`- Suspicious visible text samples: ${report.textAudit.suspiciousCount}/${report.textAudit.sampleCount}`);
  for (const sample of report.textAudit.suspiciousSamples.slice(0, 12)) {
    lines.push(`- ${sample.source}: ${sample.text}`);
  }

  appendIssueSection(lines, "Failures", report.failures);
  appendIssueSection(lines, "Warnings", report.warnings);

  return `${lines.join("\n")}\n`;
}

function createEnemyApplicationAudit(warnings: string[]): EnemyApplicationAudit {
  const configuredKinds = Object.keys(EnemyConfigs) as EnemyKind[];
  const applied = new Set<EnemyKind>();

  for (const level of Levels) {
    for (const wave of level.waves) {
      for (const [kind] of wave) {
        applied.add(kind);
      }
    }
  }

  for (const node of EncounterNodeList) {
    for (const kind of node.enemyTheme) {
      applied.add(kind);
    }
    for (const wave of node.spawns) {
      for (const [kind] of wave) {
        applied.add(kind);
      }
    }
    for (const [kind] of node.nightlordAddSpawns) {
      applied.add(kind);
    }
  }

  for (const nightlord of NightlordList) {
    applied.add(nightlord.bossKind);
    for (const modifier of nightlord.routeModifiers) {
      for (const [kind] of modifier.addSpawns ?? []) {
        applied.add(kind);
      }
    }
  }

  const appliedKinds = configuredKinds.filter((kind) => applied.has(kind));
  const unreferencedKinds = configuredKinds.filter((kind) => !applied.has(kind));
  if (unreferencedKinds.length > 0) {
    warnings.push(`Enemy kinds not referenced by levels, encounters, or Nightlords: ${unreferencedKinds.join(", ")}`);
  }

  return {
    configuredKinds,
    appliedKinds,
    unreferencedKinds,
  };
}

function createNightlordAuditRows(failures: string[], warnings: string[]): NightlordAuditRow[] {
  const rows: NightlordAuditRow[] = [];
  const nightTideHealthMultiplier = RunBalance.nightTide.pressures.nightlord.enemyHealthMultiplier;

  for (const nightlord of NightlordList) {
    const bossConfig = EnemyConfigs[nightlord.bossKind];
    const special = getBossSpecialMoveForKind(nightlord.bossKind);
    if (!bossConfig) failures.push(`${nightlord.id} boss kind ${nightlord.bossKind} is missing EnemyConfigs.`);
    if (!special) failures.push(`${nightlord.id} boss kind ${nightlord.bossKind} has no dedicated special move.`);
    if (special && special.cooldownMs <= 0) failures.push(`${nightlord.id} special cooldown must be positive.`);
    if (special && special.hitRangeMultiplier < 1) warnings.push(`${nightlord.id} special hit range is narrow.`);

    for (const scenario of RouteScenarios) {
      const routeNodeIds = [...scenario.routeNodeIds];
      const addSpawns = getNightlordAddSpawns(nightlord.id, routeNodeIds);
      const pressure = getNightlordRoutePressureRuntime(nightlord.id, routeNodeIds);
      const battlefield = getNightlordBattlefieldRuntime(nightlord.id, routeNodeIds);
      const healthMultiplier = getNightlordBossHealthMultiplierForRoutes(
        nightlord.id,
        routeNodeIds,
        getNightlordBossHealthMultiplier(),
      );
      const attackDelayMultiplier = getNightlordAttackDelayMultiplierForRoutes(nightlord.id, routeNodeIds);
      const estimatedBossHealth = Math.round(bossConfig.health * nightTideHealthMultiplier * healthMultiplier);
      const estimatedSpecialCooldownMs = special
        ? Math.round(special.cooldownMs * pressure.specialCooldownMultiplier)
        : 0;

      if (addSpawns.length > RunBalance.nightlord.routeAddSpawnLimit) {
        failures.push(`${nightlord.id}/${scenario.id} exceeds Nightlord add limit.`);
      }
      if (healthMultiplier < 0.85 || healthMultiplier > 1.45) {
        warnings.push(`${nightlord.id}/${scenario.id} boss health multiplier is ${healthMultiplier}.`);
      }
      if (attackDelayMultiplier < 0.72 || attackDelayMultiplier > 1.18) {
        warnings.push(`${nightlord.id}/${scenario.id} attack delay multiplier is ${attackDelayMultiplier}.`);
      }

      rows.push({
        nightlordId: nightlord.id,
        nightlordLabel: nightlord.label,
        bossKind: nightlord.bossKind,
        specialLabel: special?.label ?? "missing",
        scenarioId: scenario.id,
        routeNodeIds,
        routeRewriteSummary: getNightlordRouteModifierPreviewPanel(nightlord.id, routeNodeIds).summaryLabel,
        actualAddCount: addSpawns.length,
        pressureAddCount: pressure.addSpawnCount,
        bossHealthMultiplier: healthMultiplier,
        estimatedBossHealth,
        attackDelayMultiplier,
        specialCooldownMultiplier: pressure.specialCooldownMultiplier,
        estimatedSpecialCooldownMs,
        battlefieldPulseMultiplier: pressure.battlefieldPulseMultiplier,
        battlefieldRuleLabel: battlefield.label,
        battlefieldPressureScore: battlefield.finalPressureScore,
      });
    }
  }

  return rows;
}

function createRewardAuditRows(failures: string[], warnings: string[]): RewardAuditRow[] {
  const rows: RewardAuditRow[] = [];

  for (const rewardKind of RewardKinds) {
    for (const routeDepth of [1, 2, 3]) {
      const seed = 100 + routeDepth * 13 + RewardKinds.indexOf(rewardKind);
      const highRisk = routeDepth >= 3 || rewardKind === "rare";
      const ownedTreasures = routeDepth >= 3 ? [RunTreasureList[0]] : [];
      const options = getRunEventRewardOptions({
        rewardKind,
        seed,
        healthRatio: routeDepth === 1 ? 0.9 : 0.62,
        hasUpgradeableRandomSkill: true,
        routeRisk: highRisk ? 3 : 2,
        routeLabel: EncounterNodeList[routeDepth % EncounterNodeList.length].label,
        combatFormationLabel: "audit",
        runTreasureIds: ownedTreasures,
        treasureDropTier: highRisk ? "highRisk" : "standard",
        performanceGrade: routeDepth >= 3 ? "clean" : "normal",
        routeDepth,
      });
      const hasTreasure = options.some((option) => option.effect.kind === "treasure");
      const hasBuildShapingChoice = options.some(
        (option) =>
          option.effect.kind === "treasure" ||
          option.effect.kind === "upgradeRandomSkill" ||
          option.effect.kind === "stat",
      );
      const highRiskCovered = !highRisk || options.some((option) => option.sourceLabel);
      const scenarioId = `${rewardKind}-d${routeDepth}`;

      if (options.length !== 3) failures.push(`${scenarioId} returned ${options.length} reward options.`);
      if (routeDepth >= 2 && ownedTreasures.length < 2 && !hasTreasure) {
        failures.push(`${scenarioId} did not include the guaranteed early treasure choice.`);
      }
      if (!hasBuildShapingChoice) warnings.push(`${scenarioId} has no build-shaping reward choice.`);
      if (!highRiskCovered) failures.push(`${scenarioId} did not surface high-risk payoff coverage.`);

      rows.push({
        scenarioId,
        rewardKind,
        routeDepth,
        seed,
        optionIds: options.map((option) => option.id),
        optionLabels: options.map((option) => option.label),
        effectLabels: options.map((option) => formatRunEventRewardEffect(option.effect)),
        hasTreasure,
        hasBuildShapingChoice,
        highRiskCovered,
      });
    }
  }

  return rows;
}

function createTextAudit(warnings: string[]): TextAuditSummary {
  const samples: TextAuditSample[] = [];

  for (const nightlord of NightlordList) {
    samples.push({ source: `nightlord.${nightlord.id}.label`, text: nightlord.label });
    samples.push({ source: `nightlord.${nightlord.id}.theme`, text: nightlord.theme });
    for (const modifier of nightlord.routeModifiers) {
      samples.push({ source: `nightlord.${nightlord.id}.${modifier.nodeId}.label`, text: modifier.label });
      samples.push({ source: `nightlord.${nightlord.id}.${modifier.nodeId}.description`, text: modifier.description });
    }
  }

  for (const node of EncounterNodeList) {
    samples.push({ source: `encounter.${node.id}.label`, text: node.label });
    samples.push({ source: `encounter.${node.id}.description`, text: node.description });
  }

  const suspiciousSamples = samples.filter((sample) => isLikelyMojibake(sample.text));
  if (suspiciousSamples.length > 0) {
    warnings.push(
      `Visible text audit found ${suspiciousSamples.length} suspicious strings; see output/run-polish-audit.md.`,
    );
  }

  return {
    sampleCount: samples.length,
    suspiciousCount: suspiciousSamples.length,
    suspiciousSamples: suspiciousSamples.slice(0, 24),
  };
}

function appendIssueSection(lines: string[], title: string, issues: readonly string[]) {
  lines.push("", `## ${title}`, "");
  if (issues.length === 0) {
    lines.push("- none");
    return;
  }

  for (const issue of issues) {
    lines.push(`- ${issue}`);
  }
}

function isLikelyMojibake(text: string): boolean {
  return /[\uFFFD\uE000-\uF8FF]/u.test(text) || MojibakeNeedles.some((needle) => text.includes(needle));
}
