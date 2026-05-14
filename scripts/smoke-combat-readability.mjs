/* global window */

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultOutputDir = path.join(rootDir, "output");

const routeChoiceSeed = 5;
const enemyScenarios = [
  { id: "raider-windup", kind: "raider", method: "forceEnemyWindup", args: ["raider", 96, 0, 1000], state: "windup" },
  { id: "archer-windup", kind: "archer", method: "forceEnemyWindup", args: ["archer", 210, 0, 1000], state: "windup" },
  {
    id: "elite-heavy-windup",
    kind: "escortBoxBrute",
    method: "forceEnemyWindup",
    args: ["escortBoxBrute", 122, 0, 1000],
    state: "windup",
  },
  { id: "brute-strike", kind: "brute", method: "forceEnemyStrike", args: ["brute", 112, 0], state: "strike" },
];
const battlefieldScenarios = [
  {
    id: "shadowAmbush",
    nightlordId: "inkBlade",
    phase: 3,
    routeNodeIds: ["ferryCrossing", "graveField", "mountainStronghold"],
  },
  {
    id: "bloodMoonPressure",
    nightlordId: "bloodMoonGeneral",
    phase: 4,
    routeNodeIds: ["oldTemple", "oreCave", "medicineShop"],
  },
  {
    id: "qiSeal",
    nightlordId: "emptyTempleAbbot",
    phase: 4,
    routeNodeIds: ["nightMarket", "hundredTrades", "graveField"],
  },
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

  const summary = await runCombatReadabilitySmoke(page, baseUrl, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runCombatReadabilitySmoke(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene");

  const routeResult = await captureRouteChoicePanel(page);
  const enemyResults = [];
  for (const scenario of enemyScenarios) {
    enemyResults.push(await captureEnemyScenario(page, scenario));
  }

  const battlefieldResults = [];
  for (const scenario of battlefieldScenarios) {
    battlefieldResults.push(await captureBattlefieldScenario(page, scenario));
  }

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  const screenshots = [routeResult, ...enemyResults, ...battlefieldResults];
  const matrix = await writeReadabilityMatrix(screenshots, outputDir);
  return {
    ok: true,
    route: routeResult.summary,
    enemies: enemyResults.map((result) => result.summary),
    battlefields: battlefieldResults.map((result) => result.summary),
    screenshots: screenshots.map((result) => result.screenshot),
    matrix,
  };
}

async function captureRouteChoicePanel(page) {
  await page.evaluate((seed) => window.__inkWuxiaTest.restartRunWithSeed(seed, 1, true), routeChoiceSeed);
  const state = await waitForState(
    page,
    (snapshot) => snapshot.routeChoices?.active === true && snapshot.routeChoices.choices.length > 0,
    "route choices with consequence labels",
    12000,
  );
  const labels = state.routeChoices.choices.map((choice) => String(choice.wagerConsequenceLabel ?? ""));
  assert(
    labels.every((label) => label.length > 0),
    `route choices should expose consequence labels: ${labels}`,
  );
  await wait(500);
  const screenshotFile = path.join(outputDir, "smoke-combat-readability-route-choices.png");
  await page.screenshot({ path: screenshotFile, fullPage: false });
  const visual = await inspectScreenshot(screenshotFile, { requireCuePixels: false });
  return {
    id: "route-choices",
    title: "Route consequence panel",
    screenshot: path.relative(rootDir, screenshotFile),
    screenshotFile,
    visual,
    summary: {
      seed: routeChoiceSeed,
      choiceCount: state.routeChoices.choices.length,
      consequenceLabels: labels,
    },
  };
}

async function captureEnemyScenario(page, scenario) {
  await page.evaluate(() => window.__inkWuxiaTest.resetBattle());
  const result = await page.evaluate(({ method, args }) => window.__inkWuxiaTest[method](...args), {
    method: scenario.method,
    args: scenario.args,
  });
  await wait(180);
  const state = await readState(page);
  const enemy = state.enemies?.find((candidate) => candidate.kind === scenario.kind);
  assert(enemy?.state === scenario.state, `${scenario.id} should hold ${scenario.state}: ${JSON.stringify(enemy)}`);
  if (scenario.state === "windup") {
    assert(enemy.telegraph?.kind, `${scenario.id} should expose a telegraph kind: ${JSON.stringify(enemy)}`);
    assert(
      enemy.telegraph?.dangerRank >= 1,
      `${scenario.id} should expose telegraph danger rank: ${JSON.stringify(enemy)}`,
    );
    if (scenario.id === "archer-windup") {
      assert(
        enemy.telegraph.kind === "ranged",
        `archer should expose ranged telegraph: ${JSON.stringify(enemy.telegraph)}`,
      );
    }
    if (scenario.id === "elite-heavy-windup") {
      assert(
        ["elite", "heavy"].includes(enemy.telegraph.kind) && enemy.telegraph.dangerRank >= 2,
        `elite heavy should expose high-readability telegraph: ${JSON.stringify(enemy.telegraph)}`,
      );
    }
  }
  const screenshotFile = path.join(outputDir, `smoke-combat-readability-${scenario.id}.png`);
  await page.screenshot({ path: screenshotFile, fullPage: false });
  const visual = await inspectScreenshot(screenshotFile, { requireCuePixels: true });
  return {
    id: scenario.id,
    title: `${scenario.kind} ${scenario.state}`,
    screenshot: path.relative(rootDir, screenshotFile),
    screenshotFile,
    visual,
    summary: {
      id: scenario.id,
      kind: scenario.kind,
      state: enemy.state,
      result,
      visual,
    },
  };
}

async function captureBattlefieldScenario(page, scenario) {
  const result = await page.evaluate(
    ({ nightlordId, routeNodeIds, phase }) => window.__inkWuxiaTest.spawnNightlord(nightlordId, routeNodeIds, phase),
    scenario,
  );
  await wait(650);
  const state = await readState(page);
  assert(
    state.nightlordBattlefield?.id === scenario.id,
    `${scenario.nightlordId} should expose battlefield ${scenario.id}: ${JSON.stringify(state.nightlordBattlefield)}`,
  );
  const screenshotFile = path.join(outputDir, `smoke-combat-readability-${scenario.id}.png`);
  await page.screenshot({ path: screenshotFile, fullPage: false });
  const visual = await inspectScreenshot(screenshotFile, { requireCuePixels: true });
  return {
    id: scenario.id,
    title: state.nightlordBattlefield.label,
    screenshot: path.relative(rootDir, screenshotFile),
    screenshotFile,
    visual,
    summary: {
      id: scenario.id,
      nightlordId: scenario.nightlordId,
      label: state.nightlordBattlefield.label,
      pressure: state.nightlordBattlefield.finalPressureScore,
      result,
      visual,
    },
  };
}

async function writeReadabilityMatrix(results, outputDir) {
  const tileWidth = 300;
  const tileHeight = 169;
  const columns = 3;
  const gap = 16;
  const padding = 22;
  const headerHeight = 70;
  const labelHeight = 30;
  const rowStride = tileHeight + labelHeight + gap;
  const rows = Math.ceil(results.length / columns);
  const width = padding * 2 + columns * tileWidth + (columns - 1) * gap;
  const height = headerHeight + rows * tileHeight + rows * labelHeight + Math.max(0, rows - 1) * gap + padding;
  const matrixPath = path.join(outputDir, "smoke-combat-readability-matrix.png");
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="#15110d"/>`,
    `<text x="${padding}" y="31" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#f7ead8">Combat readability smoke matrix</text>`,
    `<text x="${padding}" y="55" font-family="Arial, sans-serif" font-size="12" fill="#b7a38c">route consequences, enemy windup/strike cues, Nightlord battlefield identities</text>`,
  ];
  const composites = [];

  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = padding + column * (tileWidth + gap);
    const y = headerHeight + row * rowStride;
    svg.push(`<rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" rx="6" fill="#251d16"/>`);
    svg.push(
      `<text x="${x}" y="${y + tileHeight + 20}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#f7ead8">${escapeXml(
        result.title,
      )}</text>`,
    );
    composites.push({
      input: await sharp(result.screenshotFile)
        .resize({ width: tileWidth, height: tileHeight, fit: "cover" })
        .png()
        .toBuffer(),
      left: x,
      top: y,
    });
  }

  svg.push("</svg>");
  await sharp(Buffer.from(svg.join("\n")))
    .composite(composites)
    .png()
    .toFile(matrixPath);
  return path.relative(rootDir, matrixPath);
}

