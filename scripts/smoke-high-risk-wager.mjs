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
const highRiskSeed = 5;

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

  const summary = await runHighRiskWagerSmoke(page, baseUrl, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runHighRiskWagerSmoke(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "networkidle" });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "initial game scene");

  const maxScenarioAttempts = 3;
  for (let attempt = 1; attempt <= maxScenarioAttempts; attempt++) {
    try {
      return await runHighRiskWagerScenario(page, consoleErrors);
    } catch (error) {
      const state = await readState(page).catch(() => null);
      if (attempt === maxScenarioAttempts || !isRecoverableScenarioFailure(state)) throw error;
      await wait(600);
    }
  }

  throw new Error("high-risk wager smoke did not produce a result");
}

async function runHighRiskWagerScenario(page, consoleErrors) {
  const routeState = await restartRunWithSeedUntilRouteChoices(page, highRiskSeed);
  const highRiskRoute = routeState.routeChoices.choices.find((choice) =>
    String(choice.wagerPromiseLabel ?? "").includes("高险收益"),
  );
  assert(highRiskRoute, `seed ${highRiskSeed} should offer a high-risk route`);
  assert(highRiskRoute.reachable !== false, `high-risk route should be reachable: ${JSON.stringify(highRiskRoute)}`);

  await moveToChoice(page, "routeChoices", highRiskRoute, "high-risk route beacon");
  await clearCombatUntilSkillReward(page);

  await waitForState(page, (snapshot) => snapshot.message === "选择秘籍", "post-combat skill reward");
  await clickHold(page, 488, 396);

  const wagerState = await waitForState(
    page,
    (snapshot) =>
      snapshot.mode === "resting" &&
      !snapshot.routeChoices?.active &&
      !snapshot.rewardChoices?.active &&
      snapshot.routeWager?.active === true &&
      snapshot.routeWager?.allFulfilled === true,
    "high-risk wager reward popup",
    12000,
  );
  const wager = wagerState.routeWager;
  assert(wager.items.length === 3, `high-risk wager should expose three checklist items: ${JSON.stringify(wager)}`);
  assert(wager.allFulfilled === true, `high-risk wager checklist should be fully fulfilled: ${JSON.stringify(wager)}`);
  assert(
    wager.items.some((item) => item.id === "highRiskReward" && item.status === "fulfilled"),
    "high-risk reward commitment should be fulfilled",
  );
  assert(
    wager.items.some((item) => item.id === "rareInsightBias" && item.status === "fulfilled"),
    "rare insight bias commitment should be fulfilled before the reward popup",
  );
  assert(
    wager.items.some(
      (item) => (item.id === "nightlordSealRewrite" || item.id === "nightlordStable") && item.status === "fulfilled",
    ),
    "nightlord wager commitment should be fulfilled",
  );

  await wait(500);
  const popupScreenshot = path.join(outputDir, "smoke-high-risk-wager-popup.png");
  await page.screenshot({ path: popupScreenshot, fullPage: false });

  await clickHold(page, 640, 454);
  const echoState = await waitForState(
    page,
    (snapshot) =>
      snapshot.rewardChoices?.active === true &&
      String(snapshot.rewardChoices.echoLabel ?? "").includes("\u9ad8\u9669\u6218\u5229\u751f\u6548") &&
      String(snapshot.rewardChoices.echoLabel ?? "").includes("\u591c\u5c01\u6539\u5199\u6536\u76ca") &&
      String(snapshot.rewardChoices.echoLabel ?? "").includes("\u5b64\u9b42\u8bf5\u7ecf") &&
      String(snapshot.rewardChoices.echoLabel ?? "").includes("\u7ec8\u6218\u589e\u63f4 +2") &&
      String(snapshot.matchSummary?.highRiskSpoilsEchoLine ?? "").includes("\u591c\u5c01\u5df2\u88ab") &&
      String(snapshot.matchSummary?.highRiskSpoilsEchoLine ?? "").includes("\u9009\u62e9\u591c\u5c01\u88c2\u7eb9") &&
      String(snapshot.matchSummary?.highRiskSpoilsEchoLine ?? "").includes("\u51fa\u624b\u95f4\u9694 -3%"),
    "high-risk spoils insight echo",
    12000,
  );
  await wait(500);
  const echoScreenshot = path.join(outputDir, "smoke-high-risk-wager-echo.png");
  await page.screenshot({ path: echoScreenshot, fullPage: false });

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    seed: highRiskSeed,
    route: {
      label: highRiskRoute.label,
      wagerPromiseLabel: highRiskRoute.wagerPromiseLabel,
      distance: Math.round(highRiskRoute.distance),
      direction: highRiskRoute.direction,
      reachable: highRiskRoute.reachable !== false,
    },
    wager: {
      routeLabel: wager.routeLabel,
      allFulfilled: wager.allFulfilled,
      items: wager.items.map((item) => ({
        id: item.id,
        marker: item.marker,
        statusLabel: item.statusLabel,
        status: item.status,
      })),
    },
    echo: {
      insight: echoState.rewardChoices.echoLabel,
      settlement: echoState.matchSummary.highRiskSpoilsEchoLine,
    },
    screenshots: [path.relative(rootDir, popupScreenshot), path.relative(rootDir, echoScreenshot)],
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
        attempt === maxAttempts ? 20000 : 6000,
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

async function clearCombatUntilSkillReward(page) {
  const timeoutMs = 30000;
  const start = Date.now();
  let state = await readState(page);

  while (!isSkillRewardState(state)) {
    if (isRecoverableScenarioFailure(state)) {
      throw new Error(`recoverable reset while clearing combat; state ${JSON.stringify(compactWaitState(state))}`);
    }
    if (state.mode === "game_over") {
      throw new Error(`run ended before post-combat skill reward; state ${JSON.stringify(compactWaitState(state))}`);
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error(`timed out clearing combat; last state ${JSON.stringify(compactWaitState(state))}`);
    }

    if (state.routeChoices?.active === false && state.enemies?.length > 0) {
      await page.evaluate(() => window.__inkWuxiaTest.clearEnemies());
      await wait(750);
    } else {
      await wait(120);
    }

    state = await readState(page);
  }

  return state;
}

function isSkillRewardState(state) {
  const message = String(state?.message ?? "");
  return message.includes("秘籍") || message.includes("绉樼睄");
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

  for (let i = 0; i < 30; i++) {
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
    rewardEchoLabel: state.rewardChoices?.echoLabel,
    enemyCount: state.enemies?.length ?? 0,
    routeWager: state.routeWager,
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
    } else if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++i];
    }
  }
  return result;
}
