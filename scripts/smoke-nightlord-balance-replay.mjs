/* global window */

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultOutputDir = path.join(rootDir, "output");

const replayScenarios = [
  {
    id: "ink-defense",
    nightlordId: "inkBlade",
    bossKind: "inkBladeNightlord",
    specialMoveId: "inkShadowStep",
    followupId: "shadowChain",
    counterMethod: "parry",
    phase: 3,
    routeNodeIds: ["ferryCrossing", "graveField", "mountainStronghold"],
    buildSkills: ["ironWall", "shockPalm"],
    expectedCounterplay: "IRON GUARD",
  },
  {
    id: "ink-neutral",
    nightlordId: "inkBlade",
    bossKind: "inkBladeNightlord",
    specialMoveId: "inkShadowStep",
    followupId: "shadowChain",
    counterMethod: null,
    phase: 3,
    routeNodeIds: ["ferryCrossing", "graveField", "mountainStronghold"],
    buildSkills: [],
    expectedCounterplay: null,
  },
  {
    id: "blood-mobility",
    nightlordId: "bloodMoonGeneral",
    bossKind: "bloodMoonGeneral",
    specialMoveId: "bloodMoonCleave",
    followupId: "bloodAftershock",
    counterMethod: "dodge",
    phase: 4,
    routeNodeIds: ["oldTemple", "oreCave", "medicineShop"],
    buildSkills: ["shadowStep", "windStep"],
    expectedCounterplay: "MOBILITY EDGE",
  },
  {
    id: "blood-neutral",
    nightlordId: "bloodMoonGeneral",
    bossKind: "bloodMoonGeneral",
    specialMoveId: "bloodMoonCleave",
    followupId: "bloodAftershock",
    counterMethod: null,
    phase: 4,
    routeNodeIds: ["oldTemple", "oreCave", "medicineShop"],
    buildSkills: [],
    expectedCounterplay: null,
  },
  {
    id: "abbot-qi",
    nightlordId: "emptyTempleAbbot",
    bossKind: "emptyTempleAbbot",
    specialMoveId: "templePalmSeal",
    followupId: "qiSealZone",
    counterMethod: "guard",
    phase: 4,
    routeNodeIds: ["nightMarket", "hundredTrades", "graveField"],
    buildSkills: ["rejuvenation", "bloodBlade"],
    expectedCounterplay: "QI SUSTAIN",
  },
  {
    id: "abbot-neutral",
    nightlordId: "emptyTempleAbbot",
    bossKind: "emptyTempleAbbot",
    specialMoveId: "templePalmSeal",
    followupId: "qiSealZone",
    counterMethod: null,
    phase: 4,
    routeNodeIds: ["nightMarket", "hundredTrades", "graveField"],
    buildSkills: [],
    expectedCounterplay: null,
  },
];

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
const headed = Boolean(args.headed);
const keepServer = Boolean(args.keepServer);
const replayDurationMs = Number(args.durationMs ?? 60000);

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

  const summary = await runBalanceReplaySmoke(page, baseUrl, consoleErrors, replayDurationMs);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runBalanceReplaySmoke(page, baseUrl, consoleErrors, durationMs) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene");

  const results = [];
  for (const scenario of replayScenarios) {
    results.push(await runReplayScenario(page, scenario, durationMs));
  }

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  assertCounterplayComparisons(results);
  const json = path.join(outputDir, "smoke-nightlord-balance-replay.json");
  const csv = path.join(outputDir, "smoke-nightlord-balance-replay.csv");
  await writeFile(json, JSON.stringify({ durationMs, results, summary: summarizeReplayResults(results) }, null, 2));
  await writeFile(csv, formatReplayCsv(results), "utf8");
  const matrix = await writeReplayMatrix(results, outputDir);

  return {
    ok: true,
    durationMs,
    summary: summarizeReplayResults(results),
    results: results.map((result) => {
      const publicResult = { ...result };
      delete publicResult.screenshotFile;
      return publicResult;
    }),
    json: path.relative(rootDir, json),
    csv: path.relative(rootDir, csv),
    matrix,
  };
}

