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

const scenarios = [
  {
    nightlordId: "inkBlade",
    bossKind: "inkBladeNightlord",
    specialMoveId: "inkShadowStep",
    specialLabel: "INK STEP",
    counterHint: "招架可破 / 格挡不掉血",
    counterWindow: "parry",
    canBlock: true,
    canParry: true,
    punishWindowMs: 620,
    punishDamageMultiplier: 1.08,
    punishPoiseMultiplier: 1.18,
    followupId: "shadowChain",
    counterMethod: "parry",
    counterRewardLabel: "影袭弹反",
    counterPunishBonusMs: 360,
    counterDamageMultiplier: 1.16,
    counterPoiseMultiplier: 1.34,
    phase: 3,
    expectedPhases: [1, 2, 3],
    routeNodeIds: ["ferryCrossing", "graveField", "mountainStronghold"],
  },
  {
    nightlordId: "bloodMoonGeneral",
    bossKind: "bloodMoonGeneral",
    specialMoveId: "bloodMoonCleave",
    specialLabel: "BLOOD CLEAVE",
    counterHint: "闪避躲斩 / 收招追击",
    counterWindow: "dodge",
    canBlock: false,
    canParry: false,
    punishWindowMs: 1040,
    punishDamageMultiplier: 1.16,
    punishPoiseMultiplier: 1.34,
    followupId: "bloodAftershock",
    counterMethod: "dodge",
    counterRewardLabel: "闪出血月",
    counterPunishBonusMs: 420,
    counterDamageMultiplier: 1.22,
    counterPoiseMultiplier: 1.5,
    phase: 4,
    expectedPhases: [1, 2, 3, 4],
    routeNodeIds: ["oldTemple", "oreCave", "medicineShop"],
  },
  {
    nightlordId: "emptyTempleAbbot",
    bossKind: "emptyTempleAbbot",
    specialMoveId: "templePalmSeal",
    specialLabel: "PALM SEAL",
    counterHint: "格挡稳住 / 掌后反击",
    counterWindow: "guard",
    canBlock: true,
    canParry: true,
    punishWindowMs: 760,
    punishDamageMultiplier: 1.1,
    punishPoiseMultiplier: 1.28,
    followupId: "qiSealZone",
    counterMethod: "guard",
    counterRewardLabel: "守中回息",
    counterPunishBonusMs: 340,
    counterDamageMultiplier: 1.16,
    counterPoiseMultiplier: 1.4,
    phase: 4,
    expectedPhases: [1, 2, 3, 4],
    routeNodeIds: ["nightMarket", "hundredTrades", "graveField"],
  },
];

const balanceRouteProfiles = [
  {
    id: "stable",
    label: "未改写",
    routeNodeIds: [],
  },
  {
    id: "adds",
    label: "增援压力",
    routeNodeIds: ["mountainStronghold", "ferryCrossing", "graveField"],
  },
  {
    id: "body",
    label: "体魄压力",
    routeNodeIds: ["oldTemple", "medicineShop", "oreCave"],
  },
  {
    id: "chaos",
    label: "高险混合",
    routeNodeIds: ["nightMarket", "hundredTrades", "graveField"],
  },
];

const balancePhases = [2, 3, 4];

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

  const summary = await runNightlordSpecialsSmoke(page, baseUrl, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (browser) await browser.close();
  if (serverProcess && !keepServer) stopServer(serverProcess);
}

