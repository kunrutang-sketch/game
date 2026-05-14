import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { WebSocket as NodeWebSocket } from "ws";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultOutputDir = path.join(rootDir, "output", "netplay-room-smoke");
const roomToken = "smoke-room-token";
const browserJoinTimeoutMs = 240000;

class CdpConnection {
  static async connect(webSocketUrl) {
    const connection = new CdpConnection(webSocketUrl);
    await connection.open();
    return connection;
  }

  constructor(webSocketUrl) {
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = [];
    this.socket = new NodeWebSocket(webSocketUrl);
    this.socket.on("message", (data) => this.handleMessage(data.toString()));
  }

  open() {
    return new Promise((resolve, reject) => {
      this.socket.once("open", resolve);
      this.socket.once("error", reject);
    });
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const message = sessionId ? { id, method, params, sessionId } : { id, method, params };
    this.socket.send(JSON.stringify(message));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id);
        reject(new Error(`CDP command timed out: ${method}`));
      }, 15000);
    });
  }

  onEvent(handler) {
    this.eventHandlers.push(handler);
  }

  close() {
    this.socket.close();
  }

  handleMessage(raw) {
    const message = JSON.parse(raw);
    if (message.id && this.pending.has(message.id)) {
      const pending = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) {
        pending.reject(new Error(message.error.message ?? "CDP command failed"));
      } else {
        pending.resolve(message.result ?? {});
      }
      return;
    }
    for (const handler of this.eventHandlers) handler(message);
  }
}

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? defaultOutputDir);
const headed = Boolean(args.headed);
const keepServers = Boolean(args.keepServers);
const KeySpecs = {
  w: { key: "w", code: "KeyW", windowsVirtualKeyCode: 87 },
  a: { key: "a", code: "KeyA", windowsVirtualKeyCode: 65 },
  s: { key: "s", code: "KeyS", windowsVirtualKeyCode: 83 },
  d: { key: "d", code: "KeyD", windowsVirtualKeyCode: 68 },
};

let roomProcess = null;
let viteProcess = null;
let chromeProcess = null;
let cdp = null;
let tempDir = null;
const helperSockets = [];

