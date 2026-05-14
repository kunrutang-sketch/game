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
const defaultOutputDir = path.join(rootDir, "output", "map-density-round5");
const routeSeed = 5;
const poiTypeLabels = [
  "Shrine bargain",
  "Wounded scout",
  "Trapped caravan",
  "Cursed cache",
  "Duel marker",
  "Ambush camp",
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

  const summary = await runMapDensitySmoke(page, baseUrl, consoleErrors);
  const reportPath = path.join(outputDir, "smoke-map-density-round5.json");
  await writeFile(reportPath, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify({ ...summary, report: path.relative(rootDir, reportPath) }, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runMapDensitySmoke(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl, "default"), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene");

  await page.evaluate((seed) => window.__inkWuxiaTest.restartRunWithSeed(seed, 1, true), routeSeed);
  let state = await waitForState(
    page,
    (snapshot) => snapshot.routeChoices?.active === true && snapshot.routeChoices.choices.length > 0,
    "Round 5 route choices",
    12000,
  );

  const routeTexts = state.routeChoices.choices.map((choice) =>
    [choice.badgeLabel, choice.summaryLabel, choice.detailLabel].join(" "),
  );
  const routePreview = state.routeChoices.choices.map((choice) => ({
    label: choice.label,
    summaryLabel: choice.summaryLabel,
    detailLabel: choice.detailLabel,
  }));
  assert(
    routeTexts.some((text) => poiTypeLabels.some((label) => text.includes(label)) || text.includes("代价:")),
    `route preview should expose POI type/cost labels: ${JSON.stringify(routeTexts)}`,
  );
  assertMapDensity(state.mapDensity, "route choice");
  assert(
    state.mapPings?.pings?.some((ping) => ping.kind === "route" && /代价:|限时|压力|路线目标/.test(ping.status)),
    `route map pings should expose route opportunity pressure: ${JSON.stringify(state.mapPings?.pings)}`,
  );

  const routeChoiceScreenshot = path.join(outputDir, "smoke-map-density-route-choice.png");
  await page.screenshot({ path: routeChoiceScreenshot, fullPage: false });
  const routeChoiceVisual = await inspectScreenshot(routeChoiceScreenshot);

  const selectedRoute = nearestChoice(state.routeChoices.choices);
  await page.evaluate((target) => window.__inkWuxiaTest.teleportPlayer(target.x, target.y), selectedRoute);
  state = await waitForState(
    page,
    (snapshot) => snapshot.routeOpportunities?.active === true && snapshot.routeOpportunities.points.length >= 3,
    "Round 5 route opportunity points",
    12000,
  );

  const opportunityKinds = new Set(state.routeOpportunities.points.map((point) => point.kind));
  assert(opportunityKinds.has("poiService"), `missing POI opportunity: ${JSON.stringify(state.routeOpportunities)}`);
  assert(
    opportunityKinds.has("routeObjective"),
    `missing route objective opportunity: ${JSON.stringify(state.routeOpportunities)}`,
  );
  assert(
    opportunityKinds.has("routePressure"),
    `missing pressure detour opportunity: ${JSON.stringify(state.routeOpportunities)}`,
  );
  assert(
    state.routeOpportunities.points.every(
      (point) => point.typeLabel && point.costLabel && typeof point.ambushCount === "number",
    ),
    `opportunity points should expose type/cost/ambush: ${JSON.stringify(state.routeOpportunities.points)}`,
  );
  assertMapDensity(state.mapDensity, "route opportunities");
  assert(
    state.mapPings?.pings?.some((ping) => ping.kind === "opportunity" && /代价:|伏击|精英/.test(ping.status)),
    `opportunity map pings should expose type/cost status: ${JSON.stringify(state.mapPings?.pings)}`,
  );

  const opportunityScreenshot = path.join(outputDir, "smoke-map-density-opportunities.png");
  await page.screenshot({ path: opportunityScreenshot, fullPage: false });
  const opportunityVisual = await inspectScreenshot(opportunityScreenshot);

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    seed: routeSeed,
    routePreview,
    opportunities: state.routeOpportunities.points.map((point) => ({
      kind: point.kind,
      typeLabel: point.typeLabel,
      label: point.label,
      costLabel: point.costLabel,
      expiresInMs: point.expiresInMs,
      ambushCount: point.ambushCount,
    })),
    mapDensity: state.mapDensity,
    safeZone: state.safeZone,
    screenshots: [
      {
        path: path.relative(rootDir, routeChoiceScreenshot).split(path.sep).join("/"),
        visual: routeChoiceVisual,
      },
      {
        path: path.relative(rootDir, opportunityScreenshot).split(path.sep).join("/"),
        visual: opportunityVisual,
      },
    ],
  };
}

function assertMapDensity(mapDensity, label) {
  assert(mapDensity, `${label} should expose mapDensity telemetry`);
  assert(mapDensity.activeSignalCount >= 3, `${label} should have >=3 active signals: ${JSON.stringify(mapDensity)}`);
  assert(mapDensity.decisionSignalCount >= 2, `${label} should have decisions: ${JSON.stringify(mapDensity)}`);
  assert(mapDensity.targetCadencePassed === true, `${label} should pass cadence: ${JSON.stringify(mapDensity)}`);
  assert(
    mapDensity.emptyStretchRisk !== "high",
    `${label} should avoid high empty stretch risk: ${JSON.stringify(mapDensity)}`,
  );
  if (mapDensity.nextTimedSignalMs !== null) {
    assert(mapDensity.nextTimedSignalMs <= 60_000, `${label} next timed signal should be <=60s`);
  }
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
      throw new Error(`timed out waiting for ${label}; last state ${JSON.stringify(compactWaitState(state))}`);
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

function nearestChoice(choices) {
  return choices.reduce((best, choice) => (!best || choice.distance < best.distance ? choice : best), null);
}

function compactWaitState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    message: state.message,
    routeChoices: {
      active: state.routeChoices?.active,
      count: state.routeChoices?.choices?.length ?? 0,
    },
    routeOpportunities: {
      active: state.routeOpportunities?.active,
      count: state.routeOpportunities?.points?.length ?? 0,
    },
    mapDensity: state.mapDensity,
    player: state.player,
  };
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
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5255);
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
      "C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json";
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

function withPlayerParam(baseUrl, playerId) {
  const url = new URL(baseUrl);
  url.searchParams.set("player", playerId);
  return url.toString();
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

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