async function inspectScreenshot(filePath, options = {}) {
  const { data, info } = await sharp(filePath)
    .resize({ width: 180, height: 101, fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channelMin = [255, 255, 255];
  const channelMax = [0, 0, 0];
  let nonDarkPixels = 0;
  let cuePixels = 0;
  const pixelCount = info.width * info.height;

  for (let index = 0; index < data.length; index += info.channels) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const luminance = (r + g + b) / 3;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturated = max - min > 44;
    if (luminance > 18) nonDarkPixels++;
    if (saturated && (r > 120 || g > 120 || b > 140) && luminance > 42) cuePixels++;
    channelMin[0] = Math.min(channelMin[0], r);
    channelMin[1] = Math.min(channelMin[1], g);
    channelMin[2] = Math.min(channelMin[2], b);
    channelMax[0] = Math.max(channelMax[0], r);
    channelMax[1] = Math.max(channelMax[1], g);
    channelMax[2] = Math.max(channelMax[2], b);
  }

  const nonDarkRatio = nonDarkPixels / pixelCount;
  const cuePixelRatio = cuePixels / pixelCount;
  const maxChannelRange = Math.max(
    channelMax[0] - channelMin[0],
    channelMax[1] - channelMin[1],
    channelMax[2] - channelMin[2],
  );
  assert(nonDarkRatio > 0.04, `screenshot looks too dark or blank: ${filePath}`);
  assert(maxChannelRange > 18, `screenshot lacks visible contrast: ${filePath}`);
  if (options.requireCuePixels) {
    assert(cuePixelRatio > 0.0012, `screenshot lacks saturated combat cue pixels: ${filePath}`);
  }

  return {
    nonDarkRatio: Number(nonDarkRatio.toFixed(3)),
    cuePixelRatio: Number(cuePixelRatio.toFixed(4)),
    maxChannelRange,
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

function compactWaitState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    message: state.message,
    routeChoices: state.routeChoices,
    nightlordBattlefield: state.nightlordBattlefield,
    boss: state.boss,
    enemyCount: state.enemies?.length ?? 0,
    player: state.player,
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function escapeXml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function startLocalServer(requestedPort) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5235);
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