try {
  await mkdir(outputDir, { recursive: true });
  tempDir = await createTempDir();
  const room = await startRoomServer(args.roomPort);
  const baseUrl = args.url ?? (await startViteServer(args.port));
  const browser = await startChrome();
  cdp = await CdpConnection.connect(browser.webSocketDebuggerUrl);
  const page = await createPageSession(cdp);
  const consoleErrors = collectConsoleErrors(cdp, page.sessionId);
  const summary = await runNetplaySmoke(page, baseUrl, room, consoleErrors);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  for (const socket of helperSockets) socket.close();
  cdp?.close();
  if (chromeProcess) stopProcess(chromeProcess);
  if (!keepServers) {
    if (viteProcess) stopProcess(viteProcess);
    if (roomProcess) stopProcess(roomProcess);
  }
  if (tempDir) {
    await rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function runNetplaySmoke(page, baseUrl, room, consoleErrors) {
  const gameUrl = new URL(baseUrl);
  gameUrl.searchParams.set("player", "default");
  gameUrl.searchParams.set("netplay", "1");
  gameUrl.searchParams.set("client", "browser-smoke-a");
  gameUrl.searchParams.set("team", "blue");
  gameUrl.searchParams.set("roomUrl", room.url);
  if (args.networkReportCheck) {
    gameUrl.searchParams.set("reconnectBaseDelayMs", "1200");
    gameUrl.searchParams.set("reconnectMaxDelayMs", "1200");
  }

  await page.command("Runtime.enable");
  await page.command("Page.enable");
  await page.command("Network.enable");
  await page.command("Page.navigate", { url: gameUrl.toString() });

  const joined = await waitForState(
    page,
    (state) => state.multiplayerDebug?.status === "joined" && state.multiplayerDebug?.playerId === "browser-smoke-a",
    "browser client joined the room",
    browserJoinTimeoutMs,
    consoleErrors,
  );

  const partyCheck = args.threePlayerCheck || args.reviveCheck;
  const helperClients = partyCheck ? await joinThreePlayerHelperClients(room) : [];
  const partyJoined =
    helperClients.length > 0
      ? await waitForState(
          page,
          (state) => state.multiplayerDebug?.playerCount === 3 && (state.multiplayerDebug?.teammates?.length ?? 0) >= 2,
          "three-player party joined",
          15000,
          consoleErrors,
        )
      : joined;

  for (const helper of helperClients) sendHelperReady(helper, true);
  await page.evaluate("window.__inkWuxiaTest.lobbyReady()");
  const ready = await waitForState(
    page,
    (state) =>
      state.multiplayerDebug?.localReady === true &&
      state.multiplayerDebug?.canStart === true &&
      (!partyCheck || (state.multiplayerDebug?.playerCount === 3 && state.multiplayerDebug?.readyCount === 3)),
    "local player ready and host can start",
    12000,
    consoleErrors,
  );
  const readyVisual = partyCheck ? await captureThreePlayerReadyArtifact(page, ready) : null;

  await page.evaluate("window.__inkWuxiaTest.lobbyStart()");
  const running = await waitForState(
    page,
    (state) =>
      state.multiplayerDebug?.matchStatus === "running" &&
      (!partyCheck ||
        (state.multiplayerDebug?.playerCount === 3 && (state.multiplayerDebug?.teammates?.length ?? 0) >= 2)),
    "match status running",
    12000,
    consoleErrors,
  );
  const threePlayerCheck = partyCheck ? assertThreePlayerState(running) : null;

  const runningPrefix = partyCheck ? "netplay-three-player-running" : "netplay-room-running";
  const screenshotFile = path.join(outputDir, `${runningPrefix}.png`);
  const stateFile = path.join(outputDir, `${runningPrefix}-state.json`);
  await captureScreenshot(page, screenshotFile);
  await writeFile(stateFile, `${JSON.stringify(compactState(running), null, 2)}\n`);
  const visual = await inspectScreenshot(screenshotFile);
  const hudItemCheck = args.hudItemCheck ? await runHudItemClickCheck(page) : null;
  const dashGuardCheck = args.dashGuardCheck ? await runDashGuardCheck(page) : null;
  const rewardCheck = args.rewardCheck ? await runRewardOfferClaimCheck(page) : null;
  const rewardReplacementCheck = args.rewardReplacementCheck ? await runRewardReplacementCheck(page, room) : null;
  const revivePressureCheck = args.reviveCheck ? await runRevivePressureCheck(page, room) : null;
  const networkReportCheck = args.networkReportCheck ? await runNetworkReportCheck(page) : null;
  const relevantConsoleErrors = consoleErrors.filter((text) => !isIgnorableConsoleError(text));
  assert(relevantConsoleErrors.length === 0, `browser console errors: ${relevantConsoleErrors.join(" | ")}`);

  return {
    ok: true,
    joined: compactNetplayState(joined),
    partyJoined: partyCheck ? compactNetplayState(partyJoined) : null,
    ready: compactNetplayState(ready),
    readyVisual,
    running: compactNetplayState(running),
    threePlayerCheck,
    visual,
    hudItemCheck,
    dashGuardCheck,
    rewardCheck,
    rewardReplacementCheck,
    revivePressureCheck,
    networkReportCheck,
    screenshot: path.relative(rootDir, screenshotFile),
    state: path.relative(rootDir, stateFile),
    consoleErrors,
  };
}

async function captureThreePlayerReadyArtifact(page, readyState) {
  const screenshotFile = path.join(outputDir, "netplay-three-player-ready.png");
  const stateFile = path.join(outputDir, "netplay-three-player-ready-state.json");
  await captureScreenshot(page, screenshotFile);
  await writeFile(stateFile, `${JSON.stringify(compactState(readyState), null, 2)}\n`);
  return {
    visual: await inspectScreenshot(screenshotFile),
    screenshot: path.relative(rootDir, screenshotFile),
    state: path.relative(rootDir, stateFile),
  };
}

async function joinThreePlayerHelperClients(room) {
  const helperSpecs = [
    {
      clientId: "node-smoke-b",
      sessionId: "session-node-smoke-b",
      playerId: "browser-smoke-b",
      playerVariantId: "monk",
      preferredSpawnId: "east_camp",
    },
    {
      clientId: "node-smoke-c",
      sessionId: "session-node-smoke-c",
      playerId: "browser-smoke-c",
      playerVariantId: "nun",
      preferredSpawnId: "south_watch",
    },
  ];

  const helpers = [];
  for (const spec of helperSpecs) {
    const socket = new NodeWebSocket(room.url);
    helperSockets.push(socket);
    await waitForSocketOpen(socket);
    const helper = { socket, ...spec };
    sendHelperJoin(helper);
    helpers.push(helper);
  }
  return helpers;
}

function sendHelperJoin(helper) {
  helper.socket.send(
    JSON.stringify({
      type: "join",
      requestId: `join-${helper.playerId}`,
      payload: {
        protocolVersion: 1,
        clientVersion: "0.1.0",
        clientId: helper.clientId,
        sessionId: helper.sessionId,
        playerId: helper.playerId,
        teamId: "blue",
        preferredSpawnId: helper.preferredSpawnId,
        playerVariantId: helper.playerVariantId,
      },
    }),
  );
}

function sendHelperReady(helper, ready) {
  helper.socket.send(
    JSON.stringify({
      type: "ready",
      requestId: `ready-${helper.playerId}-${ready ? "on" : "off"}`,
      payload: {
        playerId: helper.playerId,
        ready,
        sentAtMs: Date.now(),
      },
    }),
  );
}

function waitForSocketOpen(socket) {
  return new Promise((resolve, reject) => {
    socket.once("open", resolve);
    socket.once("error", reject);
  });
}

function assertThreePlayerState(state) {
  const debug = state.multiplayerDebug;
  const teammates = debug?.teammates ?? [];
  assert(debug?.playerCount === 3, `expected three players, got ${debug?.playerCount ?? 0}`);
  assert(teammates.length >= 2, `expected at least two teammate HUD rows, got ${teammates.length}`);
  for (const teammate of teammates) {
    assert(typeof teammate.roleLabel === "string" && teammate.roleLabel.length > 0, "teammate role label missing");
    assert(typeof teammate.distance === "number" && Number.isFinite(teammate.distance), "teammate distance missing");
    assert(
      typeof teammate.statusLabel === "string" && teammate.statusLabel.length > 0,
      "teammate status label missing",
    );
  }
  return {
    playerCount: debug.playerCount,
    readyCount: debug.readyCount,
    teammates: teammates.map((teammate) => ({
      id: teammate.id,
      role: teammate.role,
      roleLabel: teammate.roleLabel,
      health: `${Math.round(teammate.health)}/${Math.round(teammate.maxHealth)}`,
      distance: teammate.distance,
      status: teammate.status,
      statusLabel: teammate.statusLabel,
      reviveAvailable: teammate.reviveAvailable,
    })),
  };
}

async function runRevivePressureCheck(page, room) {
  const before = await readState(page);
  const beforeReviveProcessed = before.multiplayerDebug?.lastProcessedReviveSequence ?? 0;
  const debugSetup = await setDebugRevivePressureScenario(room, {
    playerId: "browser-smoke-a",
    targetPlayerId: "browser-smoke-b",
    readyNow: true,
    offsetX: 36,
    offsetY: 0,
  });
  const downed = await waitForState(
    page,
    (state) => {
      const teammate = getDebugTeammate(state, "browser-smoke-b");
      return (
        teammate?.status === "downed" &&
        state.multiplayerDebug?.revivePressure?.downedCount >= 1 &&
        state.multiplayerDebug?.revivePressure?.localCanReviveNow === true
      );
    },
    "debug downed teammate is visible and revivable",
    10000,
    [],
  );

  const downedScreenshotFile = path.join(outputDir, "netplay-revive-pressure-downed.png");
  const downedStateFile = path.join(outputDir, "netplay-revive-pressure-downed-state.json");
  await captureScreenshot(page, downedScreenshotFile);
  await writeFile(downedStateFile, `${JSON.stringify(compactRevivePressureState(downed), null, 2)}\n`);
  const downedVisual = await inspectScreenshot(downedScreenshotFile);

  const revived = await waitForState(
    page,
    (state) => {
      const teammate = getDebugTeammate(state, "browser-smoke-b");
      const local = getLocalDebugPlayer(state);
      return (
        teammate?.status === "alive" &&
        (state.multiplayerDebug?.revivePressure?.downedCount ?? 1) === 0 &&
        (state.multiplayerDebug?.lastProcessedReviveSequence ?? 0) > beforeReviveProcessed &&
        (local?.lastProcessedReviveSequence ?? 0) > beforeReviveProcessed
      );
    },
    "browser client revives the downed teammate",
    12000,
    [],
  );

  const revivedScreenshotFile = path.join(outputDir, "netplay-revive-pressure-revived.png");
  const revivedStateFile = path.join(outputDir, "netplay-revive-pressure-revived-state.json");
  await captureScreenshot(page, revivedScreenshotFile);
  await writeFile(
    revivedStateFile,
    `${JSON.stringify(
      {
        setup: debugSetup.result,
        before: compactRevivePressureState(before),
        downed: compactRevivePressureState(downed),
        revived: compactRevivePressureState(revived),
      },
      null,
      2,
    )}\n`,
  );
  const revivedVisual = await inspectScreenshot(revivedScreenshotFile);

  return {
    setup: debugSetup.result,
    before: compactRevivePressureState(before),
    downed: compactRevivePressureState(downed),
    revived: compactRevivePressureState(revived),
    downedVisual,
    revivedVisual,
    downedScreenshot: path.relative(rootDir, downedScreenshotFile),
    downedState: path.relative(rootDir, downedStateFile),
    revivedScreenshot: path.relative(rootDir, revivedScreenshotFile),
    revivedState: path.relative(rootDir, revivedStateFile),
  };
}

async function runNetworkReportCheck(page) {
  const before = await readState(page);
  assert(
    before.multiplayerDebug?.networkReport?.visible === false,
    `stable network report should stay quiet before disconnect: ${JSON.stringify(compactNetworkReportState(before))}`,
  );

  const forced = await page.evaluate("window.__inkWuxiaTest.forceNetplayDisconnect()");
  assert(String(forced).includes("forced"), `failed to force netplay disconnect: ${forced}`);

  const reconnecting = await waitForState(
    page,
    (state) => {
      const report = state.multiplayerDebug?.networkReport;
      return (
        state.multiplayerDebug?.status === "reconnecting" &&
        report?.visible === true &&
        report.level === "recovering" &&
        report.reason === "reconnecting"
      );
    },
    "network report reconnecting state",
    8000,
    [],
  );
  const reconnectingScreenshotFile = path.join(outputDir, "netplay-network-reconnecting.png");
  const reconnectingStateFile = path.join(outputDir, "netplay-network-reconnecting-state.json");
  await captureScreenshot(page, reconnectingScreenshotFile);
  await writeFile(reconnectingStateFile, `${JSON.stringify(compactNetworkReportState(reconnecting), null, 2)}\n`);
  const reconnectingVisual = await inspectScreenshot(reconnectingScreenshotFile);

  const recovered = await waitForState(
    page,
    (state) => {
      const report = state.multiplayerDebug?.networkReport;
      return (
        state.multiplayerDebug?.status === "joined" &&
        (state.multiplayerDebug?.reconnectRecoveredCount ?? 0) >= 1 &&
        report?.visible === true &&
        report.level === "recovered" &&
        report.reason === "recovered"
      );
    },
    "network report recovered state",
    12000,
    [],
  );
  const recoveredScreenshotFile = path.join(outputDir, "netplay-network-recovered.png");
  const recoveredStateFile = path.join(outputDir, "netplay-network-recovered-state.json");
  await captureScreenshot(page, recoveredScreenshotFile);
  await writeFile(
    recoveredStateFile,
    `${JSON.stringify(
      {
        before: compactNetworkReportState(before),
        reconnecting: compactNetworkReportState(reconnecting),
        recovered: compactNetworkReportState(recovered),
      },
      null,
      2,
    )}\n`,
  );
  const recoveredVisual = await inspectScreenshot(recoveredScreenshotFile);

  return {
    forced,
    before: compactNetworkReportState(before),
    reconnecting: compactNetworkReportState(reconnecting),
    recovered: compactNetworkReportState(recovered),
    reconnectingVisual,
    recoveredVisual,
    reconnectingScreenshot: path.relative(rootDir, reconnectingScreenshotFile),
    reconnectingState: path.relative(rootDir, reconnectingStateFile),
    recoveredScreenshot: path.relative(rootDir, recoveredScreenshotFile),
    recoveredState: path.relative(rootDir, recoveredStateFile),
  };
}

async function runDashGuardCheck(page) {
  const before = await readState(page);
  const beforeInputSent = before.multiplayerDebug?.lastSentInputSequence ?? 0;
  const beforeInputProcessed = before.multiplayerDebug?.lastProcessedInputSequence ?? 0;

  await dispatchKeyPress(page, { key: " ", code: "Space", windowsVirtualKeyCode: 32 }, 70);
  const afterDash = await waitForState(
    page,
    (state) => {
      const player = getLocalDebugPlayer(state);
      const serverTimeMs = state.multiplayerDebug?.serverTimeMs ?? 0;
      const buffs = player?.activeBuffs ?? state.multiplayerDebug?.localResources?.activeBuffs ?? [];
      return (
        (state.multiplayerDebug?.lastSentInputSequence ?? 0) > beforeInputSent &&
        ((player?.action?.dashUntilMs ?? 0) > serverTimeMs ||
          buffs.includes("dash") ||
          buffs.includes("i-frame") ||
          buffs.includes("counter"))
      );
    },
    "netplay dash input reaches authoritative snapshot",
    8000,
    [],
  );

  await dispatchKeyDown(page, { key: "Shift", code: "ShiftLeft", windowsVirtualKeyCode: 16 });
  const afterGuard = await waitForState(
    page,
    (state) => {
      const player = getLocalDebugPlayer(state);
      const serverTimeMs = state.multiplayerDebug?.serverTimeMs ?? 0;
      const buffs = player?.activeBuffs ?? state.multiplayerDebug?.localResources?.activeBuffs ?? [];
      return (
        (state.multiplayerDebug?.lastProcessedInputSequence ?? 0) > beforeInputProcessed &&
        (player?.action?.isGuarding === true ||
          buffs.includes("guard") ||
          buffs.includes("parry") ||
          (player?.action?.parryWindowUntilMs ?? 0) > serverTimeMs)
      );
    },
    "netplay guard input reaches authoritative snapshot",
    8000,
    [],
  );
  await dispatchKeyUp(page, { key: "Shift", code: "ShiftLeft", windowsVirtualKeyCode: 16 });

  const screenshotFile = path.join(outputDir, "netplay-dash-guard-after-inputs.png");
  const stateFile = path.join(outputDir, "netplay-dash-guard-state.json");
  await captureScreenshot(page, screenshotFile);
  await writeFile(
    stateFile,
    `${JSON.stringify({ before: compactDashGuardState(before), afterDash: compactDashGuardState(afterDash), afterGuard: compactDashGuardState(afterGuard) }, null, 2)}\n`,
  );
  const visual = await inspectScreenshot(screenshotFile);

  return {
    before: compactDashGuardState(before),
    afterDash: compactDashGuardState(afterDash),
    afterGuard: compactDashGuardState(afterGuard),
    visual,
    screenshot: path.relative(rootDir, screenshotFile),
    state: path.relative(rootDir, stateFile),
  };
}

async function runRewardOfferClaimCheck(page) {
  const before = await readState(page);
  const beforeRewardProcessed = before.multiplayerDebug?.lastProcessedRewardSequence ?? 0;
  const offered = await driveToServerRewardOffer(page, 42000);
  const offer = getPendingRewardOffer(offered);
  assert(offer, "server reward offer did not become pending");
  assert(offer.options?.length > 0, "server reward offer has no options");
  const offeredTeamReward = offered.multiplayerDebug?.teamReward;
  assert(offeredTeamReward?.localPending === true, "team reward HUD did not mark the local player as choosing");
  assert(
    offeredTeamReward.pendingPlayers?.some(
      (player) => player.isLocal && player.offerId === offer.id && player.optionCount === (offer.options?.length ?? 0),
    ),
    `team reward HUD missing local pending offer ${JSON.stringify(offeredTeamReward)}`,
  );

  const offerScreenshotFile = path.join(outputDir, "netplay-reward-offer.png");
  const offerStateFile = path.join(outputDir, "netplay-reward-offer-state.json");
  await captureScreenshot(page, offerScreenshotFile);
  await writeFile(offerStateFile, `${JSON.stringify(compactRewardState(offered), null, 2)}\n`);
  const offerVisual = await inspectScreenshot(offerScreenshotFile);

  const rewardButtonCenter = await getRewardOptionCenter(page, 0, offer.options?.length ?? 1);
  await dispatchMouseClick(page, rewardButtonCenter.x, rewardButtonCenter.y);

  const after = await waitForState(
    page,
    (state) => {
      const localPlayer = getLocalDebugPlayer(state);
      const pendingOffer = getPendingRewardOffer(state);
      const recentClaim = state.multiplayerDebug?.teamReward?.recentClaim;
      return (
        pendingOffer?.id !== offer.id &&
        (state.multiplayerDebug?.lastProcessedRewardSequence ?? 0) > beforeRewardProcessed &&
        (localPlayer?.lastProcessedRewardSequence ?? 0) > beforeRewardProcessed &&
        recentClaim?.offerId === offer.id &&
        recentClaim?.optionId === offer.options?.[0]?.id
      );
    },
    "netplay reward claim result",
    12000,
    [],
  );

  const afterScreenshotFile = path.join(outputDir, "netplay-reward-after-claim.png");
  const afterStateFile = path.join(outputDir, "netplay-reward-after-claim-state.json");
  await captureScreenshot(page, afterScreenshotFile);
  await writeFile(
    afterStateFile,
    `${JSON.stringify(
      {
        before: compactRewardState(before),
        offered: compactRewardState(offered),
        after: compactRewardState(after),
      },
      null,
      2,
    )}\n`,
  );
  const afterVisual = await inspectScreenshot(afterScreenshotFile);
  const afterClaim = after.multiplayerDebug?.teamReward?.recentClaim;
  assert(afterClaim?.summaryLabel, `team reward HUD missing recent claim ${JSON.stringify(afterClaim)}`);

  return {
    before: compactRewardState(before),
    offered: compactRewardState(offered),
    after: compactRewardState(after),
    clicked: rewardButtonCenter,
    offerVisual,
    afterVisual,
    offerScreenshot: path.relative(rootDir, offerScreenshotFile),
    offerState: path.relative(rootDir, offerStateFile),
    afterScreenshot: path.relative(rootDir, afterScreenshotFile),
    afterState: path.relative(rootDir, afterStateFile),
  };
}

async function runRewardReplacementCheck(page, room) {
  const skill = await runRewardReplacementScenario(page, room, {
    scenario: "fullSkill",
    offerKind: "skill",
    optionKind: "newSkill",
    expectedSkillId: "bladeStorm",
    replaceSlot: 4,
    screenshotPrefix: "netplay-reward-full-skill",
  });
  const treasure = await runRewardReplacementScenario(page, room, {
    scenario: "fullTreasure",
    offerKind: "treasure",
    optionKind: "runTreasure",
    expectedTreasureId: "thunderSwordHeart",
    replaceSlot: 2,
    screenshotPrefix: "netplay-reward-full-treasure",
  });
  const treasureConversion = await runRewardReplacementScenario(page, room, {
    scenario: "fullTreasure",
    offerKind: "treasure",
    optionKind: "runTreasure",
    conversion: true,
    expectedSkillRewardStat: "skillDamageBonus",
    screenshotPrefix: "netplay-reward-full-treasure-conversion",
  });

  return { skill, treasure, treasureConversion };
}

async function runRewardReplacementScenario(page, room, config) {
  const debugSetup = await setDebugRewardReplacementScenario(room, config.scenario);
  const before = await waitForState(
    page,
    (state) => {
      const offer = getPendingRewardOffer(state);
      return (
        offer?.id === debugSetup.result.offerId &&
        offer.kind === config.offerKind &&
        offer.options?.some((option) => option.id === debugSetup.result.optionId && option.kind === config.optionKind)
      );
    },
    `${config.scenario} reward replacement offer`,
    10000,
    [],
  );
  const beforeRewardProcessed = before.multiplayerDebug?.lastProcessedRewardSequence ?? 0;
  const offer = getPendingRewardOffer(before);
  assert(offer, `${config.scenario} reward replacement offer was not visible`);
  const beforeLocalPlayer = getLocalDebugPlayer(before);
  const teamRewardBefore = before.multiplayerDebug?.teamReward;
  assert(teamRewardBefore?.localPending === true, `${config.scenario} team reward HUD missing local pending state`);
  assert(
    teamRewardBefore.pendingPlayers?.some(
      (player) =>
        player.isLocal &&
        player.offerId === offer.id &&
        player.replacementRequired === (config.optionKind === "newSkill" || config.offerKind === "treasure"),
    ),
    `${config.scenario} team reward HUD missing replacement readability ${JSON.stringify(teamRewardBefore)}`,
  );
  if (config.optionKind === "newSkill" || config.offerKind === "treasure") {
    assert(
      teamRewardBefore.replacementDecisionLabel,
      `${config.scenario} team reward HUD did not expose a replacement decision label`,
    );
  }
  const beforeSkillRewardStat =
    config.expectedSkillRewardStat && beforeLocalPlayer?.skillRewardStats
      ? (beforeLocalPlayer.skillRewardStats[config.expectedSkillRewardStat] ?? 0)
      : 0;
  const beforeRunTreasures = beforeLocalPlayer?.progression?.runTreasures ?? [];

  const offerScreenshotFile = path.join(outputDir, `${config.screenshotPrefix}-offer.png`);
  const offerStateFile = path.join(outputDir, `${config.screenshotPrefix}-offer-state.json`);
  await captureScreenshot(page, offerScreenshotFile);
  await writeFile(offerStateFile, `${JSON.stringify(compactRewardState(before), null, 2)}\n`);
  const offerVisual = await inspectScreenshot(offerScreenshotFile);

  const rewardButtonCenter = await getRewardOptionCenter(page, 0, offer.options?.length ?? 1);
  await dispatchMouseClick(page, rewardButtonCenter.x, rewardButtonCenter.y);

  const buttons = await waitForRewardReplacementButtons(page, offer.id, debugSetup.result.optionId, 10000);
  const replacementButton = config.conversion
    ? buttons.find((button) => button.replaceSlot === undefined)
    : buttons.find((button) => button.replaceSlot === config.replaceSlot);
  assert(
    replacementButton,
    `${config.scenario} replacement choice ${config.conversion ? "conversion" : config.replaceSlot} was not available: ${JSON.stringify(buttons)}`,
  );

  const replacementScreenshotFile = path.join(outputDir, `${config.screenshotPrefix}-replacement.png`);
  const replacementStateFile = path.join(outputDir, `${config.screenshotPrefix}-replacement-state.json`);
  await captureScreenshot(page, replacementScreenshotFile);
  await writeFile(
    replacementStateFile,
    `${JSON.stringify({ before: compactRewardState(before), buttons }, null, 2)}\n`,
  );
  const replacementVisual = await inspectScreenshot(replacementScreenshotFile);

  await dispatchMouseClick(page, replacementButton.worldX, replacementButton.worldY);
  const after = await waitForState(
    page,
    (state) => {
      const localPlayer = getLocalDebugPlayer(state);
      const pendingOffer = getPendingRewardOffer(state);
      const rewardProcessed = state.multiplayerDebug?.lastProcessedRewardSequence ?? 0;
      const localRewardProcessed = localPlayer?.lastProcessedRewardSequence ?? 0;
      const rewardSequenceAdvanced =
        rewardProcessed > beforeRewardProcessed && localRewardProcessed > beforeRewardProcessed;
      if (!rewardSequenceAdvanced || pendingOffer?.id === offer.id) return false;
      if (config.expectedSkillId) return localPlayer?.skillBar?.[config.replaceSlot] === config.expectedSkillId;
      if (config.expectedTreasureId) {
        return localPlayer?.progression?.runTreasures?.[config.replaceSlot] === config.expectedTreasureId;
      }
      if (config.expectedSkillRewardStat) {
        const currentStat = localPlayer?.skillRewardStats?.[config.expectedSkillRewardStat] ?? 0;
        const currentTreasures = localPlayer?.progression?.runTreasures ?? [];
        return currentStat > beforeSkillRewardStat && arraysEqual(currentTreasures, beforeRunTreasures);
      }
      return false;
    },
    `${config.scenario} reward replacement claim`,
    12000,
    [],
  );

  const afterScreenshotFile = path.join(outputDir, `${config.screenshotPrefix}-after-claim.png`);
  const afterStateFile = path.join(outputDir, `${config.screenshotPrefix}-after-claim-state.json`);
  await captureScreenshot(page, afterScreenshotFile);
  await writeFile(
    afterStateFile,
    `${JSON.stringify(
      {
        setup: debugSetup.result,
        before: compactRewardState(before),
        clickedReward: rewardButtonCenter,
        clickedReplacement: replacementButton,
        after: compactRewardState(after),
      },
      null,
      2,
    )}\n`,
  );
  const afterVisual = await inspectScreenshot(afterScreenshotFile);
  const recentClaim = after.multiplayerDebug?.teamReward?.recentClaim;
  assert(recentClaim?.offerId === offer.id, `${config.scenario} recent reward claim was not readable`);
  if (config.conversion) {
    assert(
      recentClaim.replacementLabel === "转化为属性",
      `${config.scenario} conversion label missing from team reward HUD: ${JSON.stringify(recentClaim)}`,
    );
  } else if (Number.isInteger(config.replaceSlot)) {
    assert(
      recentClaim.replacementLabel === `替换 ${config.replaceSlot + 1}号格`,
      `${config.scenario} replacement slot label missing from team reward HUD: ${JSON.stringify(recentClaim)}`,
    );
  }

  return {
    setup: debugSetup.result,
    before: compactRewardState(before),
    after: compactRewardState(after),
    clickedReward: rewardButtonCenter,
    clickedReplacement: replacementButton,
    offerVisual,
    replacementVisual,
    afterVisual,
    offerScreenshot: path.relative(rootDir, offerScreenshotFile),
    offerState: path.relative(rootDir, offerStateFile),
    replacementScreenshot: path.relative(rootDir, replacementScreenshotFile),
    replacementState: path.relative(rootDir, replacementStateFile),
    afterScreenshot: path.relative(rootDir, afterScreenshotFile),
    afterState: path.relative(rootDir, afterStateFile),
  };
}

async function driveToServerRewardOffer(page, timeoutMs) {
  const start = Date.now();
  let lastState = await readState(page);

  while (Date.now() - start < timeoutMs) {
    const pendingOffer = getPendingRewardOffer(lastState);
    if (pendingOffer) return lastState;

    const target = getNearestGrowthOpportunity(lastState);
    assert(target, `no available growth opportunity in state ${JSON.stringify(compactRewardState(lastState))}`);
    const player = getLocalDebugPlayer(lastState) ?? lastState.player;
    assert(player, "no local player position available for reward drive");

    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= 92) {
      await wait(360);
    } else {
      await dispatchKeyChord(page, getMovementKeysForDelta(dx, dy), distance > 220 ? 360 : 180);
      await wait(120);
    }

    lastState = await readState(page);
  }

  throw new Error(
    `Timed out driving to server reward offer; last state ${JSON.stringify(compactRewardState(lastState))}`,
  );
}

function getNearestGrowthOpportunity(state) {
  const player = getLocalDebugPlayer(state) ?? state.player;
  const opportunities = state.multiplayerDebug?.snapshot?.opportunityStates ?? [];
  if (!player || !Array.isArray(opportunities)) return null;

  return opportunities
    .filter(
      (opportunity) =>
        opportunity.status === "available" &&
        ["upgradeRandomSkill", "stat", "treasure"].includes(opportunity.rewardEffect?.kind),
    )
    .map((opportunity) => ({
      ...opportunity,
      distance: Math.hypot(opportunity.x - player.x, opportunity.y - player.y),
    }))
    .sort((a, b) => a.distance - b.distance)[0];
}

function getPendingRewardOffer(state) {
  return state.multiplayerDebug?.pendingRewardOffer ?? getLocalDebugPlayer(state)?.pendingRewardOffer ?? null;
}

async function getRewardOptionCenter(page, index, optionCount = 3) {
  const cards = await page.evaluate(
    "(() => { try { return window.__inkWuxiaTest?.getRewardCardPositions?.() ?? []; } catch { return []; } })()",
  );
  const viewport = await page.evaluate("({ width: window.innerWidth, height: window.innerHeight })");
  if (cards.length > index && cards[index].visible) {
    const card = cards[index];
    return {
      x: card.worldX,
      y: card.worldY,
      viewport,
      card,
    };
  }
  const cardWidth = 152;
  const cardGap = 14;
  const visibleCount = Math.min(3, Math.max(1, optionCount));
  const panelWidth = Math.min(560, Math.max(340, 64 + visibleCount * cardWidth + (visibleCount - 1) * cardGap));
  const panelHeight = 290;
  const left = Math.max(12, (viewport.width - panelWidth) / 2);
  const top = Math.max(76, Math.min(viewport.height * 0.18, viewport.height - panelHeight - 112));
  const totalCardWidth = visibleCount * cardWidth + (visibleCount - 1) * cardGap;
  const cardStartX = left + panelWidth / 2 - totalCardWidth / 2 + cardWidth / 2;
  return {
    x: cardStartX + index * (cardWidth + cardGap),
    y: top + panelHeight / 2 + 8,
    viewport,
  };
}

async function waitForRewardReplacementButtons(page, offerId, optionId, timeoutMs) {
  const start = Date.now();
  let buttons = [];
  while (Date.now() - start < timeoutMs) {
    buttons = await getRewardReplacementButtons(page);
    const visibleButtons = buttons.filter(
      (button) => button.visible && button.enabled && button.offerId === offerId && button.optionId === optionId,
    );
    if (visibleButtons.length > 0) return visibleButtons;
    await wait(120);
  }
  throw new Error(`Timed out waiting for reward replacement buttons: ${JSON.stringify(buttons)}`);
}

async function getRewardReplacementButtons(page) {
  const buttons = await page.evaluate(
    "(() => { try { return window.__inkWuxiaTest?.getRewardReplacementButtonPositions?.() ?? []; } catch { return []; } })()",
  );
  return Array.isArray(buttons) ? buttons : [];
}

async function dispatchKeyChord(page, keys, holdMs) {
  for (const key of keys) await dispatchKeyDown(page, key);
  await wait(holdMs);
  for (const key of [...keys].reverse()) await dispatchKeyUp(page, key);
}

function getMovementKeysForDelta(dx, dy) {
  const keys = [];
  const deadZone = 18;
  if (dy < -deadZone) keys.push(KeySpecs.w);
  if (dy > deadZone) keys.push(KeySpecs.s);
  if (dx < -deadZone) keys.push(KeySpecs.a);
  if (dx > deadZone) keys.push(KeySpecs.d);
  return keys.length > 0 ? keys : [KeySpecs.w];
}

function arraysEqual(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right)) return false;
  if (left.length !== right.length) return false;
  return left.every((value, index) => value === right[index]);
}

