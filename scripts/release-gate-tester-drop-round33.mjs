import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputRoot = path.join(rootDir, "output");
const defaultOutputDir = path.join(outputRoot, "release-gate-tester-drop-round33");
const devTextStateOutputDir = path.join(outputRoot, "web-game-public-demo-round33");

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
const skipDevSmoke = Boolean(args.skipDevSmoke);

assertInside(outputDir, outputRoot, "release gate output");
await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

const startedAt = new Date();
const steps = [];
const failures = [];

await runGateStep("check tester-drop assembly script", "node", ["--check", "scripts/assemble-tester-drop-round31.mjs"]);
await runGateStep("check tester-drop archive script", "node", ["--check", "scripts/archive-tester-drop-round32.mjs"]);
await runGateStep("assemble tester drop", npmCommand(), ["run", "package:tester-drop"]);
await runGateStep("archive tester drop and checksum", npmCommand(), ["run", "package:tester-drop-archive"]);

const checksumVerification = await verifyArchiveChecksum();
if (checksumVerification.status !== "pass") failures.push(...checksumVerification.failures);

await runGateStep("audit demo package", npmCommand(), ["run", "audit:demo-package"]);
await runGateStep("smoke tester drop", npmCommand(), ["run", "smoke:tester-drop"]);
if (!skipDevSmoke) {
  await runGateStep("dev public-flow text-state smoke", npmCommand(), [
    "run",
    "smoke:public-flow-dev",
    "--",
    "--output-dir",
    toRelative(devTextStateOutputDir).replace(/\//g, "\\"),
  ]);
}

const summaries = await collectSummaries(skipDevSmoke);
const finishedAt = new Date();
const status = failures.length === 0 && steps.every((step) => step.exitCode === 0) ? "pass" : "fail";
const manifest = {
  status,
  generatedAt: finishedAt.toISOString(),
  profile: "round33-tester-drop-release-gate",
  startedAt: startedAt.toISOString(),
  finishedAt: finishedAt.toISOString(),
  durationMs: finishedAt.getTime() - startedAt.getTime(),
  outputDir: toRelative(outputDir),
  steps,
  checksumVerification,
  summaries,
  failures,
};

const manifestPath = path.join(outputDir, "release-gate-tester-drop-round33.json");
const readmePath = path.join(outputDir, "release-gate-tester-drop-round33.md");
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(readmePath, formatMarkdown(manifest));

if (status !== "pass") {
  console.error(`Tester drop release gate FAILED: ${failures.join(" | ") || "step failure"}`);
  process.exitCode = 1;
} else {
  console.log(
    `Tester drop release gate PASS | zip ${summaries.archive?.sizeMb ?? "?"} MB | tester smoke delta ${summaries.testerDropSmoke?.delta ?? "?"} | dev mode ${summaries.devTextState?.mode ?? "skipped"}`,
  );
}

async function runGateStep(label, command, commandArgs) {
  const started = performance.now();
  const result = await runCommand(command, commandArgs);
  const finished = performance.now();
  const step = {
    label,
    command: [command, ...commandArgs].join(" "),
    exitCode: result.exitCode,
    durationMs: Math.round(finished - started),
    stdoutTail: tailLines(result.stdout, 16),
    stderrTail: tailLines(result.stderr, 16),
  };
  steps.push(step);
  if (result.exitCode !== 0) failures.push(`${label} exited ${result.exitCode}`);
  return step;
}

async function runCommand(command, commandArgs) {
  return await new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(command, commandArgs, {
        cwd: rootDir,
        env: process.env,
        shell: shouldUseShell(command),
      });
    } catch (error) {
      reject(error);
      return;
    }
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      process.stdout.write(text);
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      process.stderr.write(text);
    });
    child.on("error", reject);
    child.on("close", (exitCode) => resolve({ exitCode, stdout, stderr }));
  });
}

