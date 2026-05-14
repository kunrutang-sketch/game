import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EnemyConfigs, Levels, SkillConfigs, WeaponKinds } from "../src/config/GameConfig";
import { EncounterNodeList, NightlordWaveNumber, RunEncounterCount } from "../src/game/EncounterConfig";
import { NightlordList } from "../src/game/NightlordConfig";
import {
  LegacyTreasureAffixConfigs,
  LegacyTreasureResonanceConfigs,
  RelicConfigs,
  RelicUnlockOrder,
} from "../src/progression/Relics";
import {
  RunTreasureList,
  RunTreasurePairSynergyConfigs,
  RunTreasureSetBonusConfigs,
} from "../src/progression/RunTreasures";
import { SectBuildList } from "../src/progression/SectBuilds";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultOutputDir = path.join(rootDir, "output", "catchup-baseline");

interface CommandResult {
  readonly id: string;
  readonly label: string;
  readonly command: string;
  readonly args: readonly string[];
  readonly exitCode: number | null;
  readonly errorMessage: string | null;
  readonly durationMs: number;
  readonly passed: boolean;
  readonly stdoutTail: string;
  readonly stderrTail: string;
}

interface BaselineReport {
  readonly generatedAt: string;
  readonly currentPercentEstimate: {
    readonly contentRichness: number;
    readonly funPlayability: number;
    readonly commercialReadinessRange: readonly [number, number];
    readonly overallCommercialNightreignLike: number;
    readonly note: string;
  };
  readonly selectedVerticalSliceFocus: {
    readonly character: string;
    readonly weapon: string;
    readonly biome: string;
    readonly nightlord: string;
  };
  readonly contentCounts: Record<string, number>;
  readonly assetCounts: Record<string, number>;
  readonly audits: {
    readonly runPolish: unknown;
    readonly runBalance: unknown;
    readonly playerWeaponArt: unknown;
  };
  readonly commands: readonly CommandResult[];
  readonly summary: {
    readonly status: "pass" | "fail";
    readonly passedCommands: number;
    readonly failedCommands: number;
    readonly outputDir: string;
  };
}

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);

await mkdir(outputDir, { recursive: true });

const commands = runBaselineCommands(outputDir);
const report = await createBaselineReport(outputDir, commands);
const jsonPath = path.join(outputDir, "catchup-baseline.json");
const markdownPath = path.join(outputDir, "catchup-baseline.md");

await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(markdownPath, formatBaselineMarkdown(report), "utf8");

console.log(
  `Catch-up baseline ${report.summary.status.toUpperCase()} | ${report.summary.passedCommands}/${commands.length} checks passed`,
);
console.log(`Wrote ${toRelative(jsonPath)} and ${toRelative(markdownPath)}`);

if (report.summary.status === "fail") {
  process.exitCode = 1;
}

function parseArgs(items: string[]): { outputDir?: string } {
  const result: { outputDir?: string } = {};
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++index];
    }
  }
  return result;
}

function runBaselineCommands(baselineOutputDir: string): CommandResult[] {
  const npx = commandName("npx");
  const npm = commandName("npm");
  const node = process.execPath;
  const relativeOutputDir = toRelative(baselineOutputDir);

  const selectedTests = [
    "src/assets/__tests__/playerArt.test.ts",
    "src/game/__tests__/runPolishAudit.test.ts",
    "src/game/__tests__/runBalanceSimulation.test.ts",
    "src/game/__tests__/encounterConfig.test.ts",
    "src/game/__tests__/runPresets.test.ts",
    "src/game/__tests__/runTempoEstimate.test.ts",
    "src/game/__tests__/runBuildRecap.test.ts",
    "src/game/__tests__/runRecapLegacy.test.ts",
    "src/game/__tests__/nightlordConfig.test.ts",
    "src/game/__tests__/runState.test.ts",
    "src/game/__tests__/characterFixedSkillBaseline.test.ts",
  ];

  return [
    runCommand("run-polish", "Run polish audit", npx, [
      "tsx",
      "scripts/audit-run-polish.ts",
      "--output-dir",
      relativeOutputDir,
    ]),
    runCommand("run-balance", "Run balance simulation", npx, [
      "tsx",
      "scripts/audit-run-balance.ts",
      "--output-dir",
      relativeOutputDir,
    ]),
    runCommand("player-weapon-art", "Player weapon art audit", node, [
      "scripts/audit-player-weapon-art.mjs",
      "--out",
      path.join(relativeOutputDir, "player-weapon-art-audit.json"),
    ]),
    runCommand("typecheck", "TypeScript typecheck", npm, ["run", "typecheck"]),
    runCommand("selected-tests", "Selected baseline tests", npx, ["vitest", "run", ...selectedTests]),
  ];
}

