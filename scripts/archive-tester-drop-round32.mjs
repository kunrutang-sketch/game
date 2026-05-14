import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputRoot = path.join(rootDir, "output");
const defaultDropDir = path.join(outputRoot, "tester-drop-round31");
const defaultOutputDir = path.join(outputRoot, "tester-drop-archive-round32");
const defaultArchiveName = "nightreign-tester-drop-round31.zip";

const args = parseArgs(process.argv.slice(2));
const dropDir = path.resolve(rootDir, args.dropDir ?? defaultDropDir);
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
const archiveName = args.archiveName ?? defaultArchiveName;
const archivePath = path.join(outputDir, archiveName);
const verifyDir = path.join(outputDir, "__verify_extract");
const skipVerify = Boolean(args.skipVerify);

assertInside(dropDir, outputRoot, "tester drop source");
assertInside(outputDir, outputRoot, "tester drop archive output");
assertNotInside(outputDir, dropDir, "archive output", "tester drop source");

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

const sourceManifestPath = path.join(dropDir, "tester-drop-manifest.json");
const sourceManifest = await readJson(sourceManifestPath);
const sourceStats = await directoryStats(dropDir);
const failures = [];

if (sourceManifest.status !== "pass") {
  failures.push(`tester drop manifest status is ${sourceManifest.status ?? "missing"}`);
}
if (!sourceManifest.publicRoot?.exists) failures.push("tester drop public-root is missing in manifest");
if (!sourceManifest.dist?.exists) failures.push("tester drop fallback dist is missing in manifest");
if (!Array.isArray(sourceManifest.optionalPacks) || sourceManifest.optionalPacks.length === 0) {
  failures.push("tester drop manifest is missing optional packs");
}

await compressArchive(dropDir, archivePath);

const archiveInfo = await fileInfo(archivePath);
const archiveSha256 = await sha256File(archivePath);
const checksumPath = path.join(outputDir, `${archiveName}.sha256`);
await writeFile(checksumPath, `${archiveSha256} *${archiveName}\n`);

const verification = skipVerify
  ? { skipped: true, status: "skipped", failures: [] }
  : await verifyArchive({ archivePath, verifyDir, sourceManifest });
failures.push(...verification.failures);
await rm(verifyDir, { recursive: true, force: true });
verification.temporaryExtractRemoved = !skipVerify;

const manifest = {
  status: failures.length === 0 ? "pass" : "fail",
  generatedAt: new Date().toISOString(),
  profile: "round32-tester-drop-archive",
  sourceDropDir: toRelative(dropDir),
  sourceDropManifest: toRelative(sourceManifestPath),
  sourceDropStatus: sourceManifest.status ?? null,
  outputDir: toRelative(outputDir),
  archive: {
    path: toRelative(archivePath),
    fileName: archiveName,
    bytes: archiveInfo.bytes,
    sizeMb: archiveInfo.sizeMb,
    sha256: archiveSha256,
    checksumFile: toRelative(checksumPath),
  },
  sourceDrop: {
    fileCount: sourceStats.fileCount,
    bytes: sourceStats.bytes,
    sizeMb: sourceStats.sizeMb,
    fallbackDist: sourceManifest.dist ?? null,
    publicRoot: sourceManifest.publicRoot ?? null,
    optionalPacks: (sourceManifest.optionalPacks ?? []).map((pack) => ({
      id: pack.id,
      label: pack.label,
      sourceDir: pack.sourceDir,
      copiedMb: pack.copiedMb,
      copiedCount: pack.copiedCount,
      mountBaseUrl: pack.mountBaseUrl,
      manifestOverlayTarget: pack.manifestOverlayTarget,
    })),
  },
  verification,
  verifyCommand: `Get-FileHash -Algorithm SHA256 ${toRelative(archivePath)}`,
  failures,
};

const manifestPath = path.join(outputDir, "tester-drop-archive-manifest.json");
const readmePath = path.join(outputDir, "TESTER_DROP_ARCHIVE_README.md");
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(readmePath, formatReadme(manifest));