async function verifyArchiveChecksum() {
  const archiveManifestPath = path.join(outputRoot, "tester-drop-archive-round32", "tester-drop-archive-manifest.json");
  const manifest = await readJson(archiveManifestPath).catch((error) => ({
    status: "fail",
    readError: error.message,
  }));
  const failures = [];
  if (manifest.status !== "pass") {
    failures.push(`archive manifest status is ${manifest.status ?? "missing"}`);
  }
  if (manifest.readError) failures.push(`archive manifest read failed: ${manifest.readError}`);

  const archivePath = manifest.archive?.path ? path.resolve(rootDir, manifest.archive.path) : null;
  const expectedHash = manifest.archive?.sha256 ?? "";
  let actualHash = "";
  if (!archivePath || !(await pathExists(archivePath))) {
    failures.push(`archive file missing: ${archivePath ?? "unknown"}`);
  } else {
    actualHash = await sha256File(archivePath);
    if (actualHash !== expectedHash) {
      failures.push(`archive sha256 mismatch: expected ${expectedHash}, got ${actualHash}`);
    }
  }

  const checksumFile = manifest.archive?.checksumFile ? path.resolve(rootDir, manifest.archive.checksumFile) : null;
  let checksumFileHash = "";
  if (!checksumFile || !(await pathExists(checksumFile))) {
    failures.push(`checksum file missing: ${checksumFile ?? "unknown"}`);
  } else {
    checksumFileHash = (await readFile(checksumFile, "utf8")).trim().split(/\s+/u)[0] ?? "";
    if (checksumFileHash !== expectedHash) {
      failures.push(`checksum file hash mismatch: expected ${expectedHash}, got ${checksumFileHash}`);
    }
  }

  return {
    status: failures.length === 0 ? "pass" : "fail",
    archive: archivePath ? toRelative(archivePath) : null,
    checksumFile: checksumFile ? toRelative(checksumFile) : null,
    expectedHash,
    actualHash,
    checksumFileHash,
    failures,
  };
}

async function collectSummaries(devSmokeSkipped) {
  const testerDropManifest = await readJson(path.join(outputRoot, "tester-drop-round31", "tester-drop-manifest.json")).catch(
    () => null,
  );
  const archiveManifest = await readJson(
    path.join(outputRoot, "tester-drop-archive-round32", "tester-drop-archive-manifest.json"),
  ).catch(() => null);
  const testerDropSmoke = await readJson(
    path.join(outputRoot, "tester-drop-smoke-round31", "tester-drop-smoke-round31.json"),
  ).catch(() => null);
  const devActions = devSmokeSkipped
    ? null
    : await readJson(path.join(devTextStateOutputDir, "actions.json")).catch(() => null);
  const devState = devSmokeSkipped ? null : await readJson(path.join(devTextStateOutputDir, "state-0.json")).catch(() => null);

  return {
    testerDrop: testerDropManifest
      ? {
          status: testerDropManifest.status,
          fallbackDistSizeMb: testerDropManifest.dist?.sizeMb,
          fallbackDistFiles: testerDropManifest.dist?.fileCount,
          publicRootSizeMb: testerDropManifest.publicRoot?.sizeMb,
          publicRootFiles: testerDropManifest.publicRoot?.fileCount,
          optionalPackIds: (testerDropManifest.optionalPacks ?? []).map((pack) => pack.id),
          launcher: testerDropManifest.layout?.launcher ?? null,
          launcherScript: testerDropManifest.layout?.launcherScript ?? null,
        }
      : null,
    archive: archiveManifest
      ? {
          status: archiveManifest.status,
          path: archiveManifest.archive?.path,
          sizeMb: archiveManifest.archive?.sizeMb,
          sha256: archiveManifest.archive?.sha256,
          verificationStatus: archiveManifest.verification?.status,
          extractedFileCount: archiveManifest.verification?.extractedFileCount,
        }
      : null,
    testerDropSmoke: testerDropSmoke
      ? {
          status: testerDropSmoke.status,
          delta: testerDropSmoke.visuals?.screenshotDelta?.meanAbsoluteDelta,
          enemyPngs: testerDropSmoke.resourceState?.enemyAnimatedPackPngs,
          playerPngs: testerDropSmoke.resourceState?.playerArtPackPngs,
          vfxPngs: testerDropSmoke.resourceState?.vfxPackPngs,
          consoleErrors: testerDropSmoke.consoleErrors?.length ?? null,
          manifests: testerDropSmoke.resourceState?.manifests ?? null,
        }
      : null,
    devTextState: devSmokeSkipped
      ? { skipped: true }
      : {
          status: devActions?.status ?? null,
          mode: devState?.mode ?? null,
          background: devState?.background ?? null,
          routeChoicesActive: devState?.routeChoices?.active ?? null,
          routeChoiceCount: devState?.routeChoices?.choices?.length ?? null,
          enemyAnimatedArtMode: devState?.enemyAnimatedArt?.mode ?? null,
          playerArtMode: devState?.playerArt?.mode ?? null,
          vfxArtMode: devState?.vfxArt?.mode ?? null,
          consoleErrors: devActions?.consoleErrors?.length ?? null,
          blockedFragments: devActions?.blockedPublicFragments?.length ?? null,
          encodingIssues: devActions?.publicTextEncodingIssues?.length ?? null,
          windowsPowerShellStateFile: devActions?.windowsPowerShellStateFile ?? null,
          windowsPowerShellActionsFile: devActions?.windowsPowerShellActionsFile ?? null,
          readableSummaryFile: devActions?.readableSummaryFile ?? null,
        },
  };
}

