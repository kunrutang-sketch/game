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

const hudScenarios = [
  {
    id: "ink-route-defense-cue",
    nightlordId: "inkBlade",
    bossKind: "inkBladeNightlord",
    phase: 3,
    battlefieldId: "shadowAmbush",
    specialLabel: "INK STEP",
    routeNodeIds: ["ferryCrossing", "graveField", "mountainStronghold"],
    buildSkills: ["ironWall", "shockPalm"],
    routeNeedle: "渡口斜袭",
    counterNeedle: "该防/弹反",
    buildNeedle: "IRON GUARD",
    counterMethod: "parry",
  },
  {
    id: "blood-route-mobility-cue",
    nightlordId: "bloodMoonGeneral",
    bossKind: "bloodMoonGeneral",
    phase: 4,
    battlefieldId: "bloodMoonPressure",
    specialLabel: "BLOOD CLEAVE",
    routeNodeIds: ["oldTemple", "oreCave", "medicineShop"],
    buildSkills: ["shadowStep", "windStep"],
    routeNeedle: "矿洞外震",
    counterNeedle: "该闪",
    buildNeedle: "MOBILITY EDGE",
    counterMethod: "dodge",
  },
  {
    id: "abbot-route-qi-cue",
    nightlordId: "emptyTempleAbbot",
    bossKind: "emptyTempleAbbot",
    phase: 4,
    battlefieldId: "qiSeal",
    specialLabel: "PALM SEAL",
    routeNodeIds: ["nightMarket", "hundredTrades", "graveField"],
    buildSkills: ["rejuvenation", "bloodBlade"],
    routeNeedle: "乱葬显封",
    counterNeedle: "该守",
    buildNeedle: "QI SUSTAIN",
    counterMethod: "guard",
  },
];

