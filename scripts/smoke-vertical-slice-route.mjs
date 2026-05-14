/* global window */

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputDir = path.join(rootDir, "output", "vertical-slice-smoke");

await mkdir(outputDir, { recursive: true });

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({
  headless: true,
  executablePath: findChromiumExecutable(),
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto("http://127.0.0.1:5173/?preset=verticalSlice&player=default", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => Boolean(window.__inkWuxiaTest?.restartRunWithSeed && window.render_game_to_text),
    null,
    {
      timeout: 30_000,
    },
  );
  await restartVerticalSlice(page);

  const state = await waitForRouteChoices(page);
  const screenshot = path.join(outputDir, "vertical-slice-route-choice.png");
  await page.screenshot({ path: screenshot, fullPage: false });
  const visual = await inspectScreenshot(screenshot);
  const report = {
    status: "pass",
    routeChoices: state.routeChoices.choices.map((choice) => ({
      label: choice.label,
      rewardLabel: choice.rewardLabel,
      riskLabel: choice.riskLabel,
      buildDirectionLabel: choice.buildDirectionLabel,
    })),
    visual,
    screenshot: path.relative(rootDir, screenshot).split(path.sep).join("/"),
  };
  await writeFile(path.join(outputDir, "vertical-slice-route-choice.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Vertical slice smoke PASS | ${report.screenshot}`);
} finally {
  await browser.close();
}

async function waitForRouteChoices(page) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const state = await readState(page);
    if (state?.routeChoices?.active && state.routeChoices.choices.length === 3) return state;
    await page.waitForTimeout(250);
  }
  throw new Error("Timed out waiting for vertical-slice route choices.");
}

async function restartVerticalSlice(page) {
  let lastError = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      await page.waitForFunction(() => Boolean(window.__inkWuxiaTest?.restartRunWithSeed), null, { timeout: 10_000 });
      await page.evaluate(() => window.__inkWuxiaTest.restartRunWithSeed(9109, 1, true));
      return;
    } catch (error) {
      lastError = error;
      await page.waitForTimeout(250);
    }
  }
  throw lastError;
}

async function readState(page) {
  let lastError = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      return await page.evaluate(() => JSON.parse(window.render_game_to_text?.() ?? "{}"));
    } catch (error) {
      lastError = error;
      await page.waitForTimeout(120);
    }
  }
  throw lastError;
}

async function inspectScreenshot(filePath) {
  const image = sharp(filePath);
  const stats = await image.stats();
  const metadata = await image.metadata();
  const channels = stats.channels.slice(0, 3);
  const nonDarkRatio = channels.reduce((sum, channel) => sum + channel.mean, 0) / (channels.length * 255);
  const maxChannelRange = Math.max(...channels.map((channel) => channel.max - channel.min));
  if (metadata.width < 1000 || metadata.height < 600) throw new Error(`Screenshot too small: ${filePath}`);
  if (nonDarkRatio <= 0.04) throw new Error(`Screenshot looks too dark or blank: ${filePath}`);
  if (maxChannelRange <= 18) throw new Error(`Screenshot lacks visible contrast: ${filePath}`);
  return {
    width: metadata.width,
    height: metadata.height,
    nonDarkRatio: Number(nonDarkRatio.toFixed(4)),
    maxChannelRange,
  };
}

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    const fallbackPackageJson =
      process.env.PLAYWRIGHT_PACKAGE_JSON ??
      "C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json";
    if (existsSync(fallbackPackageJson)) return createRequire(fallbackPackageJson)("playwright");
    throw new Error("Playwright is not installed. Install it locally or set PLAYWRIGHT_PACKAGE_JSON.");
  }
}

function findChromiumExecutable() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate));
}
