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
const defaultOutputDir = path.join(rootDir, "output", "route-event-chains-round9");
const chainSeed = 59;
const ironSeed = 3;
const templeSeed = 0;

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

  const summary = await runRouteEventChainSmoke(page, baseUrl, consoleErrors);
  const reportPath = path.join(outputDir, "smoke-route-event-chains-round9.json");
  await writeFile(reportPath, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify({ ...summary, report: path.relative(rootDir, reportPath) }, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runRouteEventChainSmoke(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl, "default"), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene", 60000);

  await restartRun(page, ironSeed, 1);
  let state = await waitForRouteChoices(page, "iron trade opening choice");
  const oreChoice = assertChoiceChain(state, "oreCave", "ironTrade", 0);
  await writeState(outputDir, "smoke-route-event-chains-iron-choice-state.json", state);

  await restartRun(page, chainSeed, 4);
  state = await waitForRouteChoices(page, "canal smuggler opening choice");
  const rainChoice = assertChoiceChain(state, "rainCanalTown", "canalSmuggler", 0);
  assert(
    rainChoice.detailLabel.includes("运河私货线") && oreChoice.detailLabel.includes("铁契商路"),
    `route detail labels should include opening chains: ${JSON.stringify({ rainChoice, oreChoice })}`,
  );

  const routeChoiceScreenshot = path.join(outputDir, "smoke-route-event-chains-route-choice.png");
  await page.screenshot({ path: routeChoiceScreenshot, fullPage: false });
  const routeChoiceVisual = await inspectScreenshot(routeChoiceScreenshot);
  await writeState(outputDir, "smoke-route-event-chains-route-choice-state.json", state);

  await selectRouteChoice(page, rainChoice);
  state = await waitForState(
    page,
    (snapshot) =>
      snapshot.routeOpportunities?.active === true &&
      snapshot.routeOpportunities.points.some(
        (point) => point.kind === "routeEventChain" && point.id.includes("canalSmuggler"),
      ),
    "canal smuggler active opportunity",
    20000,
  );
  const smugglerPoint = state.routeOpportunities.points.find(
    (point) => point.kind === "routeEventChain" && point.id.includes("canalSmuggler"),
  );
  assert(
    smugglerPoint?.typeLabel === "运河私货线" && smugglerPoint.label === "私货账册",
    `missing smuggler ledger opportunity: ${JSON.stringify(state.routeOpportunities.points)}`,
  );
  assert(
    state.mapPings?.pings?.some((ping) => ping.kind === "opportunity" && ping.status.includes("运河私货线")),
    `map pings should expose route chain opportunity: ${JSON.stringify(state.mapPings?.pings)}`,
  );

  const opportunityScreenshot = path.join(outputDir, "smoke-route-event-chains-opportunity.png");
  await page.screenshot({ path: opportunityScreenshot, fullPage: false });
  const opportunityVisual = await inspectScreenshot(opportunityScreenshot);
  await writeState(outputDir, "smoke-route-event-chains-opportunity-state.json", state);

  state = await finishCurrentRouteAndWaitForChoices(page, "after canal smuggler opening");
  const nightMarketChoice = assertChoiceChain(state, "nightMarket", "canalSmuggler", 1);

  await selectRouteChoice(page, nightMarketChoice);
  state = await waitForState(
    page,
    (snapshot) =>
      snapshot.routeOpportunities?.points?.some(
        (point) => point.kind === "routeEventChain" && point.label === "黑市交接",
      ),
    "canal smuggler market handoff",
    20000,
  );
  await writeState(outputDir, "smoke-route-event-chains-market-state.json", state);

  state = await finishCurrentRouteAndWaitForChoices(page, "after black-market handoff");
  const ferryChoice = assertChoiceChain(state, "ferryCrossing", "canalSmuggler", 2);
  assert(
    ferryChoice.summaryLabel.includes("终点奖励"),
    `ferry choice should mark canal smuggler finale: ${JSON.stringify(ferryChoice)}`,
  );
  await writeState(outputDir, "smoke-route-event-chains-ferry-choice-state.json", state);

  await gotoRouteDebugRun(page, baseUrl, templeSeed, 1);
  state = await waitForRouteChoices(page, "temple oath opening choice");
  const templeChoice = assertChoiceChain(state, "oldTemple", "templeOath", 0);
  assert(
    templeChoice.eventChainPreviewLabel.includes("古寺誓约"),
    `old temple should preview temple oath chain: ${JSON.stringify(templeChoice)}`,
  );
  await writeState(outputDir, "smoke-route-event-chains-temple-choice-state.json", state);

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    seeds: { chainSeed, ironSeed, templeSeed },
    routeChoiceChains: [
      compactChoice(rainChoice),
      compactChoice(oreChoice),
      compactChoice(templeChoice),
      compactChoice(nightMarketChoice),
      compactChoice(ferryChoice),
    ],
    activeOpportunity: {
      id: smugglerPoint.id,
      kind: smugglerPoint.kind,
      typeLabel: smugglerPoint.typeLabel,
      label: smugglerPoint.label,
      summaryLabel: smugglerPoint.summaryLabel,
      costLabel: smugglerPoint.costLabel,
      ambushCount: smugglerPoint.ambushCount,
    },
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

async function restartRun(page, seed, levelNumber) {
  await waitForTestApi(page);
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

async function gotoRouteDebugRun(page, baseUrl, seed, levelNumber) {
  const url = new URL(baseUrl);
  url.searchParams.set("player", "default");
  url.searchParams.set("routeSeed", String(seed));
  url.searchParams.set("routeLevel", String(levelNumber));
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(
    page,
    (snapshot) => snapshot.level === levelNumber && snapshot.wave === 1 && snapshot.routeChoices?.active === true,
    `route query seed ${seed}`,
    30000,
  );
}

async function waitForRouteChoices(page, label) {
  return waitForState(
    page,
    (snapshot) => snapshot.routeChoices?.active === true && snapshot.routeChoices.choices.length > 0,
    label,
    30000,
  );
}

function assertChoiceChain(state, nodeId, chainId, stepIndex) {
  const choice = state.routeChoices?.choices?.find((entry) => entry.nodeId === nodeId);
  assert(choice, `missing route choice ${nodeId}: ${JSON.stringify(state.routeChoices?.choices)}`);
  assert(
    choice.eventChainId === chainId && choice.eventChainProgressLabel && choice.eventChainStepLabel,
    `choice ${nodeId} should expose chain ${chainId}: ${JSON.stringify(choice)}`,
  );
  assert(
    choice.eventChainProgressLabel.includes(`${stepIndex + 1}/`),
    `choice ${nodeId} should expose step ${stepIndex + 1}: ${JSON.stringify(choice)}`,
  );
  return choice;
}

async function selectRouteChoice(page, choice) {
  await page.evaluate((target) => window.__inkWuxiaTest.teleportPlayer(target.x, target.y), choice);
  await step(page, 1800);
  await waitForState(page, (snapshot) => !snapshot.routeChoices?.active, `selected ${choice.nodeId}`, 15000);
}

async function finishCurrentRouteAndWaitForChoices(page, label) {
  const timeoutMs = 40000;
  const start = Date.now();
  let state = await readState(page);

  while (Date.now() - start <= timeoutMs) {
    if (state.routeChoices?.active && state.routeChoices.choices.length > 0) return state;
    if (state.mode === "game_over") throw new Error(`run ended while waiting for ${label}: ${JSON.stringify(state)}`);

    if (state.routeChoices?.active === false && state.enemies?.length > 0) {
      await page.evaluate(() => window.__inkWuxiaTest.clearEnemies());
      await step(page, 900);
    } else if (state.rewardChoices?.active) {
      await selectRewardChoice(page, state);
    } else if (state.mode === "resting" && !state.routeChoices?.active) {
      await clickPrimaryRestChoice(page);
    } else {
      await step(page, 360);
    }

    state = await readState(page);
  }

  throw new Error(`timed out waiting for ${label}; last state ${JSON.stringify(compactWaitState(state))}`);
}

async function selectRewardChoice(page, state) {
  const choice = state.rewardChoices?.choices?.[0];
  if (!choice) {
    await clickPrimaryRestChoice(page);
    return;
  }
  await page.evaluate((target) => window.__inkWuxiaTest.teleportPlayer(target.x, target.y), choice);
  await step(page, 1200);
}

async function clickPrimaryRestChoice(page) {
  const viewport = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.mouse.click(viewport.width / 2, viewport.height / 2 + 28);
  await step(page, 750);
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

function compactChoice(choice) {
  return {
    nodeId: choice.nodeId,
    label: choice.label,
    eventChainId: choice.eventChainId,
    eventChainProgressLabel: choice.eventChainProgressLabel,
    eventChainStepLabel: choice.eventChainStepLabel,
    eventChainRewardLabel: choice.eventChainRewardLabel,
  };
}

function compactWaitState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    level: state.level,
    wave: state.wave,
    background: state.background,
    routeChoices: {
      active: state.routeChoices?.active,
      count: state.routeChoices?.choices?.length ?? 0,
      nodeIds: state.routeChoices?.choices?.map((choice) => choice.nodeId) ?? [],
      chains: state.routeChoices?.choices?.map((choice) => choice.eventChainId).filter(Boolean) ?? [],
    },
    routeOpportunities: {
      active: state.routeOpportunities?.active,
      count: state.routeOpportunities?.points?.length ?? 0,
      pointIds: state.routeOpportunities?.points?.map((point) => point.id) ?? [],
    },
    rewardChoices: {
      active: state.rewardChoices?.active,
      count: state.rewardChoices?.choices?.length ?? 0,
    },
    enemies: state.enemies?.length ?? 0,
    message: state.message,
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
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5272);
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