async function runHudItemClickCheck(page) {
  const before = await readState(page);
  const beforeAttackSent = before.multiplayerDebug?.lastSentAttackSequence ?? 0;
  const beforeAttackProcessed = before.multiplayerDebug?.lastProcessedAttackSequence ?? 0;
  const beforeItemSent = before.multiplayerDebug?.lastSentItemSequence ?? 0;
  const beforeItemProcessed = before.multiplayerDebug?.lastProcessedItemSequence ?? 0;

  const itemSlotCenter = await getHudItemSlotCenter(page, 1);
  await dispatchMouseClick(page, itemSlotCenter.x, itemSlotCenter.y);

  const after = await waitForState(
    page,
    (state) =>
      (state.multiplayerDebug?.lastProcessedItemSequence ?? 0) > beforeItemProcessed ||
      (state.multiplayerDebug?.lastSentAttackSequence ?? 0) > beforeAttackSent,
    "HUD item click item-use result",
    8000,
    [],
  );
  const afterAttackSent = after.multiplayerDebug?.lastSentAttackSequence ?? 0;
  const afterAttackProcessed = after.multiplayerDebug?.lastProcessedAttackSequence ?? 0;
  const afterItemSent = after.multiplayerDebug?.lastSentItemSequence ?? 0;
  const afterItemProcessed = after.multiplayerDebug?.lastProcessedItemSequence ?? 0;
  assert(
    afterAttackSent === beforeAttackSent,
    `HUD item click sent an attack (${beforeAttackSent} -> ${afterAttackSent})`,
  );
  assert(
    afterAttackProcessed === beforeAttackProcessed,
    `HUD item click processed an attack (${beforeAttackProcessed} -> ${afterAttackProcessed})`,
  );
  assert(
    afterItemSent > beforeItemSent,
    `HUD item click did not send item use (${beforeItemSent} -> ${afterItemSent})`,
  );
  assert(
    afterItemProcessed > beforeItemProcessed,
    `HUD item click did not process item use (${beforeItemProcessed} -> ${afterItemProcessed})`,
  );
  assert(
    !["attack", "heavy"].includes(after.player?.state),
    `HUD item click left player attacking: ${after.player?.state}`,
  );

  const screenshotFile = path.join(outputDir, "netplay-hud-item-after-click.png");
  const stateFile = path.join(outputDir, "netplay-hud-item-after-click-state.json");
  await captureScreenshot(page, screenshotFile);
  await writeFile(
    stateFile,
    `${JSON.stringify({ before: compactHudInputState(before), after: compactHudInputState(after) }, null, 2)}\n`,
  );
  const visual = await inspectScreenshot(screenshotFile);

  return {
    before: compactHudInputState(before),
    after: compactHudInputState(after),
    clicked: itemSlotCenter,
    visual,
    screenshot: path.relative(rootDir, screenshotFile),
    state: path.relative(rootDir, stateFile),
  };
}

