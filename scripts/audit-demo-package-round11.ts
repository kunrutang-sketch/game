import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createDemoPackageReadinessSnapshot,
  validateDemoPackageReadinessSnapshot,
  type DemoPackageGateStatus,
} from "../src/game/DemoPackageReadiness";

interface PackageJsonShape {
  name?: string;
  version?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

interface DirectoryStats {
  exists: boolean;
  fileCount: number;
  bytes: number;
  sizeMb: number;
}

interface ReleaseBuildReport {
  status?: string;
  copiedCount?: number;
  copiedMb?: number;
  distSizeMb?: number;
  releaseSubset?: {
    vfxArt?: OptionalPackBuildReport;
    backgroundArt?: {
      backgroundTimeOptionalPack?: OptionalPackBuildReport;
      backgroundNoonOptionalPack?: OptionalPackBuildReport;
    };
    playerArt?: {
      playerArtOptionalPack?: OptionalPackBuildReport;
    };
    enemyArt?: {
      enemyAnimatedOptionalPack?: OptionalPackBuildReport;
    };
  };
}

interface OptionalPackBuildReport {
  status?: string;
  outputDir?: string;
  assetBaseUrl?: string;
  weaponVariantBaseUrl?: string;
  manifestOverlayPath?: string;
  copiedCount?: number;
  copiedFileCount?: number;
  imageCount?: number;
  spritesheetCount?: number;
  copiedMb?: number;
  releasePolicy?: string;
}

interface MissingAssetsReport {
  status?: string;
  checkedCount?: number;
  missingCount?: number;
}

interface DistPreviewReport {
  status?: string;
  screenshots?: string[];
  consoleErrors?: string[];
}

interface ReleaseFootprintReport {
  status?: string;
  totals?: {
    dist?: {
      sizeMb?: number;
      fileCount?: number;
    };
    distAssets?: {
      sizeMb?: number;
      fileCount?: number;
    };
    reductionFromRound11Mb?: number;
  };
  largestDirectories?: Array<{ path: string; sizeMb: number; fileCount?: number }>;
  largestFiles?: Array<{ path: string; sizeMb: number }>;
}

interface PackageLicenseEntry {
  name: string;
  dependencyType: "runtime" | "dev";
  requestedVersion: string;
  installedVersion: string | null;
  license: string;
  homepage: string | null;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const outputDir = path.join(rootDir, "output", "demo-package-round30");
const releaseBuildReportPath = path.join(rootDir, "output", "release-build-round30", "release-build-assets.json");
const missingAssetsReportPath = path.join(rootDir, "output", "release-readiness-round10", "missing-assets.json");
const releaseReadinessReportPath = path.join(rootDir, "output", "release-readiness-round10", "release-readiness.json");
const releaseFootprintReportPath = path.join(rootDir, "output", "release-footprint-round30", "release-footprint.json");
const distPreviewReportPath = path.join(rootDir, "output", "dist-preview-round30", "dist-preview-round30.json");
const distEnemyAnimatedMissingReportPath = path.join(
  rootDir,
  "output",
  "dist-enemy-animated-missing-round30",
  "dist-enemy-animated-pack-round30.json",
);
const distEnemyAnimatedAvailableReportPath = path.join(
  rootDir,
  "output",
  "dist-enemy-animated-available-round30",
  "dist-enemy-animated-pack-round30.json",
);
const distPlayerArtMissingReportPath = path.join(
  rootDir,
  "output",
  "dist-player-art-missing-round30",
  "dist-player-art-pack-round30.json",
);
const distPlayerArtAvailableReportPath = path.join(
  rootDir,
  "output",
  "dist-player-art-available-round30",
  "dist-player-art-pack-round30.json",
);
const distVfxMissingReportPath = path.join(rootDir, "output", "dist-vfx-missing-round30", "dist-vfx-pack-round30.json");
const distVfxAvailableReportPath = path.join(
  rootDir,
  "output",
  "dist-vfx-available-round30",
  "dist-vfx-pack-round30.json",
);

const packageJson = await readPackageJson();
const distStats = await directoryStats(distDir);
const distAssetRoots = await collectTopLevelAssetRoots(path.join(distDir, "assets"));
const releaseBuildReport = await readJsonIfExists<ReleaseBuildReport>(releaseBuildReportPath);
const missingAssetsReport = await readJsonIfExists<MissingAssetsReport>(missingAssetsReportPath);
const distPreviewReport = await readJsonIfExists<DistPreviewReport>(distPreviewReportPath);
const distEnemyAnimatedMissingReport = await readJsonIfExists<DistPreviewReport>(distEnemyAnimatedMissingReportPath);
const distEnemyAnimatedAvailableReport = await readJsonIfExists<DistPreviewReport>(
  distEnemyAnimatedAvailableReportPath,
);
const distPlayerArtMissingReport = await readJsonIfExists<DistPreviewReport>(distPlayerArtMissingReportPath);
const distPlayerArtAvailableReport = await readJsonIfExists<DistPreviewReport>(distPlayerArtAvailableReportPath);
const distVfxMissingReport = await readJsonIfExists<DistPreviewReport>(distVfxMissingReportPath);
const distVfxAvailableReport = await readJsonIfExists<DistPreviewReport>(distVfxAvailableReportPath);
const releaseFootprintReport = await readJsonIfExists<ReleaseFootprintReport>(releaseFootprintReportPath);
const releaseReadinessReportExists = existsSync(releaseReadinessReportPath);
const npmLicenseInventory = await collectNpmLicenseInventory(packageJson);

const snapshot = createDemoPackageReadinessSnapshot({
  distSizeMb: distStats.exists ? distStats.sizeMb : null,
  distFileCount: distStats.exists ? distStats.fileCount : null,
  copiedAssetCount: typeof releaseBuildReport?.copiedCount === "number" ? releaseBuildReport.copiedCount : null,
  missingAssetCount: typeof missingAssetsReport?.missingCount === "number" ? missingAssetsReport.missingCount : null,
  previewSmokeStatus: normalizeGateStatus(distPreviewReport?.status),
  consoleErrors: Array.isArray(distPreviewReport?.consoleErrors) ? distPreviewReport.consoleErrors.length : null,
});
const optionalPackDelivery = snapshot.optionalPacks.map((pack) => {
  const buildReport = resolveOptionalPackBuildReport(pack.id, releaseBuildReport);
  return {
    ...pack,
    outputDir: buildReport?.outputDir ?? pack.outputDir,
    mountBaseUrl: buildReport?.assetBaseUrl ?? pack.mountBaseUrl,
    manifestOverlayPath: buildReport?.manifestOverlayPath ?? pack.manifestOverlayPath,
    buildStatus: buildReport?.status ?? null,
    copiedMb: buildReport?.copiedMb ?? null,
    copiedCount:
      buildReport?.copiedCount ??
      buildReport?.copiedFileCount ??
      buildReport?.imageCount ??
      buildReport?.spritesheetCount ??
      null,
    releasePolicy: buildReport?.releasePolicy ?? null,
  };
});

const requiredScripts = [
  "build",
  "preview",
  "smoke:dist-preview",
  "audit:demo-package",
  "audit:release-footprint",
  "audit:missing-assets",
  "audit:release-readiness",
  "smoke:enemy-animated-fallback",
  "smoke:dist-enemy-animated-missing",
  "smoke:dist-enemy-animated-available",
  "smoke:player-art-fallback",
  "smoke:dist-player-art-missing",
  "smoke:dist-player-art-available",
  "smoke:vfx-fallback",
  "smoke:dist-vfx-missing",
  "smoke:dist-vfx-available",
];
const packageScriptFailures = requiredScripts
  .filter((script) => !packageJson.scripts?.[script])
  .map((script) => `missing package script: ${script}`);
const reportPresenceFailures = [
  releaseBuildReport ? null : `missing release build report: ${toRelative(releaseBuildReportPath)}`,
  missingAssetsReport ? null : `missing missing-asset report: ${toRelative(missingAssetsReportPath)}`,
  releaseReadinessReportExists ? null : `missing release readiness report: ${toRelative(releaseReadinessReportPath)}`,
  releaseFootprintReport ? null : `missing release footprint report: ${toRelative(releaseFootprintReportPath)}`,
  distPreviewReport ? null : `missing dist preview smoke report: ${toRelative(distPreviewReportPath)}`,
  distEnemyAnimatedMissingReport
    ? null
    : `missing dist enemy animated missing-pack smoke report: ${toRelative(distEnemyAnimatedMissingReportPath)}`,
  distEnemyAnimatedAvailableReport
    ? null
    : `missing dist enemy animated available-pack smoke report: ${toRelative(distEnemyAnimatedAvailableReportPath)}`,
  distPlayerArtMissingReport
    ? null
    : `missing dist player art missing-pack smoke report: ${toRelative(distPlayerArtMissingReportPath)}`,
  distPlayerArtAvailableReport
    ? null
    : `missing dist player art available-pack smoke report: ${toRelative(distPlayerArtAvailableReportPath)}`,
  distVfxMissingReport ? null : `missing dist VFX missing-pack smoke report: ${toRelative(distVfxMissingReportPath)}`,
  distVfxAvailableReport
    ? null
    : `missing dist VFX available-pack smoke report: ${toRelative(distVfxAvailableReportPath)}`,
].filter((failure): failure is string => Boolean(failure));
const reportStatusFailures = [
  releaseFootprintReport?.status && releaseFootprintReport.status !== "pass"
    ? `release footprint audit is ${releaseFootprintReport.status}`
    : null,
  distEnemyAnimatedMissingReport?.status && distEnemyAnimatedMissingReport.status !== "pass"
    ? `dist enemy animated missing-pack smoke is ${distEnemyAnimatedMissingReport.status}`
    : null,
  distEnemyAnimatedAvailableReport?.status && distEnemyAnimatedAvailableReport.status !== "pass"
    ? `dist enemy animated available-pack smoke is ${distEnemyAnimatedAvailableReport.status}`
    : null,
  distPlayerArtMissingReport?.status && distPlayerArtMissingReport.status !== "pass"
    ? `dist player art missing-pack smoke is ${distPlayerArtMissingReport.status}`
    : null,
  distPlayerArtAvailableReport?.status && distPlayerArtAvailableReport.status !== "pass"
    ? `dist player art available-pack smoke is ${distPlayerArtAvailableReport.status}`
    : null,
  distVfxMissingReport?.status && distVfxMissingReport.status !== "pass"
    ? `dist VFX missing-pack smoke is ${distVfxMissingReport.status}`
    : null,
  distVfxAvailableReport?.status && distVfxAvailableReport.status !== "pass"
    ? `dist VFX available-pack smoke is ${distVfxAvailableReport.status}`
    : null,
].filter((failure): failure is string => Boolean(failure));
const optionalPackDeliveryFailures = optionalPackDelivery
  .filter((pack) => pack.includeInTesterHandoff && pack.buildStatus !== "pass")
  .map((pack) => `optional pack ${pack.id} build status is ${pack.buildStatus ?? "missing"}`);

const failures = [
  ...validateDemoPackageReadinessSnapshot(snapshot),
  ...packageScriptFailures,
  ...reportPresenceFailures,
  ...reportStatusFailures,
  ...optionalPackDeliveryFailures,
];
const report = {
  status: failures.length === 0 ? snapshot.decision.gate : "fail",
  generatedAt: new Date().toISOString(),
  snapshot,
  dist: {
    ...distStats,
    rootAssetSizes: distAssetRoots,
  },
  packageInfo: {
    name: packageJson.name ?? null,
    version: packageJson.version ?? null,
    scripts: requiredScripts.reduce<Record<string, string | null>>((acc, script) => {
      acc[script] = packageJson.scripts?.[script] ?? null;
      return acc;
    }, {}),
  },
  feedbackIntake: snapshot.feedbackIntake,
  optionalPacks: optionalPackDelivery,
  reports: {
    releaseBuild: releaseBuildReport
      ? {
          path: toRelative(releaseBuildReportPath),
          status: releaseBuildReport.status ?? null,
          copiedCount: releaseBuildReport.copiedCount ?? null,
          copiedMb: releaseBuildReport.copiedMb ?? null,
          distSizeMb: releaseBuildReport.distSizeMb ?? null,
        }
      : null,
    missingAssets: missingAssetsReport
      ? {
          path: toRelative(missingAssetsReportPath),
          status: missingAssetsReport.status ?? null,
          checkedCount: missingAssetsReport.checkedCount ?? null,
          missingCount: missingAssetsReport.missingCount ?? null,
        }
      : null,
    releaseReadiness: releaseReadinessReportExists ? { path: toRelative(releaseReadinessReportPath) } : null,
    releaseFootprint: releaseFootprintReport
      ? {
          path: toRelative(releaseFootprintReportPath),
          status: releaseFootprintReport.status ?? null,
          distSizeMb: releaseFootprintReport.totals?.dist?.sizeMb ?? null,
          distAssetSizeMb: releaseFootprintReport.totals?.distAssets?.sizeMb ?? null,
          reductionFromRound11Mb: releaseFootprintReport.totals?.reductionFromRound11Mb ?? null,
          largestDirectories: (releaseFootprintReport.largestDirectories ?? []).slice(0, 8),
          largestFiles: (releaseFootprintReport.largestFiles ?? []).slice(0, 8),
        }
      : null,
    distPreview: distPreviewReport
      ? {
          path: toRelative(distPreviewReportPath),
          status: distPreviewReport.status ?? null,
          screenshots: distPreviewReport.screenshots ?? [],
          consoleErrors: distPreviewReport.consoleErrors ?? [],
        }
      : null,
    distEnemyAnimatedMissing: distEnemyAnimatedMissingReport
      ? {
          path: toRelative(distEnemyAnimatedMissingReportPath),
          status: distEnemyAnimatedMissingReport.status ?? null,
          screenshots: distEnemyAnimatedMissingReport.screenshots ?? [],
          consoleErrors: distEnemyAnimatedMissingReport.consoleErrors ?? [],
        }
      : null,
    distEnemyAnimatedAvailable: distEnemyAnimatedAvailableReport
      ? {
          path: toRelative(distEnemyAnimatedAvailableReportPath),
          status: distEnemyAnimatedAvailableReport.status ?? null,
          screenshots: distEnemyAnimatedAvailableReport.screenshots ?? [],
          consoleErrors: distEnemyAnimatedAvailableReport.consoleErrors ?? [],
        }
      : null,
    distPlayerArtMissing: distPlayerArtMissingReport
      ? {
          path: toRelative(distPlayerArtMissingReportPath),
          status: distPlayerArtMissingReport.status ?? null,
          screenshots: distPlayerArtMissingReport.screenshots ?? [],
          consoleErrors: distPlayerArtMissingReport.consoleErrors ?? [],
        }
      : null,
    distPlayerArtAvailable: distPlayerArtAvailableReport
      ? {
          path: toRelative(distPlayerArtAvailableReportPath),
          status: distPlayerArtAvailableReport.status ?? null,
          screenshots: distPlayerArtAvailableReport.screenshots ?? [],
          consoleErrors: distPlayerArtAvailableReport.consoleErrors ?? [],
        }
      : null,
    distVfxMissing: distVfxMissingReport
      ? {
          path: toRelative(distVfxMissingReportPath),
          status: distVfxMissingReport.status ?? null,
          screenshots: distVfxMissingReport.screenshots ?? [],
          consoleErrors: distVfxMissingReport.consoleErrors ?? [],
        }
      : null,
    distVfxAvailable: distVfxAvailableReport
      ? {
          path: toRelative(distVfxAvailableReportPath),
          status: distVfxAvailableReport.status ?? null,
          screenshots: distVfxAvailableReport.screenshots ?? [],
          consoleErrors: distVfxAvailableReport.consoleErrors ?? [],
        }
      : null,
  },
  npmLicenseInventory,
  failures,
};

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "demo-package-manifest.json"), `${JSON.stringify(report, null, 2)}\n`);
await writeFile(path.join(outputDir, "demo-package-manifest.md"), formatMarkdown(report));

