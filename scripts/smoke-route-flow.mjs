/* global window */

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultOutputDir = path.join(rootDir, "output");
const routeFlowSeed = 5;
const routeTravelMin = 1640;
const routeTravelMax = 2460;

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

  const summary = await runRouteFlowSmoke(page, baseUrl, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runRouteFlowSmoke(page, baseUrl, consoleErrors) {
  const maxScenarioAttempts = 5;

  for (let attempt = 1; attempt <= maxScenarioAttempts; attempt++) {
    consoleErrors.length = 0;
    try {
      return await runRouteFlowScenario(page, baseUrl, consoleErrors);
    } catch (error) {
      const state = await readState(page).catch(() => null);
      if (
        attempt === maxScenarioAttempts ||
        (!isRecoverableScenarioFailure(state) && !isRecoverableScenarioError(error))
      ) {
        throw error;
      }
      await wait(1000);
    }
  }

  throw new Error("route flow smoke did not produce a result");
}

async function runRouteFlowScenario(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(
    () => typeof window.render_game_to_text === "function" && typeof window.__inkWuxiaTest === "object",
    null,
    { timeout: 15000 },
  );
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "initial game scene");
  await wait(500);
  await restartWithAutoLoadout(page, 1);

  let state = await waitForState(
    page,
    (snapshot) => snapshot.routeChoices?.active === true && snapshot.routeChoices.choices.length > 0,
    "route beacons",
  );
  const initialRoute = nearestChoice(state.routeChoices.choices);
  assert(initialRoute.reachable !== false, `nearest route should be reachable: ${JSON.stringify(initialRoute)}`);
  assert(
    initialRoute.distance >= routeTravelMin && initialRoute.distance <= routeTravelMax,
    `first route travel distance should stay in ${routeTravelMin}-${routeTravelMax}m, got ${Math.round(
      initialRoute.distance,
    )}m`,
  );

  await moveToChoice(page, "route", "route beacon");

  await clickThroughPostCombatChoices(page);

  await waitForState(
    page,
    (snapshot) => snapshot.rewardChoices?.active === true && snapshot.rewardChoices.choices.length > 0,
    "insight beacons",
    12000,
  );
  await wait(700);
  const insightState = await readState(page);
  const insightNearest = nearestChoice(insightState.rewardChoices.choices);
  assert(insightNearest.reachable !== false, `nearest insight should be reachable: ${JSON.stringify(insightNearest)}`);
  const insightScreenshot = path.join(outputDir, "smoke-route-flow-insight.png");
  await page.screenshot({ path: insightScreenshot, fullPage: false });

  await restartWithAutoLoadout(page, 999);
  await wait(900);
  await waitForState(
    page,
    (snapshot) => snapshot.nightlordObjective?.active === true,
    "nightlord seal objective",
    12000,
  );
  await wait(700);
  const nightlordState = await readState(page);
  assert(nightlordState.nightlordObjective.reachable !== false, "nightlord seal should be reachable");
  const rewriteSummary = String(nightlordState.nightlordObjective.rewriteSummaryLabel ?? "");
  const rewriteHighlights = nightlordState.nightlordObjective.rewriteHighlightLabels ?? [];
  const rewriteLabels = nightlordState.nightlordObjective.rewriteLabels ?? [];
  assert(
    rewriteSummary.length > 0,
    `nightlord seal should expose rewrite summary: ${JSON.stringify(nightlordState.nightlordObjective)}`,
  );
  assert(
    rewriteHighlights.length > 0,
    `nightlord seal should expose compact rewrite highlights: ${JSON.stringify(nightlordState.nightlordObjective)}`,
  );
  assert(
    rewriteLabels.length > 0 || rewriteSummary === "夜封未改写",
    `nightlord seal should either list route rewrites or explain no rewrite: ${JSON.stringify(nightlordState.nightlordObjective)}`,
  );
  const nightlordScreenshot = path.join(outputDir, "smoke-route-flow-nightlord.png");
  await page.screenshot({ path: nightlordScreenshot, fullPage: false });

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    route: {
      label: initialRoute.label,
      distance: Math.round(initialRoute.distance),
      direction: initialRoute.direction,
      reachable: initialRoute.reachable !== false,
    },
    insight: {
      label: insightNearest.label,
      distance: Math.round(insightNearest.distance),
      direction: insightNearest.direction,
      reachable: insightNearest.reachable !== false,
      message: insightState.message,
    },
    nightlord: {
      label: nightlordState.nightlordObjective.label,
      distance: Math.round(nightlordState.nightlordObjective.distance),
      direction: nightlordState.nightlordObjective.direction,
      reachable: nightlordState.nightlordObjective.reachable !== false,
      message: nightlordState.message,
      rewriteSummary,
      rewriteHighlights,
      rewriteLabels,
    },
    screenshots: [path.relative(rootDir, insightScreenshot), path.relative(rootDir, nightlordScreenshot)],
  };
}

