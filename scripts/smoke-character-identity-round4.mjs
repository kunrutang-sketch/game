/* global window */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import http from "node:http";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultOutputDir = path.join(rootDir, "output", "character-identity-round4");

const characterCases = [
  {
    id: "tangmen",
    sectId: "tangMechanism",
    weapon: "crossbow",
    fixedSkills: ["boltVolley", "smokeTrap", "pearBlossom"],
    tags: ["ranged", "control", "mobility"],
  },
  {
    id: "wudu",
    sectId: "fiveVenom",
    weapon: "bell",
    fixedSkills: ["guBell", "poisonMistStep", "guSwarm"],
    tags: ["poison", "sustain", "control"],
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

  const results = [];
  for (const characterCase of characterCases) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    try {
      results.push(await runCharacterCase(page, baseUrl, characterCase));
    } finally {
      await page.close();
    }
  }

  const reportPath = path.join(outputDir, "smoke-character-identity-round4.json");
  const report = { ok: true, cases: results };
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ ...report, report: path.relative(rootDir, reportPath) }, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runCharacterCase(page, baseUrl, characterCase) {
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  await page.addInitScript(() => {
    window.localStorage.removeItem("ink-wuxia-player-art-variant");
    window.localStorage.removeItem("ink-wuxia-sect-build-v1");
  });

  await page.goto(withPlayerParam(baseUrl, characterCase.id), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  const state = await waitForState(
    page,
    (snapshot) => snapshot.mode !== "booting" && snapshot.player?.artVariantId === characterCase.id,
    `${characterCase.id} identity load`,
  );
  const artDebug = await page.evaluate(() => window.__inkWuxiaTest.getPlayerArtDebug());
  const buildSummary = await page.evaluate(() => window.__inkWuxiaTest.getBuildSummary());

  assert(artDebug?.artVariantId === characterCase.id, `${characterCase.id} art debug variant mismatch`);
  assert(artDebug?.weapon === characterCase.weapon, `${characterCase.id} art debug weapon mismatch`);
  assert(state.player?.sectId === characterCase.sectId, `${characterCase.id} player sect mismatch`);
  assert(state.sect?.id === characterCase.sectId, `${characterCase.id} selected sect mismatch`);
  assert(state.player?.weapon === characterCase.weapon, `${characterCase.id} weapon mismatch`);
  assertArrayPrefix(state.player?.skillBar ?? [], characterCase.fixedSkills, `${characterCase.id} fixed skill loadout`);
  for (const tag of characterCase.tags) {
    assert(
      state.buildIdentity?.tags?.includes(tag),
      `${characterCase.id} build tags should include ${tag}: ${JSON.stringify(state.buildIdentity?.tags)}`,
    );
  }

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  const screenshotFile = path.join(outputDir, `smoke-character-identity-${characterCase.id}.png`);
  await page.screenshot({ path: screenshotFile, fullPage: false });
  const visual = await inspectScreenshot(screenshotFile);
  return {
    id: characterCase.id,
    sectId: state.sect.id,
    weapon: state.player.weapon,
    fixedSkills: state.player.skillBar.slice(0, 3),
    buildTags: state.buildIdentity.tags,
    buildSummary,
    screenshot: path.relative(rootDir, screenshotFile).split(path.sep).join("/"),
    visual,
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
    sect: state.sect,
    player: state.player,
    buildIdentity: state.buildIdentity,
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
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5245);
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

function assertArrayPrefix(actual, expected, label) {
  const prefix = actual.slice(0, expected.length);
  assert(
    JSON.stringify(prefix) === JSON.stringify(expected),
    `${label} expected ${JSON.stringify(expected)}, got ${JSON.stringify(prefix)}`,
  );
}
