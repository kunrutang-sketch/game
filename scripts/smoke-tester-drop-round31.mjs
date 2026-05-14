/* global document, window */

import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile, stat, writeFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultDropRoot = path.join(rootDir, "output", "tester-drop-round31", "public-root");
const defaultOutputDir = path.join(rootDir, "output", "tester-drop-smoke-round31");
const viewport = { width: 1280, height: 720 };
const clicks = {
  newExpedition: { x: 270, y: 315, label: "new expedition menu entry" },
  confirmRole: { x: 640, y: 670, label: "confirm selected role" },
  confirmLoadout: { x: 640, y: 670, label: "confirm starting loadout" },
  lockRelic: { x: 640, y: 696, label: "confirm starting relic and enter combat" },
};

const args = parseArgs(process.argv.slice(2));
const dropRoot = path.resolve(rootDir, args.dropRoot ?? defaultDropRoot);
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
let server = null;
let browser = null;

try {
  if (!existsSync(dropRoot)) {
    throw new Error(`tester drop public-root does not exist: ${dropRoot}`);
  }
  await mkdir(outputDir, { recursive: true });

  const port = args.port ? Number(args.port) : await findFreePort(5317);
  server = await startStaticServer(dropRoot, port);
  const baseUrl = `http://127.0.0.1:${port}/`;
  const { chromium } = await loadPlaywright();
  browser = await chromium.launch({
    headless: !args.headed,
    executablePath: findChromePath() ?? undefined,
  });
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  collectBrowserErrors(page, consoleErrors);

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(600);
  const menuScreenshot = path.join(outputDir, "tester-drop-main-menu.png");
  await page.screenshot({ path: menuScreenshot, fullPage: false });
  const menuVisual = await inspectScreenshot(menuScreenshot);

  await clickCanvasPoint(page, clicks.newExpedition);
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(700);
  await clickCanvasPoint(page, clicks.confirmRole);
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(900);
  await clickCanvasPoint(page, clicks.confirmLoadout);
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(1500);
  await clickCanvasPoint(page, clicks.lockRelic);
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(1000);
  await page.keyboard.down("w");
  await page.waitForTimeout(360);
  await page.keyboard.up("w");
  await page.keyboard.press("Space");
  await page.waitForTimeout(900);

  const combatScreenshot = path.join(outputDir, "tester-drop-combat.png");
  await page.screenshot({ path: combatScreenshot, fullPage: false });
  const combatVisual = await inspectScreenshot(combatScreenshot);
  const screenshotDelta = await compareScreenshots(menuScreenshot, combatScreenshot);
  assert(screenshotDelta.meanAbsoluteDelta > 0.025, `menu and combat screenshots too similar: ${screenshotDelta.meanAbsoluteDelta}`);

  const resourceState = await page.evaluate(async () => {
    const manifestState = async (url) => {
      try {
        const response = await fetch(url);
        const json = await response.json();
        return {
          ok: response.ok,
          available: json.available === true,
          baseUrl: json.animatedBaseUrl ?? json.baseUrl ?? json.weaponVariantBaseUrl ?? "",
        };
      } catch (error) {
        return {
          ok: false,
          available: false,
          baseUrl: "",
          error: String(error instanceof Error ? error.message : error),
        };
      }
    };
    const entries = performance.getEntriesByType("resource").map((entry) => entry.name);
    const count = (fragment) => entries.filter((url) => url.includes(fragment) && url.toLowerCase().endsWith(".png")).length;
    return {
      manifests: {
        enemyAnimated: await manifestState("/assets/characters/enemies/enemy_animated_manifest.json"),
        playerArt: await manifestState("/assets/characters/player/player_art_runtime_manifest.json"),
        vfxArt: await manifestState("/assets/vfx/vfx_runtime_manifest.json"),
      },
      enemyAnimatedPackPngs: count("/enemy-animated-pack/assets/characters/enemies/"),
      playerArtPackPngs: count("/player-art-pack/assets/characters/player/"),
      vfxPackPngs: count("/vfx-pack/assets/vfx/"),
      totalResources: entries.length,
    };
  });
  assert(resourceState.manifests.enemyAnimated.available, "tester drop enemy animated overlay manifest is not available");
  assert(resourceState.manifests.playerArt.available, "tester drop player-art overlay manifest is not available");
  assert(resourceState.manifests.vfxArt.available, "tester drop VFX overlay manifest is not available");
  assert(resourceState.playerArtPackPngs > 0, "tester drop did not request player-art optional-pack PNGs");
  assert(resourceState.vfxPackPngs > 0, "tester drop did not request VFX optional-pack PNGs");

  const actionableErrors = consoleErrors.filter((line) => !line.includes("favicon"));
  const report = {
    status: actionableErrors.length === 0 ? "pass" : "fail",
    dropRoot: toRelative(dropRoot),
    baseUrl,
    visuals: {
      menu: menuVisual,
      combat: combatVisual,
      screenshotDelta,
    },
    resourceState,
    screenshots: [toRelative(menuScreenshot), toRelative(combatScreenshot)],
    consoleErrors: actionableErrors,
  };
  await writeFile(path.join(outputDir, "tester-drop-smoke-round31.json"), `${JSON.stringify(report, null, 2)}\n`);
  if (actionableErrors.length > 0) {
    throw new Error(`tester drop smoke failed with console/page errors: ${actionableErrors.join(" | ")}`);
  }
  console.log(
    `Tester drop smoke PASS | enemy ${resourceState.enemyAnimatedPackPngs} | player ${resourceState.playerArtPackPngs} | vfx ${resourceState.vfxPackPngs} | delta ${screenshotDelta.meanAbsoluteDelta}`,
  );
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((resolve) => server.close(resolve));
}