async function clickThroughPostCombatChoices(page) {
  const timeoutMs = 30000;
  const start = Date.now();
  let state = await readState(page);

  while (Date.now() - start <= timeoutMs) {
    if (state.mode === "booting") {
      throw new Error(
        `game reset while waiting for post-combat reward state; last state ${JSON.stringify(compactWaitState(state))}`,
      );
    }
    if (state.mode === "game_over") {
      throw new Error(
        `run ended before post-combat reward state; last state ${JSON.stringify(compactWaitState(state))}`,
      );
    }
    if (state.rewardChoices?.active) return state;

    if (state.routeChoices?.active === false && state.enemies?.length > 0) {
      await page.evaluate(() => window.__inkWuxiaTest.clearEnemies());
      await wait(750);
    } else if (state.mode === "resting" && !state.routeChoices?.active && state.enemies?.length === 0) {
      await wait(300);
      await clickPrimaryRestChoice(page);
    } else {
      await wait(120);
    }

    state = await readState(page);
  }

  throw new Error(
    `timed out waiting for post-combat reward state; last state ${JSON.stringify(compactWaitState(state))}`,
  );
}

async function restartWithAutoLoadout(page, waveNumber) {
  await page.evaluate(({ seed, wave }) => window.__inkWuxiaTest.restartRunWithSeed(seed, wave, true), {
    seed: routeFlowSeed,
    wave: waveNumber,
  });
}

async function clickPrimaryRestChoice(page) {
  const viewport = page.viewportSize() ?? { width: 1280, height: 720 };
  await clickHold(page, viewport.width / 2, viewport.height / 2 + 28);
}

async function moveToChoice(page, choiceKind, label) {
  const stateKey = choiceKind === "route" ? "routeChoices" : "rewardChoices";
  let state = await readState(page);
  const paths = [];
  for (const choice of state[stateKey].choices) {
    const foundPath = await findPathToChoice(page, state, choice);
    if (foundPath) paths.push({ choice, path: foundPath });
  }
  const selected = paths.sort((a, b) => a.path.length - b.path.length)[0];
  assert(selected, `no path to ${label}`);

  for (const waypoint of selected.path.slice(1)) {
    for (let i = 0; i < 12; i++) {
      state = await readState(page);
      if (!state[stateKey]?.active) return await readState(page);
      if (distance(state.player, waypoint) < 70) break;
      await stepToward(page, waypoint);
    }
  }

  for (let i = 0; i < 30; i++) {
    state = await readState(page);
    if (!state[stateKey]?.active) return await readState(page);
    await stepToward(page, selected.choice);
  }

  state = await readState(page);
  assert(
    !state[stateKey]?.active,
    `could not consume ${label}; nearest ${JSON.stringify(nearestChoice(state[stateKey].choices))}`,
  );
  return state;
}