if (failures.length > 0) {
  console.error(`Tester drop archive FAILED: ${failures.join(" | ")}`);
  process.exitCode = 1;
} else {
  console.log(
    `Tester drop archive PASS | zip ${archiveInfo.sizeMb} MB | sha256 ${archiveSha256.slice(0, 12)}... | source ${sourceManifest.publicRoot?.sizeMb ?? "?"} MB public-root`,
  );
}

async function verifyArchive({ archivePath: zipPath, verifyDir: extractDir, sourceManifest: expectedManifest }) {
  await rm(extractDir, { recursive: true, force: true });
  await mkdir(extractDir, { recursive: true });
  await expandArchive(zipPath, extractDir);

  const extractedRoot = await findExtractedDropRoot(extractDir, path.basename(dropDir));
  const failures = [];
  if (!extractedRoot) {
    return {
      skipped: false,
      status: "fail",
      extractedRoot: null,
      failures: ["expanded archive is missing tester-drop-manifest.json"],
    };
  }

  const extractedManifestPath = path.join(extractedRoot, "tester-drop-manifest.json");
  const extractedManifest = await readJson(extractedManifestPath);
  const requiredPaths = [
    "launch-game.cmd",
    "launch-game.ps1",
    "dist/index.html",
    "public-root/index.html",
    "public-root/assets/characters/enemies/enemy_animated_manifest.json",
    "public-root/assets/characters/player/player_art_runtime_manifest.json",
    "public-root/assets/vfx/vfx_runtime_manifest.json",
    "docs/TESTER_DROP_README.md",
  ];

  for (const relativePath of requiredPaths) {
    const exists = await pathExists(path.join(extractedRoot, relativePath));
    if (!exists) failures.push(`expanded archive missing ${relativePath}`);
  }

  compareManifestCount(
    failures,
    "fallback dist file count",
    extractedManifest.dist?.fileCount,
    expectedManifest.dist?.fileCount,
  );
  compareManifestCount(
    failures,
    "public-root file count",
    extractedManifest.publicRoot?.fileCount,
    expectedManifest.publicRoot?.fileCount,
  );
  compareManifestCount(
    failures,
    "optional pack count",
    extractedManifest.optionalPacks?.length,
    expectedManifest.optionalPacks?.length,
  );
  if (extractedManifest.status !== "pass") {
    failures.push(`extracted tester drop status is ${extractedManifest.status ?? "missing"}`);
  }

  const extractedStats = await directoryStats(extractedRoot);
  return {
    skipped: false,
    status: failures.length === 0 ? "pass" : "fail",
    extractedRoot: toRelative(extractedRoot),
    extractedFileCount: extractedStats.fileCount,
    extractedSizeMb: extractedStats.sizeMb,
    requiredPaths,
    failures,
  };
}

async function findExtractedDropRoot(extractDir, expectedFolderName) {
  const candidates = [path.join(extractDir, expectedFolderName), extractDir];
  for (const candidate of candidates) {
    if (await pathExists(path.join(candidate, "tester-drop-manifest.json"))) return candidate;
  }

  const entries = await readdir(extractDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(extractDir, entry.name);
    if (await pathExists(path.join(candidate, "tester-drop-manifest.json"))) return candidate;
  }
  return null;
}

function compareManifestCount(failures, label, actual, expected) {
  if (actual !== expected) failures.push(`${label} mismatch: expected ${expected}, got ${actual}`);
}

async function compressArchive(sourcePath, destinationPath) {
  await runPowerShell(
    [
      "$ErrorActionPreference = 'Stop'",
      `Compress-Archive -LiteralPath ${quotePowerShellString(sourcePath)} -DestinationPath ${quotePowerShellString(destinationPath)} -Force`,
    ].join("; "),
  );
}

async function expandArchive(sourcePath, destinationPath) {
  await runPowerShell(
    [
      "$ErrorActionPreference = 'Stop'",
      `Expand-Archive -LiteralPath ${quotePowerShellString(sourcePath)} -DestinationPath ${quotePowerShellString(destinationPath)} -Force`,
    ].join("; "),
  );
}

