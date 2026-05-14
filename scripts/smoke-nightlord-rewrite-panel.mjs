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
const defaultSeed = 5;
const routeCount = 3;

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
const headed = Boolean(args.headed);
const keepServer = Boolean(args.keepServer);
const smokeSeed = Number.isFinite(Number(args.seed)) ? Number(args.seed) : defaultSeed;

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

  const summary = await runNightlordRewritePanelSmoke(page, baseUrl, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runNightlordRewritePanelSmoke(page, baseUrl, consoleErrors) {
  await openPageWithTestApi(page, baseUrl);

  const maxScenarioAttempts = 3;
  for (let attempt = 1; attempt <= maxScenarioAttempts; attempt++) {
    try {
      return await runNightlordRewritePanelScenario(page, consoleErrors);
    } catch (error) {
      const state = await readState(page).catch(() => null);
      if (attempt === maxScenarioAttempts || !isRecoverableScenarioFailure(state)) throw error;
      await wait(600);
    }
  }

  throw new Error("nightlord rewrite panel smoke did not produce a result");
}

async function openPageWithTestApi(page, baseUrl) {
  const maxAttempts = 3;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
      await waitForTestApi(page);
      await waitForState(
        page,
        (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player),
        `initial game scene after page load attempt ${attempt}`,
        attempt === maxAttempts ? 30000 : 12000,
      );
      return;
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) break;
      await wait(600);
    }
  }

  throw lastError;
}

async function runNightlordRewritePanelScenario(page, consoleErrors) {
  const routeState = await restartRunWithSeedUntilRouteChoices(page, smokeSeed);
  const routes = [];
  const insights = [];

  for (let routeIndex = 0; routeIndex < routeCount; routeIndex++) {
    const state = await waitForState(
      page,
      (snapshot) => snapshot.routeChoices?.active === true && snapshot.routeChoices.choices.length > 0,
      `route beacons ${routeIndex + 1}`,
      20000,
    );
    const route = selectReachableChoice(state.routeChoices.choices);
    assert(route, `route ${routeIndex + 1} should have a reachable choice`);
    routes.push({
      label: route.label,
      wagerPromiseLabel: route.wagerPromiseLabel,
      distance: Math.round(route.distance),
      direction: route.direction,
    });

    await moveToChoice(page, "routeChoices", route, `route ${routeIndex + 1} beacon`);
    await clickThroughPostCombatChoices(page);

    const insightState = await waitForState(
      page,
      (snapshot) => snapshot.rewardChoices?.active === true && snapshot.rewardChoices.choices.length > 0,
      `insight beacons ${routeIndex + 1}`,
      20000,
    );
    const insight =
      routeIndex === routeCount - 1
        ? selectFinalPanelInsightChoice(insightState.rewardChoices.choices)
        : selectReachableChoice(insightState.rewardChoices.choices);
    assert(insight, `route ${routeIndex + 1} should expose a reachable insight`);
    insights.push({
      label: insight.label,
      rewardLabel: insight.rewardLabel,
      distance: Math.round(insight.distance),
      direction: insight.direction,
    });
    await moveToChoice(page, "rewardChoices", insight, `insight ${routeIndex + 1} beacon`);
  }

  const nightlordState = await waitForState(
    page,
    (snapshot) => snapshot.nightlordObjective?.active === true,
    "natural nightlord seal objective",
    30000,
  );
  const objective = nightlordState.nightlordObjective;
  assert(objective.reachable !== false, `natural nightlord seal should be reachable: ${JSON.stringify(objective)}`);
  assert(
    String(objective.rewriteSummaryLabel ?? "").includes("累计改写"),
    `natural nightlord seal should expose cumulative rewrite summary: ${JSON.stringify(objective)}`,
  );
  assert(
    (objective.rewriteLabels?.length ?? 0) >= routeCount,
    `natural nightlord seal should list ${routeCount} route rewrites: ${JSON.stringify(objective)}`,
  );
  assert(
    (objective.rewriteHighlightLabels?.length ?? 0) >= 2,
    `natural nightlord seal should expose compact highlight tags: ${JSON.stringify(objective)}`,
  );
  assert(
    objective.rewriteHighlightLabels.some((label) => label.startsWith("增援+")),
    `highlight tags should include add-spawn pressure: ${JSON.stringify(objective.rewriteHighlightLabels)}`,
  );
  assert(
    objective.rewriteLabels.every((label) => label.includes(":") && label.includes("（") && label.includes("）")),
    `rewrite labels should include route and concrete effect text: ${JSON.stringify(objective.rewriteLabels)}`,
  );

  await wait(700);
  const nightlordScreenshot = path.join(outputDir, "smoke-nightlord-rewrite-panel.png");
  await page.screenshot({ path: nightlordScreenshot, fullPage: false });

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    seed: smokeSeed,
    initialRouteChoices: routeState.routeChoices.choices.map((choice) => choice.label),
    routes,
    insights,
    nightlord: {
      label: objective.label,
      distance: Math.round(objective.distance),
      direction: objective.direction,
      rewriteSummary: objective.rewriteSummaryLabel,
      rewriteHighlights: objective.rewriteHighlightLabels,
      rewriteLabels: objective.rewriteLabels,
    },
    screenshots: [path.relative(rootDir, nightlordScreenshot)],
  };
}