async function getHudItemSlotCenter(page, slot) {
  const viewport = await page.evaluate("({ width: window.innerWidth, height: window.innerHeight })");
  const slotSize = 56;
  const slotStep = 64;
  const slotCount = 6;
  const itemBarWidth = (slotCount - 1) * slotStep + slotSize;
  const itemBarX = viewport.width - 24 - itemBarWidth;
  const itemBarY = viewport.height - slotSize - 32;
  return {
    x: itemBarX + slot * slotStep + slotSize / 2,
    y: itemBarY + slotSize / 2,
    viewport,
  };
}

function collectConsoleErrors(connection, sessionId) {
  const consoleErrors = [];
  const requestUrls = new Map();
  connection.onEvent((message) => {
    if (message.sessionId !== sessionId) return;
    if (message.method === "Runtime.consoleAPICalled" && message.params?.type === "error") {
      consoleErrors.push(formatRuntimeArgs(message.params.args));
    } else if (message.method === "Runtime.exceptionThrown") {
      consoleErrors.push(message.params?.exceptionDetails?.text ?? "Runtime exception");
    } else if (message.method === "Log.entryAdded" && message.params?.entry?.level === "error") {
      const entry = message.params.entry;
      const url = entry.url ? ` ${entry.url}` : "";
      consoleErrors.push(`${entry.text ?? "Log error"}${url}`);
    } else if (message.method === "Network.requestWillBeSent") {
      requestUrls.set(message.params?.requestId, message.params?.request?.url ?? "");
    } else if (message.method === "Network.loadingFailed") {
      const url = requestUrls.get(message.params?.requestId) ?? message.params?.requestId ?? "unknown";
      consoleErrors.push(`Network loading failed: ${message.params?.errorText ?? "unknown"} ${url}`);
    }
  });
  void connection.send("Log.enable", {}, sessionId).catch(() => {});
  return consoleErrors;
}

