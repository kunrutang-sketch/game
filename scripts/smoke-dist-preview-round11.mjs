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
const distDir = path.join(rootDir, "dist");
const defaultOutputDir = path.join(rootDir, "output", "dist-preview-round30");
const reportFileName = "dist-preview-round30.json";
const viewport = { width: 1280, height: 720 };
// Keep this empty so the release smoke starts from the same public menu a tester sees.
const publicDemoQuery = {};
const publicDemoClicks = {
  newExpedition: { x: 270, y: 315, label: "new expedition menu entry" },
  confirmRole: { x: 640, y: 670, label: "confirm selected role" },
  confirmLoadout: { x: 640, y: 670, label: "confirm starting loadout" },
  lockRelic: { x: 640, y: 696, label: "confirm starting relic and enter combat" },
};

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);

let serverProcess = null;
let browser = null;

try {
  if (!existsSync(distDir)) throw new Error("dist/ does not exist; run npm.cmd run build before smoke:dist-preview.");
  await mkdir(outputDir, { recursive: true });

  const baseUrl = args.url ?? (await startPreviewServer(args.port));
  const { chromium } = await loadPlaywright();
  browser = await chromium.launch({
    headless: !args.headed,
    executablePath: findChromePath() ?? undefined,
  });

  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  collectBrowserErrors(page, consoleErrors);

  const publicFlowUrl = new URL(baseUrl);
  for (const [key, value] of Object.entries(publicDemoQuery)) {
    publicFlowUrl.searchParams.set(key, value);
  }

  const menuStart = Date.now();
  await page.goto(publicFlowUrl.toString(), { waitUntil: "domcontentloaded", timeout: 60_000 });
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(600);
  const menuReadyMs = Date.now() - menuStart;
  const devPanelCount = await page.locator("#ink-wuxia-dev-panel").count();
  const renderGameToTextAvailable = await page.evaluate(() => typeof window.render_game_to_text === "function");
  assert(devPanelCount === 0, "dist preview must not render the dev panel in normal mode");
  assert(renderGameToTextAvailable === false, "dist preview should not expose dev render_game_to_text hooks");
  const menuBodyText = await page.locator("body").innerText();
  assertNoRawDebugNoise(menuBodyText, "dist preview menu body");

  const menuScreenshot = path.join(outputDir, "dist-preview-main-menu.png");
  await page.screenshot({ path: menuScreenshot, fullPage: false });
  const menuVisual = await inspectScreenshot(menuScreenshot);

  const characterSelectStart = Date.now();
  const newExpeditionClick = await clickCanvasPoint(page, publicDemoClicks.newExpedition);
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(700);
  const characterSelectReadyMs = Date.now() - characterSelectStart;
  const characterSelectBodyText = await page.locator("body").innerText();
  assertNoRawDebugNoise(characterSelectBodyText, "dist preview character select body");

  const characterSelectScreenshot = path.join(outputDir, "dist-preview-character-select.png");
  await page.screenshot({ path: characterSelectScreenshot, fullPage: false });
  const characterSelectVisual = await inspectScreenshot(characterSelectScreenshot);

  const loadoutSelectStart = Date.now();
  const confirmRoleClick = await clickCanvasPoint(page, publicDemoClicks.confirmRole);
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(900);
  const loadoutSelectReadyMs = Date.now() - loadoutSelectStart;
  const loadoutSelectBodyText = await page.locator("body").innerText();
  assertNoRawDebugNoise(loadoutSelectBodyText, "dist preview loadout select body");

  const loadoutSelectScreenshot = path.join(outputDir, "dist-preview-loadout-select.png");
  await page.screenshot({ path: loadoutSelectScreenshot, fullPage: false });
  const loadoutSelectVisual = await inspectScreenshot(loadoutSelectScreenshot);

  const runStagingStart = Date.now();
  const confirmLoadoutClick = await clickCanvasPoint(page, publicDemoClicks.confirmLoadout);
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(1500);
  const runStagingReadyMs = Date.now() - runStagingStart;
  const runStagingBodyText = await page.locator("body").innerText();
  assertNoRawDebugNoise(runStagingBodyText, "dist preview run staging body");

  const runStagingScreenshot = path.join(outputDir, "dist-preview-run-staging.png");
  await page.screenshot({ path: runStagingScreenshot, fullPage: false });
  const runStagingVisual = await inspectScreenshot(runStagingScreenshot);

  const combatStart = Date.now();
  const lockRelicClick = await clickCanvasPoint(page, publicDemoClicks.lockRelic);
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(1000);
  await page.keyboard.down("w");
  await page.waitForTimeout(360);
  await page.keyboard.up("w");
  await page.keyboard.press("Space");
  await page.waitForTimeout(500);
  const combatReadyMs = Date.now() - combatStart;
  const combatBodyText = await page.locator("body").innerText();
  assertNoRawDebugNoise(combatBodyText, "dist preview combat body");

  const combatScreenshot = path.join(outputDir, "dist-preview-combat.png");
  await page.screenshot({ path: combatScreenshot, fullPage: false });
  const combatVisual = await inspectScreenshot(combatScreenshot);
  const screenshotDelta = await compareScreenshots(menuScreenshot, combatScreenshot);
  const characterSelectToCombatDelta = await compareScreenshots(characterSelectScreenshot, combatScreenshot);
  const loadoutSelectToCombatDelta = await compareScreenshots(loadoutSelectScreenshot, combatScreenshot);
  const runStagingToCombatDelta = await compareScreenshots(runStagingScreenshot, combatScreenshot);
  assert(
    screenshotDelta.meanAbsoluteDelta > 0.025,
    `menu and combat screenshots are too similar: ${screenshotDelta.meanAbsoluteDelta}`,
  );
  assert(
    runStagingToCombatDelta.meanAbsoluteDelta > 0.08,
    `run staging and combat screenshots are too similar: ${runStagingToCombatDelta.meanAbsoluteDelta}`,
  );

  const performanceState = await page.evaluate(() => {
    const resources = performance.getEntriesByType("resource");
    const resourceBytes = resources.reduce((sum, entry) => {
      const timing = entry;
      return sum + (Number(timing.transferSize) || Number(timing.encodedBodySize) || 0);
    }, 0);
    return {
      resourceCount: resources.length,
      resourceTransferMb: Number((resourceBytes / 1024 / 1024).toFixed(2)),
    };
  });

  const actionableErrors = consoleErrors.filter((line) => !line.includes("favicon"));
  const report = {
    status: actionableErrors.length === 0 ? "pass" : "fail",
    baseUrl,
    publicFlowUrl: publicFlowUrl.toString(),
    timings: {
      menuReadyMs,
      characterSelectReadyMs,
      loadoutSelectReadyMs,
      runStagingReadyMs,
      combatReadyMs,
    },
    flow: {
      query: publicDemoQuery,
      clicks: [newExpeditionClick, confirmRoleClick, confirmLoadoutClick, lockRelicClick],
    },
    productionHooks: {
      renderGameToTextAvailable,
      devPanelCount,
    },
    visuals: {
      menu: menuVisual,
      characterSelect: characterSelectVisual,
      loadoutSelect: loadoutSelectVisual,
      runStaging: runStagingVisual,
      combat: combatVisual,
      screenshotDelta,
      characterSelectToCombatDelta,
      loadoutSelectToCombatDelta,
      runStagingToCombatDelta,
    },
    performance: performanceState,
    bodyText: {
      menuSnippet: compactText(menuBodyText),
      characterSelectSnippet: compactText(characterSelectBodyText),
      loadoutSelectSnippet: compactText(loadoutSelectBodyText),
      runStagingSnippet: compactText(runStagingBodyText),
      combatSnippet: compactText(combatBodyText),
    },
    consoleErrors: actionableErrors,
    screenshots: [
      toRelative(menuScreenshot),
      toRelative(characterSelectScreenshot),
      toRelative(loadoutSelectScreenshot),
      toRelative(runStagingScreenshot),
      toRelative(combatScreenshot),
    ],
  };
  await writeFile(path.join(outputDir, reportFileName), `${JSON.stringify(report, null, 2)}\n`);

  if (actionableErrors.length > 0) {
    throw new Error(`Dist preview smoke failed with console/page errors: ${actionableErrors.join(" | ")}`);
  }
  console.log(
    `Dist preview smoke PASS | menu ${menuReadyMs}ms | combat ${combatReadyMs}ms | delta ${screenshotDelta.meanAbsoluteDelta}`,
  );
} finally {
  if (browser) await browser.close();
  if (serverProcess && !args.keepServer) stopServer(serverProcess);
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

async function compareScreenshots(aPath, bPath) {
  const [a, b] = await Promise.all([
    sharp(aPath).resize(320, 180, { fit: "fill" }).removeAlpha().raw().toBuffer(),
    sharp(bPath).resize(320, 180, { fit: "fill" }).removeAlpha().raw().toBuffer(),
  ]);
  const length = Math.min(a.length, b.length);
  let delta = 0;
  for (let index = 0; index < length; index++) {
    delta += Math.abs(a[index] - b[index]);
  }
  return {
    meanAbsoluteDelta: Number((delta / length / 255).toFixed(4)),
  };
}

async function startPreviewServer(requestedPort) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5304);
  const viteBin = path.join(rootDir, "node_modules", "vite", "bin", "vite.js");
  if (!existsSync(viteBin)) throw new Error("Vite is not installed; run npm install first.");

  serverProcess = spawn(
    process.execPath,
    [viteBin, "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    {
      cwd: rootDir,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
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
  throw new Error(`Vite preview did not become ready at ${url}\n${getLogs()}`);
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
    const fallbackPackageJson = [
      process.env.PLAYWRIGHT_PACKAGE_JSON,
      "C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.59.1/node_modules/playwright/package.json",
      "C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json",
    ].find((candidate) => candidate && existsSync(candidate));
    if (fallbackPackageJson) {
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

function compactText(text) {
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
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
