import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createReleaseReadinessSnapshot,
  validateReleaseReadinessSnapshot,
} from "../src/game/ReleaseReadiness";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputDir = path.join(rootDir, "output", "release-readiness-round10");

const snapshot = createReleaseReadinessSnapshot();
const failures = validateReleaseReadinessSnapshot(snapshot);
const packageJson = JSON.parse(await readFile(path.join(rootDir, "package.json"), "utf8")) as {
  scripts?: Record<string, string>;
};
const viteConfig = await readFile(path.join(rootDir, "vite.config.ts"), "utf8");

const requiredScripts = [
  "build",
  "audit:missing-assets",
  "audit:release-readiness",
  "smoke:release-soak",
  "smoke:commercial-shell",
];
for (const script of requiredScripts) {
  if (!packageJson.scripts?.[script]) failures.push(`missing package script: ${script}`);
}
if (!viteConfig.includes("publicDir") || !viteConfig.includes("INK_WUXIA_FULL_PUBLIC_BUILD")) {
  failures.push("vite config must disable full public copy by default while preserving an explicit escape hatch");
}

const publicSizeBytes = await directorySize(path.join(rootDir, "public"));
const oversizedMapArtBytes = await directorySize(path.join(rootDir, "public", "assets", "maps", "night-reign-art"));
const report = {
  status: failures.length === 0 ? "pass" : "fail",
  snapshot,
  packageScripts: requiredScripts.reduce<Record<string, string | null>>((acc, script) => {
    acc[script] = packageJson.scripts?.[script] ?? null;
    return acc;
  }, {}),
  assetFootprint: {
    publicSizeMb: toMb(publicSizeBytes),
    nightReignArtSizeMb: toMb(oversizedMapArtBytes),
    releaseBuildPolicy: snapshot.target.packaging.assetPolicy,
  },
  failures,
};

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "release-readiness.json"), `${JSON.stringify(report, null, 2)}\n`);
await writeFile(path.join(outputDir, "release-readiness.md"), formatMarkdown(report));

if (failures.length > 0) {
  console.error(`Release readiness audit FAILED: ${failures.join(" | ")}`);
  process.exitCode = 1;
} else {
  console.log(
    `Release readiness audit PASS | public ${report.assetFootprint.publicSizeMb} MB | map art ${report.assetFootprint.nightReignArtSizeMb} MB`,
  );
}

async function directorySize(dir: string): Promise<number> {
  const fs = await import("node:fs/promises");
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  let total = 0;
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += await directorySize(fullPath);
    } else if (entry.isFile()) {
      total += (await stat(fullPath)).size;
    }
  }
  return total;
}

function formatMarkdown(reportData: {
  status: string;
  snapshot: ReturnType<typeof createReleaseReadinessSnapshot>;
  failures: string[];
}): string {
  const budgets = reportData.snapshot.performanceBudgets;
  const target = reportData.snapshot.target;
  return [
    "# Round 10 Release Readiness",
    "",
    `Status: ${reportData.status}`,
    "",
    "## Target",
    "",
    `- PC: ${target.minPc.os}, ${target.minPc.cpu}, ${target.minPc.memoryGb}GB RAM, ${target.minPc.gpu}`,
    `- Browsers: ${target.browsers.join(", ")}`,
    `- Packaging: ${target.packaging.type}; ${target.packaging.serveRequirement}`,
    "",
    "## Budgets",
    "",
    `- First menu: <= ${budgets.firstMenuReadyMs} ms`,
    `- First combat: <= ${budgets.firstCombatReadyMs} ms`,
    `- Repeated local runs: ${budgets.repeatedLocalRuns}`,
    `- Deterministic step p95: <= ${budgets.deterministicStepP95Ms} ms`,
    `- Startup resources: <= ${budgets.startupResourceCount}`,
    `- Startup transfer: <= ${budgets.startupTransferMb} MB`,
    `- JS heap: <= ${budgets.usedJsHeapMb} MB when browser exposes memory`,
    `- Dist size: <= ${budgets.releaseDistMb} MB`,
    "",
    "## Checklist",
    "",
    ...reportData.snapshot.publicDemoChecklist.map((item) => `- [${item.status}] ${item.label} (${item.owner})`),
    "",
    "## Legal/IP",
    "",
    ...reportData.snapshot.legalIpChecklist.map((item) => `- [${item.status}] ${item.label} (${item.owner})`),
    "",
    reportData.failures.length > 0 ? `Failures: ${reportData.failures.join("; ")}` : "Failures: none",
    "",
  ].join("\n");
}

function toMb(bytes: number): number {
  return Number((bytes / 1024 / 1024).toFixed(2));
}