function isIgnorableConsoleError(text) {
  if (text.includes("404")) return true;
  if (args.networkReportCheck && text.includes("WebSocket") && text.includes("/rooms/")) return true;
  if (args.networkReportCheck && text.includes("Network loading failed") && text.includes("/rooms/")) return true;
  if (text.includes("net::ERR_ABORTED") && text.includes("/api/rooms")) return true;
  if (text.includes("net::ERR_ABORTED") && text.includes("/assets/maps/night-reign-art/")) return true;
  if (text.includes("net::ERR_FAILED") && text.includes("/assets/maps/night-reign-art/base/")) return true;
  return false;
}

function formatRuntimeArgs(args) {
  return (args ?? [])
    .map((arg) => String(arg.value ?? arg.description ?? arg.type ?? ""))
    .filter(Boolean)
    .join(" ");
}

async function waitForState(page, predicate, label, timeoutMs, diagnostics = []) {
  const start = Date.now();
  let state = await readState(page).catch(() => null);
  while (!state || !predicate(state)) {
    if (Date.now() - start > timeoutMs) {
      const timeoutScreenshot = path.join(outputDir, `${slugFileName(label)}-timeout.png`);
      await captureScreenshot(page, timeoutScreenshot).catch(() => {});
      const diagnosticTail = diagnostics.slice(-12);
      throw new Error(
        `Timed out waiting for ${label}; last state ${JSON.stringify(compactState(state))}; diagnostics ${JSON.stringify(
          diagnosticTail,
        )}`,
      );
    }
    await wait(150);
    state = await readState(page).catch(() => null);
  }
  return state;
}

