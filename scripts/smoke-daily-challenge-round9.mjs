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
const defaultOutputDir = path.join(rootDir, "output", "daily-challenge-round9");
const fixedChallengeDate = "2026-05-10";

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

  const summary = await runDailyChallengeSmoke(page, baseUrl, consoleErrors);
  const reportPath = path.join(outputDir, "smoke-daily-challenge-round9.json");
  await writeFile(reportPath, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify({ ...summary, report: path.relative(rootDir, reportPath) }, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runDailyChallengeSmoke(page, baseUrl, consoleErrors) {
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
  const menu = await waitForState(
    page,
    (state) => state.mode === "main_menu" && state.entries?.some((entry) => entry.id === "dailyChallenge"),
    "main menu daily challenge entry",
    30000,
  );
  assert(menu.progression?.dailyChallenge?.active === true, "main menu should expose today's challenge state");
  assert(menu.progression.dailyChallenge.routeSeed !== null, "daily challenge should expose route seed");
  const menuScreenshot = path.join(outputDir, "daily-challenge-main-menu.png");
  await page.screenshot({ path: menuScreenshot, fullPage: false });
  const menuVisual = await inspectScreenshot(menuScreenshot);

  const url = new URL(baseUrl);
  url.searchParams.set("player", "default");
  url.searchParams.set("challenge", "daily");
  url.searchParams.set("challengeDate", fixedChallengeDate);
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  const challengeBoot = await waitForState(
    page,
    (snapshot) => snapshot.dailyChallenge?.active === true && Number.isInteger(snapshot.dailyChallenge.routeSeed),
    "daily challenge boot state",
    60000,
  );
  await page.evaluate((seed) => window.__inkWuxiaTest.restartRunWithSeed(seed, 1, true), challengeBoot.dailyChallenge.routeSeed);
  const state = await waitForState(
    page,
    (snapshot) =>
      snapshot.mode === "combat" &&
      snapshot.dailyChallenge?.active === true &&
      snapshot.routeChoices?.active === true &&
      (snapshot.routeChoices.choices?.length ?? 0) >= 3,
    "daily challenge route choice",
    60000,
  );

  assert(state.dailyChallenge.kind === "daily", "challenge kind should be daily");
  assert(state.dailyChallenge.dateKey === fixedChallengeDate, "challenge date key should be fixed for smoke");
  assert(Number.isInteger(state.dailyChallenge.routeSeed), "challenge routeSeed should be an integer");
  assert(state.dailyChallenge.modifierLabel.length > 0, "challenge should expose modifier label");
  assert(state.dailyChallenge.rewardPreviewLabel.length > 0, "challenge should expose reward preview");
  assert(state.nightlord.id === state.dailyChallenge.nightlordId, "challenge should fix the target Nightlord");
  assert(
    state.routeChoices.instruction.includes(state.dailyChallenge.modifierLabel),
    "route instruction should name the daily modifier",
  );
  assert(
    state.routeChoices.choices[0].label === state.dailyChallenge.routeFocusLabels[0],
    `first route should be the challenge focus: ${JSON.stringify(state.routeChoices.choices)}`,
  );
  assert(
    state.safeZone.remainingMs < 170000,
    `safe zone should have shortened challenge timing, got ${state.safeZone.remainingMs}`,
  );

  await step(page, 360);
  const routeScreenshot = path.join(outputDir, "daily-challenge-route-choice.png");
  await page.screenshot({ path: routeScreenshot, fullPage: false });
  const routeVisual = await inspectScreenshot(routeScreenshot);
  await writeState(outputDir, "daily-challenge-state.json", state);

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    fixedChallengeDate,
    challenge: {
      id: state.dailyChallenge.id,
      label: state.dailyChallenge.label,
      routeSeed: state.dailyChallenge.routeSeed,
      modifierLabel: state.dailyChallenge.modifierLabel,
      rewardPreviewLabel: state.dailyChallenge.rewardPreviewLabel,
      routeFocusLabels: state.dailyChallenge.routeFocusLabels,
      nightlordId: state.dailyChallenge.nightlordId,
    },
    routeChoices: state.routeChoices.choices.map((choice) => ({
      nodeId: choice.nodeId,
      label: choice.label,
      rewardLabel: choice.rewardLabel,
      riskLabel: choice.riskLabel,
    })),
    screenshots: [
      {
        path: path.relative(rootDir, menuScreenshot).split(path.sep).join("/"),
        visual: menuVisual,
      },
      {
        path: path.relative(rootDir, routeScreenshot).split(path.sep).join("/"),
        visual: routeVisual,
      },
    ],
  };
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
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5284);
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
    challenge: state.dailyChallenge,
    routeChoices: state.routeChoices?.choices?.map((choice) => choice.nodeId) ?? [],
    safeZone: state.safeZone,
    message: state.message,
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
