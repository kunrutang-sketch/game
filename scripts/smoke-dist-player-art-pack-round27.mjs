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
const optionalPackDir = path.join(rootDir, "output", "player-art-pack-round36");
const optionalPackAssetDir = path.join(optionalPackDir, "assets", "characters", "player");
const defaultOutputRoot = path.join(rootDir, "output");
const reportFileName = "dist-player-art-pack-round30.json";
const viewport = { width: 1280, height: 720 };
const packUrlPrefix = "/player-art-pack/";
const fixedManifestPath = "/assets/characters/player/player_art_runtime_manifest.json";
const defaultPlayers = ["default", "female"];
const directPlayerFlowClicks = [
  { x: 640, y: 670, label: "confirm starting loadout" },
  { x: 640, y: 696, label: "confirm starting relic and enter combat" },
];
const previewFileNames = new Set([
  "player_run_down_artpass_v2.png",
  "player_female_run_down_artpass_v2.png",
  "player_monk_run_down_artpass_v1.png",
  "player_nun_run_down_artpass_v1.png",
  "player_tangmen_run_down_artpass_v1.png",
  "player_wudu_run_down_artpass_v1.png",
]);

const args = parseArgs(process.argv.slice(2));
const mode = args.mode ?? "missing";
const players = (args.players ?? defaultPlayers.join(","))
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);
const outputDir = path.resolve(
  rootDir,
  args.outputDir ?? path.join(defaultOutputRoot, `dist-player-art-${mode}-round30`),
);

let server = null;
let browser = null;

try {
  assert(mode === "missing" || mode === "available", `unsupported --mode ${mode}`);
  assert(players.length > 0, "at least one --players entry is required");
  assert(existsSync(distDir), "dist/ does not exist; run npm.cmd run build before this smoke.");
  if (mode === "available") {
    assert(existsSync(optionalPackAssetDir), "player art optional pack does not exist; run npm.cmd run build first.");
  }
  await mkdir(outputDir, { recursive: true });

  const baseUrl = args.url ?? (await startOverlayServer(args.port, mode));
  const { chromium } = await loadPlaywright();
  browser = await chromium.launch({
    headless: !args.headed,
    executablePath: findChromePath() ?? undefined,
  });

  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const consoleErrors = [];
  const networkUrls = [];
  const networkResponses = [];
  const playerResults = [];

  for (const playerId of players) {
    playerResults.push(
      await runPlayerSmoke(context, baseUrl, playerId, mode, consoleErrors, networkUrls, networkResponses),
    );
  }

  const networkState = summarizeRelevantNetwork(networkUrls, networkResponses);
  const actionableErrors = consoleErrors.filter((line) => !line.includes("favicon"));
  const smokeFailures = [];
  if (mode === "available") {
    if (networkState.packPngResponseCount < Math.min(64, players.length * 32)) {
      smokeFailures.push(`expected optional player pack PNG responses, got ${networkState.packPngResponseCount}`);
    }
    if (networkState.failedResponseCount > 0) {
      smokeFailures.push(
        `player art optional-pack smoke had ${networkState.failedResponseCount} failed relevant response(s)`,
      );
    }
  } else {
    if (networkState.packPngResponseCount !== 0) {
      smokeFailures.push(
        `missing-pack smoke unexpectedly loaded ${networkState.packPngResponseCount} optional player PNGs`,
      );
    }
    if (networkState.defaultPlayerRuntimePngResponseCount !== 0) {
      smokeFailures.push(
        `missing-pack smoke unexpectedly loaded ${networkState.defaultPlayerRuntimePngResponseCount} default gameplay player PNGs`,
      );
    }
  }

  const report = {
    status: actionableErrors.length === 0 && smokeFailures.length === 0 ? "pass" : "fail",
    mode,
    players,
    baseUrl,
    overlay: {
      manifestPath: fixedManifestPath,
      optionalPackDir: toRelative(optionalPackDir),
      packUrlPrefix,
    },
    playerResults,
    network: {
      ...networkState,
      relevantUrls: networkUrls.slice(0, 120),
      responses: networkResponses.slice(0, 120),
    },
    smokeFailures,
    consoleErrors: actionableErrors,
    screenshots: playerResults.map((result) => result.screenshot),
  };
  await writeFile(path.join(outputDir, reportFileName), `${JSON.stringify(report, null, 2)}\n`);

  if (smokeFailures.length > 0 || actionableErrors.length > 0) {
    throw new Error(`Dist player art ${mode} smoke failed: ${[...smokeFailures, ...actionableErrors].join(" | ")}`);
  }
  console.log(
    `Dist player art ${mode} smoke PASS | pack PNGs ${networkState.packPngResponseCount} | default runtime PNGs ${networkState.defaultPlayerRuntimePngResponseCount}`,
  );
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((resolve) => server.close(resolve));
}