async function waitForTestApi(page) {
  await page.waitForFunction(
    () => typeof window.render_game_to_text === "function" && typeof window.__inkWuxiaTest === "object",
    null,
    { timeout: 15000 },
  );
}

async function restartRunWithSeedUntilRouteChoices(page, seed) {
  const maxAttempts = 4;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await waitForTestApi(page);
    await page.evaluate((value) => window.__inkWuxiaTest.restartRunWithSeed(value, 1, true), seed);

    try {
      return await waitForState(
        page,
        (snapshot) => snapshot.routeChoices?.active === true && snapshot.routeChoices.choices.length > 0,
        `seeded route choices after restart attempt ${attempt}`,
        attempt === maxAttempts ? 20000 : 7000,
      );
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) break;
      await wait(500);
    }
  }

  const lastState = await readState(page).catch(() => null);
  throw new Error(
    `could not activate seeded route choices after ${maxAttempts} restart attempts; last error ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }; last state ${JSON.stringify(compactWaitState(lastState))}`,
  );
}

async function clickThroughPostCombatChoices(page) {
  const timeoutMs = 45000;
  const start = Date.now();
  let bootingSince = null;
  let state = await readState(page);

  while (!state.rewardChoices?.active) {
    if (state.mode === "booting") {
      bootingSince ??= Date.now();
      if (Date.now() - bootingSince > 6000) {
        throw new Error(`game reset while clearing combat; state ${JSON.stringify(compactWaitState(state))}`);
      }
      await wait(500);
      state = await readState(page);
      continue;
    }
    bootingSince = null;
    if (state.mode === "game_over") {
      throw new Error(`run ended before insight beacons; state ${JSON.stringify(compactWaitState(state))}`);
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error(`timed out reaching insight beacons; last state ${JSON.stringify(compactWaitState(state))}`);
    }

    if (state.routeChoices?.active === false && state.enemies?.length > 0) {
      await page.evaluate(() => window.__inkWuxiaTest.clearEnemies());
      await wait(750);
    } else if (state.mode === "resting" && !state.routeChoices?.active && state.enemies?.length === 0) {
      await wait(300);
      await clickHold(page, 515, 388);
    } else {
      await wait(120);
    }

    state = await readState(page);
  }

  return state;
}

async function moveToChoice(page, stateKey, choice, label) {
  let state = await readState(page);
  const foundPath = await findPathToChoice(page, state, choice);
  assert(foundPath, `no path to ${label}: ${JSON.stringify(choice)}`);

  for (const waypoint of foundPath.slice(1)) {
    for (let i = 0; i < 12; i++) {
      state = await readState(page);
      if (!state[stateKey]?.active) return await readState(page);
      if (distance(state.player, waypoint) < 70) break;
      await stepToward(page, waypoint);
    }
  }

  for (let i = 0; i < 34; i++) {
    state = await readState(page);
    if (!state[stateKey]?.active) return await readState(page);
    await stepToward(page, choice);
  }

  state = await readState(page);
  assert(!state[stateKey]?.active, `could not consume ${label}; target ${JSON.stringify(choice)}`);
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
    if (state.mode === "game_over") {
      throw new Error(`run ended while waiting for ${label}; last state ${JSON.stringify(compactWaitState(state))}`);
    }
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
    rewriteSummaryLabel: state.nightlordObjective?.rewriteSummaryLabel,
    rewriteHighlightLabels: state.nightlordObjective?.rewriteHighlightLabels,
    rewriteCount: state.nightlordObjective?.rewriteLabels?.length ?? 0,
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

async function clickHold(page, x, y, holdMs = 80, afterMs = 420) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await wait(holdMs);
  await page.mouse.up();
  await wait(afterMs);
}

function selectReachableChoice(choices) {
  return [...choices].sort((a, b) => {
    const aReachable = a.reachable !== false;
    const bReachable = b.reachable !== false;
    return aReachable === bReachable ? a.distance - b.distance : aReachable ? -1 : 1;
  })[0];
}

function selectFinalPanelInsightChoice(choices) {
  return [...choices].sort((a, b) => {
    const aReachable = a.reachable !== false;
    const bReachable = b.reachable !== false;
    if (aReachable !== bReachable) return aReachable ? -1 : 1;
    return distance(b, { x: 0, y: 0 }) - distance(a, { x: 0, y: 0 }) || a.distance - b.distance;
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
    } else if (item === "--seed") {
      result.seed = items[++i];
    } else if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++i];
    }
  }
  return result;
}
