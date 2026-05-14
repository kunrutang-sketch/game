import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputRoot = path.join(rootDir, "output");
const defaultOutputDir = path.join(outputRoot, "tester-drop-round31");
const defaultDemoManifestPath = path.join(outputRoot, "demo-package-round30", "demo-package-manifest.json");
const defaultDemoManifestMdPath = path.join(outputRoot, "demo-package-round30", "demo-package-manifest.md");

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
const demoManifestPath = path.resolve(rootDir, args.demoManifest ?? defaultDemoManifestPath);
const demoManifestMdPath = path.resolve(
  rootDir,
  args.demoManifestMd ?? inferMarkdownManifestPath(demoManifestPath, defaultDemoManifestMdPath),
);
const includeBackgroundPacks = Boolean(args.allPacks || args.includeBackgroundPacks);

assertInside(outputDir, outputRoot, "tester drop output");
await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

const distSourceDir = path.join(rootDir, "dist");
const distTargetDir = path.join(outputDir, "dist");
const publicRootDir = path.join(outputDir, "public-root");
const docsDir = path.join(outputDir, "docs");
const launcherCmdPath = path.join(outputDir, "launch-game.cmd");
const launcherPs1Path = path.join(outputDir, "launch-game.ps1");
const failures = [];

const demoManifest = await readJson(demoManifestPath);
if (demoManifest.status !== "pass") {
  failures.push(`demo package manifest status is ${demoManifest.status ?? "missing"}`);
}
if (!Array.isArray(demoManifest.optionalPacks)) {
  failures.push("demo package manifest is missing optionalPacks");
}

await copyDirectory(distSourceDir, distTargetDir);
await copyDirectory(distSourceDir, publicRootDir);
await mkdir(docsDir, { recursive: true });
await copyFile(demoManifestPath, path.join(docsDir, "demo-package-manifest.json"));
await copyFile(demoManifestMdPath, path.join(docsDir, "demo-package-manifest.md")).catch(() => {
  failures.push(`missing markdown demo manifest: ${toRelative(demoManifestMdPath)}`);
});
await writeFile(launcherCmdPath, formatLauncherCmd(), "utf8");
await writeFile(launcherPs1Path, formatLauncherPowerShell(), "utf8");

const selectedPacks = (demoManifest.optionalPacks ?? []).filter((pack) => {
  if (pack.includeInTesterHandoff) return true;
  if (includeBackgroundPacks && (pack.id === "backgroundTime" || pack.id === "backgroundNoon")) return true;
  return false;
});

const copiedPacks = [];
for (const pack of selectedPacks) {
  const packResult = await copyOptionalPackToPublicRoot(pack);
  copiedPacks.push(packResult);
  failures.push(...packResult.failures);
}

const distStats = await directoryStats(distTargetDir);
const publicRootStats = await directoryStats(publicRootDir);
const manifest = {
  status: failures.length === 0 ? "pass" : "fail",
  generatedAt: new Date().toISOString(),
  profile: "round31-tester-drop",
  sourceDemoManifest: toRelative(demoManifestPath),
  sourceDemoPackageStatus: demoManifest.status ?? null,
  outputDir: toRelative(outputDir),
  layout: {
    fallbackDist: toRelative(distTargetDir),
    publicRootWithSelectedPacks: toRelative(publicRootDir),
    docs: toRelative(docsDir),
    readme: toRelative(path.join(docsDir, "TESTER_DROP_README.md")),
    launcher: toRelative(launcherCmdPath),
    launcherScript: toRelative(launcherPs1Path),
  },
  selectedPackPolicy: includeBackgroundPacks
    ? "Included tester-handoff packs plus background optional packs because --include-background-packs/--all-packs was set."
    : "Included tester-handoff packs only: enemy animated art, player art, and VFX art. Background optional packs remain referenced in the demo manifest but are not needed for the current beta routes.",
  servePolicy:
    "Serve public-root/ over HTTP(S) for the full optional-pack tester build. Serve dist/ over HTTP(S) for the fallback-only baseline. Do not open index.html directly from disk.",
  launcherPolicy:
    "External Windows testers can double-click launch-game.cmd. It serves public-root/ from 127.0.0.1 on the first free port at or above 8080 and opens the default browser.",
  dist: distStats,
  publicRoot: publicRootStats,
  optionalPacks: copiedPacks,
  failures,
};

