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
const optionalPackDir = path.join(rootDir, "output", "vfx-art-pack-round36");
const optionalPackAssetDir = path.join(optionalPackDir, "assets", "vfx");
const defaultOutputRoot = path.join(rootDir, "output");
const reportFileName = "dist-vfx-pack-round30.json";
const viewport = { width: 1280, height: 720 };
const packUrlPrefix = "/vfx-pack/";
const fixedManifestPath = "/assets/vfx/vfx_runtime_manifest.json";
const publicDemoClicks = [
  { x: 270, y: 315, label: "new expedition menu entry" },
  { x: 640, y: 670, label: "confirm selected role" },
  { x: 640, y: 670, label: "confirm starting loadout" },
  { x: 640, y: 696, label: "confirm starting relic and enter combat" },
];

const args = parseArgs(process.argv.slice(2));
const mode = args.mode ?? "missing";
const outputDir = path.resolve(rootDir, args.outputDir ?? path.join(defaultOutputRoot, `dist-vfx-${mode}-round30`));

let server = null;
let browser = null;

try {
  assert(mode === "missing" || mode === "available", `unsupported --mode ${mode}`);
  assert(existsSync(distDir), "dist/ does not exist; run npm.cmd run build before this smoke.");
  if (mode === "available") {
    assert(existsSync(optionalPackAssetDir), "VFX optional pack does not exist; run npm.cmd run build first.");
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
  await page.waitForTimeout(700);

  const menuScreenshot = path.join(outputDir, "dist-vfx-menu.png");
  await page.screenshot({ path: menuScreenshot, fullPage: false });

  const clicks = [];
  for (const clickTarget of publicDemoClicks) {
    clicks.push(await clickCanvasPoint(page, clickTarget));
    await waitForCanvasReady(page);
    await waitForLoadingOverlayHidden(page);
    await page.waitForTimeout(clickTarget.label.includes("relic") ? 1400 : 900);
  }

  await page.keyboard.down("w");
  await page.waitForTimeout(360);
  await page.keyboard.up("w");
  await page.keyboard.press("Space");
  if (mode === "available") {
    await page.waitForFunction(
      (prefix) =>
        performance
          .getEntriesByType("resource")
          .filter((entry) => entry.name.includes(prefix) && entry.name.endsWith(".png")).length >= 40,
      packUrlPrefix,
      { timeout: 30_000 },
    );
  } else {
    await page.waitForTimeout(900);
  }

  const combatScreenshot = path.join(outputDir, "dist-vfx-combat.png");
  await page.screenshot({ path: combatScreenshot, fullPage: false });
  const visual = {
    menu: await inspectScreenshot(menuScreenshot),
    combat: await inspectScreenshot(combatScreenshot),
    screenshotDelta: await compareScreenshots(menuScreenshot, combatScreenshot),
  };
  const productionHooks = {
    renderGameToTextAvailable: await page.evaluate(() => typeof window.render_game_to_text === "function"),
    devPanelCount: await page.locator("#ink-wuxia-dev-panel").count(),
  };
  const resourceState = await page.evaluate(
    ({ prefix }) => {
      const resources = performance.getEntriesByType("resource").map((entry) => entry.name);
      return {
        resourceCount: resources.length,
        packPngCount: resources.filter((name) => name.includes(prefix) && name.endsWith(".png")).length,
        defaultVfxPngCount: resources.filter(
          (name) => !name.includes(prefix) && /\/assets\/vfx\/(?!vfx_runtime_manifest\.json)[^/]+\.png$/u.test(name),
        ).length,
      };
    },
    { prefix: packUrlPrefix },
  );

  const networkState = summarizeRelevantNetwork(networkUrls, networkResponses);
  const actionableErrors = consoleErrors.filter((line) => !line.includes("favicon"));
  const smokeFailures = [];
  if (productionHooks.devPanelCount !== 0) smokeFailures.push("dist VFX smoke must not render the dev panel");
  if (productionHooks.renderGameToTextAvailable)
    smokeFailures.push("dist VFX smoke should not expose render_game_to_text");
  if (visual.screenshotDelta.meanAbsoluteDelta <= 0.08) {
    smokeFailures.push(`menu and combat screenshots are too similar: ${visual.screenshotDelta.meanAbsoluteDelta}`);
  }
  if (mode === "available") {
    if (networkState.packPngResponseCount < 40) {
      smokeFailures.push(`expected optional VFX pack PNG responses, got ${networkState.packPngResponseCount}`);
    }
    if (networkState.defaultVfxPngResponseCount !== 0) {
      smokeFailures.push(`available-pack smoke loaded ${networkState.defaultVfxPngResponseCount} default VFX PNGs`);
    }
    if (networkState.failedResponseCount > 0) {
      smokeFailures.push(`VFX optional-pack smoke had ${networkState.failedResponseCount} failed relevant response(s)`);
    }
  } else {
    if (networkState.packPngResponseCount !== 0) {
      smokeFailures.push(
        `missing-pack smoke unexpectedly loaded ${networkState.packPngResponseCount} optional VFX PNGs`,
      );
    }
    if (networkState.defaultVfxPngResponseCount !== 0) {
      smokeFailures.push(
        `missing-pack smoke unexpectedly loaded ${networkState.defaultVfxPngResponseCount} default VFX PNGs`,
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
    productionHooks,
    visual,
    resources: resourceState,
    network: {
      ...networkState,
      relevantUrls: networkUrls.slice(0, 140),
      responses: networkResponses.slice(0, 140),
    },
    smokeFailures,
    consoleErrors: actionableErrors,
    screenshots: [toRelative(menuScreenshot), toRelative(combatScreenshot)],
  };
  await writeFile(path.join(outputDir, reportFileName), `${JSON.stringify(report, null, 2)}\n`);

  if (smokeFailures.length > 0 || actionableErrors.length > 0) {
    throw new Error(`Dist VFX ${mode} smoke failed: ${[...smokeFailures, ...actionableErrors].join(" | ")}`);
  }
  console.log(
    `Dist VFX ${mode} smoke PASS | pack PNGs ${networkState.packPngResponseCount} | delta ${visual.screenshotDelta.meanAbsoluteDelta}`,
  );
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((resolve) => server.close(resolve));
}

async function startOverlayServer(requestedPort, activeMode) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5424);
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
  if (activeMode === "available" && pathname === fixedManifestPath) {
    return path.join(optionalPackAssetDir, "vfx_runtime_manifest.json");
  }
  if (pathname.startsWith(packUrlPrefix)) {
    return resolveSafePath(optionalPackDir, pathname.slice(packUrlPrefix.length));
  }
  return resolveSafePath(distDir, pathname);
}

function resolveSafePath(baseDir, requestPath) {
  const normalizedRequest = decodeURIComponent(requestPath).replace(/^\/+/, "");
  const resolved = path.resolve(baseDir, normalizedRequest);
  if (!resolved.startsWith(path.resolve(baseDir))) {
    throw new Error(`Refusing to serve path outside ${baseDir}: ${requestPath}`);
  }
  return resolved;
}

function collectRelevantNetworkUrls(page, urls, responses) {
  page.on("request", (request) => {
    const url = request.url();
    if (isRelevantVfxUrl(url)) urls.push(url);
  });
  page.on("response", (response) => {
    const url = response.url();
    if (isRelevantVfxUrl(url)) responses.push({ url, status: response.status() });
  });
}

function isRelevantVfxUrl(url) {
  return url.includes("/assets/vfx/") || url.includes(packUrlPrefix);
}

function summarizeRelevantNetwork(urls, responses) {
  const packPngRequestCount = urls.filter((url) => url.includes(packUrlPrefix) && url.endsWith(".png")).length;
  const packPngResponseCount = responses.filter(
    (entry) => entry.url.includes(packUrlPrefix) && entry.url.endsWith(".png"),
  ).length;
  const defaultVfxPngResponseCount = responses.filter(
    (entry) =>
      !entry.url.includes(packUrlPrefix) && /\/assets\/vfx\/(?!vfx_runtime_manifest\.json)[^/]+\.png$/u.test(entry.url),
  ).length;
  const failedResponseCount = responses.filter((entry) => entry.status >= 400).length;
  return {
    relevantRequestCount: urls.length,
    relevantResponseCount: responses.length,
    packPngRequestCount,
    packPngResponseCount,
    defaultVfxPngResponseCount,
    manifestLoadCount: responses.filter((entry) => entry.url.endsWith(fixedManifestPath)).length,
    failedResponseCount,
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

async function waitForCanvasReady(page) {
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      return Boolean(canvas && canvas.width > 0 && canvas.height > 0);
    },
    null,
    { timeout: 30_000 },
  );
}

async function waitForLoadingOverlayHidden(page) {
  await page.waitForFunction(
    () => {
      const overlay = document.querySelector("#ink-wuxia-loading-overlay");
      return !overlay || overlay.getAttribute("aria-hidden") === "true" || overlay.classList.contains("is-hidden");
    },
    null,
    { timeout: 60_000 },
  );
}

async function inspectScreenshot(filePath) {
  const image = sharp(filePath);
  const metadata = await image.metadata();
  const stats = await image.stats();
  const channels = stats.channels ?? [];
  const maxChannelRange = Math.max(...channels.map((channel) => channel.max - channel.min));
  const { data, info } = await image.greyscale().raw().toBuffer({ resolveWithObject: true });
  let nonDark = 0;
  for (const value of data) {
    if (value > 32) nonDark++;
  }
  return {
    width: metadata.width ?? info.width,
    height: metadata.height ?? info.height,
    nonDarkRatio: Number((nonDark / Math.max(1, data.length)).toFixed(4)),
    maxChannelRange,
  };
}

async function compareScreenshots(aPath, bPath) {
  const a = await sharp(aPath).resize(viewport.width, viewport.height).greyscale().raw().toBuffer();
  const b = await sharp(bPath).resize(viewport.width, viewport.height).greyscale().raw().toBuffer();
  let total = 0;
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) total += Math.abs(a[i] - b[i]);
  return { meanAbsoluteDelta: Number((total / Math.max(1, length) / 255).toFixed(4)) };
}

function collectBrowserErrors(page, errors) {
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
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
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    `${process.env.LOCALAPPDATA ?? ""}/Google/Chrome/Application/chrome.exe`,
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

function findFreePort(startPort) {
  return new Promise((resolve) => {
    const tryPort = (port) => {
      const tester = net.createServer();
      tester.once("error", () => tryPort(port + 1));
      tester.once("listening", () => {
        tester.close(() => resolve(port));
      });
      tester.listen(port, "127.0.0.1");
    };
    tryPort(startPort);
  });
}

function contentTypeFor(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".html") return "text/html; charset=utf-8";
  if (extension === ".js") return "text/javascript; charset=utf-8";
  if (extension === ".css") return "text/css; charset=utf-8";
  if (extension === ".json") return "application/json; charset=utf-8";
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  if (extension === ".svg") return "image/svg+xml";
  return "application/octet-stream";
}

function parseArgs(items) {
  const result = {};
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item === "--mode") result.mode = items[++i];
    else if (item === "--output-dir") result.outputDir = items[++i];
    else if (item === "--port") result.port = items[++i];
    else if (item === "--url") result.url = items[++i];
    else if (item === "--headed") result.headed = true;
  }
  return result;
}

function toRelative(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