async function runReplayScenario(page, scenario, durationMs) {
  const buildSummary = await page.evaluate((skills) => {
    window.__inkWuxiaTest.resetBuild();
    skills.forEach((skillId, index) => window.__inkWuxiaTest.equipRandomSkill(skillId, 3 + index));
    return window.__inkWuxiaTest.getBuildSummary();
  }, scenario.buildSkills);

  const spawnResult = await page.evaluate(
    (payload) => window.__inkWuxiaTest.spawnNightlord(payload.nightlordId, payload.routeNodeIds, payload.phase),
    scenario,
  );
  await page.evaluate((phase) => window.__inkWuxiaTest.setBossPhase(phase), scenario.phase);
  await stabilizeBossForReplay(page, await readState(page), scenario, true);
  await fortifyPlayerForReplay(page);
  await step(page, 420);

  let elapsedMs = 0;
  let forceAttempts = 0;
  let correctCounters = 0;
  let punishAttacks = 0;
  let bossStabilizations = 0;
  let playerRecoveries = 0;
  let lastForceAt = -9999;
  let lastPunishAttackAt = -9999;

  while (elapsedMs < durationMs) {
    const state = await readState(page);
    if (!state.boss || state.mode === "game_over") break;
    bossStabilizations += await stabilizeBossForReplay(page, state, scenario, true);
    playerRecoveries += await recoverPlayerForReplay(page, state);
    if (scenario.counterMethod && state.boss.specialMove && state.boss.counterRewardMs <= 0) {
      await page.evaluate((method) => window.__inkWuxiaTest.counterBossSpecial(method), scenario.counterMethod);
      correctCounters++;
      bossStabilizations += await stabilizeBossForReplay(page, await readState(page), scenario, true);
      await step(page, 120);
      playerRecoveries += await recoverPlayerForReplay(page, await readState(page));
    }

    const canForce =
      !state.boss.specialMove &&
      state.boss.punishMs <= 0 &&
      state.boss.comboMs <= 0 &&
      elapsedMs - lastForceAt >= getReplayForceCadenceMs(scenario);
    if (canForce) {
      await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
      forceAttempts++;
      lastForceAt = elapsedMs;
      await step(page, 120);
      if (scenario.counterMethod) {
        await page.evaluate((method) => window.__inkWuxiaTest.counterBossSpecial(method), scenario.counterMethod);
        correctCounters++;
        bossStabilizations += await stabilizeBossForReplay(page, await readState(page), scenario, true);
        playerRecoveries += await recoverPlayerForReplay(page, await readState(page));
      }
    }

    const afterAction = await readState(page);
    if (
      afterAction.boss?.punishMs > 180 &&
      afterAction.boss.health > afterAction.boss.maxHealth * getReplayPunishAttackFloorRatio(scenario) &&
      elapsedMs - lastPunishAttackAt >= 520
    ) {
      bossStabilizations += await stabilizeBossForReplay(page, afterAction, scenario, true);
      await page.evaluate(() => window.__inkWuxiaTest.damageBoss(0, 1));
      punishAttacks++;
      lastPunishAttackAt = elapsedMs;
      bossStabilizations += await stabilizeBossForReplay(page, await readState(page), scenario, true);
    }

    await step(page, 180);
    playerRecoveries += await recoverPlayerForReplay(page, await readState(page));
    elapsedMs += 180;
  }

  const finalState = await readState(page);
  assert(elapsedMs >= durationMs, `${scenario.id} should complete the ${durationMs}ms replay window`);
  assert(finalState.boss?.kind === scenario.bossKind, `${scenario.id} should keep expected boss alive`);
  assert(
    (finalState.nightlordCombat?.specialCasts?.[scenario.specialMoveId] ?? 0) >= 2,
    `${scenario.id} should cast specials repeatedly: ${JSON.stringify(finalState.nightlordCombat)}`,
  );
  if (scenario.counterMethod) {
    assert(
      (finalState.nightlordCombat?.counterRewards?.[`${scenario.specialMoveId}:${scenario.counterMethod}`] ?? 0) >= 2,
      `${scenario.id} should reward repeated correct counters: ${JSON.stringify(finalState.nightlordCombat)}`,
    );
    assert(
      finalState.boss?.counterplay?.labels?.some((label) => String(label).includes(scenario.expectedCounterplay)),
      `${scenario.id} should expose build counterplay labels: ${JSON.stringify(finalState.boss?.counterplay)}`,
    );
  } else {
    assert(
      (finalState.nightlordCombat?.comboFollowups?.[scenario.followupId] ?? 0) >= 1,
      `${scenario.id} should show uncanceled followups: ${JSON.stringify(finalState.nightlordCombat)}`,
    );
  }

  const screenshot = path.join(outputDir, `smoke-nightlord-balance-replay-${scenario.id}.png`);
  await page.screenshot({ path: screenshot, fullPage: false });
  const visual = await inspectScreenshot(screenshot);

  return {
    id: scenario.id,
    nightlordId: scenario.nightlordId,
    bossKind: scenario.bossKind,
    routeNodeIds: scenario.routeNodeIds,
    buildSkills: scenario.buildSkills,
    buildSummary,
    spawnResult,
    elapsedMs,
    forceAttempts,
    correctCounters,
    punishAttacks,
    bossStabilizations,
    playerRecoveries,
    routePressure: finalState.nightlordRoutePressure,
    battlefield: finalState.nightlordBattlefield,
    counterplay: finalState.boss?.counterplay ?? null,
    boss: finalState.boss,
    combat: finalState.nightlordCombat,
    visual,
    screenshot: path.relative(rootDir, screenshot),
    screenshotFile: screenshot,
  };
}

