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
const defaultOutputDir = path.join(rootDir, "output", "rain-canal-biome-round9");
const routeSeed = 4;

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

  const summary = await runRainCanalBiomeSmoke(page, baseUrl, consoleErrors);
  const reportPath = path.join(outputDir, "smoke-rain-canal-biome-round9.json");
  await writeFile(reportPath, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify({ ...summary, report: path.relative(rootDir, reportPath) }, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runRainCanalBiomeSmoke(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl, "default"), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene", 60000);

  await page.evaluate((seed) => window.__inkWuxiaTest.restartRunWithSeed(seed, 1, true, 4), routeSeed);
  await waitForTestApi(page);
  let state = await waitForState(
    page,
    (snapshot) =>
      snapshot.background === "rainyCanalTown" &&
      snapshot.routeChoices?.active === true &&
      snapshot.routeChoices.choices.some((choice) => choice.nodeId === "rainCanalTown"),
    "rain canal route choice",
    30000,
  );

  const rainChoice = state.routeChoices.choices.find((choice) => choice.nodeId === "rainCanalTown");
  assert(rainChoice, `route choices should include rainCanalTown: ${JSON.stringify(state.routeChoices.choices)}`);
  assert(rainChoice.biomeId === "rainCanal", `route choice should expose biome id: ${JSON.stringify(rainChoice)}`);
  assert(
    rainChoice.biomePreviewLabel.includes("canal shortcuts"),
    `route choice should preview canal shortcuts: ${JSON.stringify(rainChoice)}`,
  );
  assert(
    rainChoice.biomeRewardLabel.includes("mobility"),
    `route choice should preview mobility reward: ${JSON.stringify(rainChoice)}`,
  );
  assert(
    state.biomeIdentity?.active === true && state.biomeIdentity?.biomeId === "rainCanal",
    `text state should expose active rainy canal identity: ${JSON.stringify(state.biomeIdentity)}`,
  );
  assert(
    state.biomeIdentity?.surfaceThemeId === "rainCanal",
    `text state should expose rainCanal surface theme: ${JSON.stringify(state.biomeIdentity)}`,
  );

  const routeChoiceScreenshot = path.join(outputDir, "smoke-rain-canal-route-choice.png");
  await page.screenshot({ path: routeChoiceScreenshot, fullPage: false });
  const routeChoiceVisual = await inspectScreenshot(routeChoiceScreenshot);

  await writeFile(
    path.join(outputDir, "smoke-rain-canal-route-choice-state.json"),
    `${JSON.stringify(state, null, 2)}\n`,
  );

  await page.evaluate((target) => window.__inkWuxiaTest.teleportPlayer(target.x, target.y), rainChoice);
  await step(page, 1800);
  state = await waitForState(
    page,
    (snapshot) =>
      snapshot.routeOpportunities?.active === true &&
      snapshot.routeOpportunities.points.some((point) => point.kind === "routePressure") &&
      snapshot.biomeIdentity?.biomeId === "rainCanal",
    "rain canal route opportunities",
    15000,
  );

  const points = state.routeOpportunities.points;
  assert(
    points.some((point) => point.kind === "poiService" && point.typeLabel === "运河捷径"),
    `missing canal POI service: ${JSON.stringify(points)}`,
  );
  assert(
    points.some((point) => point.kind === "routeObjective" && point.label === "断运河桥"),
    `missing canal bridge mini objective: ${JSON.stringify(points)}`,
  );
  assert(
    points.some((point) => point.kind === "routePressure" && point.id.includes("routePressure-canalShortcut")),
    `missing canal shortcut pressure detour: ${JSON.stringify(points)}`,
  );
  assert(
    state.routeOpportunities.summaryLabel.includes("运河捷径") ||
      state.routeOpportunities.points.some((point) => point.summaryLabel.includes("身法机会")),
    `route opportunity summary should expose canal identity: ${JSON.stringify(state.routeOpportunities)}`,
  );
  assert(
    state.mapPings?.pings?.some((ping) => ping.kind === "opportunity" && ping.status.includes("运河捷径")),
    `map pings should include canal shortcut opportunity: ${JSON.stringify(state.mapPings?.pings)}`,
  );

  const opportunityScreenshot = path.join(outputDir, "smoke-rain-canal-opportunities.png");
  await page.screenshot({ path: opportunityScreenshot, fullPage: false });
  const opportunityVisual = await inspectScreenshot(opportunityScreenshot);
  await writeFile(
    path.join(outputDir, "smoke-rain-canal-opportunities-state.json"),
    `${JSON.stringify(state, null, 2)}\n`,
  );

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    seed: routeSeed,
    level: state.level,
    background: state.background,
    biomeIdentity: state.biomeIdentity,
    routeChoice: {
      label: rainChoice.label,
      biomeId: rainChoice.biomeId,
      biomePreviewLabel: rainChoice.biomePreviewLabel,
      biomeRiskLabel: rainChoice.biomeRiskLabel,
      biomeRewardLabel: rainChoice.biomeRewardLabel,
      biomePressureLabel: rainChoice.biomePressureLabel,
      summaryLabel: rainChoice.summaryLabel,
      detailLabel: rainChoice.detailLabel,
    },
    opportunities: points.map((point) => ({
      id: point.id,
      kind: point.kind,
      typeLabel: point.typeLabel,
      label: point.label,
      summaryLabel: point.summaryLabel,
      costLabel: point.costLabel,
      ambushCount: point.ambushCount,
    })),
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

function compactWaitState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    level: state.level,
    background: state.background,
    routeChoices: {
      active: state.routeChoices?.active,
      count: state.routeChoices?.choices?.length ?? 0,
      nodeIds: state.routeChoices?.choices?.map((choice) => choice.nodeId) ?? [],
    },
    routeOpportunities: {
      active: state.routeOpportunities?.active,
      count: state.routeOpportunities?.points?.length ?? 0,
      pointIds: state.routeOpportunities?.points?.map((point) => point.id) ?? [],
    },
    biomeIdentity: state.biomeIdentity,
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
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5265);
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
