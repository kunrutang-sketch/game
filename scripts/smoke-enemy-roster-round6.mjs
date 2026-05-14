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
const defaultOutputDir = path.join(rootDir, "output", "enemy-roster-round6");
const routeSeed = 17;
const eliteScenarios = [
  { kind: "eliteIronGuard", label: "Iron Guard", archetype: "guard", offsetX: 112, offsetY: -24 },
  { kind: "eliteRedArcher", label: "Red Archer", archetype: "ranged", offsetX: 230, offsetY: -30 },
  { kind: "eliteShadowAssassin", label: "Shadow Assassin", archetype: "charger", offsetX: 96, offsetY: 42 },
  { kind: "eliteBellCultist", label: "Bell Cultist", archetype: "summoner", offsetX: 190, offsetY: 30 },
  { kind: "elitePoisonHermit", label: "Poison Hermit", archetype: "disruptor", offsetX: 180, offsetY: -54 },
  { kind: "eliteBannerCaptain", label: "Banner Captain", archetype: "summoner", offsetX: 132, offsetY: 52 },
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

  const summary = await runEnemyRosterSmoke(page, baseUrl, consoleErrors);
  const reportPath = path.join(outputDir, "smoke-enemy-roster-round6.json");
  await writeFile(reportPath, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify({ ...summary, report: path.relative(rootDir, reportPath) }, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runEnemyRosterSmoke(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene");

  await page.evaluate((seed) => window.__inkWuxiaTest.restartRunWithSeed(seed, 1, true), routeSeed);
  const routeState = await waitForState(
    page,
    (snapshot) => snapshot.routeChoices?.active === true && snapshot.routeChoices.choices.length > 0,
    "Round 6 route choices",
    12000,
  );
  const routeChoices = routeState.routeChoices.choices;
  assert(
    routeChoices.every((choice) => choice.compositionLabel && choice.familyPreviewLabel && choice.counterplayLabel),
    `route choices should expose composition fields: ${JSON.stringify(routeChoices)}`,
  );
  assert(
    routeChoices.some((choice) =>
      [choice.summaryLabel, choice.detailLabel, choice.compositionLabel, ...choice.eliteVariantLabels]
        .join(" ")
        .match(/elite|captain|archer|cultist|guard/i),
    ),
    `route choices should preview elite pressure: ${JSON.stringify(routeChoices)}`,
  );
  const routeScreenshot = path.join(outputDir, "smoke-enemy-roster-route-composition.png");
  await page.screenshot({ path: routeScreenshot, fullPage: false });
  const routeVisual = await inspectScreenshot(routeScreenshot, { requireCuePixels: false });

  const enemyResults = [];
  for (const scenario of eliteScenarios) {
    enemyResults.push(await captureEliteScenario(page, scenario));
  }
  const matrix = await writeEnemyRosterMatrix(enemyResults, outputDir);

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    seed: routeSeed,
    routeChoices: routeChoices.map((choice) => ({
      label: choice.label,
      compositionLabel: choice.compositionLabel,
      familyPreviewLabel: choice.familyPreviewLabel,
      eliteVariantLabels: choice.eliteVariantLabels,
      counterplayLabel: choice.counterplayLabel,
    })),
    elites: enemyResults.map((result) => result.summary),
    screenshots: [
      {
        path: path.relative(rootDir, routeScreenshot).split(path.sep).join("/"),
        visual: routeVisual,
      },
      {
        path: path.relative(rootDir, matrix).split(path.sep).join("/"),
        visual: await inspectScreenshot(matrix, { requireCuePixels: true }),
      },
    ],
  };
}

async function captureEliteScenario(page, scenario) {
  await page.evaluate(() => window.__inkWuxiaTest.resetBattle());
  const result = await page.evaluate(
    ({ kind, offsetX, offsetY }) => window.__inkWuxiaTest.forceEnemyWindup(kind, offsetX, offsetY, 1100),
    scenario,
  );
  await wait(180);
  const state = await readState(page);
  const enemy = state.enemies?.find((candidate) => candidate.kind === scenario.kind);
  assert(enemy?.state === "windup", `${scenario.kind} should be in windup: ${JSON.stringify(enemy)}`);
  assert(enemy.tactical?.family === "elite", `${scenario.kind} should expose elite family: ${JSON.stringify(enemy)}`);
  assert(
    enemy.tactical?.eliteVariantLabel === scenario.label,
    `${scenario.kind} should expose variant label ${scenario.label}: ${JSON.stringify(enemy?.tactical)}`,
  );
  assert(
    enemy.tactical?.eliteArchetype === scenario.archetype,
    `${scenario.kind} should expose archetype ${scenario.archetype}: ${JSON.stringify(enemy?.tactical)}`,
  );
  assert(enemy.telegraph?.kind === "elite", `${scenario.kind} should expose elite telegraph: ${JSON.stringify(enemy)}`);
  assert(
    String(enemy.telegraph?.label ?? "").length > 0,
    `${scenario.kind} should expose readable telegraph label: ${JSON.stringify(enemy)}`,
  );

  const screenshotFile = path.join(outputDir, `smoke-enemy-roster-${scenario.kind}.png`);
  await page.screenshot({ path: screenshotFile, fullPage: false });
  const visual = await inspectScreenshot(screenshotFile, { requireCuePixels: true });
  return {
    title: scenario.label,
    screenshotFile,
    visual,
    summary: {
      kind: scenario.kind,
      result,
      family: enemy.tactical.family,
      eliteVariantLabel: enemy.tactical.eliteVariantLabel,
      eliteArchetype: enemy.tactical.eliteArchetype,
      telegraphKind: enemy.telegraph.kind,
      telegraphLabel: enemy.telegraph.label,
      dangerRank: enemy.telegraph.dangerRank,
    },
  };
}

async function writeEnemyRosterMatrix(results, outputDir) {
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
  const matrixPath = path.join(outputDir, "smoke-enemy-roster-elite-matrix.png");
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="#15110d"/>`,
    `<text x="${padding}" y="31" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#f7ead8">Round 6 enemy roster smoke</text>`,
    `<text x="${padding}" y="55" font-family="Arial, sans-serif" font-size="12" fill="#b7a38c">six elite variants with tactical-family telegraphs</text>`,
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
  return matrixPath;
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
    routeChoices: {
      active: state.routeChoices?.active,
      count: state.routeChoices?.choices?.length ?? 0,
    },
    enemyCount: state.enemies?.length ?? 0,
    enemies: state.enemies?.map((enemy) => ({
      kind: enemy.kind,
      state: enemy.state,
      tactical: enemy.tactical,
      telegraph: enemy.telegraph,
    })),
    player: state.player,
  };
}

async function inspectScreenshot(filePath, options = {}) {
  const image = sharp(filePath);
  const stats = await image.stats();
  const metadata = await image.metadata();
  const channels = stats.channels.slice(0, 3);
  const nonDarkRatio = channels.reduce((sum, channel) => sum + channel.mean, 0) / (channels.length * 255);
  const maxChannelRange = Math.max(...channels.map((channel) => channel.max - channel.min));
  assert(metadata.width >= 900 && metadata.height >= 500, `screenshot too small: ${filePath}`);
  assert(nonDarkRatio > 0.04, `screenshot looks too dark or blank: ${filePath}`);
  assert(maxChannelRange > 18, `screenshot lacks visible contrast: ${filePath}`);
  if (options.requireCuePixels) {
    const cuePixelRatio = await measureCuePixels(filePath);
    assert(cuePixelRatio > 0.001, `screenshot lacks saturated combat cue pixels: ${filePath}`);
    return {
      width: metadata.width,
      height: metadata.height,
      nonDarkRatio: Number(nonDarkRatio.toFixed(4)),
      maxChannelRange,
      cuePixelRatio: Number(cuePixelRatio.toFixed(4)),
    };
  }
  return {
    width: metadata.width,
    height: metadata.height,
    nonDarkRatio: Number(nonDarkRatio.toFixed(4)),
    maxChannelRange,
  };
}

async function measureCuePixels(filePath) {
  const { data, info } = await sharp(filePath)
    .resize({ width: 180, height: 101, fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let cuePixels = 0;
  const pixelCount = info.width * info.height;
  for (let index = 0; index < data.length; index += info.channels) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const luminance = (r + g + b) / 3;
    const saturated = Math.max(r, g, b) - Math.min(r, g, b) > 44;
    if (saturated && (r > 120 || g > 120 || b > 140) && luminance > 42) cuePixels++;
  }
  return cuePixels / pixelCount;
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
    const fallbackPackageJsons = [
      process.env.PLAYWRIGHT_PACKAGE_JSON,
      "C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json",
      "C:/Users/111/.codex/skills/develop-web-game/scripts/node_modules/playwright/package.json",
      "C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json",
    ].filter(Boolean);
    const fallbackPackageJson = fallbackPackageJsons.find((candidate) => existsSync(candidate));
    if (fallbackPackageJson) {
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

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeXml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