await writeFile(path.join(outputDir, "tester-drop-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(path.join(docsDir, "TESTER_DROP_README.md"), formatReadme(manifest));

if (failures.length > 0) {
  console.error(`Tester drop assembly FAILED: ${failures.join(" | ")}`);
  process.exitCode = 1;
} else {
  console.log(
    `Tester drop assembly PASS | fallback dist ${distStats.sizeMb} MB | public-root ${publicRootStats.sizeMb} MB | packs ${copiedPacks.length}`,
  );
}

async function copyOptionalPackToPublicRoot(pack) {
  const sourceDir = path.resolve(rootDir, pack.outputDir ?? "");
  const mountBaseUrl = typeof pack.mountBaseUrl === "string" ? pack.mountBaseUrl : "";
  const mountRoot = getMountRoot(mountBaseUrl);
  const result = {
    id: pack.id ?? "unknown",
    label: pack.label ?? pack.id ?? "Unknown pack",
    sourceDir: toRelative(sourceDir),
    buildStatus: pack.buildStatus ?? null,
    copiedMb: pack.copiedMb ?? null,
    copiedCount: pack.copiedCount ?? null,
    mountBaseUrl,
    publicRootMountDir: mountRoot ? toRelative(path.join(publicRootDir, mountRoot)) : null,
    manifestOverlaySource: pack.manifestOverlayPath ?? null,
    manifestOverlayTarget: null,
    defaultMissingBehavior: pack.defaultMissingBehavior ?? "",
    failures: [],
  };

  if (pack.buildStatus !== "pass") {
    result.failures.push(`optional pack ${result.id} build status is ${pack.buildStatus ?? "missing"}`);
  }

  const sourceStats = await stat(sourceDir).catch(() => null);
  if (!sourceStats?.isDirectory()) {
    result.failures.push(`optional pack ${result.id} source directory missing: ${toRelative(sourceDir)}`);
    return result;
  }

  if (!mountRoot) {
    result.failures.push(`optional pack ${result.id} has unsupported mountBaseUrl: ${mountBaseUrl}`);
    return result;
  }

  const mountTarget = mountBaseUrl.startsWith("/assets/")
    ? publicRootDir
    : path.join(publicRootDir, mountRoot);
  await copyDirectory(sourceDir, mountTarget);

  if (typeof pack.manifestOverlayPath === "string" && pack.manifestOverlayPath.trim()) {
    const overlaySource = path.resolve(rootDir, pack.manifestOverlayPath);
    const overlayAssetPath = extractAssetPath(pack.manifestOverlayPath);
    if (!overlayAssetPath) {
      result.failures.push(`optional pack ${result.id} overlay path does not contain assets/: ${pack.manifestOverlayPath}`);
    } else {
      const overlayTarget = path.join(publicRootDir, overlayAssetPath);
      await mkdir(path.dirname(overlayTarget), { recursive: true });
      await copyFile(overlaySource, overlayTarget).catch(() => {
        result.failures.push(`optional pack ${result.id} overlay source missing: ${pack.manifestOverlayPath}`);
      });
      result.manifestOverlayTarget = toRelative(overlayTarget);
    }
  }

  return result;
}

async function copyDirectory(source, target) {
  await mkdir(target, { recursive: true });
  const entries = await readdir(source, { withFileTypes: true });
  for (const entry of entries) {
    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);
    if (entry.isDirectory()) {
      await copyDirectory(sourcePath, targetPath);
    } else if (entry.isFile()) {
      await mkdir(path.dirname(targetPath), { recursive: true });
      await copyFile(sourcePath, targetPath);
    }
  }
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

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

function formatReadme(manifest) {
  const packLines = manifest.optionalPacks.map(
    (pack) =>
      `- ${pack.label}: copied to ${pack.publicRootMountDir}; mount ${pack.mountBaseUrl}; overlay ${pack.manifestOverlayTarget ?? "none"}; missing behavior: ${pack.defaultMissingBehavior}`,
  );
  return `${[
    "# Round 31 Tester Drop",
    "",
    `Status: ${manifest.status}`,
    `Generated: ${manifest.generatedAt}`,
    "",
    "## Serve Targets",
    "",
    "- Windows quick start: extract the zip, open the extracted `tester-drop-round31` folder, then double-click `launch-game.cmd`.",
    "- Keep `launch-game.cmd`, `launch-game.ps1`, and `public-root/` in the same folder.",
    "- The launcher starts the full optional-pack build and opens the default browser automatically.",
    `- Full optional-pack build: serve \`${manifest.layout.publicRootWithSelectedPacks}\` over HTTP(S).`,
    `- Fallback-only baseline: serve \`${manifest.layout.fallbackDist}\` over HTTP(S).`,
    "- Do not open index.html directly from disk.",
    "",
    "## Included Optional Packs",
    "",
    ...packLines,
    "",
    "## Validation",
    "",
    `- Source demo package: \`${manifest.sourceDemoManifest}\` (${manifest.sourceDemoPackageStatus}).`,
    `- Fallback dist: ${manifest.dist.sizeMb} MB / ${manifest.dist.fileCount} files.`,
    `- Public root: ${manifest.publicRoot.sizeMb} MB / ${manifest.publicRoot.fileCount} files.`,
    "",
    manifest.failures.length > 0 ? `Failures: ${manifest.failures.join("; ")}` : "Failures: none",
    "",
  ].join("\n")}\n`;
}

function formatLauncherCmd() {
  return `@echo off\r
setlocal\r
cd /d "%~dp0"\r
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch-game.ps1"\r
if errorlevel 1 pause\r
`;
}

function formatLauncherPowerShell() {
  return String.raw`param(
  [string]$Root = "public-root",
  [int]$Port = 8080,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"

function Get-FreePort {
  param([int]$StartPort)
  for ($candidate = $StartPort; $candidate -lt ($StartPort + 100); $candidate += 1) {
    $probe = $null
    try {
      $probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Parse("127.0.0.1"), $candidate)
      $probe.Start()
      $probe.Stop()
      return $candidate
    } catch {
      if ($probe -ne $null) {
        try { $probe.Stop() } catch {}
      }
    }
  }
  throw "No free local port found from $StartPort to $($StartPort + 99)."
}

function Test-InsidePath {
  param([string]$Path, [string]$RootPath)
  $rootWithSlash = $RootPath.TrimEnd(@([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar)) + [System.IO.Path]::DirectorySeparatorChar
  return $Path.Equals($RootPath, [System.StringComparison]::OrdinalIgnoreCase) -or $Path.StartsWith($rootWithSlash, [System.StringComparison]::OrdinalIgnoreCase)
}

function Get-ContentType {
  param([string]$FilePath)
  switch ([System.IO.Path]::GetExtension($FilePath).ToLowerInvariant()) {
    ".html" { return "text/html; charset=utf-8" }
    ".js" { return "text/javascript; charset=utf-8" }
    ".mjs" { return "text/javascript; charset=utf-8" }
    ".css" { return "text/css; charset=utf-8" }
    ".json" { return "application/json; charset=utf-8" }
    ".png" { return "image/png" }
    ".jpg" { return "image/jpeg" }
    ".jpeg" { return "image/jpeg" }
    ".webp" { return "image/webp" }
    ".svg" { return "image/svg+xml" }
    ".wasm" { return "application/wasm" }
    ".mp3" { return "audio/mpeg" }
    ".wav" { return "audio/wav" }
    ".ogg" { return "audio/ogg" }
    ".txt" { return "text/plain; charset=utf-8" }
    default { return "application/octet-stream" }
  }
}

function Send-HttpResponse {
  param(
    [System.IO.Stream]$Stream,
    [string]$Status,
    [string]$ContentType,
    [byte[]]$Body,
    [bool]$HeadOnly = $false
  )
  $newLine = [System.Environment]::NewLine
  $header = "HTTP/1.1 $Status" + $newLine +
    "Content-Type: $ContentType" + $newLine +
    "Content-Length: $($Body.Length)" + $newLine +
    "Cache-Control: no-store" + $newLine +
    "Connection: close" + $newLine +
    $newLine
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if (-not $HeadOnly -and $Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$webRoot = [System.IO.Path]::GetFullPath((Join-Path $scriptDir $Root))
$indexPath = Join-Path $webRoot "index.html"

if (-not (Test-Path $indexPath -PathType Leaf)) {
  Write-Host "Cannot find game entry: $indexPath" -ForegroundColor Red
  Write-Host "Keep launch-game.cmd beside the public-root folder." -ForegroundColor Yellow
  Read-Host "Press Enter to exit"
  exit 1
}

$selectedPort = Get-FreePort -StartPort $Port
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Parse("127.0.0.1"), $selectedPort)
$listener.Start()
$url = "http://127.0.0.1:$selectedPort/"

Write-Host ""
Write-Host "Nightreign tester build is running." -ForegroundColor Green
Write-Host "URL: $url"
Write-Host "Root: $webRoot"
Write-Host "Close this window to stop the local server."
Write-Host ""

if (-not $NoBrowser) {
  Start-Process $url
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 10000
      $stream = $client.GetStream()
      $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) {
        $client.Close()
        continue
      }

      while ($true) {
        $line = $reader.ReadLine()
        if ($line -eq $null -or $line.Length -eq 0) { break }
      }

      $parts = $requestLine.Split(" ")
      $method = $parts[0]
      $rawPath = if ($parts.Length -gt 1) { $parts[1] } else { "/" }
      $headOnly = $method -eq "HEAD"
      if ($method -ne "GET" -and -not $headOnly) {
        Send-HttpResponse -Stream $stream -Status "405 Method Not Allowed" -ContentType "text/plain; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes("Method not allowed."))
        continue
      }

      $pathOnly = ($rawPath -split "\?")[0]
      $relative = [System.Uri]::UnescapeDataString($pathOnly).TrimStart("/")
      if ([string]::IsNullOrWhiteSpace($relative)) { $relative = "index.html" }
      $relative = $relative -replace "/", [System.IO.Path]::DirectorySeparatorChar
      $filePath = [System.IO.Path]::GetFullPath((Join-Path $webRoot $relative))

      if (-not (Test-InsidePath -Path $filePath -RootPath $webRoot)) {
        Send-HttpResponse -Stream $stream -Status "403 Forbidden" -ContentType "text/plain; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes("Forbidden.")) -HeadOnly $headOnly
        continue
      }

      if (Test-Path $filePath -PathType Container) {
        $filePath = Join-Path $filePath "index.html"
      }

      if (-not (Test-Path $filePath -PathType Leaf)) {
        Send-HttpResponse -Stream $stream -Status "404 Not Found" -ContentType "text/plain; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes("Not found.")) -HeadOnly $headOnly
        continue
      }

      $bytes = [System.IO.File]::ReadAllBytes($filePath)
      Send-HttpResponse -Stream $stream -Status "200 OK" -ContentType (Get-ContentType -FilePath $filePath) -Body $bytes -HeadOnly $headOnly
    } catch {
      try {
        if ($stream -ne $null) {
          Send-HttpResponse -Stream $stream -Status "500 Internal Server Error" -ContentType "text/plain; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes("Server error."))
        }
      } catch {}
    } finally {
      if ($client -ne $null) { $client.Close() }
    }
  }
} finally {
  $listener.Stop()
}
`;
}

function getMountRoot(mountBaseUrl) {
  if (!mountBaseUrl.startsWith("/")) return null;
  const parts = mountBaseUrl.split("/").filter(Boolean);
  if (parts.length === 0) return null;
  if (parts[0] === "assets") return "assets";
  return parts[0];
}

function extractAssetPath(filePath) {
  const normalized = String(filePath).replace(/\\/g, "/");
  const index = normalized.lastIndexOf("/assets/");
  if (index < 0) return null;
  return normalized.slice(index + 1);
}

function inferMarkdownManifestPath(jsonPath, fallbackPath) {
  if (jsonPath.endsWith(".json")) return jsonPath.replace(/\.json$/u, ".md");
  return fallbackPath;
}

function assertInside(target, parent, label) {
  const relative = path.relative(parent, target);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`${label} must stay inside ${parent}: ${target}`);
  }
}

function parseArgs(rawArgs) {
  const parsed = {};
  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];
    if (arg === "--all-packs") {
      parsed.allPacks = true;
    } else if (arg === "--include-background-packs") {
      parsed.includeBackgroundPacks = true;
    } else if (arg === "--output-dir") {
      parsed.outputDir = rawArgs[++index];
    } else if (arg.startsWith("--output-dir=")) {
      parsed.outputDir = arg.slice("--output-dir=".length);
    } else if (arg === "--demo-manifest") {
      parsed.demoManifest = rawArgs[++index];
    } else if (arg.startsWith("--demo-manifest=")) {
      parsed.demoManifest = arg.slice("--demo-manifest=".length);
    } else if (arg === "--demo-manifest-md") {
      parsed.demoManifestMd = rawArgs[++index];
    } else if (arg.startsWith("--demo-manifest-md=")) {
      parsed.demoManifestMd = arg.slice("--demo-manifest-md=".length);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return parsed;
}

function toRelative(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function toMb(bytes) {
  return Number((bytes / 1024 / 1024).toFixed(2));
}
