/* global window */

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
const defaultOutputDir = path.join(rootDir, "output", "release-soak-round10");

const budgets = {
  firstMenuReadyMs: 4_500,
  firstCombatReadyMs: 18_000,
  repeatedLocalRuns: 10,
  deterministicStepP95Ms: 35,
  startupResourceCount: 720,
  startupTransferMb: 900,
  usedJsHeapMb: 750,
  consoleErrors: 0,
};

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
const iterations = Math.max(1, Math.floor(Number(args.iterations ?? budgets.repeatedLocalRuns)));
const headed = Boolean(args.headed);
const keepServer = Boolean(args.keepServer);

let serverProcess = null;
let browser = null;

try {
  await mkdir(outputDir, { recursive: true });
  const baseUrl = args.url ?? (await startLocalServer(args.port));
  const { chromium } = await loadPlaywright();
  const chromePath = findChromePath();
  browser = await chromium.launch({
    headless: !headed,
    ...(chromePath ? { executablePath: chromePath } : {}),
  });

  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  if (!args.skipWarmup) {
    await warmClient(context, baseUrl);
  }
  const page = await context.newPage();
  const consoleErrors = [];
  collectBrowserErrors(page, consoleErrors);

  const menuStart = Date.now();
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
  const menu = await waitForState(
    page,
    (state) => state.mode === "main_menu" && Array.isArray(state.entries),
    "main menu",
    45_000,
  );
  const firstMenuReadyMs = Date.now() - menuStart;
  assert(menu.debugMode === false, "normal menu should report debugMode=false");
  assert((await page.locator("#ink-wuxia-dev-panel").count()) === 0, "normal menu should not render dev panel");
  const bodyText = await page.locator("body").innerText();
  assertNoRawDebugNoise(bodyText, "normal-mode body");
  await waitForLoadingOverlayHidden(page);

  const menuScreenshot = path.join(outputDir, "release-soak-normal-menu.png");
  await page.screenshot({ path: menuScreenshot, fullPage: false });
  const menuVisual = await inspectScreenshot(menuScreenshot);

  const combatStart = Date.now();
  const combatUrl = new URL(baseUrl);
  combatUrl.searchParams.set("player", "default");
  await page.goto(combatUrl.toString(), { waitUntil: "domcontentloaded", timeout: 45_000 });
  await waitForTestApi(page);
  const combatBoot = await waitForState(
    page,
    (state) => state.mode === "combat" || state.mode === "resting",
    "combat boot",
    60_000,
  );
  assert(combatBoot.debugMode !== true, "combat boot should not expose debug mode");
  const firstCombatReadyMs = Date.now() - combatStart;

  const runs = [];
  for (let index = 0; index < iterations; index++) {
    const seed = 10_100 + index * 37;
    const levelNumber = 1 + (index % 4);
    const before = Date.now();
    await page.evaluate(
      ({ runSeed, runLevel }) => window.__inkWuxiaTest.restartRunWithSeed(runSeed, 1, true, runLevel),
      { runSeed: seed, runLevel: levelNumber },
    );
    const state = await waitForState(
      page,
      (snapshot) =>
        (snapshot.mode === "combat" || snapshot.mode === "resting") &&
        snapshot.routeChoices?.active === true &&
        (snapshot.routeChoices.choices?.length ?? 0) >= 3,
      `route choices for soak run ${index + 1}`,
      45_000,
    );
    await advance(page, 220);
    runs.push({
      index: index + 1,
      seed,
      levelNumber,
      durationMs: Date.now() - before,
      routeName: state.routeName,
      firstChoice: state.routeChoices.choices[0]?.nodeId ?? null,
      enemyCount: state.enemies,
      safeZoneRemainingMs: state.safeZone?.remainingMs ?? null,
    });
    if (index === 0 || index === iterations - 1) {
      const screenshot = path.join(outputDir, `release-soak-run-${index + 1}.png`);
      await page.screenshot({ path: screenshot, fullPage: false });
      await inspectScreenshot(screenshot);
    }
  }

  const frameStepTimes = await page.evaluate(async () => {
    const samples = [];
    for (let i = 0; i < 90; i++) {
      const start = performance.now();
      await window.advanceTime?.(1000 / 60);
      samples.push(performance.now() - start);
    }
    return samples;
  });
  const deterministicStepP95Ms = percentile(frameStepTimes, 0.95);
  const performanceState = await page.evaluate(() => {
    const resources = performance.getEntriesByType("resource");
    const resourceBytes = resources.reduce((sum, entry) => {
      const timing = entry;
      return sum + (Number(timing.transferSize) || Number(timing.encodedBodySize) || 0);
    }, 0);
    const memory = performance.memory
      ? {
          usedJSHeapSize: performance.memory.usedJSHeapSize,
          totalJSHeapSize: performance.memory.totalJSHeapSize,
          jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
        }
      : null;
    return {
      resourceCount: resources.length,
      resourceBytes,
      usedJsHeapMb: memory ? memory.usedJSHeapSize / 1024 / 1024 : null,
      totalJsHeapMb: memory ? memory.totalJSHeapSize / 1024 / 1024 : null,
    };
  });

  const actionableErrors = consoleErrors.filter((line) => !line.includes("favicon"));
  const budgetFailures = [
    firstMenuReadyMs <= budgets.firstMenuReadyMs ? null : `first menu ${firstMenuReadyMs}ms > ${budgets.firstMenuReadyMs}ms`,
    firstCombatReadyMs <= budgets.firstCombatReadyMs
      ? null
      : `first combat ${firstCombatReadyMs}ms > ${budgets.firstCombatReadyMs}ms`,
    runs.length >= budgets.repeatedLocalRuns ? null : `soak runs ${runs.length} < ${budgets.repeatedLocalRuns}`,
    deterministicStepP95Ms <= budgets.deterministicStepP95Ms
      ? null
      : `step p95 ${deterministicStepP95Ms}ms > ${budgets.deterministicStepP95Ms}ms`,
    performanceState.resourceCount <= budgets.startupResourceCount
      ? null
      : `resource count ${performanceState.resourceCount} > ${budgets.startupResourceCount}`,
    performanceState.resourceBytes / 1024 / 1024 <= budgets.startupTransferMb
      ? null
      : `resource transfer ${toMb(performanceState.resourceBytes)}MB > ${budgets.startupTransferMb}MB`,
    performanceState.usedJsHeapMb === null || performanceState.usedJsHeapMb <= budgets.usedJsHeapMb
      ? null
      : `used heap ${performanceState.usedJsHeapMb.toFixed(1)}MB > ${budgets.usedJsHeapMb}MB`,
    actionableErrors.length <= budgets.consoleErrors
      ? null
      : `console errors ${actionableErrors.length} > ${budgets.consoleErrors}: ${actionableErrors.join(" | ")}`,
  ].filter(Boolean);

  const report = {
    status: budgetFailures.length === 0 ? "pass" : "fail",
    budgets,
    firstMenuReadyMs,
    firstCombatReadyMs,
    deterministicStepP95Ms: Number(deterministicStepP95Ms.toFixed(3)),
    performance: {
      resourceCount: performanceState.resourceCount,
      resourceTransferMb: toMb(performanceState.resourceBytes),
      usedJsHeapMb:
        performanceState.usedJsHeapMb === null ? null : Number(performanceState.usedJsHeapMb.toFixed(2)),
      totalJsHeapMb:
        performanceState.totalJsHeapMb === null ? null : Number(performanceState.totalJsHeapMb.toFixed(2)),
    },
    normalMode: {
      debugMode: menu.debugMode,
      devPanelCount: await page.locator("#ink-wuxia-dev-panel").count(),
      visual: menuVisual,
      screenshot: toRelative(menuScreenshot),
    },
    runs,
    consoleErrors: actionableErrors,
    budgetFailures,
    screenshots: [
      toRelative(menuScreenshot),
      toRelative(path.join(outputDir, "release-soak-run-1.png")),
      toRelative(path.join(outputDir, `release-soak-run-${iterations}.png`)),
    ],
  };
  await writeFile(path.join(outputDir, "release-soak-round10.json"), `${JSON.stringify(report, null, 2)}\n`);

  if (budgetFailures.length > 0) {
    throw new Error(`Release soak failed budgets: ${budgetFailures.join(" | ")}`);
  }
  console.log(
    `Release soak PASS | menu ${firstMenuReadyMs}ms | combat ${firstCombatReadyMs}ms | runs ${runs.length} | step p95 ${report.deterministicStepP95Ms}ms`,
  );
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function waitForTestApi(page) {
  await page.waitForFunction(
    () => typeof window.render_game_to_text === "function" && typeof window.__inkWuxiaTest === "object",
    null,
    { timeout: 30_000 },
  );
}

async function waitForLoadingOverlayHidden(page) {
  await page.waitForFunction(
    () => {
      const overlay = window.document.getElementById("ink-wuxia-loading");
      if (!overlay) return true;
      const opacity = Number.parseFloat(window.getComputedStyle(overlay).opacity || "1");
      return overlay.classList.contains("ink-wuxia-loading--hidden") && opacity <= 0.01;
    },
    null,
    { timeout: 30_000 },
  );
}

async function warmClient(context, baseUrl) {
  const page = await context.newPage();
  try {
    await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await waitForState(
      page,
      (state) => state.mode === "main_menu" || state.mode === "character_select",
      "warm main menu",
      60_000,
    );
  } finally {
    await page.close();
  }
}

async function waitForState(page, predicate, label, timeoutMs = 30_000) {
  const start = Date.now();
  let state = await readState(page);
  while (!predicate(state)) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`timed out waiting for ${label}; last state ${JSON.stringify(compactState(state))}`);
    }
    await page.waitForTimeout(140);
    state = await readState(page);
  }
  return state;
}