async function runPowerShell(command) {
  await new Promise((resolve, reject) => {
    const child = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command]);
    let stderr = "";
    let stdout = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`PowerShell command failed (${code}): ${stderr || stdout}`));
      }
    });
  });
}

function quotePowerShellString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

async function fileInfo(filePath) {
  const info = await stat(filePath);
  return { bytes: info.size, sizeMb: toMb(info.size) };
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

async function directoryStats(dir) {
  const info = await stat(dir).catch(() => null);
  if (!info?.isDirectory()) return { exists: false, fileCount: 0, bytes: 0, sizeMb: 0 };

  let fileCount = 0;
  let bytes = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const childPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const child = await directoryStats(childPath);
      fileCount += child.fileCount;
      bytes += child.bytes;
    } else if (entry.isFile()) {
      fileCount += 1;
      bytes += (await stat(childPath)).size;
    }
  }
  return { exists: true, fileCount, bytes, sizeMb: toMb(bytes) };
}

async function pathExists(filePath) {
  return Boolean(await stat(filePath).catch(() => null));
}

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

function formatReadme(manifest) {
  return `${[
    "# Round 32 Tester Drop Archive",
    "",
    `Status: ${manifest.status}`,
    `Generated: ${manifest.generatedAt}`,
    "",
    "## Files",
    "",
    `- Archive: \`${manifest.archive.path}\` (${manifest.archive.sizeMb} MB)`,
    `- SHA-256: \`${manifest.archive.sha256}\``,
    `- Checksum file: \`${manifest.archive.checksumFile}\``,
    `- Source folder: \`${manifest.sourceDropDir}\``,
    "",
    "## Quick Start",
    "",
    "- Extract the zip.",
    "- Open the extracted `tester-drop-round31` folder.",
    "- Double-click `launch-game.cmd`.",
    "- A local server starts automatically and the default browser opens the game.",
    "- Keep the command window open while playing; close it to stop the local server.",
    "",
    "## Verify",
    "",
    "```powershell",
    manifest.verifyCommand,
    "```",
    "",
    "Compare the command output with the SHA-256 value above or the `.sha256` file.",
    "",
    "## Contents",
    "",
    `- Fallback dist: ${manifest.sourceDrop.fallbackDist?.sizeMb ?? "?"} MB / ${manifest.sourceDrop.fallbackDist?.fileCount ?? "?"} files.`,
    `- Full public root: ${manifest.sourceDrop.publicRoot?.sizeMb ?? "?"} MB / ${manifest.sourceDrop.publicRoot?.fileCount ?? "?"} files.`,
    `- Optional packs: ${manifest.sourceDrop.optionalPacks.length}.`,
    "",
    "## Verification",
    "",
    `- Archive extraction check: ${manifest.verification.status}.`,
    `- Extracted files: ${manifest.verification.extractedFileCount ?? "n/a"}.`,
    manifest.failures.length > 0 ? `- Failures: ${manifest.failures.join("; ")}` : "- Failures: none.",
    "",
  ].join("\n")}\n`;
}

function assertInside(target, parent, label) {
  const relative = path.relative(parent, target);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`${label} must stay inside ${parent}: ${target}`);
  }
}

function assertNotInside(target, parent, targetLabel, parentLabel) {
  const relative = path.relative(parent, target);
  if (!relative || (!relative.startsWith("..") && !path.isAbsolute(relative))) {
    throw new Error(`${targetLabel} must not be inside ${parentLabel}: ${target}`);
  }
}

function parseArgs(rawArgs) {
  const parsed = {};
  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];
    if (arg === "--skip-verify") {
      parsed.skipVerify = true;
    } else if (arg === "--drop-dir") {
      parsed.dropDir = rawArgs[++index];
    } else if (arg === "--output-dir") {
      parsed.outputDir = rawArgs[++index];
    } else if (arg === "--archive-name") {
      parsed.archiveName = rawArgs[++index];
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return parsed;
}

function toMb(bytes) {
  return Number((bytes / 1024 / 1024).toFixed(2));
}

function toRelative(filePath) {
  return path.relative(rootDir, filePath).replace(/\\/g, "/");
}
