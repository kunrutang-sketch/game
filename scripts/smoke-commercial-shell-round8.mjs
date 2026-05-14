/* global document, window */

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputDir = path.join(rootDir, "output", "commercial-shell-round8");
const baseUrl = process.env.SMOKE_URL ?? "http://127.0.0.1:5173/";

await mkdir(outputDir, { recursive: true });

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({
  headless: true,
  executablePath: findChromiumExecutable(),
});

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(() => {
    localStorage.setItem("ink-wuxia-player-art-variant", "tangmen");
    localStorage.setItem(
      "ink-wuxia-relics-v1",
      JSON.stringify({
        unlocked: ["oldMedicineGourd", "brokenSwordTassel"],
        equipped: ["oldMedicineGourd", "brokenSwordTassel"],
        fragments: 34,
        highestClear: 1,
        legacyTreasures: [],
        equippedLegacyTreasureUids: [],
        lockedLegacyTreasureUids: [],
        legacyDust: 12,
        legacyLowRarityStreak: 0,
      }),
    );
    localStorage.setItem(
      "ink-wuxia-run-history-v1",
      JSON.stringify([
        {
          cleared: true,
          insightIds: ["sharpEdge", "riverFootwork"],
          routeIds: ["mountainStronghold", "medicineShop", "ferryCrossing", "graveField"],
          nightlordId: "inkBlade",
          grade: "A",
          depthTier: 4,
          dateLabel: "2026/5/10",
        },
        {
          cleared: false,
          insightIds: ["guardingCrane"],
          routeIds: ["medicineShop", "graveField"],
          nightlordId: "inkBlade",
          grade: "B",
          depthTier: 2,
          dateLabel: "2026/5/09",
        },
      ]),
    );
    localStorage.setItem(
      "ink-wuxia-audio-settings",
      JSON.stringify({ muted: false, masterVolume: 1, sfxVolume: 0.7, musicVolume: 0.25 }),
    );
    localStorage.setItem("ink-wuxia-screen-scale-v1", "1");
    localStorage.removeItem("ink-wuxia-keybindings");
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  const menu = await waitForState(page, (state) => state.mode === "main_menu" && (state.entries?.length ?? 0) >= 4);
  assert(menu.cleanFlow === true, "main menu should report cleanFlow");
  assert(menu.debugMode === false, "default shell should not be in debug mode");
  assert(
    menu.entries.some((entry) => entry.id === "continue"),
    "main menu should include continue",
  );
  assert(
    menu.entries.some((entry) => entry.id === "newRun"),
    "main menu should include new run",
  );
  assert(
    menu.entries.some((entry) => entry.id === "settings"),
    "main menu should include settings",
  );
  assert(!(await page.locator("#ink-wuxia-dev-panel").count()), "default shell should not show dev panel");
  const menuScreenshot = path.join(outputDir, "commercial-shell-main-menu.png");
  await page.screenshot({ path: menuScreenshot, fullPage: false });
  const menuVisual = await inspectScreenshot(menuScreenshot);

  const newRunButton = getButton(menu, "newRun");
  await page.mouse.click(newRunButton.x + newRunButton.width / 2, newRunButton.y);
  const characterSelect = await waitForState(page, (state) => state.mode === "character_select");
  assert(
    characterSelect.entries.some((entry) => entry.id === "back"),
    "character select should offer back to menu",
  );
  const characterScreenshot = path.join(outputDir, "commercial-shell-character-select.png");
  await page.screenshot({ path: characterScreenshot, fullPage: false });
  const characterVisual = await inspectScreenshot(characterScreenshot);

  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  const menuAfterCharacter = await waitForState(
    page,
    (state) => state.mode === "main_menu" && state.entries?.some((entry) => entry.id === "settings"),
  );
  const settingsButton = getButton(menuAfterCharacter, "settings");
  await page.mouse.click(settingsButton.x + settingsButton.width / 2, settingsButton.y);
  let settingsPanel = await waitForState(
    page,
    (state) => state.mode === "settings" && (state.settings?.keybinds?.rows?.length ?? 0) >= 8,
  );
  assert(settingsPanel.settings.audio.sfxVolume === 0.7, "settings should read seeded sfx volume");
  assert(settingsPanel.settings.screen.scalePercent === 100, "settings should expose screen scale");
  assert(typeof settingsPanel.settings.screen.fullscreen === "boolean", "settings should expose fullscreen state");
  assert(settingsPanel.settings.gamepad.hints.length >= 4, "settings should expose concrete gamepad hints");
  assert(getKeybind(settingsPanel, "dash").keyLabel === "Space", "settings should show default dash key");

  const sfxDown = getButton(settingsPanel, "sfxDown");
  await page.mouse.click(sfxDown.x + sfxDown.width / 2, sfxDown.y);
  settingsPanel = await waitForState(
    page,
    (state) => state.mode === "settings" && state.settings?.audio?.sfxVolume < 0.7,
  );
  assert(settingsPanel.settings.audio.sfxVolume <= 0.61, "sfx down should persist lower volume");

  const rebindDash = getButton(settingsPanel, "rebindDash");
  await page.mouse.click(rebindDash.x + rebindDash.width / 2, rebindDash.y);
  await waitForState(page, (state) => state.settings?.keybinds?.pendingAction === "dash");
  await page.keyboard.press("C");
  settingsPanel = await waitForState(page, (state) => getKeybind(state, "dash")?.keyLabel === "C");
  assert(getKeybind(settingsPanel, "dash").keyCode === 67, "dash should be rebound to C");

  const resetKeybinds = getButton(settingsPanel, "resetKeybinds");
  await page.mouse.click(resetKeybinds.x + resetKeybinds.width / 2, resetKeybinds.y);
  settingsPanel = await waitForState(page, (state) => getKeybind(state, "dash")?.keyLabel === "Space");
  assert(
    settingsPanel.entries.some((entry) => entry.id === "screenScaleDown") &&
      settingsPanel.entries.some((entry) => entry.id === "screenScaleUp"),
    "settings should expose screen scale controls",
  );
  assert(
    settingsPanel.entries.some((entry) => entry.id === "fullscreen"),
    "settings should expose fullscreen control",
  );
  const settingsScreenshot = path.join(outputDir, "commercial-shell-settings.png");
  await page.screenshot({ path: settingsScreenshot, fullPage: false });
  const settingsVisual = await inspectScreenshot(settingsScreenshot);

  await page.evaluate(() => localStorage.setItem("ink-wuxia-screen-scale-v1", "1"));
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  const menuForProgress = await waitForState(
    page,
    (state) => state.mode === "main_menu" && state.entries?.some((entry) => entry.id === "progress"),
  );
  const progressButton = getButton(menuForProgress, "progress");
  await page.mouse.click(progressButton.x + progressButton.width / 2, progressButton.y);
  const progressPanel = await waitForState(
    page,
    (state) =>
      state.mode === "progress" &&
      state.progression?.saveSlot &&
      state.progression?.runHistory?.count >= 2 &&
      state.progression?.unlockPreview,
  );
  assert(progressPanel.progression.saveSlot.id === "slot-1", "progress should expose save slot");
  assert(progressPanel.progression.relicSummary.unlockedCount >= 2, "progress should summarize unlocked relics");
  assert(progressPanel.progression.runHistory.recent.length >= 2, "progress should expose run history");
  assert(progressPanel.progression.unlockPreview.nextRelicLabel, "progress should expose unlock preview");
  const progressScreenshot = path.join(outputDir, "commercial-shell-progress.png");
  await page.screenshot({ path: progressScreenshot, fullPage: false });
  const progressVisual = await inspectScreenshot(progressScreenshot);

  const fallbackReport = await exerciseErrorFallbacks(context);

  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  const debugPage = await context.newPage();
  await debugPage.goto(`${baseUrl}?debug=1`, { waitUntil: "domcontentloaded" });
  const debugState = await waitForState(debugPage, (state) => state.debugMode === true);
  assert(debugState.debugMode === true, "debug query should report debug mode");
  await debugPage.waitForSelector("#ink-wuxia-dev-panel", { timeout: 30_000 });
  await debugPage.close();

  const debugHookPage = await context.newPage();
  await debugHookPage.goto(`${baseUrl}?debug=1&player=default`, { waitUntil: "domcontentloaded" });
  await debugHookPage.waitForFunction(() => Boolean(window.__inkWuxiaTest?.resetBattle), null, { timeout: 30_000 });
  await debugHookPage.close();

  await page.goto(`${baseUrl}?player=default&onboarding=1`, { waitUntil: "domcontentloaded" });
  const onboardingStart = await startOnboardingCombatRun(page);
  assert(onboardingStart.onboarding.stepId === "movement", "onboarding should start with movement");
  await page.keyboard.down("w");
  await advance(page, 360);
  await page.keyboard.up("w");
  const onboardingAfterMove = await waitForState(page, (state) => state.onboarding?.stepId === "attack");
  await page.mouse.move(720, 360);
  await page.mouse.down();
  await advance(page, 180);
  await page.mouse.up();
  const onboardingAfterAttack = await waitForState(page, (state) => state.onboarding?.stepId === "dodge");
  await waitForState(page, (state) => state.onboarding?.stepId === "dodge" && state.player?.state === "idle");
  await page.keyboard.down("Space");
  await advance(page, 80);
  await page.keyboard.up("Space");
  await advance(page, 420);
  const onboardingAfterDodge = await waitForState(page, (state) => state.onboarding?.stepId === "skill");
  await waitForState(page, (state) => state.onboarding?.stepId === "skill" && state.player?.state === "idle");
  await page.keyboard.down("1");
  await advance(page, 120);
  await page.keyboard.up("1");
  await advance(page, 360);
  const onboardingAfterSkill = await waitForState(page, (state) => state.onboarding?.stepId === "routeChoice");
  const onboardingScreenshot = path.join(outputDir, "commercial-shell-onboarding.png");
  await page.screenshot({ path: onboardingScreenshot, fullPage: false });
  const onboardingVisual = await inspectScreenshot(onboardingScreenshot);

  const actionableErrors = consoleErrors.filter((line) => !line.includes("favicon"));
  assert(actionableErrors.length === 0, `unexpected browser errors: ${actionableErrors.join(" | ")}`);

  const report = {
    status: "pass",
    menu: {
      entries: menu.entries.map((entry) => entry.id),
      visual: menuVisual,
      screenshot: toRelative(menuScreenshot),
    },
    settings: {
      audio: settingsPanel.settings.audio,
      screen: settingsPanel.settings.screen,
      dashKey: getKeybind(settingsPanel, "dash"),
      gamepadHints: settingsPanel.settings.gamepad.hints,
      visual: settingsVisual,
      screenshot: toRelative(settingsScreenshot),
    },
    progress: {
      saveSlot: progressPanel.progression.saveSlot,
      relicSummary: progressPanel.progression.relicSummary,
      runHistory: progressPanel.progression.runHistory,
      unlockPreview: progressPanel.progression.unlockPreview,
      visual: progressVisual,
      screenshot: toRelative(progressScreenshot),
    },
    errorFallback: fallbackReport,
    characterSelect: {
      visual: characterVisual,
      screenshot: toRelative(characterScreenshot),
    },
    onboarding: {
      start: onboardingStart.onboarding,
      afterMove: onboardingAfterMove.onboarding,
      afterAttack: onboardingAfterAttack.onboarding,
      afterDodge: onboardingAfterDodge.onboarding,
      afterSkill: onboardingAfterSkill.onboarding,
      visual: onboardingVisual,
      screenshot: toRelative(onboardingScreenshot),
    },
  };
  await writeFile(path.join(outputDir, "commercial-shell-round8.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `Commercial shell smoke PASS | ${report.menu.screenshot} | ${report.settings.screenshot} | ${report.progress.screenshot} | ${report.errorFallback.startup.screenshot} | ${report.onboarding.screenshot}`,
  );
} finally {
  await browser.close();
}

async function waitForState(page, predicate, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let lastState = {};
  while (Date.now() < deadline) {
    const state = await readState(page);
    lastState = state;
    if (predicate(state)) return state;
    await page.waitForTimeout(180);
  }
  throw new Error(`Timed out waiting for expected render_game_to_text state. Last state: ${JSON.stringify(lastState)}`);
}

async function readState(page) {
  return page.evaluate(() => JSON.parse(window.render_game_to_text?.() ?? "{}"));
}

async function advance(page, ms) {
  await page.evaluate((duration) => window.advanceTime?.(duration), ms);
  await page.waitForTimeout(40);
}

async function startOnboardingCombatRun(page) {
  await page.waitForFunction(
    () => Boolean(window.__inkWuxiaTest?.restartRunWithSeed && window.__inkWuxiaTest?.resetBattle),
    null,
    { timeout: 30_000 },
  );
  await waitForState(page, (state) => state.onboarding?.active && ["combat", "resting"].includes(state.mode));
  await waitForLoadingOverlayHidden(page);
  await page.evaluate(() => window.__inkWuxiaTest.restartRunWithSeed(9109, 1, true));
  await waitForState(page, (state) => state.onboarding?.active && ["combat", "resting"].includes(state.mode));
  const resetResult = await page.evaluate(() => window.__inkWuxiaTest.resetBattle());
  assert(typeof resetResult === "string" && resetResult.length > 0, "resetBattle hook should return a status");
  return waitForState(page, (state) => state.mode === "combat" && state.onboarding?.active);
}

async function exerciseErrorFallbacks(context) {
  const startup = await captureErrorFallback(context, {
    query: { errorFallback: "startup" },
    source: "startup",
    screenshotName: "commercial-shell-error-startup.png",
  });
  const load = await captureErrorFallback(context, {
    query: { player: "default", errorFallback: "load" },
    source: "boot-load",
    screenshotName: "commercial-shell-error-load.png",
  });
  const runtime = await captureErrorFallback(context, {
    query: { player: "default", errorFallback: "runtime" },
    source: "runtime",
    screenshotName: "commercial-shell-error-runtime.png",
  });

  const debugPage = await context.newPage();
  const debugErrors = [];
  collectBrowserErrors(debugPage, debugErrors);
  await debugPage.goto(urlWithQuery(baseUrl, { debug: "1", errorFallback: "startup" }), {
    waitUntil: "domcontentloaded",
  });
  const debugState = await waitForState(
    debugPage,
    (state) => state.mode === "error_fallback" && state.debugMode === true,
  );
  assert(debugState.diagnostic?.message?.includes("Simulated startup"), "debug fallback should expose diagnostics");
  await debugPage.close();
  assertNoActionableErrors(debugErrors, "debug startup fallback");

  return {
    startup,
    load,
    runtime,
    debug: {
      source: debugState.source,
      debugMode: debugState.debugMode,
      diagnosticName: debugState.diagnostic?.name ?? null,
    },
  };
}

async function captureErrorFallback(context, { query, source, screenshotName }) {
  const fallbackPage = await context.newPage();
  const fallbackErrors = [];
  collectBrowserErrors(fallbackPage, fallbackErrors);
  await fallbackPage.goto(urlWithQuery(baseUrl, query), { waitUntil: "domcontentloaded" });
  const state = await waitForState(
    fallbackPage,
    (current) => current.mode === "error_fallback" && current.source === source,
    45_000,
  );
  assertFriendlyErrorState(state, source);
  const bodyText = await fallbackPage.locator("body").innerText();
  assertNoRawDevNoise(bodyText, `${source} body text`);
  assertNoRawDevNoise(JSON.stringify(state), `${source} text state`);
  const screenshot = path.join(outputDir, screenshotName);
  await fallbackPage.screenshot({ path: screenshot, fullPage: false });
  const visual = await inspectScreenshot(screenshot);
  await fallbackPage.close();
  assertNoActionableErrors(fallbackErrors, `${source} fallback`);

  return {
    source: state.source,
    status: state.status,
    message: state.message,
    actionLabels: state.actionLabels,
    debugMode: state.debugMode,
    visual,
    screenshot: toRelative(screenshot),
  };
}

function collectBrowserErrors(page, errors) {
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
}

function assertFriendlyErrorState(state, source) {
  assert(state.status === "visible", `${source} fallback should be visible`);
  assert(state.debugMode === false, `${source} fallback should not be in debug mode`);
  assert(state.diagnostic === null, `${source} fallback should hide diagnostics outside debug mode`);
  assert(state.message && state.message.includes("try again"), `${source} fallback should have friendly copy`);
  assert(
    Array.isArray(state.actionLabels) &&
      state.actionLabels.includes("Try Again") &&
      state.actionLabels.includes("Main Menu"),
    `${source} fallback should expose recovery actions`,
  );
}

function assertNoRawDevNoise(text, label) {
  const rawMarkers = ["Simulated", "TypeError", "ReferenceError", "Error:", "src/", "node_modules", ".ts:", "stack"];
  for (const marker of rawMarkers) {
    assert(!text.includes(marker), `${label} should not expose raw dev noise marker ${marker}`);
  }
}

function assertNoActionableErrors(errors, label) {
  const actionableErrors = errors.filter((line) => !line.includes("favicon"));
  assert(actionableErrors.length === 0, `${label} produced browser errors: ${actionableErrors.join(" | ")}`);
}

async function waitForLoadingOverlayHidden(page) {
  await page.waitForFunction(
    () => {
      const overlay = document.getElementById("ink-wuxia-loading");
      return !overlay || overlay.classList.contains("ink-wuxia-loading--hidden");
    },
    null,
    { timeout: 30_000 },
  );
}

function getButton(state, id) {
  const button = state.entries.find((entry) => entry.id === id);
  assert(button, `missing button ${id}`);
  return button;
}

function getKeybind(state, action) {
  return state.settings?.keybinds?.rows?.find((row) => row.action === action);
}

function urlWithQuery(url, query) {
  const target = new URL(url);
  for (const [key, value] of Object.entries(query)) {
    target.searchParams.set(key, value);
  }
  return target.toString();
}

async function inspectScreenshot(filePath) {
  const image = sharp(filePath);
  const stats = await image.stats();
  const metadata = await image.metadata();
  const channels = stats.channels.slice(0, 3);
  const nonDarkRatio = channels.reduce((sum, channel) => sum + channel.mean, 0) / (channels.length * 255);
  const maxChannelRange = Math.max(...channels.map((channel) => channel.max - channel.min));
  if (metadata.width < 1000 || metadata.height < 600) throw new Error(`Screenshot too small: ${filePath}`);
  if (nonDarkRatio <= 0.08) throw new Error(`Screenshot looks too dark or blank: ${filePath}`);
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
    const fallbackPackageJson = [
      process.env.PLAYWRIGHT_PACKAGE_JSON,
      "C:/Users/111/.codex/skills/develop-web-game/node_modules/playwright/package.json",
      "C:/Users/111/.codex/skills/develop-web-game/scripts/node_modules/playwright/package.json",
      "C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json",
    ].find((candidate) => candidate && existsSync(candidate));
    if (fallbackPackageJson) return createRequire(fallbackPackageJson)("playwright");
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

function toRelative(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