function runCommand(id: string, label: string, command: string, commandArgs: readonly string[]): CommandResult {
  const started = Date.now();
  const result = spawnSync(command, commandArgs, {
    cwd: rootDir,
    encoding: "utf8",
    shell: process.platform === "win32",
    windowsHide: true,
    maxBuffer: 1024 * 1024 * 12,
  });
  const durationMs = Date.now() - started;
  const exitCode = result.status;
  return {
    id,
    label,
    command,
    args: [...commandArgs],
    exitCode,
    errorMessage: result.error?.message ?? null,
    durationMs,
    passed: exitCode === 0,
    stdoutTail: tail(result.stdout ?? ""),
    stderrTail: tail(result.stderr ?? ""),
  };
}

async function createBaselineReport(
  baselineOutputDir: string,
  commands: readonly CommandResult[],
): Promise<BaselineReport> {
  const [contentCounts, assetCounts, runPolish, runBalance, playerWeaponArt] = await Promise.all([
    createContentCounts(),
    createAssetCounts(),
    readJsonIfExists(path.join(baselineOutputDir, "run-polish-audit.json")),
    readJsonIfExists(path.join(baselineOutputDir, "run-balance-simulation.json")),
    readJsonIfExists(path.join(baselineOutputDir, "player-weapon-art-audit.json")),
  ]);

  const failedCommands = commands.filter((commandResult) => !commandResult.passed).length;
  return {
    generatedAt: new Date().toISOString(),
    currentPercentEstimate: {
      contentRichness: 25,
      funPlayability: 20,
      commercialReadinessRange: [10, 12],
      overallCommercialNightreignLike: 18,
      note: "This percentage is commercial player-facing equivalence against a Nightreign-like shipped product, not code completion.",
    },
    selectedVerticalSliceFocus: {
      character: "default",
      weapon: "sword",
      biome: "grass",
      nightlord: "inkBlade",
    },
    contentCounts,
    assetCounts,
    audits: {
      runPolish: summarizeRunPolish(runPolish),
      runBalance: summarizeRunBalance(runBalance),
      playerWeaponArt: summarizePlayerWeaponArt(playerWeaponArt),
    },
    commands,
    summary: {
      status: failedCommands === 0 ? "pass" : "fail",
      passedCommands: commands.length - failedCommands,
      failedCommands,
      outputDir: toRelative(baselineOutputDir),
    },
  };
}

function createContentCounts(): Record<string, number> {
  return {
    weapons: WeaponKinds.length,
    skills: Object.keys(SkillConfigs).length,
    levels: Levels.length,
    enemyKinds: Object.keys(EnemyConfigs).length,
    sects: SectBuildList.length,
    runTreasures: RunTreasureList.length,
    runTreasurePairSynergies: RunTreasurePairSynergyConfigs.length,
    runTreasureSetBonusTags: Object.keys(RunTreasureSetBonusConfigs).length,
    relics: Object.keys(RelicConfigs).length,
    relicUnlocks: RelicUnlockOrder.length,
    legacyTreasureAffixes: Object.keys(LegacyTreasureAffixConfigs).length,
    legacyTreasureResonances: Object.keys(LegacyTreasureResonanceConfigs).length,
    encounterNodes: EncounterNodeList.length,
    runEncounterCount: RunEncounterCount,
    nightlordWaveNumber: NightlordWaveNumber,
    nightlords: NightlordList.length,
  };
}

async function createAssetCounts(): Promise<Record<string, number>> {
  const publicAssetsDir = path.join(rootDir, "public", "assets");
  return {
    sourceFiles: await countFiles(path.join(rootDir, "src")),
    publicAssetFiles: await countFiles(publicAssetsDir),
    playerFiles: await countFiles(path.join(publicAssetsDir, "characters", "player")),
    weaponVariantFiles: await countFiles(path.join(publicAssetsDir, "characters", "player", "weapon_variants")),
    enemyCharacterFiles: await countFiles(path.join(publicAssetsDir, "characters", "enemies")),
    mapArtFiles: await countFiles(path.join(publicAssetsDir, "maps", "night-reign-art")),
    vfxFiles: await countFiles(path.join(publicAssetsDir, "vfx")),
    uiFiles: await countFiles(path.join(publicAssetsDir, "ui")),
    audioFiles: await countFiles(path.join(publicAssetsDir, "audio")),
  };
}

async function countFiles(directory: string): Promise<number> {
  if (!existsSync(directory)) return 0;
  const entries = await readdir(directory, { withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      count += await countFiles(fullPath);
    } else if (entry.isFile()) {
      count += 1;
    }
  }
  return count;
}

async function readJsonIfExists(filePath: string): Promise<unknown> {
  if (!existsSync(filePath)) return null;
  return JSON.parse(await readFile(filePath, "utf8"));
}

function summarizeRunPolish(report: unknown): unknown {
  const value = asRecord(report);
  const summary = asRecord(value?.summary);
  return {
    status: value?.status ?? null,
    failures: Array.isArray(value?.failures) ? value.failures.length : null,
    warnings: Array.isArray(value?.warnings) ? value.warnings.length : null,
    routeEncounterCount: summary?.routeEncounterCount ?? null,
    nightlordCount: summary?.nightlordCount ?? null,
    enemyKindCount: summary?.enemyKindCount ?? null,
    referencedEnemyKindCount: summary?.referencedEnemyKindCount ?? null,
    rewardScenarioCount: summary?.rewardScenarioCount ?? null,
    sourceSuspiciousLines: asRecord(value?.sourceTextAudit)?.suspiciousCount ?? null,
  };
}

