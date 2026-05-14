/* global document, window */

import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const optionalPackDir = path.join(rootDir, "output", "enemy-animated-art-pack-round36");
const optionalPackAssetDir = path.join(optionalPackDir, "assets", "characters", "enemies");
const defaultOutputRoot = path.join(rootDir, "output");
const reportFileName = "dist-enemy-animated-pack-round30.json";
const viewport = { width: 1280, height: 720 };
const packUrlPrefix = "/enemy-animated-pack/";
const fixedManifestPath = "/assets/characters/enemies/enemy_animated_manifest.json";
const publicDemoClicks = [
  { x: 270, y: 315, label: "new expedition menu entry" },
  { x: 640, y: 670, label: "confirm selected role" },
  { x: 640, y: 670, label: "confirm starting loadout" },
  { x: 640, y: 696, label: "confirm starting relic and enter combat" },
];

const args = parseArgs(process.argv.slice(2));
const mode = args.mode ?? "missing";
const outputDir = path.resolve(
  rootDir,
  args.outputDir ?? path.join(defaultOutputRoot, `dist-enemy-animated-${mode}-round30`),
);

let server = null;
let browser = null;

try {
  assert(mode === "missing" || mode === "available", `unsupported --mode ${mode}`);
  assert(existsSync(distDir), "dist/ does not exist; run npm.cmd run build before this smoke.");
  if (mode === "available") {
    assert(
      existsSync(optionalPackAssetDir),
      "enemy animated optional pack does not exist; run npm.cmd run build first.",
    );
  }
  await mkdir(outputDir, { recursive: true });

  const baseUrl = args.url ?? (await startOverlayServer(args.port, mode));
  const { chromium } = await loadPlaywright();
  browser = await chromium.launch({
    headless: !args.headed,
    executablePath: findChromePath() ?? undefined,
  });

  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const networkUrls = [];
  const networkResponses = [];
  collectBrowserErrors(page, consoleErrors);
  collectRelevantNetworkUrls(page, networkUrls, networkResponses);

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(650);
  const devPanelCount = await page.locator("#ink-wuxia-dev-panel").count();
  const renderGameToTextAvailable = await page.evaluate(() => typeof window.render_game_to_text === "function");
  assert(devPanelCount === 0, "dist optional-pack smoke must not render the dev panel");
  assert(renderGameToTextAvailable === false, "dist optional-pack smoke should not expose render_game_to_text");

  const menuScreenshot = path.join(outputDir, "dist-enemy-animated-menu.png");
  await page.screenshot({ path: menuScreenshot, fullPage: false });
  const menuVisual = await inspectScreenshot(menuScreenshot);

  const clicks = [];
  for (const clickTarget of publicDemoClicks) {
    clicks.push(await clickCanvasPoint(page, clickTarget));
    await waitForCanvasReady(page);
    await waitForLoadingOverlayHidden(page);
    await page.waitForTimeout(clickTarget.label.includes("relic") ? 1500 : 900);
  }

  await page.keyboard.down("w");
  await page.waitForTimeout(360);
  await page.keyboard.up("w");
  await page.keyboard.press("Space");
  await page.waitForTimeout(mode === "available" ? 1400 : 700);

  let waitedForPackResources = false;
  if (mode === "available") {
    try {
      await page.waitForFunction(
        (prefix) =>
          performance
            .getEntriesByType("resource")
            .some((entry) => entry.name.includes(prefix) && entry.name.endsWith(".png")),
        packUrlPrefix,
        { timeout: 30_000 },
      );
      waitedForPackResources = true;
    } catch {
      waitedForPackResources = false;
    }
  }

  const combatScreenshot = path.join(outputDir, "dist-enemy-animated-combat.png");
  await page.screenshot({ path: combatScreenshot, fullPage: false });
  const combatVisual = await inspectScreenshot(combatScreenshot);
  const screenshotDelta = await compareScreenshots(menuScreenshot, combatScreenshot);
  assert(
    screenshotDelta.meanAbsoluteDelta > 0.025,
    `menu and combat screenshots are too similar: ${screenshotDelta.meanAbsoluteDelta}`,
  );

  const resourceState = await page.evaluate((prefix) => {
    const resources = performance.getEntriesByType("resource").map((entry) => ({
      name: entry.name,
      transferSize: Number(entry.transferSize) || 0,
      encodedBodySize: Number(entry.encodedBodySize) || 0,
    }));
    const packPngs = resources.filter((entry) => entry.name.includes(prefix) && entry.name.endsWith(".png"));
    const defaultEnemyAnimatedPngs = resources.filter(
      (entry) =>
        !entry.name.includes(prefix) &&
        /\/assets\/characters\/enemies\/enemy_.*_(?:run|attack)_.*\.png$/u.test(entry.name),
    );
    const manifestLoads = resources.filter((entry) =>
      entry.name.endsWith("/assets/characters/enemies/enemy_animated_manifest.json"),
    );
    return {
      resourceCount: resources.length,
      packPngCount: packPngs.length,
      packTransferMb: Number(
        (
          packPngs.reduce((sum, entry) => sum + (Number(entry.transferSize) || Number(entry.encodedBodySize) || 0), 0) /
          1024 /
          1024
        ).toFixed(2),
      ),
      packSamples: packPngs.slice(0, 12).map((entry) => entry.name),
      defaultEnemyAnimatedPngCount: defaultEnemyAnimatedPngs.length,
      manifestLoadCount: manifestLoads.length,
    };
  }, packUrlPrefix);
  const networkState = summarizeRelevantNetwork(networkUrls, networkResponses);

  const actionableErrors = consoleErrors.filter((line) => !line.includes("favicon"));
  const smokeFailures = [];
  if (mode === "available") {
    if (networkState.packPngResponseCount < 32) {
      smokeFailures.push(`expected optional pack PNG responses, got ${networkState.packPngResponseCount}`);
    }
    if (networkState.failedResponseCount > 0) {
      smokeFailures.push(`optional pack smoke had ${networkState.failedResponseCount} failed relevant response(s)`);
    }
  } else {
    if (networkState.packPngResponseCount !== 0) {
      smokeFailures.push(
        `missing-pack smoke unexpectedly loaded ${networkState.packPngResponseCount} optional pack PNGs`,
      );
    }
    if (networkState.defaultEnemyAnimatedPngResponseCount !== 0) {
      smokeFailures.push(
        `missing-pack smoke unexpectedly loaded ${networkState.defaultEnemyAnimatedPngResponseCount} default run/attack PNGs`,
      );
    }
  }
  const report = {
    status: actionableErrors.length === 0 && smokeFailures.length === 0 ? "pass" : "fail",
    mode,
    baseUrl,
    overlay: {
      manifestPath: fixedManifestPath,
      optionalPackDir: toRelative(optionalPackDir),
      packUrlPrefix,
    },
    flow: { clicks },
    productionHooks: {
      renderGameToTextAvailable,
      devPanelCount,
    },
    visuals: {
      menu: menuVisual,
      combat: combatVisual,
      screenshotDelta,
    },
    resources: resourceState,
    network: {
      waitedForPackResources,
      ...networkState,
      relevantUrls: networkUrls.slice(0, 80),
      responses: networkResponses.slice(0, 80),
    },
    smokeFailures,
    consoleErrors: actionableErrors,
    screenshots: [toRelative(menuScreenshot), toRelative(combatScreenshot)],
  };
  await writeFile(path.join(outputDir, reportFileName), `${JSON.stringify(report, null, 2)}\n`);

  if (smokeFailures.length > 0 || actionableErrors.length > 0) {
    throw new Error(`Dist enemy animated ${mode} smoke failed: ${[...smokeFailures, ...actionableErrors].join(" | ")}`);
  }
  console.log(
    `Dist enemy animated ${mode} smoke PASS | pack PNGs ${networkState.packPngResponseCount} | delta ${screenshotDelta.meanAbsoluteDelta}`,
  );
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((resolve) => server.close(resolve));
}