function getReplayForceCadenceMs(scenario) {
  switch (scenario.nightlordId) {
    case "inkBlade":
      return 2100;
    case "bloodMoonGeneral":
      return 3300;
    case "emptyTempleAbbot":
      return 2900;
    default:
      return 2800;
  }
}

async function stabilizeBossForReplay(page, state, scenario, force = false) {
  const boss = state.boss;
  if (!boss?.maxHealth || boss.health <= 0) return 0;
  const targetRatio = getReplayTargetHealthRatio(scenario);
  const currentRatio = boss.health / boss.maxHealth;
  const floorRatio = Math.max(0.06, targetRatio * 0.88);
  const ceilingRatio = getReplayPhaseCeilingRatio(scenario);
  if (!force && currentRatio >= floorRatio && currentRatio <= ceilingRatio) return 0;
  await page.evaluate(
    (health) => window.__inkWuxiaTest.setBossHealth(health),
    Math.round(boss.maxHealth * targetRatio),
  );
  return 1;
}

async function recoverPlayerForReplay(page, state) {
  if (!state.player) return 0;
  await fortifyPlayerForReplay(page);
  return 1;
}

async function fortifyPlayerForReplay(page) {
  await page.evaluate(() => {
    const testApi = window.__inkWuxiaTest;
    if (typeof testApi.fortifyPlayer === "function") {
      testApi.fortifyPlayer(50000, 12000, 1800);
    } else {
      testApi.recoverPlayer();
    }
  });
}

function getReplayTargetHealthRatio(scenario) {
  if (scenario.nightlordId === "inkBlade" && scenario.phase >= 3) return 0.328;
  if (scenario.nightlordId === "bloodMoonGeneral" && scenario.phase >= 4) return 0.178;
  if (scenario.nightlordId === "emptyTempleAbbot" && scenario.phase >= 4) return 0.248;
  return 0.45;
}

function getReplayPhaseCeilingRatio(scenario) {
  if (scenario.nightlordId === "inkBlade" && scenario.phase >= 3) return 0.32;
  if (scenario.nightlordId === "bloodMoonGeneral" && scenario.phase >= 4) return 0.17;
  if (scenario.nightlordId === "emptyTempleAbbot" && scenario.phase >= 4) return 0.24;
  return 0.7;
}

function getReplayPunishAttackFloorRatio(scenario) {
  return Math.max(0.05, getReplayTargetHealthRatio(scenario) * 0.62);
}

function assertCounterplayComparisons(results) {
  for (const prefix of ["ink", "blood", "abbot"]) {
    const tuned = results.find(
      (result) => result.id === `${prefix}-${prefix === "abbot" ? "qi" : prefix === "blood" ? "mobility" : "defense"}`,
    );
    const neutral = results.find((result) => result.id === `${prefix}-neutral`);
    assert(tuned && neutral, `${prefix} replay pair missing`);
    assert(
      tuned.combat.averagePunishWindowMs >= neutral.combat.averagePunishWindowMs,
      `${prefix} advantaged build should not shorten punish windows`,
    );
    if (prefix === "abbot") {
      assert(
        tuned.counterplay.followupQiDrainMultiplier < neutral.counterplay.followupQiDrainMultiplier,
        "abbot qi build should reduce seal drain",
      );
    }
    if (prefix === "blood") {
      assert(
        tuned.counterplay.followupRadiusMultiplier < neutral.counterplay.followupRadiusMultiplier,
        "blood mobility build should reduce aftershock radius",
      );
    }
  }
}

function summarizeReplayResults(results) {
  return {
    rows: results.length,
    averagePunishWindowMs: Math.round(
      results.reduce((sum, result) => sum + result.combat.averagePunishWindowMs, 0) / Math.max(1, results.length),
    ),
    specialCasts: sumCountMaps(results.map((result) => result.combat.specialCasts)),
    comboFollowups: sumCountMaps(results.map((result) => result.combat.comboFollowups)),
    counterRewards: sumCountMaps(results.map((result) => result.combat.counterRewards)),
    playerHitsTaken: results.reduce((sum, result) => sum + result.combat.playerHitsTaken, 0),
    playerDamageTaken: results.reduce((sum, result) => sum + result.combat.playerDamageTaken, 0),
  };
}

function sumCountMaps(items) {
  const result = {};
  for (const item of items) {
    for (const [key, value] of Object.entries(item ?? {})) {
      result[key] = (result[key] ?? 0) + Number(value);
    }
  }
  return result;
}

