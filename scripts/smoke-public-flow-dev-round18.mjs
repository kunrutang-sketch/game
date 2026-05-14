/* global document, window */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultOutputDir = path.join(rootDir, "output", "web-game-public-demo-round30");
const viewport = { width: 1280, height: 720 };
const publicDemoClicks = [
  { x: 270, y: 315, label: "new expedition menu entry" },
  { x: 640, y: 670, label: "confirm selected role" },
  { x: 640, y: 670, label: "confirm starting loadout" },
  { x: 640, y: 696, label: "confirm starting relic and enter combat" },
];
const round14BlockedFragments = [
  "Route objective",
  "Timed chance",
  "Iron Trade Chain",
  "Reward:",
  "Risk:",
  "cost:",
  "Manual upgrade",
  "Disruptor pincer",
  "Inside circle",
  "collapse in",
];
const publicTextStateKeys = [
  "run",
  "nightTide",
  "nightlord",
  "calamity",
  "mapMutation",
  "sect",
  "matchSummary",
  "routeChoices",
  "mapPings",
  "mapDensity",
  "onboarding",
  "buildIdentity",
  "retention",
  "safeZone",
];
const mojibakeFragments = [
  "\uFFFD",
  "銆",
  "锛",
  "澶",
  "鍦",
  "璺",
  "闄",
  "濂",
  "鑽",
  "娓",
  "鐭",
  "铔",
  "鍒",
  "鏃",
  "绋",
  "杩",
  "寮",
  "灞",
  "钖",
  "琛",
  "瀹",
  "搴",
  "瑙",
  "浣",
  "闈",
  "瑗",
  "楂",
];

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
let serverProcess = null;
let browser = null;

