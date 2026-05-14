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
const defaultOutputDir = path.join(rootDir, "output", "treasure-playstyles-round9");

const playstyleLoadout = [
  "smugglerSmokeLedger",
  "ferryLanternPass",
  "sealedMeridianSlip",
  "oathGraveBell",
  "oreForgeClamp",
  "hundredTradesLedger",
];

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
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

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  const summary = await runTreasurePlaystyleSmoke(page, baseUrl, consoleErrors);
  const reportPath = path.join(outputDir, "smoke-treasure-playstyles-round9.json");
  await writeFile(reportPath, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify({ ...summary, report: path.relative(rootDir, reportPath) }, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runTreasurePlaystyleSmoke(page, baseUrl, consoleErrors) {
  const url = new URL(baseUrl);
  url.searchParams.set("player", "default");
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene", 60000);
  await restartRun(page, 9109, 1);

  const addResults = [];
  for (const treasureId of playstyleLoadout) {
    const result = await page.evaluate((id) => window.__inkWuxiaTest.addRunTreasure(id), treasureId);
    assert(String(result).includes("run treasure added"), `failed to add ${treasureId}: ${result}`);
    addResults.push(String(result));
    const afterAddState = await readState(page);
    const afterAddIds = afterAddState.runTreasureSlots?.map((slot) => slot.id) ?? [];
    assert(afterAddIds.includes(treasureId), `added ${treasureId} but HUD state stayed ${JSON.stringify(afterAddIds)}`);
  }

  await step(page, 500);
  const state = await waitForState(
    page,
    (snapshot) => snapshot.runTreasureSlots?.length === playstyleLoadout.length,
    "playstyle treasure loadout",
    15000,
  );

  const slotIds = state.runTreasureSlots.map((slot) => slot.id);
  assert(
    playstyleLoadout.every((treasureId) => slotIds.includes(treasureId)),
    `missing playstyle treasures: ${JSON.stringify(state.runTreasureSlots)}`,
  );
  assert(
    state.runTreasureSlots.every((slot) => slot.playstyleLabel && slot.routeAffinityLabels?.length > 0),
    `slots should expose playstyle and affinity labels: ${JSON.stringify(state.runTreasureSlots)}`,
  );
  const synergyText = [...(state.runTreasureSynergies ?? []), ...(state.runTreasureSynergyDetails ?? [])].join(" | ");
  for (const expected of ["Smoke Ferry", "Oath Breath", "Iron Pact"]) {
    assert(synergyText.includes(expected), `missing synergy ${expected}: ${synergyText}`);
  }

  await writeState(outputDir, "smoke-treasure-playstyles-state.json", state);
  const panelResult = await page.evaluate(() => window.__inkWuxiaTest.showTreasurePanel());
  assert(String(panelResult).includes("treasure compendium shown"), `failed to show treasure panel: ${panelResult}`);
  await step(page, 180);
  const screenshot = path.join(outputDir, "smoke-treasure-playstyles-panel.png");
  await page.screenshot({ path: screenshot, fullPage: false });
  const visual = await inspectScreenshot(screenshot);

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    playstyleLoadout,
    addResults,
    slotIds,
    synergyLabels: state.runTreasureSynergies,
    playstyleLabels: state.runTreasureSlots.map((slot) => slot.playstyleLabel),
    screenshots: [
      {
        path: path.relative(rootDir, screenshot).split(path.sep).join("/"),
        visual,
      },
    ],
  };
}

async function restartRun(page, seed, levelNumber) {
  await page.evaluate(({ runSeed, level }) => window.__inkWuxiaTest.restartRunWithSeed(runSeed, 1, true, level), {
    runSeed: seed,
    level: levelNumber,
  });
  await waitForTestApi(page);
  await waitForState(
    page,
    (snapshot) => snapshot.level === levelNumber && snapshot.wave === 1 && snapshot.routeChoices?.active === true,
    `restart seed ${seed}`,
    30000,
  );
}

async function waitForTestApi(page) {
  await page.waitForFunction(
    () => typeof window.render_game_to_text === "function" && typeof window.__inkWuxiaTest === "object",
    null,
    { timeout: 15000 },
  );
}

async function waitForState(page, predicate, label, timeoutMs = 15000) {
  const start = Date.now();
  let state = await readState(page);
  while (!predicate(state)) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`timed out waiting for ${label}; last state ${JSON.stringify(compactState(state))}`);
    }
    await wait(120);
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
      await wait(120);
    }
  }
  throw lastError;
}

async function step(page, ms) {
  await page.evaluate(async (durationMs) => {
    if (typeof window.advanceTime === "function") {
      await window.advanceTime(durationMs);
    }
  }, ms);
  await page.waitForTimeout(Math.min(260, Math.max(80, Math.round(ms / 2))));
}

async function writeState(dir, filename, state) {
  await writeFile(path.join(dir, filename), `${JSON.stringify(state, null, 2)}\n`);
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
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5283);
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
  await waitForHttp(url, 20000, () => logs.join(""));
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
    throw new Error(
      "Playwright is not installed. Install it locally or set PLAYWRIGHT_PACKAGE_JSON to a playwright/package.json path.",
    );
  }
}

function findChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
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

function compactState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    level: state.level,
    wave: state.wave,
    runTreasureSlots: state.runTreasureSlots?.map((slot) => slot.id) ?? [],
    runTreasureSynergies: state.runTreasureSynergies ?? [],
    message: state.message,
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