if (failures.length > 0) {
  console.error(`Demo package audit FAILED: ${failures.join(" | ")}`);
  process.exitCode = 1;
} else {
  console.log(
    `Demo package audit PASS | dist ${distStats.sizeMb} MB | files ${distStats.fileCount} | npm packages ${npmLicenseInventory.length}`,
  );
}

async function readPackageJson(): Promise<PackageJsonShape> {
  const raw = await readJsonIfExists<unknown>(path.join(rootDir, "package.json"));
  if (!isRecord(raw)) return {};
  return {
    name: stringProp(raw, "name"),
    version: stringProp(raw, "version"),
    scripts: stringRecordProp(raw, "scripts"),
    dependencies: stringRecordProp(raw, "dependencies"),
    devDependencies: stringRecordProp(raw, "devDependencies"),
  };
}

async function collectNpmLicenseInventory(packageData: PackageJsonShape): Promise<PackageLicenseEntry[]> {
  const entries = [
    ...Object.entries(packageData.dependencies ?? {}).map(([name, requestedVersion]) => ({
      name,
      requestedVersion,
      dependencyType: "runtime" as const,
    })),
    ...Object.entries(packageData.devDependencies ?? {}).map(([name, requestedVersion]) => ({
      name,
      requestedVersion,
      dependencyType: "dev" as const,
    })),
  ].sort((a, b) => a.name.localeCompare(b.name));

  const licenses: PackageLicenseEntry[] = [];
  for (const entry of entries) {
    const packagePath = path.join(rootDir, "node_modules", ...entry.name.split("/"), "package.json");
    const installed = await readJsonIfExists<unknown>(packagePath);
    const installedRecord = isRecord(installed) ? installed : {};
    licenses.push({
      name: entry.name,
      dependencyType: entry.dependencyType,
      requestedVersion: entry.requestedVersion,
      installedVersion: stringProp(installedRecord, "version") ?? null,
      license: formatLicense(installedRecord.license),
      homepage: stringProp(installedRecord, "homepage") ?? null,
    });
  }
  return licenses;
}