try {
  await mkdir(outputDir, { recursive: true });
  const baseUrl = args.url ?? (await startDevServer(args.port));
  const { chromium } = await loadPlaywright();
  browser = await chromium.launch({
    headless: !args.headed,
    executablePath: findChromePath() ?? undefined,
  });

  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  collectBrowserErrors(page, consoleErrors);

  const flowUrl = new URL(baseUrl);
  if (args.enemyAnimatedPackMissing) {
    flowUrl.searchParams.set("enemyAnimatedPack", "missing");
  }
  if (args.playerArtPackMissing) {
    flowUrl.searchParams.set("playerArtPack", "missing");
  }
  if (args.vfxPackMissing) {
    flowUrl.searchParams.set("vfxPack", "missing");
  }

  await page.goto(flowUrl.toString(), { waitUntil: "domcontentloaded", timeout: 60_000 });
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(700);

  const clicks = [];
  for (const clickTarget of publicDemoClicks) {
    clicks.push(await clickCanvasPoint(page, clickTarget));
    await waitForCanvasReady(page);
    await waitForLoadingOverlayHidden(page);
    await page.waitForTimeout(clickTarget.label.includes("relic") ? 1400 : 900);
  }

  await page.keyboard.down("w");
  await page.waitForTimeout(360);
  await page.keyboard.up("w");
  await page.keyboard.press("Space");
  await page.waitForTimeout(700);
  await page.waitForFunction(() => typeof window.render_game_to_text === "function", null, { timeout: 30_000 });

  const state = await page.evaluate(() => JSON.parse(window.render_game_to_text()));
  const screenshotPath = path.join(outputDir, "shot-0.png");
  await page.screenshot({ path: screenshotPath, fullPage: false });
  const visual = await inspectScreenshot(screenshotPath);
  const statePath = path.join(outputDir, "state-0.json");
  const windowsStatePath = path.join(outputDir, "state-0.powershell.json");
  await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);
  await writeUtf8BomFile(windowsStatePath, `${JSON.stringify(state, null, 2)}\n`);

  const fullStateText = JSON.stringify(state);
  const blockedPublicFragments = round14BlockedFragments.filter((fragment) => fullStateText.includes(fragment));
  const publicTextEncodingIssues = collectPublicTextEncodingIssues(state);
  const actionableErrors = consoleErrors.filter((line) => !line.includes("favicon"));
  const routeChoiceCount = Array.isArray(state.routeChoices?.choices) ? state.routeChoices.choices.length : null;
  const report = {
    status:
      actionableErrors.length === 0 &&
      blockedPublicFragments.length === 0 &&
      publicTextEncodingIssues.length === 0 &&
      (!args.expectEnemyAnimatedFallback ||
        (state.enemyAnimatedArt?.mode === "missing" && state.enemyAnimatedArt?.skippedLoads > 0)) &&
      (!args.expectPlayerArtFallback ||
        (state.playerArt?.mode === "missing" && state.playerArt?.skippedBaseLoads > 0)) &&
      (!args.expectVfxFallback ||
        (state.vfxArt?.mode === "missing" &&
          (state.vfxArt?.skippedSpritesheetLoads ?? 0) > 0 &&
          (state.vfxArt?.skippedTaskImageLoads ?? 0) > 0)) &&
      state.mode === "combat" &&
      state.routeChoices?.active === true &&
      routeChoiceCount === 3
        ? "pass"
        : "fail",
    baseUrl,
    flowUrl: flowUrl.toString(),
    clicks,
    stateSummary: {
      mode: state.mode ?? null,
      background: state.background ?? null,
      routeChoicesActive: state.routeChoices?.active ?? null,
      routeChoiceCount,
      playerWeapon: state.player?.weapon ?? null,
      enemyAnimatedArtMode: state.enemyAnimatedArt?.mode ?? null,
      enemyAnimatedArtSkippedLoads: state.enemyAnimatedArt?.skippedLoads ?? null,
      playerArtMode: state.playerArt?.mode ?? null,
      playerArtSkippedBaseLoads: state.playerArt?.skippedBaseLoads ?? null,
      playerArtSkippedWeaponVariantLoads: state.playerArt?.skippedWeaponVariantLoads ?? null,
      vfxArtMode: state.vfxArt?.mode ?? null,
      vfxSkippedSpritesheetLoads: state.vfxArt?.skippedSpritesheetLoads ?? null,
      vfxSkippedTaskSpritesheetLoads: state.vfxArt?.skippedTaskSpritesheetLoads ?? null,
      vfxSkippedTaskImageLoads: state.vfxArt?.skippedTaskImageLoads ?? null,
    },
    publicTextStateKeys,
    blockedPublicFragments,
    publicTextEncodingIssues,
    visual,
    consoleErrors: actionableErrors,
    screenshot: toRelative(screenshotPath),
    stateFile: toRelative(statePath),
    windowsPowerShellStateFile: toRelative(windowsStatePath),
    windowsPowerShellActionsFile: toRelative(path.join(outputDir, "actions.powershell.json")),
    readableSummaryFile: toRelative(path.join(outputDir, "state-0.summary.txt")),
  };
  await writeFile(path.join(outputDir, "actions.json"), `${JSON.stringify(report, null, 2)}\n`);
  await writeUtf8BomFile(path.join(outputDir, "actions.powershell.json"), `${JSON.stringify(report, null, 2)}\n`);
  await writeUtf8BomFile(path.join(outputDir, "state-0.summary.txt"), formatReadableStateSummary(state, report));

  if (report.status !== "pass") {
    throw new Error(
      `Dev public-flow smoke failed: ${JSON.stringify({
        summary: report.stateSummary,
        blockedPublicFragments,
        publicTextEncodingIssues,
        consoleErrors: actionableErrors,
        enemyAnimatedArt: state.enemyAnimatedArt ?? null,
        playerArt: state.playerArt ?? null,
        vfxArt: state.vfxArt ?? null,
      })}`,
    );
  }

  console.log(
    `Dev public-flow smoke PASS | mode ${state.mode} | background ${state.background} | route choices ${routeChoiceCount}`,
  );
} finally {
  if (browser) await browser.close();
  if (serverProcess && !args.keepServer) stopServer(serverProcess);
}

function collectPublicTextEncodingIssues(state) {
  const issues = [];
  for (const key of publicTextStateKeys) {
    const value = state[key];
    if (value === undefined || value === null) continue;
    const text = JSON.stringify(value);
    const fragments = mojibakeFragments.filter((fragment) => text.includes(fragment));
    if (fragments.length > 0) {
      issues.push({ key, fragments });
    }
  }
  return issues;
}