async function readState(page) {
  return await page.evaluate(
    "(() => { const meta = { href: window.location.href, readyState: document.readyState, title: document.title, bodyText: document.body?.innerText?.slice(0, 240) ?? '' }; if (typeof window.render_game_to_text === 'function') return { ...JSON.parse(window.render_game_to_text()), ...meta }; return { mode: 'no-render', ...meta }; })()",
  );
}

async function captureScreenshot(page, filePath) {
  const result = await page.command("Page.captureScreenshot", { format: "png" });
  await writeFile(filePath, Buffer.from(result.data, "base64"));
}

async function dispatchMouseClick(page, x, y) {
  await page.command("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x,
    y,
    modifiers: 0,
  });
  await wait(30);
  await page.command("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x,
    y,
    button: "left",
    buttons: 1,
    clickCount: 1,
  });
  await wait(80);
  await page.command("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x,
    y,
    button: "left",
    buttons: 0,
    clickCount: 1,
  });
}

async function dispatchKeyPress(page, key, holdMs = 60) {
  await dispatchKeyDown(page, key);
  await wait(holdMs);
  await dispatchKeyUp(page, key);
}

async function dispatchKeyDown(page, key) {
  await page.command("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: key.key,
    code: key.code,
    windowsVirtualKeyCode: key.windowsVirtualKeyCode,
    nativeVirtualKeyCode: key.windowsVirtualKeyCode,
  });
}

async function dispatchKeyUp(page, key) {
  await page.command("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: key.key,
    code: key.code,
    windowsVirtualKeyCode: key.windowsVirtualKeyCode,
    nativeVirtualKeyCode: key.windowsVirtualKeyCode,
  });
}