function summarizeRunBalance(report: unknown): unknown {
  const value = asRecord(report);
  const rows = Array.isArray(value?.rows) ? value.rows : [];
  return {
    nightlordCount: value?.nightlordCount ?? null,
    routeScenarioCount: value?.routeScenarioCount ?? null,
    rowCount: rows.length,
    healthyRows: rows.filter((row) => asRecord(row)?.verdict === "healthy").length,
    generousRows: rows.filter((row) => asRecord(row)?.verdict === "tooGenerous").length,
    punishingRows: rows.filter((row) => asRecord(row)?.verdict === "tooPunishing").length,
  };
}

function summarizePlayerWeaponArt(report: unknown): unknown {
  const summary = asRecord(asRecord(report)?.summary);
  return {
    totalCharacterWeaponPairs: summary?.totalCharacterWeaponPairs ?? null,
    completePairs: summary?.completePairs ?? null,
    runtimeRunStrikeCompletePairs: summary?.runtimeRunStrikeCompletePairs ?? null,
    image2RunStrikeCompletePairs: summary?.image2RunStrikeCompletePairs ?? null,
    image2RunStrikePartialPairs: summary?.image2RunStrikePartialPairs ?? null,
    image2RunStrikeMissingPairs: summary?.image2RunStrikeMissingPairs ?? null,
  };
}

function formatBaselineMarkdown(report: BaselineReport): string {
  const lines = [
    "# Catch-Up Baseline Audit",
    "",
    `Generated: ${report.generatedAt}`,
    `Status: ${report.summary.status.toUpperCase()}`,
    `Output dir: \`${report.summary.outputDir}\``,
    "",
    "## Current Percent Estimate",
    "",
    `- Content richness: ${report.currentPercentEstimate.contentRichness}%`,
    `- Fun/playability: ${report.currentPercentEstimate.funPlayability}%`,
    `- Commercial readiness: ${report.currentPercentEstimate.commercialReadinessRange[0]}-${report.currentPercentEstimate.commercialReadinessRange[1]}%`,
    `- Overall commercial Nightreign-like: ${report.currentPercentEstimate.overallCommercialNightreignLike}%`,
    `- Note: ${report.currentPercentEstimate.note}`,
    "",
    "## Vertical Slice Focus",
    "",
    `- Character: ${report.selectedVerticalSliceFocus.character}`,
    `- Weapon: ${report.selectedVerticalSliceFocus.weapon}`,
    `- Biome: ${report.selectedVerticalSliceFocus.biome}`,
    `- Nightlord: ${report.selectedVerticalSliceFocus.nightlord}`,
    "",
    "## Content Counts",
    "",
    "| Item | Count |",
    "| --- | ---: |",
    ...Object.entries(report.contentCounts).map(([key, value]) => `| ${key} | ${value} |`),
    "",
    "## Asset Counts",
    "",
    "| Item | Count |",
    "| --- | ---: |",
    ...Object.entries(report.assetCounts).map(([key, value]) => `| ${key} | ${value} |`),
    "",
    "## Audit Summaries",
    "",
    "### Run Polish",
    "",
    formatObjectTable(report.audits.runPolish),
    "",
    "### Run Balance",
    "",
    formatObjectTable(report.audits.runBalance),
    "",
    "### Player Weapon Art",
    "",
    formatObjectTable(report.audits.playerWeaponArt),
    "",
    "## Command Results",
    "",
    "| Check | Result | Exit | Time |",
    "| --- | --- | ---: | ---: |",
    ...report.commands.map(
      (commandResult) =>
        `| ${commandResult.label} | ${commandResult.passed ? "PASS" : "FAIL"} | ${
          commandResult.exitCode ?? "null"
        } | ${commandResult.durationMs}ms |`,
    ),
    "",
    "## Failed Command Output",
    "",
  ];

  const failed = report.commands.filter((commandResult) => !commandResult.passed);
  if (failed.length === 0) {
    lines.push("- none");
  } else {
    for (const commandResult of failed) {
      lines.push(`### ${commandResult.label}`, "", "```text");
      lines.push(
        commandResult.errorMessage || commandResult.stderrTail || commandResult.stdoutTail || "No output captured.",
      );
      lines.push("```", "");
    }
  }

  return `${lines.join("\n")}\n`;
}

function formatObjectTable(value: unknown): string {
  const record = asRecord(value);
  if (!record) return "- unavailable";
  return [
    "| Item | Value |",
    "| --- | --- |",
    ...Object.entries(record).map(([key, item]) => `| ${key} | ${String(item)} |`),
  ].join("\n");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function commandName(command: string): string {
  return process.platform === "win32" ? `${command}.cmd` : command;
}

function tail(text: string, maxLength = 4000): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return trimmed.slice(trimmed.length - maxLength);
}

function toRelative(filePath: string): string {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}