async function runNightlordSpecialsSmoke(page, baseUrl, consoleErrors) {
  await page.goto(withPlayerParam(baseUrl), { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitForTestApi(page);
  await waitForState(page, (snapshot) => snapshot.mode !== "booting" && Boolean(snapshot.player), "game scene", 60000);

  const results = [];
  for (const scenario of scenarios) {
    const spawnResult = await page.evaluate(
      (payload) => window.__inkWuxiaTest.spawnNightlord(payload.nightlordId, payload.routeNodeIds, payload.phase),
      scenario,
    );
    await wait(500);

    const spawnedState = await readState(page);
    assert(spawnedState.boss?.kind === scenario.bossKind, `${scenario.nightlordId} should spawn ${scenario.bossKind}`);
    assert(spawnedState.nightlord?.id === scenario.nightlordId, `${scenario.nightlordId} HUD state should be active`);

    const phaseResults = [];
    for (const expectedPhase of scenario.expectedPhases) {
      const phaseResult = await page.evaluate((phase) => window.__inkWuxiaTest.setBossPhase(phase), expectedPhase);
      await wait(180);
      const phaseState = await readState(page);
      assert(
        phaseState.boss?.phase === expectedPhase,
        `${scenario.nightlordId} should enter P${expectedPhase}: ${JSON.stringify(phaseState.boss)}`,
      );
      phaseResults.push({
        phase: expectedPhase,
        result: phaseResult,
        boss: phaseState.boss,
      });
    }

    const forceResult = await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
    assert(
      String(forceResult).includes(scenario.specialLabel),
      `${scenario.nightlordId} force result should mention ${scenario.specialLabel}: ${forceResult}`,
    );
    await wait(260);

    const specialState = await readState(page);
    assert(
      ["windup", "strike", "recover"].includes(specialState.boss?.state),
      `${scenario.nightlordId} should enter a visible attack state: ${JSON.stringify(specialState.boss)}`,
    );
    assert(
      specialState.boss?.specialMove === scenario.specialMoveId ||
        String(specialState.message ?? "").includes(scenario.specialLabel),
      `${scenario.nightlordId} should expose ${scenario.specialMoveId}: ${JSON.stringify({
        boss: specialState.boss,
        message: specialState.message,
      })}`,
    );
    assert(
      specialState.boss?.specialCounterHint === scenario.counterHint ||
        String(specialState.message ?? "").includes(scenario.counterHint),
      `${scenario.nightlordId} should show counter hint ${scenario.counterHint}: ${JSON.stringify({
        message: specialState.message,
        boss: specialState.boss,
      })}`,
    );
    assert(
      specialState.boss?.specialCounterWindow === scenario.counterWindow,
      `${scenario.nightlordId} should expose ${scenario.counterWindow} counter window: ${JSON.stringify(
        specialState.boss,
      )}`,
    );
    assert(
      specialState.boss?.specialCanBlock === scenario.canBlock,
      `${scenario.nightlordId} blockability should be ${scenario.canBlock}: ${JSON.stringify(specialState.boss)}`,
    );
    assert(
      specialState.boss?.specialCanParry === scenario.canParry,
      `${scenario.nightlordId} parryability should be ${scenario.canParry}: ${JSON.stringify(specialState.boss)}`,
    );

    const screenshot = path.join(outputDir, `smoke-nightlord-special-${scenario.nightlordId}.png`);
    await page.screenshot({ path: screenshot, fullPage: false });
    const visual = await inspectScreenshot(screenshot);

    const punishState = await waitForState(
      page,
      (state) =>
        state.boss?.kind === scenario.bossKind &&
        state.boss?.punishMs > 0 &&
        state.boss?.punishDamageMultiplier > 1 &&
        state.boss?.punishPoiseMultiplier > 1,
      `${scenario.nightlordId} punish window`,
      6000,
    );
    assert(
      ["recover", "chase"].includes(punishState.boss?.state),
      `${scenario.nightlordId} should expose a recover/chase punish opening: ${JSON.stringify(punishState.boss)}`,
    );
    assert(
      String(punishState.message ?? "").includes("破绽：伤害x") && String(punishState.message ?? "").includes("削韧x"),
      `${scenario.nightlordId} should show punish reward hint: ${JSON.stringify({
        message: punishState.message,
        boss: punishState.boss,
      })}`,
    );
    assert(
      punishState.boss?.punishMs <= scenario.punishWindowMs,
      `${scenario.nightlordId} punish window should be bounded by ${scenario.punishWindowMs}ms: ${JSON.stringify(
        punishState.boss,
      )}`,
    );
    assertClose(
      punishState.boss?.punishDamageMultiplier,
      scenario.punishDamageMultiplier,
      `${scenario.nightlordId} punish damage multiplier`,
    );
    assertClose(
      punishState.boss?.punishPoiseMultiplier,
      scenario.punishPoiseMultiplier,
      `${scenario.nightlordId} punish poise multiplier`,
    );

    const punishScreenshot = path.join(outputDir, `smoke-nightlord-punish-${scenario.nightlordId}.png`);
    await page.screenshot({ path: punishScreenshot, fullPage: false });
    const punishVisual = await inspectScreenshot(punishScreenshot);
    const comboState = await waitForState(
      page,
      (state) => (state.nightlordCombat?.comboFollowups?.[scenario.followupId] ?? 0) >= 1,
      `${scenario.nightlordId} phase followup`,
      6000,
    );
    assert(
      comboState.nightlordCombat?.specialCasts?.[scenario.specialMoveId] >= 1,
      `${scenario.nightlordId} balance stats should count special casts: ${JSON.stringify(comboState.nightlordCombat)}`,
    );
    assert(
      comboState.nightlordCombat?.averagePunishWindowMs >= Math.floor(scenario.punishWindowMs * 0.8),
      `${scenario.nightlordId} balance stats should track average punish window: ${JSON.stringify(
        comboState.nightlordCombat,
      )}`,
    );

    results.push({
      nightlordId: scenario.nightlordId,
      bossKind: scenario.bossKind,
      specialMoveId: scenario.specialMoveId,
      spawnResult,
      phaseResults,
      forceResult,
      boss: specialState.boss,
      punish: {
        boss: punishState.boss,
        visual: punishVisual,
        screenshot: path.relative(rootDir, punishScreenshot),
      },
      balance: comboState.nightlordCombat,
      visual,
      screenshot: path.relative(rootDir, screenshot),
      screenshotFile: screenshot,
      punishScreenshotFile: punishScreenshot,
    });
  }

  const counters = await runCounterRewardChecks(page, outputDir);
  const realInputs = await runRealInputCounterChecks(page, outputDir);
  const balanceMatrix = await runBalanceMatrixChecks(page, outputDir);
  const settlements = await runSettlementChecks(page, outputDir);

  const relevantConsoleErrors = consoleErrors.filter((text) => !text.includes("404"));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  const matrix = await writeNightlordSpecialMatrix(results, outputDir);
  const publicResults = results.map((result) => {
    const publicResult = { ...result };
    delete publicResult.screenshotFile;
    delete publicResult.punishScreenshotFile;
    return publicResult;
  });
  const scenarioScreenshots = publicResults.flatMap((result) => [result.screenshot, result.punish.screenshot]);
  const balance = summarizeNightlordBalance(publicResults, counters, realInputs, balanceMatrix.rows, settlements);

  return {
    ok: true,
    scenarios: publicResults,
    counters,
    realInputs,
    balanceMatrix,
    balance,
    settlements,
    screenshots: [
      ...scenarioScreenshots,
      ...counters.map((result) => result.screenshot),
      ...realInputs.map((result) => result.screenshot),
      ...settlements.map((result) => result.screenshot),
    ],
    matrix,
  };
}

async function runCounterRewardChecks(page, outputDir) {
  const results = [];
  for (const scenario of scenarios) {
    const spawnResult = await page.evaluate(
      (payload) => window.__inkWuxiaTest.spawnNightlord(payload.nightlordId, payload.routeNodeIds, payload.phase),
      scenario,
    );
    await wait(360);
    const forceResult = await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
    assert(
      String(forceResult).includes(scenario.specialLabel),
      `${scenario.nightlordId} counter setup should force ${scenario.specialLabel}: ${forceResult}`,
    );
    const counterResult = await page.evaluate(
      (method) => window.__inkWuxiaTest.counterBossSpecial(method),
      scenario.counterMethod,
    );
    assert(
      String(counterResult).includes(scenario.counterRewardLabel),
      `${scenario.nightlordId} should accept ${scenario.counterMethod} counter: ${counterResult}`,
    );
    const counterPunishState = await waitForState(
      page,
      (state) =>
        state.boss?.kind === scenario.bossKind &&
        state.boss?.punishMs > 0 &&
        state.boss?.punishDamageMultiplier > scenario.punishDamageMultiplier &&
        state.boss?.punishPoiseMultiplier > scenario.punishPoiseMultiplier,
      `${scenario.nightlordId} counter reward punish`,
      6000,
    );
    assert(
      counterPunishState.boss?.punishMs <= scenario.punishWindowMs + scenario.counterPunishBonusMs,
      `${scenario.nightlordId} counter punish should be bounded: ${JSON.stringify(counterPunishState.boss)}`,
    );
    assertClose(
      counterPunishState.boss?.punishDamageMultiplier,
      scenario.counterDamageMultiplier,
      `${scenario.nightlordId} counter punish damage multiplier`,
    );
    assertClose(
      counterPunishState.boss?.punishPoiseMultiplier,
      scenario.counterPoiseMultiplier,
      `${scenario.nightlordId} counter punish poise multiplier`,
    );
    assert(
      (counterPunishState.nightlordCombat?.counterRewards?.[`${scenario.specialMoveId}:${scenario.counterMethod}`] ??
        0) >= 1,
      `${scenario.nightlordId} balance stats should count counter rewards: ${JSON.stringify(
        counterPunishState.nightlordCombat,
      )}`,
    );
    await wait(Math.max(700, scenario.counterPunishBonusMs));
    const afterCounterState = await readState(page);
    assert(
      (afterCounterState.nightlordCombat?.comboFollowups?.[scenario.followupId] ?? 0) === 0,
      `${scenario.nightlordId} correct counter should cancel phase followup: ${JSON.stringify(
        afterCounterState.nightlordCombat,
      )}`,
    );

    const screenshot = path.join(outputDir, `smoke-nightlord-counter-${scenario.nightlordId}.png`);
    await page.screenshot({ path: screenshot, fullPage: false });
    const visual = await inspectScreenshot(screenshot);
    results.push({
      nightlordId: scenario.nightlordId,
      counterMethod: scenario.counterMethod,
      counterResult,
      spawnResult,
      boss: counterPunishState.boss,
      balance: afterCounterState.nightlordCombat,
      visual,
      screenshot: path.relative(rootDir, screenshot),
    });
  }
  return results;
}

async function runRealInputCounterChecks(page, outputDir) {
  const results = [];
  for (const scenario of scenarios) {
    await releaseCounterKeys(page);
    const spawnResult = await page.evaluate(
      (payload) => window.__inkWuxiaTest.spawnNightlord(payload.nightlordId, payload.routeNodeIds, payload.phase),
      scenario,
    );
    await wait(360);
    const forceResult = await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
    assert(
      String(forceResult).includes(scenario.specialLabel),
      `${scenario.nightlordId} real input setup should force ${scenario.specialLabel}: ${forceResult}`,
    );

    const setupState = await readState(page);
    assert(
      setupState.boss?.specialCounterHint === scenario.counterHint ||
        String(setupState.message ?? "").includes(scenario.counterHint),
      `${scenario.nightlordId} real input setup should show counter hint: ${JSON.stringify({
        message: setupState.message,
        boss: setupState.boss,
      })}`,
    );

    await performRealCounterInput(page, scenario);
    const counterState = await waitForState(
      page,
      (state) =>
        state.boss?.kind === scenario.bossKind &&
        (state.nightlordCombat?.counterRewards?.[`${scenario.specialMoveId}:${scenario.counterMethod}`] ?? 0) >= 1 &&
        state.boss?.punishMs > 0,
      `${scenario.nightlordId} real ${scenario.counterMethod} input counter`,
      7000,
    );
    await releaseCounterKeys(page);

    assert(
      counterState.boss?.punishDamageMultiplier >= scenario.counterDamageMultiplier - 0.02,
      `${scenario.nightlordId} real input should receive counter damage reward: ${JSON.stringify(counterState.boss)}`,
    );
    assert(
      counterState.boss?.punishPoiseMultiplier >= scenario.counterPoiseMultiplier - 0.02,
      `${scenario.nightlordId} real input should receive counter poise reward: ${JSON.stringify(counterState.boss)}`,
    );

    const screenshot = path.join(outputDir, `smoke-nightlord-real-input-${scenario.nightlordId}.png`);
    await page.screenshot({ path: screenshot, fullPage: false });
    const visual = await inspectScreenshot(screenshot);
    results.push({
      nightlordId: scenario.nightlordId,
      counterMethod: scenario.counterMethod,
      inputPath: getRealInputPathLabel(scenario.counterMethod),
      spawnResult,
      forceResult,
      boss: counterState.boss,
      balance: counterState.nightlordCombat,
      visual,
      screenshot: path.relative(rootDir, screenshot),
    });
  }
  await releaseCounterKeys(page);
  return results;
}

async function performRealCounterInput(page, scenario) {
  const setupState = await readState(page);
  const windupMs = Math.max(0, Number(setupState.boss?.stateMs ?? getFallbackRealInputWindupMs(scenario)));
  await aimPointerTowardBoss(page, 0);
  switch (scenario.counterMethod) {
    case "dodge":
      await wait(Math.max(90, windupMs - 115));
      await aimPointerTowardBoss(page);
      await page.keyboard.press("Space", { delay: 70 });
      await wait(90);
      return;
    case "parry":
      await wait(Math.max(20, windupMs - 60));
      await aimPointerTowardBoss(page, 0);
      await page.keyboard.down("Shift");
      await wait(120);
      return;
    case "guard":
      await aimPointerTowardBoss(page);
      await page.keyboard.down("Shift");
      await wait(Math.max(180, Math.min(980, windupMs + 220)));
      return;
  }
}

async function aimPointerTowardBoss(page, settleMs = 35) {
  const state = await readState(page);
  const player = state.player;
  const boss = state.enemies?.find((enemy) => enemy.isBoss) ?? state.boss;
  if (!player || !boss || typeof boss.x !== "number" || typeof boss.y !== "number") return;

  const dx = boss.x - player.x;
  const dy = boss.y - player.y;
  const length = Math.hypot(dx, dy);
  if (length <= 0.001) return;

  await page.evaluate(() => window.__inkWuxiaTest.aimPlayerAtBoss?.(1400));
  const viewport = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.mouse.move(
    viewport.width / 2 + (dx / length) * Math.min(280, viewport.width * 0.32),
    viewport.height / 2 + (dy / length) * Math.min(210, viewport.height * 0.32),
  );
  if (settleMs > 0) await wait(settleMs);
}

function getFallbackRealInputWindupMs(scenario) {
  switch (scenario.counterMethod) {
    case "parry":
      return 245;
    case "dodge":
      return 820;
    case "guard":
      return 560;
    default:
      return 360;
  }
}

async function releaseCounterKeys(page) {
  await page.keyboard.up("Shift").catch(() => {});
  await page.keyboard.up("Space").catch(() => {});
}

function getRealInputPathLabel(counterMethod) {
  switch (counterMethod) {
    case "dodge":
      return "keyboard Space dash";
    case "parry":
      return "keyboard Shift timed parry";
    case "guard":
      return "keyboard Shift guard hold";
    default:
      return "keyboard";
  }
}

async function runBalanceMatrixChecks(page, outputDir) {
  const rows = [];

  for (const scenario of scenarios) {
    for (const profile of balanceRouteProfiles) {
      for (const phase of balancePhases) {
        await releaseCounterKeys(page);
        const spawnResult = await page.evaluate(
          (payload) => window.__inkWuxiaTest.spawnNightlord(payload.nightlordId, payload.routeNodeIds, payload.phase),
          {
            nightlordId: scenario.nightlordId,
            routeNodeIds: profile.routeNodeIds,
            phase,
          },
        );
        await wait(220);
        const phaseResult = await page.evaluate((value) => window.__inkWuxiaTest.setBossPhase(value), phase);
        await wait(120);
        const forceResult = await page.evaluate(() => window.__inkWuxiaTest.forceBossSpecial());
        assert(
          String(forceResult).includes(scenario.specialLabel),
          `${scenario.nightlordId}/${profile.id}/P${phase} should force ${scenario.specialLabel}: ${forceResult}`,
        );
        await wait(120);
        const counterResult = await page.evaluate(
          (method) => window.__inkWuxiaTest.counterBossSpecial(method),
          scenario.counterMethod,
        );
        assert(
          String(counterResult).includes(scenario.counterRewardLabel),
          `${scenario.nightlordId}/${profile.id}/P${phase} should counter ${scenario.specialLabel}: ${counterResult}`,
        );

        const state = await waitForState(
          page,
          (snapshot) =>
            snapshot.boss?.kind === scenario.bossKind &&
            snapshot.boss?.punishMs > 0 &&
            (snapshot.nightlordCombat?.counterRewards?.[`${scenario.specialMoveId}:${scenario.counterMethod}`] ?? 0) >=
              1,
          `${scenario.nightlordId}/${profile.id}/P${phase} balance row`,
          7000,
        );
        const liveAdds = (state.enemies ?? []).filter((enemy) => !enemy.isBoss).length;
        rows.push({
          nightlordId: scenario.nightlordId,
          bossKind: scenario.bossKind,
          routeProfileId: profile.id,
          routeProfileLabel: profile.label,
          routeNodeIds: profile.routeNodeIds,
          phase: state.boss?.phase ?? phase,
          phaseResult,
          spawnResult,
          forceResult,
          counterResult,
          addCount: liveAdds,
          bossMaxHealth: state.boss?.maxHealth ?? 0,
          finalPressure: state.nightlordBattlefield?.finalPressureScore ?? 0,
          battlefieldLabel: state.nightlordBattlefield?.label ?? "",
          specialCasts: state.nightlordCombat?.specialCasts?.[scenario.specialMoveId] ?? 0,
          counterSuccesses:
            state.nightlordCombat?.counterRewards?.[`${scenario.specialMoveId}:${scenario.counterMethod}`] ?? 0,
          averagePunishWindowMs: state.nightlordCombat?.averagePunishWindowMs ?? 0,
          playerHitsTaken: state.nightlordCombat?.playerHitsTaken ?? 0,
          playerDamageTaken: state.nightlordCombat?.playerDamageTaken ?? 0,
          dangerPhase: state.nightlordCombat?.dangerPhase ?? null,
        });
      }
    }
  }

  const expectedRows = scenarios.length * balanceRouteProfiles.length * balancePhases.length;
  assert(rows.length === expectedRows, `balance matrix should have ${expectedRows} rows: received ${rows.length}`);
  assert(
    rows.every((row) => row.specialCasts >= 1),
    `balance matrix rows should count specials: ${JSON.stringify(rows)}`,
  );
  assert(
    rows.every((row) => row.counterSuccesses >= 1),
    `balance matrix rows should count counter successes: ${JSON.stringify(rows)}`,
  );
  const stableAddAverage = average(rows.filter((row) => row.routeProfileId === "stable").map((row) => row.addCount));
  const routedAddAverage = average(rows.filter((row) => row.routeProfileId !== "stable").map((row) => row.addCount));
  assert(
    rows.some((row) => row.addCount > 0) && routedAddAverage > stableAddAverage,
    `balance matrix should show route-driven add pressure above stable phase summons: ${JSON.stringify(rows)}`,
  );

  const summary = summarizeBalanceMatrixRows(rows);
  const matrixFile = path.join(outputDir, "smoke-nightlord-balance-matrix.json");
  const csvFile = path.join(outputDir, "smoke-nightlord-balance-matrix.csv");
  await writeFile(matrixFile, JSON.stringify({ rows, summary }, null, 2), "utf8");
  await writeFile(csvFile, formatBalanceMatrixCsv(rows), "utf8");

  return {
    rowCount: rows.length,
    phases: balancePhases,
    routeProfiles: balanceRouteProfiles.map(({ id, label, routeNodeIds }) => ({ id, label, routeNodeIds })),
    summary,
    rows,
    json: path.relative(rootDir, matrixFile),
    csv: path.relative(rootDir, csvFile),
  };
}

async function runSettlementChecks(page, outputDir) {
  const victorySpawn = await page.evaluate(() =>
    window.__inkWuxiaTest.spawnNightlord("bloodMoonGeneral", ["oldTemple", "oreCave", "medicineShop"], 4),
  );
  await wait(260);
  await page.evaluate(() => window.__inkWuxiaTest.clearEnemies());
  const victoryState = await waitForState(
    page,
    (state) => state.mode === "game_over" && state.matchSummary?.outcome === "cleared",
    "Nightlord victory settlement",
    12000,
  );
  assert(String(victoryState.message).includes("终战胜利"), `victory message should include final win context`);
  assert(String(victoryState.message).includes("Match Summary"), `victory message should include match summary`);
  assert(String(victoryState.message).includes("路线代价"), `victory message should include route cost`);
  assert(String(victoryState.message).includes("路线复盘"), `victory message should include route recap`);
  assert(String(victoryState.message).includes("危险峰值"), `victory message should include danger peak`);
  assert(String(victoryState.message).includes("夜主交锋"), `victory message should include combat recap`);
  const victoryScreenshot = path.join(outputDir, "smoke-nightlord-settlement-victory.png");
  await page.screenshot({ path: victoryScreenshot, fullPage: false });
  const victoryVisual = await inspectScreenshot(victoryScreenshot);

  const defeatSetup = await page.evaluate(() => ({
    spawnResult: window.__inkWuxiaTest.spawnNightlord(
      "emptyTempleAbbot",
      ["nightMarket", "hundredTrades", "graveField"],
      4,
    ),
    defeatResult: window.__inkWuxiaTest.defeatPlayer("倒在无相封息掌"),
  }));
  const defeatState = await waitForState(
    page,
    (state) =>
      state.mode === "game_over" &&
      state.matchSummary?.outcome === "defeated" &&
      String(state.message).includes("死因"),
    "Nightlord defeat settlement",
    12000,
  );
  assert(String(defeatState.message).includes("死因"), `defeat message should include death cause`);
  assert(String(defeatState.message).includes("夜封影响"), `defeat message should include battlefield impact`);
  assert(String(defeatState.message).includes("路线代价"), `defeat message should include route cost`);
  assert(String(defeatState.message).includes("路线复盘"), `defeat message should include route recap`);
  assert(String(defeatState.message).includes("危险峰值"), `defeat message should include danger peak`);
  assert(String(defeatState.message).includes("夜主交锋"), `defeat message should include combat recap`);
  const defeatScreenshot = path.join(outputDir, "smoke-nightlord-settlement-defeat.png");
  await page.screenshot({ path: defeatScreenshot, fullPage: false });
  const defeatVisual = await inspectScreenshot(defeatScreenshot);

  return [
    {
      id: "victory",
      spawnResult: victorySpawn,
      outcome: victoryState.matchSummary.outcome,
      message: String(victoryState.message).split("\n").slice(0, 8),
      visual: victoryVisual,
      screenshot: path.relative(rootDir, victoryScreenshot),
    },
    {
      id: "defeat",
      spawnResult: defeatSetup.spawnResult,
      defeatResult: defeatSetup.defeatResult,
      outcome: defeatState.matchSummary.outcome,
      message: String(defeatState.message).split("\n").slice(0, 8),
      visual: defeatVisual,
      screenshot: path.relative(rootDir, defeatScreenshot),
    },
  ];
}

async function writeNightlordSpecialMatrix(results, outputDir) {
  const tileWidth = 360;
  const tileHeight = 203;
  const gap = 18;
  const padding = 24;
  const headerHeight = 72;
  const width = padding * 2 + results.length * tileWidth + Math.max(0, results.length - 1) * gap;
  const height = headerHeight + tileHeight + padding + 38;
  const matrixPath = path.join(outputDir, "smoke-nightlord-specials-matrix.png");
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="#15110d"/>`,
    `<text x="${padding}" y="31" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#f7ead8">Nightlord special smoke matrix</text>`,
    `<text x="${padding}" y="55" font-family="Arial, sans-serif" font-size="12" fill="#b7a38c">forced specials, phase pressure, screenshot contrast checked</text>`,
  ];
  const composites = [];

  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    const x = padding + index * (tileWidth + gap);
    const y = headerHeight;
    svg.push(`<rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" rx="6" fill="#251d16"/>`);
    svg.push(
      `<text x="${x}" y="${height - 28}" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#f7ead8">${escapeXml(result.nightlordId)}</text>`,
    );
    svg.push(
      `<text x="${x}" y="${height - 10}" font-family="Arial, sans-serif" font-size="11" fill="#b7a38c">${escapeXml(result.specialMoveId)} / ${escapeXml(result.bossKind)}</text>`,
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
    wave: state.wave,
    message: state.message,
    nightlord: state.nightlord,
    nightlordBattlefield: state.nightlordBattlefield,
    nightlordCombat: state.nightlordCombat,
    boss: state.boss,
    enemyCount: state.enemies?.length ?? 0,
    player: state.player,
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertClose(actual, expected, label, tolerance = 0.02) {
  assert(Math.abs(Number(actual) - expected) <= tolerance, `${label} should be ${expected}: received ${actual}`);
}

function summarizeNightlordBalance(results, counters, realInputs, matrixRows, settlements) {
  const specialCasts = {};
  const comboFollowups = {};
  const counterRewards = {};
  const punishWindows = [];
  for (const result of [...results, ...counters, ...realInputs]) {
    mergeCounts(specialCasts, result.balance?.specialCasts);
    mergeCounts(comboFollowups, result.balance?.comboFollowups);
    mergeCounts(counterRewards, result.balance?.counterRewards);
    if (result.balance?.averagePunishWindowMs > 0) punishWindows.push(result.balance.averagePunishWindowMs);
  }
  return {
    specialCasts,
    comboFollowups,
    counterRewards,
    averagePunishWindowMs:
      punishWindows.length > 0
        ? Math.round(punishWindows.reduce((sum, value) => sum + value, 0) / punishWindows.length)
        : 0,
    playerHitsTaken: results.reduce((sum, result) => sum + (result.balance?.playerHitsTaken ?? 0), 0),
    realInputCounterChecks: realInputs.length,
    matrixRows: matrixRows.length,
    matrixAveragePressure:
      matrixRows.length > 0
        ? Number((matrixRows.reduce((sum, row) => sum + row.finalPressure, 0) / matrixRows.length).toFixed(2))
        : 0,
    deathReasons: settlements
      .filter((settlement) => settlement.outcome === "defeated")
      .flatMap((settlement) => settlement.message.filter((line) => String(line).includes("死因"))),
  };
}

function summarizeBalanceMatrixRows(rows) {
  const byNightlord = {};
  const byRouteProfile = {};
  for (const row of rows) {
    const nightlord = (byNightlord[row.nightlordId] ??= createBalanceMatrixSummaryBucket());
    accumulateBalanceMatrixBucket(nightlord, row);
    const profile = (byRouteProfile[row.routeProfileId] ??= createBalanceMatrixSummaryBucket());
    accumulateBalanceMatrixBucket(profile, row);
  }

  return {
    byNightlord: finalizeBalanceMatrixSummaryBuckets(byNightlord),
    byRouteProfile: finalizeBalanceMatrixSummaryBuckets(byRouteProfile),
    highestPressure: [...rows].sort((a, b) => b.finalPressure - a.finalPressure)[0] ?? null,
    highestAddCount: [...rows].sort((a, b) => b.addCount - a.addCount)[0] ?? null,
  };
}

function createBalanceMatrixSummaryBucket() {
  return {
    rows: 0,
    pressureTotal: 0,
    addTotal: 0,
    specialTotal: 0,
    counterTotal: 0,
    punishWindowTotal: 0,
    playerHitsTotal: 0,
    playerDamageTotal: 0,
  };
}

function accumulateBalanceMatrixBucket(bucket, row) {
  bucket.rows += 1;
  bucket.pressureTotal += row.finalPressure;
  bucket.addTotal += row.addCount;
  bucket.specialTotal += row.specialCasts;
  bucket.counterTotal += row.counterSuccesses;
  bucket.punishWindowTotal += row.averagePunishWindowMs;
  bucket.playerHitsTotal += row.playerHitsTaken;
  bucket.playerDamageTotal += row.playerDamageTaken;
}

function finalizeBalanceMatrixSummaryBuckets(buckets) {
  return Object.fromEntries(
    Object.entries(buckets).map(([key, bucket]) => [
      key,
      {
        rows: bucket.rows,
        averagePressure: roundSummary(bucket.pressureTotal / bucket.rows),
        averageAdds: roundSummary(bucket.addTotal / bucket.rows),
        specialCasts: bucket.specialTotal,
        counterSuccesses: bucket.counterTotal,
        averagePunishWindowMs: Math.round(bucket.punishWindowTotal / bucket.rows),
        playerHitsTaken: bucket.playerHitsTotal,
        playerDamageTaken: bucket.playerDamageTotal,
      },
    ]),
  );
}

function formatBalanceMatrixCsv(rows) {
  const header = [
    "nightlordId",
    "routeProfileId",
    "phase",
    "addCount",
    "bossMaxHealth",
    "finalPressure",
    "specialCasts",
    "counterSuccesses",
    "averagePunishWindowMs",
    "playerHitsTaken",
    "playerDamageTaken",
    "dangerPhase",
  ];
  const lines = rows.map((row) =>
    [
      row.nightlordId,
      row.routeProfileId,
      row.phase,
      row.addCount,
      row.bossMaxHealth,
      row.finalPressure,
      row.specialCasts,
      row.counterSuccesses,
      row.averagePunishWindowMs,
      row.playerHitsTaken,
      row.playerDamageTaken,
      row.dangerPhase ? `P${row.dangerPhase.phase}` : "",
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

function roundSummary(value) {
  return Number(value.toFixed(2));
}

function average(values) {
  return values.length > 0 ? values.reduce((sum, value) => sum + Number(value), 0) / values.length : 0;
}

function mergeCounts(target, source) {
  if (!source) return;
  for (const [key, value] of Object.entries(source)) {
    target[key] = (target[key] ?? 0) + Number(value);
  }
}

function escapeXml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function startLocalServer(requestedPort) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5234);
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
    } else if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++i];
    }
  }
  return result;
}