async function startOverlayServer(requestedPort, activeMode) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5404);
  server = createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
      const filePath = resolveRequestPath(requestUrl.pathname, activeMode);
      const info = await stat(filePath).catch(() => null);
      const resolvedPath = info?.isFile() ? filePath : path.join(distDir, "index.html");
      const body = await readFile(resolvedPath);
      response.writeHead(200, { "Content-Type": contentTypeFor(resolvedPath), "Cache-Control": "no-store" });
      response.end(body);
    } catch (error) {
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end(error instanceof Error ? error.message : String(error));
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return `http://127.0.0.1:${port}/`;
}

function resolveRequestPath(pathname, activeMode) {
  const decodedPath = decodeURIComponent(pathname);
  if (activeMode === "available" && decodedPath === fixedManifestPath) {
    return path.join(optionalPackAssetDir, "enemy_animated_manifest.json");
  }
  if (decodedPath.startsWith(packUrlPrefix)) {
    const relative = decodedPath.slice(packUrlPrefix.length);
    return safeJoin(optionalPackDir, relative);
  }
  const relativeDistPath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  return safeJoin(distDir, relativeDistPath);
}

function safeJoin(root, relativePath) {
  const resolved = path.resolve(root, relativePath);
  assert(resolved === root || resolved.startsWith(`${root}${path.sep}`), `unsafe path: ${relativePath}`);
  return resolved;
}