const trialScenarios = [
  {
    trialId: "inkBladeTrial",
    nightlordId: "inkBlade",
    bossKind: "inkBladeNightlord",
    routeNeedle: "渡口斜袭",
    buildNeedle: "IRON GUARD",
    counterMethod: "parry",
  },
  {
    trialId: "bloodMoonTrial",
    nightlordId: "bloodMoonGeneral",
    bossKind: "bloodMoonGeneral",
    routeNeedle: "矿洞外震",
    buildNeedle: "MOBILITY EDGE",
    counterMethod: "dodge",
  },
  {
    trialId: "abbotTrial",
    nightlordId: "emptyTempleAbbot",
    bossKind: "emptyTempleAbbot",
    routeNeedle: "乱葬显封",
    buildNeedle: "QI SUSTAIN",
    counterMethod: "guard",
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

  const summary = await runHudCueSmoke(page, baseUrl, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runHudCueSmoke(page, baseUrl, consoleErrors) {
  const results = [];
  for (const scenario of hudScenarios) {
    results.push(await runHudScenario(page, baseUrl, scenario));
  }
  const trials = [];
  for (const scenario of trialScenarios) {
    trials.push(await runTrialScenario(page, baseUrl, scenario));
  }

  const summary = {
    scenarios: results,
    trials,
    consoleErrors,
  };
  await writeFile(path.join(outputDir, "smoke-nightlord-hud-cues.json"), `${JSON.stringify(summary, null, 2)}\n`);
  await writeFile(path.join(outputDir, "smoke-nightlord-trial-calibration.csv"), formatTrialCalibrationCsv(trials));

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(
    relevantConsoleErrors.length === 0,
    `browser console should not report errors: ${JSON.stringify(relevantConsoleErrors.slice(0, 8), null, 2)}`,
  );
  return summary;
}

async function runTrialScenario(page, baseUrl, scenario) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene", 60000);

  const trialResult = await page.evaluate(
    (trialId) => window.__inkWuxiaTest.startNightlordTrial(trialId),
    scenario.trialId,
  );
  await step(page, 360);
  const trialState = await readState(page);
  assert(trialState.boss?.kind === scenario.bossKind, `${scenario.trialId} should spawn ${scenario.bossKind}`);
  assert(
    trialState.nightlordCombat?.trialId === scenario.trialId,
    `${scenario.trialId} should expose trial id: ${JSON.stringify(trialState.nightlordCombat)}`,
  );
  assert(
    trialState.nightlordHudCues?.routeEchoLabel?.includes(scenario.routeNeedle),
    `${scenario.trialId} should expose route memory ${scenario.routeNeedle}: ${JSON.stringify(
      trialState.nightlordHudCues,
    )}`,
  );
  assert(
    trialState.nightlordHudCues?.counterplayLabel?.includes(scenario.buildNeedle),
    `${scenario.trialId} should expose trial build cue ${scenario.buildNeedle}: ${JSON.stringify(
      trialState.nightlordHudCues,
    )}`,
  );
  assert(
    trialState.nightlordHudCues?.trialCalibrationLabel?.includes("试炼"),
    `${scenario.trialId} should expose a live trial calibration HUD cue: ${JSON.stringify(
      trialState.nightlordHudCues,
    )}`,
  );

  await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
  await waitForState(page, (state) => Boolean(state.boss?.specialMove), `${scenario.trialId} special`, 6000);
  await page.evaluate((method) => window.__inkWuxiaTest.counterBossSpecial(method), scenario.counterMethod);
  await waitForState(page, (state) => state.boss?.punishMs > 0, `${scenario.trialId} punish`, 6000);
  await page.evaluate(() => window.__inkWuxiaTest.damageBoss(24, 18));
  await step(page, 160);
  const punishState = await readState(page);
  assert(
    (punishState.nightlordCombat?.counterMethods?.[scenario.counterMethod] ?? 0) >= 1,
    `${scenario.trialId} should track counter method: ${JSON.stringify(punishState.nightlordCombat)}`,
  );
  assert(
    (punishState.nightlordCombat?.punishHitsLanded ?? 0) >= 1,
    `${scenario.trialId} should track punish usage: ${JSON.stringify(punishState.nightlordCombat)}`,
  );
  assert(
    typeof punishState.nightlordCombat?.lowestQi === "number",
    `${scenario.trialId} should track lowest qi: ${JSON.stringify(punishState.nightlordCombat)}`,
  );
  const calibration = punishState.nightlordCombat?.trialCalibration;
  assert(
    calibration?.summaryLabel?.includes("校准") && Array.isArray(calibration.notes) && calibration.notes.length >= 2,
    `${scenario.trialId} should expose actionable calibration notes: ${JSON.stringify(punishState.nightlordCombat)}`,
  );
  assert(
    typeof calibration.counterRate === "number" && typeof calibration.punishConversionRate === "number",
    `${scenario.trialId} should expose numeric calibration rates: ${JSON.stringify(calibration)}`,
  );
  assert(
    punishState.nightlordHudCues?.trialCalibrationLabel?.includes("反制100%"),
    `${scenario.trialId} should update live calibration after a counter: ${JSON.stringify(
      punishState.nightlordHudCues,
    )}`,
  );

  await page.evaluate(() => window.__inkWuxiaTest.defeatPlayer("手玩试炼败北"));
  const defeatState = await waitForState(
    page,
    (state) => state.mode === "game_over",
    `${scenario.trialId} defeat`,
    6000,
  );
  assert(
    defeatState.message?.includes("手玩校准") &&
      defeatState.message?.includes("校准建议") &&
      defeatState.message?.includes("最近10秒"),
    `${scenario.trialId} settlement should include manual playtest recap: ${defeatState.message}`,
  );

  return {
    trialId: scenario.trialId,
    nightlordId: scenario.nightlordId,
    trialResult,
    trialCues: {
      initial: trialState.nightlordHudCues,
      afterPunish: punishState.nightlordHudCues,
    },
    combat: {
      trialId: punishState.nightlordCombat?.trialId,
      trialLabel: punishState.nightlordCombat?.trialLabel,
      counterMethods: punishState.nightlordCombat?.counterMethods,
      punishHitsLanded: punishState.nightlordCombat?.punishHitsLanded,
      punishDamageDealt: punishState.nightlordCombat?.punishDamageDealt,
      lowestQi: punishState.nightlordCombat?.lowestQi,
      recentEvents: punishState.nightlordCombat?.recentEvents,
      trialCalibration: calibration,
    },
    settlementLines: String(defeatState.message ?? "")
      .split("\n")
      .filter((line) => line.includes("手玩校准") || line.includes("校准建议") || line.includes("最近10秒")),
  };
}

function formatTrialCalibrationCsv(trials) {
  const rows = [
    [
      "trialId",
      "nightlordId",
      "riskLevel",
      "summaryLabel",
      "counterRate",
      "punishConversionRate",
      "topThreatLabel",
      "notes",
    ],
    ...trials.map((trial) => {
      const calibration = trial.combat?.trialCalibration ?? {};
      return [
        trial.trialId,
        trial.nightlordId,
        calibration.riskLevel ?? "",
        calibration.summaryLabel ?? "",
        calibration.counterRate ?? "",
        calibration.punishConversionRate ?? "",
        calibration.topThreatLabel ?? "",
        Array.isArray(calibration.notes) ? calibration.notes.join(" / ") : "",
      ];
    }),
  ];
  return `${rows.map((row) => row.map(csvEscape).join(",")).join("\n")}\n`;
}

function csvEscape(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

async function runHudScenario(page, baseUrl, scenario) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene", 60000);
  await step(page, 300);

  await page.evaluate((buildSkills) => {
    window.__inkWuxiaTest.resetBuild();
    buildSkills.forEach((skillId, index) => window.__inkWuxiaTest.equipRandomSkill(skillId, 3 + index));
  }, scenario.buildSkills);
  const spawnResult = await page.evaluate(
    (payload) => window.__inkWuxiaTest.spawnNightlord(payload.nightlordId, payload.routeNodeIds, payload.phase),
    scenario,
  );
  const phaseResult = await page.evaluate((phase) => window.__inkWuxiaTest.setBossPhase(phase), scenario.phase);
  await page.evaluate(() => window.__inkWuxiaTest.fortifyPlayer(999, 999, 999));
  await step(page, 360);

  const idleState = await readState(page);
  assertHudBaseline(idleState, scenario, "idle");

  const forceResult = await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
  const specialState = await waitForState(
    page,
    (state) => state.boss?.specialMove && state.nightlordHudCues?.punishLabel?.includes("出招"),
    `${scenario.id} active special cue`,
    6000,
  );
  assertHudBaseline(specialState, scenario, "special");
  assert(
    specialState.boss?.specialCounterHint,
    `${scenario.id} should expose the boss special counter hint while the special is active`,
  );
  assert(
    specialState.nightlordHudCues?.punishLabel?.includes(scenario.specialLabel),
    `${scenario.id} should show the active special label in punish cue: ${JSON.stringify(
      specialState.nightlordHudCues,
    )}`,
  );

  const counterResult = await page.evaluate(
    (method) => window.__inkWuxiaTest.counterBossSpecial(method),
    scenario.counterMethod,
  );
  const punishState = await waitForState(
    page,
    (state) => state.boss?.punishMs > 0 && state.nightlordHudCues?.punishLabel?.includes("破绽"),
    `${scenario.id} punish cue`,
    6000,
  );
  assertHudBaseline(punishState, scenario, "punish");
  assert(
    punishState.boss?.counterRewardMs > 0,
    `${scenario.id} should show a live counter reward after the expected response: ${JSON.stringify(punishState.boss)}`,
  );

  const screenshot = path.join(outputDir, `smoke-nightlord-hud-cues-${scenario.nightlordId}.png`);
  await page.screenshot({ path: screenshot, fullPage: false });
  const visual = await inspectScreenshot(screenshot);

  return {
    id: scenario.id,
    nightlordId: scenario.nightlordId,
    spawnResult,
    phaseResult,
    forceResult,
    counterResult,
    idleCues: idleState.nightlordHudCues,
    specialCues: specialState.nightlordHudCues,
    punishCues: punishState.nightlordHudCues,
    boss: {
      kind: punishState.boss?.kind,
      phase: punishState.boss?.phase,
      punishMs: punishState.boss?.punishMs,
      counterRewardMs: punishState.boss?.counterRewardMs,
      counterplay: punishState.boss?.counterplay,
    },
    visual,
    screenshot: path.relative(rootDir, screenshot),
  };
}

function assertHudBaseline(state, scenario, label) {
  const cues = state.nightlordHudCues;
  assert(state.boss?.kind === scenario.bossKind, `${scenario.id} ${label} should keep expected boss alive`);
  assert(cues, `${scenario.id} ${label} should include nightlord HUD cues`);
  assert(
    cues.battlefieldId === scenario.battlefieldId,
    `${scenario.id} ${label} should expose battlefield id ${scenario.battlefieldId}: ${JSON.stringify(cues)}`,
  );
  assert(
    cues.phaseLabel?.startsWith(`P${scenario.phase} `),
    `${scenario.id} ${label} should expose phase P${scenario.phase}: ${JSON.stringify(cues)}`,
  );
  assert(
    cues.routeEchoLabel?.includes(scenario.routeNeedle),
    `${scenario.id} ${label} should expose route memory ${scenario.routeNeedle}: ${JSON.stringify(cues)}`,
  );
  assert(
    cues.counterplayLabel?.includes(scenario.counterNeedle),
    `${scenario.id} ${label} should expose action cue ${scenario.counterNeedle}: ${JSON.stringify(cues)}`,
  );
  assert(
    cues.counterplayLabel?.includes(scenario.buildNeedle),
    `${scenario.id} ${label} should expose build cue ${scenario.buildNeedle}: ${JSON.stringify(cues)}`,
  );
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
    nightlordHudCues: state.nightlordHudCues,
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
      resolve(Boolean(response.statusCode && response.statusCode < 500));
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
    const server = net.createServer();
    server.unref();
    server.on("error", (error) => {
      if (error.code === "EADDRINUSE") {
        findFreePort(startPort + 1).then(resolve, reject);
      } else {
        reject(error);
      }
    });
    server.listen(startPort, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(address.port));
    });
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

function parseArgs(rawArgs) {
  const parsed = {};
  for (let index = 0; index < rawArgs.length; index++) {
    const arg = rawArgs[index];
    if (!arg.startsWith("--")) continue;
    const [key, inlineValue] = arg.slice(2).split("=", 2);
    const normalizedKey = key.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
    if (inlineValue !== undefined) {
      parsed[normalizedKey] = inlineValue;
    } else if (rawArgs[index + 1] && !rawArgs[index + 1].startsWith("--")) {
      parsed[normalizedKey] = rawArgs[index + 1];
      index++;
    } else {
      parsed[normalizedKey] = true;
    }
  }
  return parsed;
}