function formatReplayCsv(results) {
  const header = [
    "id",
    "nightlordId",
    "buildSkills",
    "routeNodeIds",
    "specialCasts",
    "comboFollowups",
    "counterRewards",
    "averagePunishWindowMs",
    "playerHitsTaken",
    "playerDamageTaken",
    "pressure",
  ];
  const lines = results.map((result) =>
    [
      result.id,
      result.nightlordId,
      result.buildSkills.join("|"),
      result.routeNodeIds.join("|"),
      Object.values(result.combat.specialCasts ?? {}).reduce((sum, value) => sum + Number(value), 0),
      Object.values(result.combat.comboFollowups ?? {}).reduce((sum, value) => sum + Number(value), 0),
      Object.values(result.combat.counterRewards ?? {}).reduce((sum, value) => sum + Number(value), 0),
      result.combat.averagePunishWindowMs,
      result.combat.playerHitsTaken,
      result.combat.playerDamageTaken,
      result.battlefield?.finalPressureScore ?? 0,
    ]
      .map(formatCsvCell)
      .join(","),
  );
  return `${header.join(",")}\n${lines.join("\n")}\n`;
}

function formatCsvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function writeReplayMatrix(results, outputDir) {
  const tileWidth = 320;
  const tileHeight = 180;
  const gap = 14;
  const padding = 22;
  const headerHeight = 72;
  const columns = 3;
  const rows = Math.ceil(results.length / columns);
  const width = padding * 2 + columns * tileWidth + (columns - 1) * gap;
  const height = headerHeight + rows * tileHeight + Math.max(0, rows - 1) * gap + padding + 34;
  const matrixPath = path.join(outputDir, "smoke-nightlord-balance-replay-matrix.png");
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="#15110d"/>`,
    `<text x="${padding}" y="31" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#f7ead8">Nightlord balance replay</text>`,
    `<text x="${padding}" y="55" font-family="Arial, sans-serif" font-size="12" fill="#b7a38c">scripted 60s loops, route pressure, build counterplay, punish output</text>`,
  ];
  const composites = [];

  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = padding + column * (tileWidth + gap);
    const y = headerHeight + row * (tileHeight + gap);
    svg.push(`<rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" rx="6" fill="#251d16"/>`);
    svg.push(
      `<text x="${x + 8}" y="${y + tileHeight - 24}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#f7ead8">${escapeXml(result.id)}</text>`,
    );
    svg.push(
      `<text x="${x + 8}" y="${y + tileHeight - 8}" font-family="Arial, sans-serif" font-size="10" fill="#b7a38c">${escapeXml(
        `${result.forceAttempts} specials / ${result.correctCounters} counters / ${result.punishAttacks} hits`,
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

async function inspectScreenshot(filePath) {
  const { data, info } = await sharp(filePath)
    .resize({ width: 160, height: 90, fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channelMin = [255, 255, 255];
  const channelMax = [0, 0, 0];
  let nonDarkPixels = 0;
  const pixelCount = info.width * info.height;

  for (let index = 0; index < data.length; index += info.channels) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const luminance = (r + g + b) / 3;
    if (luminance > 18) nonDarkPixels++;
    channelMin[0] = Math.min(channelMin[0], r);
    channelMin[1] = Math.min(channelMin[1], g);
    channelMin[2] = Math.min(channelMin[2], b);
    channelMax[0] = Math.max(channelMax[0], r);
    channelMax[1] = Math.max(channelMax[1], g);
    channelMax[2] = Math.max(channelMax[2], b);
  }

  const nonDarkRatio = nonDarkPixels / pixelCount;
  const maxChannelRange = Math.max(
    channelMax[0] - channelMin[0],
    channelMax[1] - channelMin[1],
    channelMax[2] - channelMin[2],
  );
  assert(nonDarkRatio > 0.04, `screenshot looks too dark or blank: ${filePath}`);
  assert(maxChannelRange > 18, `screenshot lacks visible contrast: ${filePath}`);

  return {
    nonDarkRatio: Number(nonDarkRatio.toFixed(3)),
    maxChannelRange,
  };
}

async function waitForTestApi(page) {
  await page.waitForFunction(
    () =>
      typeof window.render_game_to_text === "function" &&
      typeof window.advanceTime === "function" &&
      typeof window.__inkWuxiaTest === "object",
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
  await page.evaluate((durationMs) => window.advanceTime(durationMs), ms);
}

function compactWaitState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    wave: state.wave,
    message: state.message,
    nightlord: state.nightlord,
    nightlordCombat: state.nightlordCombat,
    boss: state.boss,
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
    } else if (item === "--duration-ms" || item === "--durationMs") {
      result.durationMs = items[++i];
    } else if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++i];
    }
  }
  return result;
}