async function readState(page) {
  let lastError = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      return await page.evaluate(() => JSON.parse(window.render_game_to_text?.() ?? "{}"));
    } catch (error) {
      lastError = error;
      await page.waitForTimeout(120);
    }
  }
  throw lastError;
}

async function advance(page, ms) {
  await page.evaluate(async (durationMs) => window.advanceTime?.(durationMs), ms);
  await page.waitForTimeout(50);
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

async function startLocalServer(requestedPort) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5294);
  const viteBin = path.join(rootDir, "node_modules", "vite", "bin", "vite.js");
  if (!existsSync(viteBin)) throw new Error("Vite is not installed; run npm install first.");

  serverProcess = spawn(process.execPath, [viteBin, "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    cwd: rootDir,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const logs = [];
  serverProcess.stdout.on("data", (chunk) => logs.push(String(chunk)));
  serverProcess.stderr.on("data", (chunk) => logs.push(String(chunk)));
  const url = `http://127.0.0.1:${port}/`;
  await waitForHttp(url, 20_000, () => logs.join(""));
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
  throw new Error(`Vite server did not become ready at ${url}\n${getLogs()}`);
}

function canFetch(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode && response.statusCode < 500);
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
      "C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json";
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

function assertNoRawDebugNoise(text, label) {
  const rawMarkers = ["TypeError", "ReferenceError", "Error:", "node_modules", ".ts:", "stack", "__inkWuxiaTest"];
  for (const marker of rawMarkers) {
    assert(!text.includes(marker), `${label} exposed raw debug marker ${marker}`);
  }
}

function compactState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    debugMode: state.debugMode,
    message: state.message,
    routeChoices: state.routeChoices?.choices?.map((choice) => choice.nodeId) ?? [],
  };
}

function percentile(values, ratio) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * ratio) - 1));
  return sorted[index];
}

function parseArgs(items) {
  const result = {};
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item === "--headed") {
      result.headed = true;
    } else if (item === "--keep-server") {
      result.keepServer = true;
    } else if (item === "--url") {
      result.url = items[++i];
    } else if (item === "--port") {
      result.port = items[++i];
    } else if (item === "--iterations") {
      result.iterations = items[++i];
    } else if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++i];
    } else if (item === "--skip-warmup") {
      result.skipWarmup = true;
    }
  }
  return result;
}

function toRelative(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function toMb(bytes) {
  return Number((bytes / 1024 / 1024).toFixed(2));
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