function formatReadableStateSummary(state, report) {
  const routeChoices = Array.isArray(state.routeChoices?.choices) ? state.routeChoices.choices : [];
  const routeLines = routeChoices.map((choice, index) =>
    [
      `${index + 1}. ${choice.label ?? choice.nodeId ?? "unknown"}`,
      choice.summaryLabel ? `summary=${choice.summaryLabel}` : "",
      choice.distance !== undefined ? `distance=${Math.round(choice.distance)}m ${choice.direction ?? ""}`.trim() : "",
    ]
      .filter(Boolean)
      .join(" | "),
  );
  const lines = [
    "Public flow render_game_to_text summary",
    "",
    `Status: ${report.status}`,
    `Mode: ${state.mode ?? ""}`,
    `Background: ${state.background ?? ""}`,
    `Time of day: ${state.timeOfDayLabel ?? state.timeOfDay ?? ""}`,
    `Stage: ${state.run?.stageLabel ?? ""}`,
    `Night tide: ${state.nightTide?.label ?? ""}`,
    `Nightlord: ${state.nightlord?.label ?? ""}`,
    `Sect: ${state.sect?.label ?? ""}`,
    `Weapon: ${state.player?.weapon ?? ""}`,
    `Route choices active: ${state.routeChoices?.active ?? false}`,
    `Route choice count: ${routeChoices.length}`,
    `Enemy animated art mode: ${state.enemyAnimatedArt?.mode ?? ""}`,
    `Player art mode: ${state.playerArt?.mode ?? ""}`,
    `VFX art mode: ${state.vfxArt?.mode ?? ""}`,
    `Console errors: ${report.consoleErrors.length}`,
    `Blocked public fragments: ${report.blockedPublicFragments.length}`,
    `Public text encoding issues: ${report.publicTextEncodingIssues.length}`,
    "",
    "Route choices:",
    ...(routeLines.length > 0 ? routeLines : ["none"]),
    "",
    "Files:",
    `Canonical automation JSON: ${report.stateFile}`,
    `Windows PowerShell JSON: ${report.windowsPowerShellStateFile}`,
    `Windows PowerShell actions JSON: ${report.windowsPowerShellActionsFile}`,
    "",
    "Note: the canonical JSON stays UTF-8 without BOM for automation. The Windows PowerShell JSON and this summary include a UTF-8 BOM so default Get-Content / ConvertFrom-Json on Windows PowerShell can display Chinese text correctly.",
    "",
  ];
  return `${lines.join("\n")}\n`;
}

async function writeUtf8BomFile(filePath, text) {
  await writeFile(filePath, `\uFEFF${text}`, "utf8");
}

async function clickCanvasPoint(page, target) {
  const point = await page.evaluate(
    ({ x, y, baseWidth, baseHeight }) => {
      const canvas = document.querySelector("canvas");
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.left + (x / baseWidth) * rect.width,
        y: rect.top + (y / baseHeight) * rect.height,
        canvasWidth: rect.width,
        canvasHeight: rect.height,
      };
    },
    { x: target.x, y: target.y, baseWidth: viewport.width, baseHeight: viewport.height },
  );
  assert(point, `cannot click ${target.label}; canvas was not available`);
  await page.mouse.click(point.x, point.y);
  return {
    label: target.label,
    baseX: target.x,
    baseY: target.y,
    clickX: Number(point.x.toFixed(1)),
    clickY: Number(point.y.toFixed(1)),
    canvasWidth: Number(point.canvasWidth.toFixed(1)),
    canvasHeight: Number(point.canvasHeight.toFixed(1)),
  };
}

async function waitForCanvasReady(page) {
  await page.waitForSelector("canvas", { timeout: 60_000 });
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect();
      return rect.width >= 640 && rect.height >= 360;
    },
    null,
    { timeout: 60_000 },
  );
}

async function waitForLoadingOverlayHidden(page) {
  await page.waitForFunction(
    () => {
      const overlay = document.getElementById("ink-wuxia-loading");
      if (!overlay) return true;
      const opacity = Number.parseFloat(window.getComputedStyle(overlay).opacity || "1");
      return overlay.classList.contains("ink-wuxia-loading--hidden") && opacity <= 0.01;
    },
    null,
    { timeout: 90_000 },
  );
}