function contentTypeFor(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  switch (extension) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
      return "text/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml";
    case ".mp3":
      return "audio/mpeg";
    case ".ogg":
      return "audio/ogg";
    case ".wav":
      return "audio/wav";
    default:
      return "application/octet-stream";
  }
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
        canvasWidth: rect.width,
        canvasHeight: rect.height,
      };
    },
    { x: target.x, y: target.y, baseWidth: viewport.width, baseHeight: viewport.height },
  );
  assert(point, `cannot click ${target.label}; canvas was not available`);
  await page.mouse.click(point.x, point.y);
  return {
    label: target.label,
    baseX: target.x,
    baseY: target.y,
    clickX: Number(point.x.toFixed(1)),
    clickY: Number(point.y.toFixed(1)),
    canvasWidth: Number(point.canvasWidth.toFixed(1)),
    canvasHeight: Number(point.canvasHeight.toFixed(1)),
  };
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
  for (let index = 0; index < length; index++) {
    delta += Math.abs(a[index] - b[index]);
  }
  return {
    meanAbsoluteDelta: Number((delta / length / 255).toFixed(4)),
  };
}

function findFreePort(startPort) {
  return new Promise((resolve, reject) => {
    const tryPort = (port) => {
      const probe = net.createServer();
      probe.once("error", () => tryPort(port + 1));
      probe.once("listening", () => {
        probe.close(() => resolve(port));
      });
      probe.listen(port, "127.0.0.1");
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
    const fallbackPackageJson = [
      process.env.PLAYWRIGHT_PACKAGE_JSON,
      "C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.59.1/node_modules/playwright/package.json",
      "C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json",
    ].find((candidate) => candidate && existsSync(candidate));
    if (fallbackPackageJson) return createRequire(fallbackPackageJson)("playwright");
    throw new Error("Playwright is not installed. Install it locally or set PLAYWRIGHT_PACKAGE_JSON.");
  }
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

function collectBrowserErrors(page, errors) {
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
}

function collectRelevantNetworkUrls(page, urls, responses) {
  page.on("request", (request) => {
    const url = request.url();
    if (isRelevantEnemyAnimatedUrl(url)) urls.push(url);
  });
  page.on("response", (response) => {
    const url = response.url();
    if (isRelevantEnemyAnimatedUrl(url)) {
      responses.push({ url, status: response.status() });
    }
  });
}

function summarizeRelevantNetwork(urls, responses) {
  const packPngUrlPattern = new RegExp(`${escapeRegExp(packUrlPrefix)}.*\\.png$`, "u");
  const defaultEnemyAnimatedPngPattern = /\/assets\/characters\/enemies\/enemy_.*_(?:run|attack)_.*\.png$/u;
  const packPngRequestCount = urls.filter((url) => packPngUrlPattern.test(url)).length;
  const packPngResponses = responses.filter((entry) => packPngUrlPattern.test(entry.url));
  const defaultEnemyAnimatedPngResponses = responses.filter(
    (entry) => !entry.url.includes(packUrlPrefix) && defaultEnemyAnimatedPngPattern.test(entry.url),
  );
  return {
    relevantRequestCount: urls.length,
    relevantResponseCount: responses.length,
    packPngRequestCount,
    packPngResponseCount: packPngResponses.length,
    defaultEnemyAnimatedPngResponseCount: defaultEnemyAnimatedPngResponses.length,
    failedResponseCount: responses.filter((entry) => entry.status >= 400).length,
  };
}

function isRelevantEnemyAnimatedUrl(url) {
  return (
    url.includes("enemy_animated_manifest") ||
    url.includes(packUrlPrefix) ||
    /\/assets\/characters\/enemies\/enemy_.*_(?:run|attack)_.*\.png$/u.test(url)
  );
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseArgs(items) {
  const result = {};
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item === "--headed") {
      result.headed = true;
    } else if (item === "--keep-server") {
      result.keepServer = true;
    } else if (item === "--mode") {
      result.mode = items[++i];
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

function toRelative(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
