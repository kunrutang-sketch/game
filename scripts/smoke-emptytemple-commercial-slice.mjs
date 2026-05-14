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
const defaultOutputDir = path.join(rootDir, "output", "emptytemple-commercial-slice");

const phaseScenarios = [
  {
    id: "p1-bell-guard-anchor",
    phase: 1,
    routeNodeIds: ["oldTemple"],
    arenaPressureId: "templeBellAnchor",
    signatureMoveId: "templePalmSeal",
  },
  {
    id: "p2-scripture-wheel-seal",
    phase: 2,
    routeNodeIds: ["oldTemple", "graveField"],
    arenaPressureId: "scriptureWheelSeal",
    signatureMoveId: "qiSealZone",
  },
  {
    id: "p3-no-self-mandala",
    phase: 3,
    routeNodeIds: ["oldTemple", "graveField", "hundredTrades"],
    arenaPressureId: "noSelfMandala",
    signatureMoveId: "qiSealAnchor",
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

  const summary = await runEmptyTempleCommercialSliceSmoke(page, baseUrl, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runEmptyTempleCommercialSliceSmoke(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene", 60000);

  const phases = [];
  for (const scenario of phaseScenarios) {
    const spawnResult = await page.evaluate(
      (payload) => window.__inkWuxiaTest.spawnNightlord("emptyTempleAbbot", payload.routeNodeIds, payload.phase),
      scenario,
    );
    await step(page, 520);
    const phaseState = await readState(page);
    assert(phaseState.boss?.kind === "emptyTempleAbbot", `${scenario.id} should spawn emptyTemple boss`);
    assert(phaseState.boss?.phase === scenario.phase, `${scenario.id} should start at P${scenario.phase}`);
    assert(
      phaseState.nightlordCommercialPhase?.phase === scenario.phase,
      `${scenario.id} should expose commercial phase: ${JSON.stringify(phaseState.nightlordCommercialPhase)}`,
    );
    assert(
      phaseState.nightlordCommercialPhase?.arenaPressureId === scenario.arenaPressureId,
      `${scenario.id} should expose arena pressure ${scenario.arenaPressureId}`,
    );
    assert(
      phaseState.nightlordCommercialPhase?.signatureMoveId === scenario.signatureMoveId,
      `${scenario.id} should expose signature ${scenario.signatureMoveId}`,
    );
    assert(
      phaseState.nightlordBattlefield?.positioningPressure?.id === "qiSealAnchor",
      `${scenario.id} should expose qi seal anchor battlefield pressure`,
    );
    assert(
      phaseState.nightlordBattlefield?.playerQiRegenMultiplier < 1,
      `${scenario.id} should expose resource-management pressure`,
    );

    await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
    const specialState = await waitForState(
      page,
      (state) => state.boss?.specialMove === "templePalmSeal",
      `${scenario.id} forced Temple Palm seal`,
      6000,
    );
    await page.evaluate(() => window.__inkWuxiaTest.counterBossSpecial("guard"));
    const punishState = await waitForState(
      page,
      (state) => state.boss?.punishMs > 0 && state.boss?.punishDamageMultiplier > 1,
      `${scenario.id} punish window`,
      6000,
    );
    await page.evaluate(() => window.__inkWuxiaTest.damageBoss(22, 18));
    await step(page, 220);

    const screenshot = path.join(outputDir, `smoke-emptytemple-commercial-${scenario.id}.png`);
    await page.screenshot({ path: screenshot, fullPage: false });
    const visual = await inspectScreenshot(screenshot);
    phases.push({
      id: scenario.id,
      phase: scenario.phase,
      spawnResult,
      specialMove: specialState.boss?.specialMove,
      commercialPhase: phaseState.nightlordCommercialPhase,
      battlefieldPressure: phaseState.nightlordBattlefield?.positioningPressure,
      punish: {
        punishMs: punishState.boss?.punishMs,
        damageMultiplier: punishState.boss?.punishDamageMultiplier,
        poiseMultiplier: punishState.boss?.punishPoiseMultiplier,
      },
      visual,
      screenshot: path.relative(rootDir, screenshot),
      screenshotFile: screenshot,
    });
  }

  const failure = await runFailureRecapCheck(page);
  const victory = await runVictoryMemoryCheck(page);

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  const matrix = await writePhaseMatrix(phases, outputDir);
  const publicPhases = phases.map((phase) => {
    const publicPhase = { ...phase };
    delete publicPhase.screenshotFile;
    return publicPhase;
  });
  const summary = {
    ok: true,
    phases: publicPhases,
    failure,
    victory,
    matrix,
  };
  await writeFile(
    path.join(outputDir, "smoke-emptytemple-commercial-slice.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
  );
  return summary;
}

async function runFailureRecapCheck(page) {
  await page.evaluate(() =>
    window.__inkWuxiaTest.spawnNightlord("emptyTempleAbbot", ["oldTemple", "graveField", "hundredTrades"], 3),
  );
  await step(page, 260);
  const defeatResult = await page.evaluate(() => window.__inkWuxiaTest.defeatPlayer("Qi seal anchor"));
  const defeatState = await waitForState(
    page,
    (state) => state.mode === "game_over" && state.matchSummary?.outcome === "defeated",
    "emptyTemple failure recap",
    8000,
  );
  assert(String(defeatState.message).includes("Failure recap:"), "defeat settlement should include failure recap");
  assert(String(defeatState.message).includes("Qi seal anchor"), "defeat recap should name the actual mechanic");
  assert(String(defeatState.message).includes("Try next:"), "defeat recap should include what to try next");
  return {
    defeatResult,
    outcome: defeatState.matchSummary?.outcome,
    lines: String(defeatState.message)
      .split("\n")
      .filter((line) => line.includes("Failure recap") || line.includes("Qi seal anchor") || line.includes("Try next")),
  };
}

async function runVictoryMemoryCheck(page) {
  const spawnResult = await page.evaluate(() =>
    window.__inkWuxiaTest.spawnNightlord("emptyTempleAbbot", ["oldTemple", "graveField", "hundredTrades"], 3),
  );
  await step(page, 260);
  await page.evaluate(() => window.__inkWuxiaTest.clearEnemies());
  const victoryState = await waitForState(
    page,
    (state) => state.mode === "game_over" && state.matchSummary?.outcome === "cleared",
    "emptyTemple victory memory",
    10000,
  );
  const memoryLine = String(victoryState.integrations?.runRecap?.nightlordMemoryLine ?? victoryState.message);
  assert(memoryLine.includes("P1 memory"), "victory recap should include an opening boss memory");
  assert(memoryLine.includes("P3 memory"), "victory recap should include final phase memory");
  assert(memoryLine.includes("anchor"), "victory recap should remember the qi anchor");
  return {
    spawnResult,
    outcome: victoryState.matchSummary?.outcome,
    lines: memoryLine.split("\n").filter((line) => line.includes("P1 memory") || line.includes("P3 memory")),
  };
}

async function writePhaseMatrix(phases, outputDir) {
  const tileWidth = 360;
  const tileHeight = 203;
  const gap = 18;
  const padding = 24;
  const headerHeight = 72;
  const width = padding * 2 + phases.length * tileWidth + Math.max(0, phases.length - 1) * gap;
  const height = headerHeight + tileHeight + padding + 38;
  const matrixPath = path.join(outputDir, "smoke-emptytemple-commercial-slice-matrix.png");
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="#17140f"/>`,
    `<text x="${padding}" y="31" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#f7ead8">EmptyTemple commercial slice smoke</text>`,
    `<text x="${padding}" y="55" font-family="Arial, sans-serif" font-size="12" fill="#d8bd83">three phases, guard punish, scripture seal, qi-anchor pressure</text>`,
  ];
  const composites = [];

  for (let index = 0; index < phases.length; index++) {
    const phase = phases[index];
    const x = padding + index * (tileWidth + gap);
    const y = headerHeight;
    svg.push(`<rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" rx="6" fill="#262114"/>`);
    svg.push(
      `<text x="${x}" y="${height - 28}" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#f7ead8">P${phase.phase} ${escapeXml(phase.commercialPhase.phaseLabel)}</text>`,
    );
    svg.push(
      `<text x="${x}" y="${height - 10}" font-family="Arial, sans-serif" font-size="11" fill="#d8bd83">${escapeXml(phase.commercialPhase.arenaPressureId)}</text>`,
    );
    composites.push({
      input: await sharp(phase.screenshotFile)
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
    message: state.message,
    boss: state.boss,
    nightlordCommercialPhase: state.nightlordCommercialPhase,
    nightlordBattlefield: state.nightlordBattlefield,
    matchSummary: state.matchSummary,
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
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5247);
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

function escapeXml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