async function inspectScreenshot(filePath) {
  const { data, info } = await sharp(filePath)
    .resize({ width: 180, height: 101, fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let nonDarkPixels = 0;
  const channelMin = [255, 255, 255];
  const channelMax = [0, 0, 0];
  for (let index = 0; index < data.length; index += info.channels) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    if ((r + g + b) / 3 > 18) nonDarkPixels++;
    channelMin[0] = Math.min(channelMin[0], r);
    channelMin[1] = Math.min(channelMin[1], g);
    channelMin[2] = Math.min(channelMin[2], b);
    channelMax[0] = Math.max(channelMax[0], r);
    channelMax[1] = Math.max(channelMax[1], g);
    channelMax[2] = Math.max(channelMax[2], b);
  }
  const pixelCount = info.width * info.height;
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

function compactState(state) {
  if (!state) return null;
  return {
    mode: state.mode,
    href: state.href,
    readyState: state.readyState,
    bodyText: state.bodyText,
    multiplayerDebug: compactNetplayState(state),
    multiplayerLobby: state.multiplayerLobby
      ? {
          active: state.multiplayerLobby.active,
          connectionStatus: state.multiplayerLobby.connectionStatus,
          currentRoomId: state.multiplayerLobby.currentRoomId,
          joined: state.multiplayerLobby.joined,
          matchStatus: state.multiplayerLobby.matchStatus,
          canStart: state.multiplayerLobby.canStart,
          localReady: state.multiplayerLobby.localReady,
          roomCount: state.multiplayerLobby.rooms?.length ?? 0,
          error: state.multiplayerLobby.error,
        }
      : null,
  };
}

function compactNetplayState(state) {
  const debug = state.multiplayerDebug;
  return {
    status: debug?.status ?? null,
    playerId: debug?.playerId ?? null,
    matchStatus: debug?.matchStatus ?? null,
    tick: debug?.tick ?? null,
    playerCount: debug?.playerCount ?? 0,
    readyCount: debug?.readyCount ?? 0,
    canStart: debug?.canStart ?? false,
    localReady: debug?.localReady ?? false,
    lastError: debug?.lastError ?? null,
    teammates: (debug?.teammates ?? []).map((teammate) => ({
      id: teammate.id,
      role: teammate.role,
      roleLabel: teammate.roleLabel,
      health: teammate.health,
      maxHealth: teammate.maxHealth,
      distance: teammate.distance,
      status: teammate.status,
      statusLabel: teammate.statusLabel,
      reviveAvailable: teammate.reviveAvailable,
    })),
    teamReward: debug?.teamReward ?? null,
    networkReport: debug?.networkReport ?? null,
    revivePressure: debug?.revivePressure ?? null,
    nightlordCoopScaling: debug?.nightlordCoopScaling ?? null,
  };
}

function compactNetworkReportState(state) {
  const debug = state?.multiplayerDebug;
  return {
    status: debug?.status ?? null,
    matchStatus: debug?.matchStatus ?? null,
    reconnectAttempt: debug?.reconnectAttempt ?? null,
    reconnectCount: debug?.reconnectCount ?? null,
    reconnectRecoveredCount: debug?.reconnectRecoveredCount ?? null,
    nextReconnectDelayMs: debug?.nextReconnectDelayMs ?? null,
    lastDisconnectReason: debug?.lastDisconnectReason ?? null,
    networkReport: debug?.networkReport ?? null,
  };
}

function compactHudInputState(state) {
  const debug = state.multiplayerDebug;
  return {
    playerState: state.player?.state ?? null,
    lastSentAttackSequence: debug?.lastSentAttackSequence ?? null,
    lastProcessedAttackSequence: debug?.lastProcessedAttackSequence ?? null,
    lastSentItemSequence: debug?.lastSentItemSequence ?? null,
    lastProcessedItemSequence: debug?.lastProcessedItemSequence ?? null,
    localInventory: debug?.localInventory ?? [],
    localResources: debug?.localResources ?? null,
  };
}

function compactDashGuardState(state) {
  const debug = state.multiplayerDebug;
  const player = getLocalDebugPlayer(state);
  return {
    playerState: state.player?.state ?? null,
    serverTimeMs: debug?.serverTimeMs ?? null,
    lastSentInputSequence: debug?.lastSentInputSequence ?? null,
    lastProcessedInputSequence: debug?.lastProcessedInputSequence ?? null,
    activeBuffs: player?.activeBuffs ?? debug?.localResources?.activeBuffs ?? [],
    action: player?.action ?? null,
  };
}

function compactRewardState(state) {
  const debug = state?.multiplayerDebug;
  const player = getLocalDebugPlayer(state ?? {});
  const target = state ? getNearestGrowthOpportunity(state) : null;
  return {
    playerState: state?.player?.state ?? null,
    serverTimeMs: debug?.serverTimeMs ?? null,
    lastSentRewardSequence: debug?.lastSentRewardSequence ?? null,
    lastProcessedRewardSequence: debug?.lastProcessedRewardSequence ?? null,
    pendingRewardOffer: summarizeRewardOffer(getPendingRewardOffer(state ?? {})),
    teamReward: debug?.teamReward ?? null,
    localPlayer: player
      ? {
          x: player.x,
          y: player.y,
          lastProcessedRewardSequence: player.lastProcessedRewardSequence,
          progression: player.progression,
          skillBar: player.skillBar,
          skillRewardStats: player.skillRewardStats,
          maxHealth: player.maxHealth,
          maxQi: player.maxQi,
        }
      : null,
    nearestGrowthOpportunity: target
      ? {
          id: target.id,
          label: target.label,
          x: target.x,
          y: target.y,
          distance: Math.round(target.distance),
          rewardKind: target.rewardEffect?.kind,
        }
      : null,
  };
}

function compactRevivePressureState(state) {
  const debug = state?.multiplayerDebug;
  const localPlayer = getLocalDebugPlayer(state ?? {});
  return {
    serverTimeMs: debug?.serverTimeMs ?? null,
    lastSentReviveSequence: debug?.lastSentReviveSequence ?? null,
    lastProcessedReviveSequence: debug?.lastProcessedReviveSequence ?? null,
    revivePressure: debug?.revivePressure ?? null,
    localPlayer: localPlayer
      ? {
          id: localPlayer.id,
          x: localPlayer.x,
          y: localPlayer.y,
          status: localPlayer.status,
          lastProcessedReviveSequence: localPlayer.lastProcessedReviveSequence,
        }
      : null,
    teammates: (debug?.teammates ?? []).map((teammate) => ({
      id: teammate.id,
      distance: teammate.distance,
      status: teammate.status,
      statusLabel: teammate.statusLabel,
      reviveAvailable: teammate.reviveAvailable,
      reviveAvailableInMs: teammate.reviveAvailableInMs,
      reviveWindowRemainingMs: teammate.reviveWindowRemainingMs,
    })),
  };
}

function summarizeRewardOffer(offer) {
  if (!offer) return null;
  return {
    id: offer.id,
    kind: offer.kind,
    label: offer.label,
    optionCount: offer.options?.length ?? 0,
    options: (offer.options ?? []).map((option) => ({
      id: option.id,
      kind: option.kind,
      label: option.label,
      skillId: option.skillId,
      statId: option.statId,
      treasureId: option.treasureId,
      replacementRequired: option.replacementRequired,
    })),
  };
}

function getLocalDebugPlayer(state) {
  const debug = state.multiplayerDebug;
  const localPlayerId = debug?.playerId;
  return debug?.snapshot?.players?.find((player) => player.id === localPlayerId) ?? null;
}

function getDebugTeammate(state, teammateId) {
  return state.multiplayerDebug?.teammates?.find((teammate) => teammate.id === teammateId) ?? null;
}

async function createPageSession(connection) {
  const target = await connection.send("Target.createTarget", { url: "about:blank" });
  const attached = await connection.send("Target.attachToTarget", {
    targetId: target.targetId,
    flatten: true,
  });
  return {
    sessionId: attached.sessionId,
    command: (method, params = {}) => connection.send(method, params, attached.sessionId),
    evaluate: async (expression) => {
      const result = await connection.send(
        "Runtime.evaluate",
        {
          expression,
          awaitPromise: true,
          returnByValue: true,
        },
        attached.sessionId,
      );
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.text ?? "Runtime evaluation failed");
      }
      return result.result?.value;
    },
  };
}