function formatMarkdown(manifest) {
  return `${[
    "# Round 33 Tester Drop Release Gate",
    "",
    `Status: ${manifest.status}`,
    `Generated: ${manifest.generatedAt}`,
    `Duration: ${Math.round(manifest.durationMs / 1000)}s`,
    "",
    "## Outputs",
    "",
    `- Gate manifest: \`${manifest.outputDir}/release-gate-tester-drop-round33.json\``,
    `- Gate report: \`${manifest.outputDir}/release-gate-tester-drop-round33.md\``,
    `- Tester drop: \`output/tester-drop-round31\``,
    `- Archive: \`${manifest.summaries.archive?.path ?? "missing"}\``,
    `- Dev text-state smoke: \`output/web-game-public-demo-round33\``,
    "",
    "## Summary",
    "",
    `- Fallback dist: ${manifest.summaries.testerDrop?.fallbackDistSizeMb ?? "?"} MB / ${manifest.summaries.testerDrop?.fallbackDistFiles ?? "?"} files.`,
    `- Public root: ${manifest.summaries.testerDrop?.publicRootSizeMb ?? "?"} MB / ${manifest.summaries.testerDrop?.publicRootFiles ?? "?"} files.`,
    `- Archive: ${manifest.summaries.archive?.sizeMb ?? "?"} MB / SHA-256 ${manifest.summaries.archive?.sha256 ?? "missing"}.`,
    `- Archive verification: ${manifest.summaries.archive?.verificationStatus ?? "missing"}.`,
    `- Tester smoke: ${manifest.summaries.testerDropSmoke?.status ?? "missing"} / delta ${manifest.summaries.testerDropSmoke?.delta ?? "?"}.`,
    `- Dev text-state: ${manifest.summaries.devTextState?.mode ?? "skipped"} / ${manifest.summaries.devTextState?.background ?? "n/a"} / choices ${manifest.summaries.devTextState?.routeChoiceCount ?? "n/a"}.`,
    "",
    "## Steps",
    "",
    ...manifest.steps.map((step) => `- ${step.exitCode === 0 ? "PASS" : "FAIL"} ${step.label}: ${step.durationMs}ms`),
    "",
    "## Failures",
    "",
    manifest.failures.length > 0 ? manifest.failures.map((failure) => `- ${failure}`).join("\n") : "- none",
    "",
  ].join("\n")}\n`;
}

async function sha256File(filePath) {
  const hash = createHash("sha256");
  await new Promise((resolve, reject) => {
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", resolve);
  });
  return hash.digest("hex");
}

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

async function pathExists(filePath) {
  return Boolean(await stat(filePath).catch(() => null));
}

function tailLines(text, count) {
  const lines = text.trim().split(/\r?\n/u).filter(Boolean);
  return lines.slice(-count);
}

function npmCommand() {
  return process.platform === "win32" ? "npm.cmd" : "npm";
}

function shouldUseShell(command) {
  return process.platform === "win32" && command.toLowerCase().endsWith(".cmd");
}

function parseArgs(rawArgs) {
  const parsed = {};
  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];
    if (arg === "--skip-dev-smoke") {
      parsed.skipDevSmoke = true;
    } else if (arg === "--output-dir") {
      parsed.outputDir = rawArgs[++index];
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return parsed;
}

function assertInside(target, parent, label) {
  const relative = path.relative(parent, target);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`${label} must stay inside ${parent}: ${target}`);
  }
}

function toRelative(filePath) {
  return path.relative(rootDir, filePath).replace(/\\/g, "/");
}