async function startStaticServer(root, port) {
  const serverInstance = createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
      const requestedPath = decodeURIComponent(requestUrl.pathname);
      const relativePath = requestedPath === "/" ? "index.html" : requestedPath.replace(/^\/+/u, "");
      const filePath = path.resolve(root, relativePath);
      const relativeToRoot = path.relative(root, filePath);
      if (relativeToRoot.startsWith("..") || path.isAbsolute(relativeToRoot)) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
      }
      const info = await stat(filePath).catch(() => null);
      if (!info?.isFile()) {
        response.writeHead(404);
        response.end("Not found");
        return;
      }
      response.writeHead(200, { "Content-Type": contentTypeFor(filePath) });
      response.end(await readFile(filePath));
    } catch (error) {
      response.writeHead(500);
      response.end(String(error instanceof Error ? error.message : error));
    }
  });
  await new Promise((resolve, reject) => {
    serverInstance.once("error", reject);
    serverInstance.listen(port, "127.0.0.1", resolve);
  });
  return serverInstance;
}

function contentTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".js" || ext === ".mjs") return "text/javascript; charset=utf-8";
  if (ext === ".css") return "text/css; charset=utf-8";
  if (ext === ".json") return "application/json; charset=utf-8";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".mp3") return "audio/mpeg";
  if (ext === ".ogg") return "audio/ogg";
  if (ext === ".wav") return "audio/wav";
  return "application/octet-stream";
}

async function clickCanvasPoint(page, target) {
  const point = await page.evaluate(
    ({ x, y, baseWidth, baseHeight }) => {
      const canvas = document.querySelector("canvas");
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.left + (x / baseWidth) * rect.width,
        y: rect.top + (y / baseHeight) * rect.height,
      };
    },
    { x: target.x, y: target.y, baseWidth: viewport.width, baseHeight: viewport.height },
  );
  assert(point, `cannot click ${target.label}; canvas was not available`);
  await page.mouse.click(point.x, point.y);
}

async function waitForCanvasReady(page) {
  await page.waitForSelector("canvas", { timeout: 60_000 });
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect();
      return rect.width >= 640 && rect.height >= 360;
    },
    null,
    { timeout: 60_000 },
  );
}

async function waitForLoadingOverlayHidden(page) {
  await page.waitForFunction(
    () => {
      const overlay = document.getElementById("ink-wuxia-loading");
      if (!overlay) return true;
      const opacity = Number.parseFloat(window.getComputedStyle(overlay).opacity || "1");
      return overlay.classList.contains("ink-wuxia-loading--hidden") && opacity <= 0.01;
    },
    null,
    { timeout: 90_000 },
  );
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

async function compareScreenshots(aPath, bPath) {
  const [a, b] = await Promise.all([
    sharp(aPath).resize(320, 180, { fit: "fill" }).removeAlpha().raw().toBuffer(),
    sharp(bPath).resize(320, 180, { fit: "fill" }).removeAlpha().raw().toBuffer(),
  ]);
  const length = Math.min(a.length, b.length);
  let delta = 0;
  for (let index = 0; index < length; index += 1) {
    delta += Math.abs(a[index] - b[index]);
  }
  return {
    meanAbsoluteDelta: Number((delta / length / 255).toFixed(4)),
  };
}

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    const fallbackPackageJson = [
      process.env.PLAYWRIGHT_PACKAGE_JSON,
      "C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.59.1/node_modules/playwright/package.json",
      "C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json",
    ].find((candidate) => candidate && existsSync(candidate));
    if (fallbackPackageJson) {
      return createRequire(fallbackPackageJson)("playwright");
    }
    throw new Error("Playwright is not installed. Install it locally or set PLAYWRIGHT_PACKAGE_JSON.");
  }
}

function collectBrowserErrors(page, errors) {
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
}

function findChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.CHROMIUM_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

function findFreePort(startPort) {
  return new Promise((resolve, reject) => {
    const tryPort = (port) => {
      const testServer = net.createServer();
      testServer.once("error", () => tryPort(port + 1));
      testServer.once("listening", () => {
        testServer.close(() => resolve(port));
      });
      testServer.listen(port, "127.0.0.1");
    };
    try {
      tryPort(startPort);
    } catch (error) {
      reject(error);
    }
  });
}

function parseArgs(items) {
  const result = {};
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (item === "--headed") {
      result.headed = true;
    } else if (item === "--drop-root") {
      result.dropRoot = items[++index];
    } else if (item.startsWith("--drop-root=")) {
      result.dropRoot = item.slice("--drop-root=".length);
    } else if (item === "--output-dir") {
      result.outputDir = items[++index];
    } else if (item.startsWith("--output-dir=")) {
      result.outputDir = item.slice("--output-dir=".length);
    } else if (item === "--port") {
      result.port = items[++index];
    } else if (item.startsWith("--port=")) {
      result.port = item.slice("--port=".length);
    } else {
      throw new Error(`Unknown argument: ${item}`);
    }
  }
  return result;
}

function toRelative(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