async function collectTopLevelAssetRoots(assetsDir: string) {
  if (!existsSync(assetsDir)) return [];
  const entries = await readdir(assetsDir, { withFileTypes: true });
  const roots = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const fullPath = path.join(assetsDir, entry.name);
    const stats = await directoryStats(fullPath);
    roots.push({
      root: `assets/${entry.name}`,
      fileCount: stats.fileCount,
      sizeMb: stats.sizeMb,
    });
  }
  return roots.sort((a, b) => b.sizeMb - a.sizeMb);
}

async function directoryStats(dir: string): Promise<DirectoryStats> {
  if (!existsSync(dir)) {
    return { exists: false, fileCount: 0, bytes: 0, sizeMb: 0 };
  }

  let fileCount = 0;
  let bytes = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const child = await directoryStats(fullPath);
      fileCount += child.fileCount;
      bytes += child.bytes;
    } else if (entry.isFile()) {
      fileCount += 1;
      bytes += (await stat(fullPath)).size;
    }
  }
  return { exists: true, fileCount, bytes, sizeMb: toMb(bytes) };
}

async function readJsonIfExists<T>(filePath: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

function normalizeGateStatus(status: string | undefined): DemoPackageGateStatus {
  if (status === "pass" || status === "watch" || status === "pending" || status === "fail") return status;
  return "pending";
}

function resolveOptionalPackBuildReport(
  packId: string,
  buildReport: ReleaseBuildReport | null,
): OptionalPackBuildReport | null {
  if (!buildReport?.releaseSubset) return null;
  if (packId === "enemyAnimated") return buildReport.releaseSubset.enemyArt?.enemyAnimatedOptionalPack ?? null;
  if (packId === "playerArt") return buildReport.releaseSubset.playerArt?.playerArtOptionalPack ?? null;
  if (packId === "vfxArt") return buildReport.releaseSubset.vfxArt ?? null;
  if (packId === "backgroundTime") return buildReport.releaseSubset.backgroundArt?.backgroundTimeOptionalPack ?? null;
  if (packId === "backgroundNoon") return buildReport.releaseSubset.backgroundArt?.backgroundNoonOptionalPack ?? null;
  return null;
}

function formatMarkdown(reportData: typeof report): string {
  const decision = reportData.snapshot.decision;
  const lines = [
    "# Round 30 Demo Package Manifest",
    "",
    `Status: ${reportData.status}`,
    `Generated: ${reportData.generatedAt}`,
    "",
    "## Package",
    "",
    `- Dist size: ${reportData.dist.sizeMb} MB (${reportData.dist.fileCount} files)`,
    `- Decision: ${decision.distSizeDecision}`,
    `- Public-demo note: ${decision.publicDistributionNote}`,
    "",
    "## Commands",
    "",
    ...reportData.snapshot.commands.map((command) => `- ${command.label}: \`${command.command}\``),
    "",
    "## Tester Instructions",
    "",
    ...reportData.snapshot.testerInstructions.map((instruction) => `- ${instruction}`),
    "",
    "## Feedback Intake",
    "",
    `- Status: ${reportData.feedbackIntake.status}`,
    `- Placeholder: \`${reportData.feedbackIntake.placeholder}\``,
    `- Owner: ${reportData.feedbackIntake.owner}`,
    `- Owner label: ${reportData.feedbackIntake.ownerLabel}`,
    `- Handoff note: ${reportData.feedbackIntake.handoffNote}`,
    `- Replace before: ${reportData.feedbackIntake.replacementRequiredBefore}`,
    "",
    "## Tester Report Template",
    "",
    ...reportData.feedbackIntake.testerReportTemplate.map((line) => `- ${line}`),
    "",
    "## Release Footprint",
    "",
    reportData.reports.releaseFootprint
      ? `- Dist: ${reportData.reports.releaseFootprint.distSizeMb} MB; assets ${reportData.reports.releaseFootprint.distAssetSizeMb} MB; Round 11 reduction ${reportData.reports.releaseFootprint.reductionFromRound11Mb} MB`
      : "- Missing release-footprint report",
    ...(reportData.reports.releaseFootprint?.largestDirectories ?? []).map(
      (root) => `- ${root.path}: ${root.sizeMb} MB (${root.fileCount ?? 0} files)`,
    ),
    "",
    "## Dist Asset Roots",
    "",
    ...reportData.dist.rootAssetSizes.map((root) => `- ${root.root}: ${root.sizeMb} MB (${root.fileCount} files)`),
    "",
    "## Optional Pack Delivery",
    "",
    ...reportData.optionalPacks.map((pack) => {
      const status = pack.buildStatus ?? "missing";
      const size = typeof pack.copiedMb === "number" ? `${pack.copiedMb} MB` : "size unknown";
      const count = typeof pack.copiedCount === "number" ? `${pack.copiedCount} files` : "file count unknown";
      const manifest = pack.manifestOverlayPath ? `; manifest overlay ${pack.manifestOverlayPath}` : "";
      const smoke =
        pack.missingSmokeCommand || pack.availableSmokeCommand
          ? `; smokes ${pack.missingSmokeCommand ?? "none"} / ${pack.availableSmokeCommand ?? "none"}`
          : "";
      return `- ${pack.label}: ${status}, ${size}, ${count}; output ${pack.outputDir}; mount ${pack.mountBaseUrl}${manifest}; missing behavior: ${pack.defaultMissingBehavior}${smoke}`;
    }),
    "",
    "## Enemy Animated Optional-Pack Smokes",
    "",
    reportData.reports.distEnemyAnimatedMissing
      ? `- Missing pack: ${reportData.reports.distEnemyAnimatedMissing.status}; ${reportData.reports.distEnemyAnimatedMissing.path}`
      : "- Missing pack: report missing",
    reportData.reports.distEnemyAnimatedAvailable
      ? `- Available pack: ${reportData.reports.distEnemyAnimatedAvailable.status}; ${reportData.reports.distEnemyAnimatedAvailable.path}`
      : "- Available pack: report missing",
    "",
    "## Player Art Optional-Pack Smokes",
    "",
    reportData.reports.distPlayerArtMissing
      ? `- Missing pack: ${reportData.reports.distPlayerArtMissing.status}; ${reportData.reports.distPlayerArtMissing.path}`
      : "- Missing pack: report missing",
    reportData.reports.distPlayerArtAvailable
      ? `- Available pack: ${reportData.reports.distPlayerArtAvailable.status}; ${reportData.reports.distPlayerArtAvailable.path}`
      : "- Available pack: report missing",
    "",
    "## VFX Optional-Pack Smokes",
    "",
    reportData.reports.distVfxMissing
      ? `- Missing pack: ${reportData.reports.distVfxMissing.status}; ${reportData.reports.distVfxMissing.path}`
      : "- Missing pack: report missing",
    reportData.reports.distVfxAvailable
      ? `- Available pack: ${reportData.reports.distVfxAvailable.status}; ${reportData.reports.distVfxAvailable.path}`
      : "- Available pack: report missing",
    "",
    "## Known Warnings",
    "",
    ...reportData.snapshot.knownWarnings.map((warning) => `- ${warning.label}: ${warning.impact}`),
    "",
    "## Initial License Inventory",
    "",
    ...reportData.snapshot.licenseInventory.map((item) => `- ${item.id}: ${item.source}; ${item.releasePolicy}`),
    "",
    "## NPM Package License Fields",
    "",
    ...reportData.npmLicenseInventory.map(
      (item) =>
        `- ${item.name}@${item.installedVersion ?? item.requestedVersion} (${item.dependencyType}): ${item.license}`,
    ),
    "",
    reportData.failures.length > 0 ? `Failures: ${reportData.failures.join("; ")}` : "Failures: none",
    "",
  ];
  return `${lines.join("\n")}\n`;
}

function formatLicense(value: unknown): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    const joined = value
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .join(", ");
    if (joined) return joined;
  }
  return "UNKNOWN";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringProp(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function stringRecordProp(record: Record<string, unknown>, key: string): Record<string, string> | undefined {
  const value = record[key];
  if (!isRecord(value)) return undefined;
  const result: Record<string, string> = {};
  for (const [entryKey, entryValue] of Object.entries(value)) {
    if (typeof entryValue === "string") result[entryKey] = entryValue;
  }
  return result;
}

function toRelative(filePath: string): string {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function toMb(bytes: number): number {
  return Number((bytes / 1024 / 1024).toFixed(2));
}