async function startRoomServer(requestedPort) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(8787);
  const roomId = "local";
  const tsxCli = path.join(rootDir, "node_modules", "tsx", "dist", "cli.mjs");
  if (!existsSync(tsxCli)) throw new Error("tsx is not installed; run npm install first.");
  roomProcess = spawn(process.execPath, [tsxCli, "src/server/localRoomServer.ts"], {
    cwd: rootDir,
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      ROOM_ACCESS_TOKEN: roomToken,
      ROOM_RATE_LIMIT_WINDOW_MS: "10000",
      ROOM_RATE_LIMIT_MAX_REQUESTS: "200",
      ENEMY_DAMAGE_SCALE: "0",
      ROOM_PRESET: args.threePlayerCheck || args.reviveCheck ? "threePlayerSlice" : (process.env.ROOM_PRESET ?? ""),
      ENABLE_ROOM_DEBUG_API: args.rewardReplacementCheck || args.reviveCheck ? "1" : "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const logs = collectProcessLogs(roomProcess);
  await waitForHttp(`http://127.0.0.1:${port}/api/health`, 20000, () => logs.join(""));
  return {
    roomId,
    httpUrl: `http://127.0.0.1:${port}`,
    url: `ws://127.0.0.1:${port}/rooms/${encodeURIComponent(roomId)}?token=${encodeURIComponent(roomToken)}`,
  };
}

async function startViteServer(requestedPort) {
  const port = requestedPort ? Number(requestedPort) : await findFreePort(5236);
  const viteBin = path.join(rootDir, "node_modules", "vite", "bin", "vite.js");
  if (!existsSync(viteBin)) throw new Error("Vite is not installed; run npm install first.");
  viteProcess = spawn(process.execPath, [viteBin, "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    cwd: rootDir,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const logs = collectProcessLogs(viteProcess);
  const url = `http://127.0.0.1:${port}/`;
  await waitForHttp(url, 20000, () => logs.join(""));
  return url;
}

async function startChrome() {
  const cdpPort = await findFreePort(9333);
  const chromePath = findChromePath();
  if (!chromePath) throw new Error("Chrome was not found. Set CHROME_PATH to a Chrome or Chromium executable.");
  const userDataDir = path.join(tempDir, "chrome-profile");
  chromeProcess = spawn(
    chromePath,
    [
      headed ? "" : "--headless=new",
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDataDir}`,
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--no-sandbox",
      "--window-size=1280,720",
      "about:blank",
    ].filter(Boolean),
    {
      cwd: rootDir,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
  const logs = collectProcessLogs(chromeProcess);
  const versionUrl = `http://127.0.0.1:${cdpPort}/json/version`;
  const version = await waitForJson(versionUrl, 20000, () => logs.join(""));
  return { webSocketDebuggerUrl: version.webSocketDebuggerUrl };
}

function collectProcessLogs(child) {
  const logs = [];
  child.stdout.on("data", (chunk) => logs.push(String(chunk)));
  child.stderr.on("data", (chunk) => logs.push(String(chunk)));
  return logs;
}

function stopProcess(child) {
  if (child.exitCode !== null) return;
  child.kill();
}

async function waitForHttp(url, timeoutMs, getLogs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await canFetch(url)) return;
    await wait(200);
  }
  throw new Error(`HTTP endpoint did not become ready at ${url}\n${getLogs()}`);
}

async function waitForJson(url, timeoutMs, getLogs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      return await getJson(url);
    } catch {
      await wait(200);
    }
  }
  throw new Error(`JSON endpoint did not become ready at ${url}\n${getLogs()}`);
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

function getJson(url) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
      response.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch (error) {
          reject(error);
        }
      });
    });
    request.on("error", reject);
    request.setTimeout(1000, () => {
      request.destroy();
      reject(new Error(`Timed out fetching ${url}`));
    });
  });
}

async function setDebugRewardReplacementScenario(room, scenario) {
  const url = `${room.httpUrl}/api/debug/rooms/${encodeURIComponent(room.roomId)}/reward-replacement`;
  return await postJson(url, {
    playerId: "browser-smoke-a",
    scenario,
  });
}

async function setDebugRevivePressureScenario(room, config) {
  const url = `${room.httpUrl}/api/debug/rooms/${encodeURIComponent(room.roomId)}/revive-pressure`;
  return await postJson(url, config);
}

function postJson(url, body) {
  const payload = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const request = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        path: `${target.pathname}${target.search}`,
        method: "POST",
        headers: {
          authorization: `Bearer ${roomToken}`,
          "content-type": "application/json",
          "content-length": Buffer.byteLength(payload),
        },
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        response.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf8");
          const parsed = raw ? JSON.parse(raw) : {};
          if (!response.statusCode || response.statusCode < 200 || response.statusCode >= 300) {
            reject(new Error(`POST ${url} failed with ${response.statusCode}: ${raw}`));
            return;
          }
          resolve(parsed);
        });
      },
    );
    request.on("error", reject);
    request.setTimeout(3000, () => {
      request.destroy();
      reject(new Error(`Timed out posting ${url}`));
    });
    request.write(payload);
    request.end();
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

function findChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/snap/bin/chromium",
  ].filter(Boolean);
  return (
    candidates.find((candidate) => existsSync(candidate)) ??
    findExecutableOnPath(["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome"]) ??
    null
  );
}

function findExecutableOnPath(commandNames) {
  const pathEntries = (process.env.PATH ?? "").split(path.delimiter).filter(Boolean);
  const extensions =
    process.platform === "win32" ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM").split(";").filter(Boolean) : [""];

  for (const entry of pathEntries) {
    for (const commandName of commandNames) {
      for (const extension of extensions) {
        const candidate = path.join(
          entry,
          commandName.endsWith(extension) ? commandName : `${commandName}${extension}`,
        );
        if (existsSync(candidate)) return candidate;
      }
    }
  }

  return null;
}

async function createTempDir() {
  const base = path.join(os.tmpdir(), "ink-wuxia-netplay-smoke-");
  const dir = `${base}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await mkdir(dir, { recursive: true });
  return dir;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function slugFileName(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseArgs(items) {
  const result = {};
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item === "--headed") {
      result.headed = true;
    } else if (item === "--keep-servers") {
      result.keepServers = true;
    } else if (item === "--hud-item-check") {
      result.hudItemCheck = true;
    } else if (item === "--dash-guard-check") {
      result.dashGuardCheck = true;
    } else if (item === "--reward-check") {
      result.rewardCheck = true;
    } else if (item === "--reward-replacement-check") {
      result.rewardReplacementCheck = true;
    } else if (item === "--revive-check") {
      result.reviveCheck = true;
    } else if (item === "--network-report-check") {
      result.networkReportCheck = true;
    } else if (item === "--three-player-check") {
      result.threePlayerCheck = true;
    } else if (item === "--url") {
      result.url = items[++i];
    } else if (item === "--port") {
      result.port = items[++i];
    } else if (item === "--room-port") {
      result.roomPort = items[++i];
    } else if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++i];
    }
  }
  return result;
}