async function inspectScreenshot(filePath) {
  const image = sharp(filePath);
  const stats = await image.stats();
  const metadata = await image.metadata();
  const channels = stats.channels.slice(0, 3);
  const nonDarkRatio = channels.reduce((sum, channel) => sum + channel.mean, 0) / (channels.length * 255);
  const maxChannelRange = Math.max(...channels.map((channel) => channel.max - channel.min));
  assert(metadata.width >= 1000 && metadata.height >= 600, `screenshot too small: ${filePath}`);
  assert(nonDarkRatio > 0.04, `screenshot looks too dark or blank: ${filePath}`);
  assert(maxChannelRange > 18, `screenshot lacks visible contrast: ${filePath}`);
  return {
    width: metadata.width,
    height: metadata.height,
    nonDarkRatio: Number(nonDarkRatio.toFixed(4)),
    maxChannelRange,
  };
}

async function startDevServer(requestedPort) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5175);
  const viteBin = path.join(rootDir, "node_modules", "vite", "bin", "vite.js");
  if (!existsSync(viteBin)) throw new Error("Vite is not installed; run npm.cmd ci first.");

  serverProcess = spawn(process.execPath, [viteBin, "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    cwd: rootDir,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const logs = [];
  serverProcess.stdout.on("data", (chunk) => logs.push(String(chunk)));
  serverProcess.stderr.on("data", (chunk) => logs.push(String(chunk)));
  const url = `http://127.0.0.1:${port}/`;
  await waitForHttp(url, 60_000, () => logs.join(""));
  return url;
}

function stopServer(child) {
  if (child.exitCode !== null) return;
  child.kill();
}

async function waitForHttp(url, timeoutMs, getLogs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await canFetch(url)) return;
    await wait(200);
  }
  throw new Error(`Vite dev did not become ready at ${url}\n${getLogs()}`);
}

function canFetch(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(Boolean(response.statusCode && response.statusCode < 500));
    });
    request.on("error", () => resolve(false));
    request.setTimeout(1000, () => {
      request.destroy();
      resolve(false);
    });
  });
}

function findFreePort(startPort) {
  return new Promise((resolve, reject) => {
    const tryPort = (port) => {
      const server = net.createServer();
      server.once("error", () => tryPort(port + 1));
      server.once("listening", () => {
        server.close(() => resolve(port));
      });
      server.listen(port, "127.0.0.1");
    };
    try {
      tryPort(startPort);
    } catch (error) {
      reject(error);
    }
  });
}

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    const fallbackPackageJson =
      process.env.PLAYWRIGHT_PACKAGE_JSON ??
      "C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.59.1/node_modules/playwright/package.json";
    if (existsSync(fallbackPackageJson)) {
      return createRequire(fallbackPackageJson)("playwright");
    }
    throw new Error("Playwright is not installed. Install it locally or set PLAYWRIGHT_PACKAGE_JSON.");
  }
}

function findChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.CHROMIUM_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

function collectBrowserErrors(page, errors) {
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
}

function parseArgs(items) {
  const result = {};
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item === "--headed") {
      result.headed = true;
    } else if (item === "--keep-server") {
      result.keepServer = true;
    } else if (item === "--enemy-animated-pack-missing") {
      result.enemyAnimatedPackMissing = true;
    } else if (item === "--expect-enemy-animated-fallback") {
      result.expectEnemyAnimatedFallback = true;
    } else if (item === "--player-art-pack-missing") {
      result.playerArtPackMissing = true;
    } else if (item === "--expect-player-art-fallback") {
      result.expectPlayerArtFallback = true;
    } else if (item === "--vfx-pack-missing") {
      result.vfxPackMissing = true;
    } else if (item === "--expect-vfx-fallback") {
      result.expectVfxFallback = true;
    } else if (item === "--url") {
      result.url = items[++i];
    } else if (item === "--port") {
      result.port = items[++i];
    } else if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++i];
    }
  }
  return result;
}

function toRelative(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