async function runPlayerSmoke(context, baseUrl, playerId, activeMode, consoleErrors, networkUrls, networkResponses) {
  const page = await context.newPage();
  collectBrowserErrors(page, consoleErrors);
  collectRelevantNetworkUrls(page, networkUrls, networkResponses);

  const flowUrl = new URL(baseUrl);
  flowUrl.searchParams.set("player", playerId);
  await page.goto(flowUrl.toString(), { waitUntil: "domcontentloaded", timeout: 60_000 });
  await waitForCanvasReady(page);
  await waitForLoadingOverlayHidden(page);
  await page.waitForTimeout(900);

  const devPanelCount = await page.locator("#ink-wuxia-dev-panel").count();
  const renderGameToTextAvailable = await page.evaluate(() => typeof window.render_game_to_text === "function");
  assert(devPanelCount === 0, "dist player-art smoke must not render the dev panel");
  assert(renderGameToTextAvailable === false, "dist player-art smoke should not expose render_game_to_text");

  const stagingScreenshotPath = path.join(outputDir, `dist-player-art-${activeMode}-${playerId}-staging.png`);
  await page.screenshot({ path: stagingScreenshotPath, fullPage: false });
  const clicks = [];
  for (const clickTarget of directPlayerFlowClicks) {
    clicks.push(await clickCanvasPoint(page, clickTarget));
    await waitForCanvasReady(page);
    await waitForLoadingOverlayHidden(page);
    await page.waitForTimeout(clickTarget.label.includes("relic") ? 1300 : 900);
  }

  await page.keyboard.down("w");
  await page.waitForTimeout(360);
  await page.keyboard.up("w");
  await page.keyboard.press("Space");
  if (activeMode === "available") {
    await page.waitForFunction(
      (prefix) =>
        performance
          .getEntriesByType("resource")
          .some((entry) => entry.name.includes(prefix) && entry.name.endsWith(".png")),
      packUrlPrefix,
      { timeout: 30_000 },
    );
  } else {
    await page.waitForTimeout(700);
  }

  const screenshotPath = path.join(outputDir, `dist-player-art-${activeMode}-${playerId}.png`);
  await page.screenshot({ path: screenshotPath, fullPage: false });
  const visual = await inspectScreenshot(screenshotPath);
  const stagingToCombatDelta = await compareScreenshots(stagingScreenshotPath, screenshotPath);
  assert(
    stagingToCombatDelta.meanAbsoluteDelta > 0.08,
    `player-art staging and combat screenshots are too similar for ${playerId}: ${stagingToCombatDelta.meanAbsoluteDelta}`,
  );
  const resourceState = await page.evaluate(
    ({ prefix, previews }) => {
      const previewSet = new Set(previews);
      const resources = performance.getEntriesByType("resource").map((entry) => ({
        name: entry.name,
        transferSize: Number(entry.transferSize) || 0,
        encodedBodySize: Number(entry.encodedBodySize) || 0,
      }));
      const packPngs = resources.filter((entry) => entry.name.includes(prefix) && entry.name.endsWith(".png"));
      const defaultPlayerRuntimePngs = resources.filter((entry) => {
        if (!/\/assets\/characters\/player\/(?:weapon_variants\/)?player_.*\.png$/u.test(entry.name)) return false;
        const fileName = entry.name.split("/").pop() ?? "";
        return !previewSet.has(fileName);
      });
      return {
        resourceCount: resources.length,
        packPngCount: packPngs.length,
        packSamples: packPngs.slice(0, 12).map((entry) => entry.name),
        defaultPlayerRuntimePngCount: defaultPlayerRuntimePngs.length,
        defaultPlayerRuntimeSamples: defaultPlayerRuntimePngs.slice(0, 12).map((entry) => entry.name),
      };
    },
    { prefix: packUrlPrefix, previews: [...previewFileNames] },
  );
  await page.close();
  return {
    playerId,
    flowUrl: flowUrl.toString(),
    clicks,
    productionHooks: { renderGameToTextAvailable, devPanelCount },
    visual,
    stagingToCombatDelta,
    resources: resourceState,
    screenshot: toRelative(screenshotPath),
    stagingScreenshot: toRelative(stagingScreenshotPath),
  };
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

async function startOverlayServer(requestedPort, activeMode) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5414);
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
    return path.join(optionalPackAssetDir, "player_art_runtime_manifest.json");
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
    if (isRelevantPlayerArtUrl(url)) urls.push(url);
  });
  page.on("response", (response) => {
    const url = response.url();
    if (isRelevantPlayerArtUrl(url)) {
      responses.push({ url, status: response.status() });
    }
  });
}

function summarizeRelevantNetwork(urls, responses) {
  const packPngUrlPattern = new RegExp(`${escapeRegExp(packUrlPrefix)}.*\\.png$`, "u");
  const packPngRequestCount = urls.filter((url) => packPngUrlPattern.test(url)).length;
  const packPngResponses = responses.filter((entry) => packPngUrlPattern.test(entry.url));
  const defaultPlayerRuntimePngResponses = responses.filter((entry) => isDefaultPlayerRuntimePngUrl(entry.url));
  return {
    relevantRequestCount: urls.length,
    relevantResponseCount: responses.length,
    packPngRequestCount,
    packPngResponseCount: packPngResponses.length,
    defaultPlayerRuntimePngResponseCount: defaultPlayerRuntimePngResponses.length,
    failedResponseCount: responses.filter((entry) => entry.status >= 400).length,
  };
}

function isRelevantPlayerArtUrl(url) {
  return (
    url.includes("player_art_runtime_manifest") ||
    url.includes(packUrlPrefix) ||
    /\/assets\/characters\/player\/(?:weapon_variants\/)?player_.*\.png$/u.test(url)
  );
}

function isDefaultPlayerRuntimePngUrl(url) {
  if (!/\/assets\/characters\/player\/(?:weapon_variants\/)?player_.*\.png$/u.test(url)) return false;
  if (url.includes(packUrlPrefix)) return false;
  const fileName = url.split("/").pop() ?? "";
  return !previewFileNames.has(fileName);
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
    } else if (item === "--players") {
      result.players = items[++i];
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
