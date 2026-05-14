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

const scenario = {
  nightlordId: "emptyTempleAbbot",
  routeNodeIds: ["nightMarket", "oldTemple", "medicineShop"],
  phase: 1,
};

const phaseCueExpectations = [
  { phase: 2, headline: "无相僧 · 掌封二段", minNewAdds: 1, maxNextSpecialMs: 900 },
  { phase: 3, headline: "无相僧 · 经轮三段", minNewAdds: 2, maxNextSpecialMs: 900 },
  { phase: 4, headline: "无相僧 · 无我四段", minNewAdds: 2, maxNextSpecialMs: 680 },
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

  const summary = await runNightlordRewriteFulfillmentSmoke(page, baseUrl, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runNightlordRewriteFulfillmentSmoke(page, baseUrl, consoleErrors) {
  const maxScenarioAttempts = 3;

  for (let attempt = 1; attempt <= maxScenarioAttempts; attempt++) {
    try {
      await openPageWithTestApi(page, baseUrl);
      consoleErrors.length = 0;
      return await runNightlordRewriteFulfillmentScenario(page, consoleErrors);
    } catch (error) {
      if (attempt === maxScenarioAttempts || !isRecoverableScenarioError(error)) throw error;
      await wait(800);
    }
  }

  throw new Error("nightlord rewrite fulfillment smoke did not produce a result");
}

async function runNightlordRewriteFulfillmentScenario(page, consoleErrors) {
  const baseline = await spawnAndReadFulfillment(page, {
    ...scenario,
    routeNodeIds: [],
  });
  const routed = await spawnAndReadFulfillment(page, scenario, { expectOpeningEcho: true });

  assertFulfillmentReport(baseline.report, "baseline");
  assertFulfillmentReport(routed.report, "routed");

  const expected = routed.report.expected;
  const actual = routed.report.actual;
  assertOpeningEchoState(routed.openingEchoState, expected);
  assert(
    expected.rewriteSummaryLabel === `累计改写 ${scenario.routeNodeIds.length} 条`,
    `rewrite summary should match route count: ${JSON.stringify(expected)}`,
  );
  assert(
    expected.rewriteHighlightLabels.includes(`增援+${expected.addSpawnCount}`),
    `highlight tags should expose add spawn count: ${JSON.stringify(expected.rewriteHighlightLabels)}`,
  );
  assert(
    expected.rewriteHighlightLabels.includes(`体魄x${expected.routeBossHealthMultiplier}`),
    `highlight tags should expose boss health multiplier: ${JSON.stringify(expected.rewriteHighlightLabels)}`,
  );
  assert(
    expected.rewriteHighlightLabels.includes(`出手x${expected.attackDelayMultiplier}`),
    `highlight tags should expose attack delay multiplier: ${JSON.stringify(expected.rewriteHighlightLabels)}`,
  );

  assert(
    actual.addSpawnCount === expected.addSpawnCount,
    `actual add spawns should fulfill panel promise: expected ${expected.addSpawnCount}, got ${actual.addSpawnCount}`,
  );
  assertSameItems(
    actual.addSpawnKinds,
    expected.addSpawnKinds,
    `actual add spawn kinds should match expected: ${JSON.stringify({ actual, expected })}`,
  );

  const healthRatio = roundedRatio(actual.boss.maxHealth, baseline.report.actual.boss.maxHealth);
  assertClose(
    healthRatio,
    expected.routeBossHealthMultiplier,
    0.015,
    `boss health ratio should fulfill panel tag: ${healthRatio} vs ${expected.routeBossHealthMultiplier}`,
  );

  const attackDelayRatio = roundedRatio(
    expected.sampledBossAttackDelayMs,
    baseline.report.expected.sampledBossAttackDelayMs,
  );
  assertClose(
    attackDelayRatio,
    expected.attackDelayMultiplier,
    0.015,
    `boss attack delay sample should fulfill panel tag: ${attackDelayRatio} vs ${expected.attackDelayMultiplier}`,
  );
  assert(
    expected.bossAttackDelayRangeMs.min <= expected.bossAttackDelayRangeMs.max,
    `boss attack delay range should be valid: ${JSON.stringify(expected.bossAttackDelayRangeMs)}`,
  );

  const baselineSpecial = await forceSpecialAndReadFulfillment(page, {
    ...scenario,
    routeNodeIds: [],
  });
  const routedSpecial = await forceSpecialAndReadFulfillment(page, scenario);
  const specialCooldownRatio = roundedRatio(
    routedSpecial.report.actual.boss.nextSpecialMs,
    baselineSpecial.report.actual.boss.nextSpecialMs,
  );
  assertClose(
    specialCooldownRatio,
    expected.specialCooldownMultiplier,
    0.08,
    `boss special cooldown should follow route pressure: ${specialCooldownRatio} vs ${expected.specialCooldownMultiplier}`,
  );
  assert(
    expected.battlefieldPulseMultiplier > 1,
    `battlefield pressure should be amplified for this route set: ${JSON.stringify(expected)}`,
  );
  const phaseCues = await readNightlordPhaseCues(page, scenario);

  const screenshot = path.join(outputDir, "smoke-nightlord-rewrite-fulfillment.png");
  await page.screenshot({ path: screenshot, fullPage: false });

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    scenario,
    panel: {
      summary: expected.rewriteSummaryLabel,
      highlights: expected.rewriteHighlightLabels,
      labels: expected.rewriteLabels,
    },
    openingEcho: {
      expected: expected.openingEchoMessage,
      labels: expected.openingEchoLabels,
      actual: routed.openingEchoState.message,
    },
    phaseCues,
    addSpawns: {
      expected: expected.addSpawnCount,
      actual: actual.addSpawnCount,
      kinds: actual.addSpawnKinds,
    },
    bossHealth: {
      baselineMax: baseline.report.actual.boss.maxHealth,
      routedMax: actual.boss.maxHealth,
      actualRatio: healthRatio,
      expectedRouteMultiplier: expected.routeBossHealthMultiplier,
      expectedTotalMultiplier: expected.totalBossHealthMultiplier,
    },
    attackDelay: {
      baselineSampleMs: baseline.report.expected.sampledBossAttackDelayMs,
      routedSampleMs: expected.sampledBossAttackDelayMs,
      actualRatio: attackDelayRatio,
      expectedMultiplier: expected.attackDelayMultiplier,
      routedRangeMs: expected.bossAttackDelayRangeMs,
    },
    specialCooldown: {
      baselineNextSpecialMs: baselineSpecial.report.actual.boss.nextSpecialMs,
      routedNextSpecialMs: routedSpecial.report.actual.boss.nextSpecialMs,
      actualRatio: specialCooldownRatio,
      expectedMultiplier: expected.specialCooldownMultiplier,
      forceResult: routedSpecial.forceResult,
    },
    battlefield: {
      pulseMultiplier: expected.battlefieldPulseMultiplier,
    },
    screenshots: [path.relative(rootDir, screenshot)],
  };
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

async function spawnAndReadFulfillment(page, payload, options = {}) {
  const spawnResult = await page.evaluate(
    (value) => window.__inkWuxiaTest.spawnNightlord(value.nightlordId, value.routeNodeIds, value.phase),
    payload,
  );
  const openingEchoState = options.expectOpeningEcho ? await waitForOpeningEcho(page) : null;
  if (!openingEchoState) await wait(500);
  const state = openingEchoState ?? (await readState(page));
  const report = await readFulfillmentReport(page);
  return { spawnResult, state, openingEchoState, report };
}

async function forceSpecialAndReadFulfillment(page, payload) {
  await spawnAndReadFulfillment(page, payload);
  const forceResult = await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
  await wait(80);
  const state = await readState(page);
  const report = await readFulfillmentReport(page);
  return { forceResult, state, report };
}

async function waitForOpeningEcho(page) {
  return await waitForState(
    page,
    (snapshot) => String(snapshot.message ?? "").includes("夜封回响"),
    "nightlord opening echo",
    3000,
  );
}

async function readNightlordPhaseCues(page, payload) {
  await spawnAndReadFulfillment(page, payload, { expectOpeningEcho: true });
  const cues = [];
  let previousReport = await readFulfillmentReport(page);
  let previousAddCount = previousReport.actual.addSpawnCount;

  for (const [index, expectation] of phaseCueExpectations.entries()) {
    if (index === 0) {
      await wait(1600);
    }

    const setResult = await page.evaluate((phase) => window.__inkWuxiaTest.setBossPhase(phase), expectation.phase);
    const state = await waitForState(
      page,
      (snapshot) =>
        snapshot.boss?.phase === expectation.phase && String(snapshot.message ?? "").includes(expectation.headline),
      `nightlord phase ${expectation.phase} cue`,
      1200,
    );
    const message = String(state.message ?? "");
    const addState = await waitForState(
      page,
      (snapshot) => countLiveAdds(snapshot) >= previousAddCount + expectation.minNewAdds,
      `nightlord phase ${expectation.phase} add fulfillment`,
      1800,
    );
    const phaseReport = await readFulfillmentReport(page);
    const addIncrease = phaseReport.actual.addSpawnCount - previousAddCount;
    const nextSpecialMs = phaseReport.actual.boss.nextSpecialMs;

    if (index === 0) {
      await wait(1050);
      const afterOpeningClearState = await readState(page);
      assert(
        String(afterOpeningClearState.message ?? "").includes(expectation.headline),
        `opening echo cleanup should not clear active phase cue: ${JSON.stringify(compactWaitState(afterOpeningClearState))}`,
      );
    }

    cues.push({
      phase: expectation.phase,
      setResult,
      message,
      addCount: phaseReport.actual.addSpawnCount,
      addIncrease,
      liveAdds: countLiveAdds(addState),
      nextSpecialMs,
    });
    assert(
      message.includes("夜封增援将至"),
      `phase ${expectation.phase} cue should warn about reinforcements: ${message}`,
    );
    assert(
      message.includes("战场脉动增强"),
      `phase ${expectation.phase} cue should warn about battlefield pulse: ${message}`,
    );
    assert(
      addIncrease >= expectation.minNewAdds,
      `phase ${expectation.phase} should spawn promised adds: ${JSON.stringify({
        previousAddCount,
        addIncrease,
        expectedMin: expectation.minNewAdds,
        actual: phaseReport.actual,
      })}`,
    );
    assert(
      nextSpecialMs > 0 && nextSpecialMs <= expectation.maxNextSpecialMs,
      `phase ${expectation.phase} should pull next special soon: ${JSON.stringify({
        nextSpecialMs,
        maxNextSpecialMs: expectation.maxNextSpecialMs,
        boss: phaseReport.actual.boss,
      })}`,
    );
    previousReport = phaseReport;
    previousAddCount = previousReport.actual.addSpawnCount;
    await wait(120);
  }

  return cues;
}

async function readFulfillmentReport(page) {
  const raw = await page.evaluate(() => window.__inkWuxiaTest.getNightlordRewriteFulfillment());
  return JSON.parse(raw);
}

function assertOpeningEchoState(state, expected) {
  assert(state, `opening echo state should be captured for routed nightlord`);
  const message = String(state.message ?? "");
  assert(message === expected.openingEchoMessage, `opening echo should match expected labels: ${message}`);
  for (const label of expected.openingEchoLabels) {
    assert(message.includes(label), `opening echo should include ${label}: ${message}`);
  }
  assert(message.includes("增援"), `opening echo should restate add-spawn pressure: ${message}`);
  assert(message.includes("体魄"), `opening echo should restate boss health pressure: ${message}`);
  assert(message.includes("出手"), `opening echo should restate attack cadence pressure: ${message}`);
}

function assertFulfillmentReport(report, label) {
  assert(report?.ok === true, `${label} fulfillment report should be ok: ${JSON.stringify(report)}`);
  assert(report.actual?.boss, `${label} should expose actual boss state: ${JSON.stringify(report)}`);
  assert(report.expected?.bossKind === report.actual.boss.kind, `${label} expected boss kind should match actual boss`);
}

async function waitForTestApi(page) {
  await page.waitForFunction(
    () =>
      typeof window.render_game_to_text === "function" &&
      typeof window.__inkWuxiaTest === "object" &&
      typeof window.__inkWuxiaTest.getNightlordRewriteFulfillment === "function",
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

function compactWaitState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    wave: state.wave,
    message: state.message,
    nightlord: state.nightlord,
    boss: state.boss,
    enemyCount: state.enemies?.length ?? 0,
    player: state.player,
  };
}

function countLiveAdds(state) {
  return (state.enemies ?? []).filter((enemy) => !enemy.isBoss).length;
}

function roundedRatio(value, baseline) {
  return Math.round((value / baseline) * 1000) / 1000;
}

function assertClose(actual, expected, tolerance, message) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(message);
  }
}

function assertSameItems(actual, expected, message) {
  const sortItems = (items) => [...items].sort().join("|");
  assert(sortItems(actual) === sortItems(expected), message);
}

function isRecoverableScenarioError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("Execution context was destroyed") ||
    message.includes("Cannot find context") ||
    message.includes("timed out waiting for initial game scene") ||
    message.includes("Timeout")
  );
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