async function findPathToChoice(page, state, choice) {
  const step = 96;
  const pad = 900;
  const minX = Math.floor((Math.min(state.player.x, choice.x) - pad) / step) * step;
  const maxX = Math.ceil((Math.max(state.player.x, choice.x) + pad) / step) * step;
  const minY = Math.floor((Math.min(state.player.y, choice.y) - pad) / step) * step;
  const maxY = Math.ceil((Math.max(state.player.y, choice.y) + pad) / step) * step;
  const columns = Math.floor((maxX - minX) / step) + 1;
  const rows = Math.floor((maxY - minY) / step) + 1;
  const points = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      points.push({ x: minX + x * step, y: minY + y * step });
    }
  }
  const flags = await page.evaluate(
    (items) => items.map((point) => window.__inkWuxiaTest.isPointWalkable(point.x, point.y)),
    points,
  );
  const walkable = new Uint8Array(flags.map(Boolean));
  const index = (x, y) => y * columns + x;
  const grid = (i) => ({ gx: i % columns, gy: Math.floor(i / columns), x: points[i].x, y: points[i].y });

  let start = -1;
  let startDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length; i++) {
    if (!walkable[i]) continue;
    const value = distance(points[i], state.player);
    if (value < startDistance) {
      startDistance = value;
      start = i;
    }
  }

  const goals = [];
  for (let i = 0; i < points.length; i++) {
    if (walkable[i] && distance(points[i], choice) < 155) goals.push(i);
  }
  if (start < 0 || goals.length === 0) return null;

  const goalSet = new Set(goals);
  const costs = new Map([[start, 0]]);
  const from = new Map();
  const open = new Set([start]);
  const heuristic = (i) => distance(points[i], choice);
  let found = -1;

  for (let iter = 0; open.size && iter < 12000; iter++) {
    let current = -1;
    let best = Number.POSITIVE_INFINITY;
    for (const item of open) {
      const score = (costs.get(item) ?? Number.POSITIVE_INFINITY) + heuristic(item);
      if (score < best) {
        best = score;
        current = item;
      }
    }
    if (goalSet.has(current)) {
      found = current;
      break;
    }
    open.delete(current);
    const currentGrid = grid(current);
    for (const [dx, dy, cost] of [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.4],
      [-1, 1, 1.4],
      [1, -1, 1.4],
      [-1, -1, 1.4],
    ]) {
      const nextX = currentGrid.gx + dx;
      const nextY = currentGrid.gy + dy;
      if (nextX < 0 || nextY < 0 || nextX >= columns || nextY >= rows) continue;
      const next = index(nextX, nextY);
      if (!walkable[next]) continue;
      const nextCost = (costs.get(current) ?? Number.POSITIVE_INFINITY) + cost;
      if (nextCost >= (costs.get(next) ?? Number.POSITIVE_INFINITY)) continue;
      costs.set(next, nextCost);
      from.set(next, current);
      open.add(next);
    }
  }

  if (found < 0) return null;
  const path = [];
  let cursor = found;
  while (cursor !== undefined) {
    path.push({ x: points[cursor].x, y: points[cursor].y });
    cursor = from.get(cursor);
  }
  path.reverse();
  return path;
}

async function stepToward(page, target) {
  const state = await readState(page);
  const dx = target.x - state.player.x;
  const dy = target.y - state.player.y;
  const keys = [];
  if (dx > 18) keys.push("d");
  if (dx < -18) keys.push("a");
  if (dy > 18) keys.push("s");
  if (dy < -18) keys.push("w");
  if (keys.length === 0) return state;
  await releaseMoveKeys(page);
  for (const key of keys) await page.keyboard.down(key);
  await wait(220);
  await releaseMoveKeys(page);
  await wait(40);
  return await readState(page);
}

async function releaseMoveKeys(page) {
  for (const key of ["w", "a", "s", "d"]) await page.keyboard.up(key).catch(() => {});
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

function compactWaitState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    wave: state.wave,
    message: state.message,
    sectChosen: state.sect?.chosen,
    routeActive: state.routeChoices?.active,
    routeChoiceCount: state.routeChoices?.choices?.length ?? 0,
    rewardActive: state.rewardChoices?.active,
    rewardChoiceCount: state.rewardChoices?.choices?.length ?? 0,
    nightlordActive: state.nightlordObjective?.active,
    enemyCount: state.enemies?.length ?? 0,
    player: state.player,
  };
}

function isRecoverableScenarioFailure(state) {
  return (
    state?.mode === "booting" ||
    state?.mode === "game_over" ||
    (state?.mode === "resting" &&
      state?.sect?.chosen === false &&
      state?.routeChoices?.active === false &&
      (state?.routeChoices?.choices?.length ?? 0) === 0)
  );
}

function isRecoverableScenarioError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("game reset") ||
    message.includes("Execution context was destroyed") ||
    message.includes("Cannot find context")
  );
}

async function clickHold(page, x, y, holdMs = 80, afterMs = 420) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await wait(holdMs);
  await page.mouse.up();
  await wait(afterMs);
}

function nearestChoice(choices) {
  return [...choices].sort((a, b) => {
    const aReachable = a.reachable !== false;
    const bReachable = b.reachable !== false;
    return aReachable === bReachable ? a.distance - b.distance : aReachable ? -1 : 1;
  })[0];
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function startLocalServer(requestedPort) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5234);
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

function withPlayerParam(baseUrl) {
  const url = new URL(baseUrl);
  url.searchParams.set("player", "default");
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
    } else if (item === "--output-dir") {
      result.outputDir = items[++i];
    }
  }
  return result;
}
