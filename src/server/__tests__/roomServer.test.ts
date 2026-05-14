import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { createGeneratedLocalRoomMatchOptions, createLocalRoomMatchOptions } from "../LocalRoomDefaults";
import { createAuthoritativeRoom } from "../RoomServer";
import {
  AuthoritativeProtocolVersion,
  ProtocolVersionMismatchCode,
  createCompatibleJoinRequest,
  createSnapshotMessage,
  decodeServerMessage,
  encodeServerMessage,
  type ServerToClientMessage,
} from "../Protocol";
import {
  startLocalWebSocketRoomRegistryServer,
  startLocalWebSocketRoomServer,
  type RunningLocalWebSocketRoomRegistryServer,
  type RunningLocalWebSocketRoomServer,
} from "../WebSocketRoomAdapter";
import { PlayerConfig, SkillConfigs } from "../../config/GameConfig";

const matchOptions = createLocalRoomMatchOptions({
  matchId: "room-test",
  seed: 3,
  startedAtMs: 1000,
  safeZoneConfig: {
    center: { x: 0, y: 0 },
    initialRadius: 1200,
    phases: [{ id: "closing", label: "Closing", durationMs: 3000, radius: 240, damagePerSecond: 8 }],
  },
  config: {
    tickRateHz: 20,
    playerSpeed: 200,
    playerHealth: 100,
    poiArrivalRadius: 96,
    maxClientPositionError: 180,
  },
});

let runningServer: RunningLocalWebSocketRoomServer | RunningLocalWebSocketRoomRegistryServer | null = null;

afterEach(async () => {
  if (runningServer) {
    await runningServer.close();
    runningServer = null;
  }
});

describe("authoritative room adapter", () => {
  it("lets two local clients join one room and receive the same snapshot", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));

    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({ clientId: "client-b", playerId: "p2", teamId: "red" }),
    });

    const snapshotA = getLatestSnapshot(clientA);
    const snapshotB = getLatestSnapshot(clientB);

    expect(snapshotA).toEqual(snapshotB);
    expect(snapshotA.players.map((player) => player.id).sort()).toEqual(["p1", "p2"]);
    expect(clientB.find((message) => message.type === "welcome")).toMatchObject({
      type: "welcome",
      playerId: "p2",
    });
  });

  it("rejects incompatible join protocol versions without creating players", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const missingVersionMessages: ServerToClientMessage[] = [];
    const futureVersionMessages: ServerToClientMessage[] = [];
    room.connectClient("socket-missing", (message) => missingVersionMessages.push(message));
    room.connectClient("socket-future", (message) => futureVersionMessages.push(message));

    room.handleClientMessage("socket-missing", {
      type: "join",
      requestId: "join-missing",
      payload: { clientId: "old-client", playerId: "old-player", teamId: "blue" },
    });
    room.handleClientMessage("socket-future", {
      type: "join",
      requestId: "join-future",
      payload: createCompatibleJoinRequest({
        clientId: "future-client",
        playerId: "future-player",
        teamId: "red",
        protocolVersion: AuthoritativeProtocolVersion + 1,
        clientVersion: "future-build",
      }),
    });

    const missingError = missingVersionMessages.find((message) => message.type === "error");
    const futureError = futureVersionMessages.find((message) => message.type === "error");

    expect(missingError).toMatchObject({
      type: "error",
      requestId: "join-missing",
      code: ProtocolVersionMismatchCode,
    });
    expect(missingError?.type === "error" ? missingError.message : "").toContain(
      `Expected ${AuthoritativeProtocolVersion}, received missing`,
    );
    expect(futureError).toMatchObject({
      type: "error",
      requestId: "join-future",
      code: ProtocolVersionMismatchCode,
    });
    expect(futureError?.type === "error" ? futureError.message : "").toContain(
      `Expected ${AuthoritativeProtocolVersion}, received ${AuthoritativeProtocolVersion + 1}`,
    );
    expect(room.getSnapshot().players).toHaveLength(0);
  });

  it("keeps joined rooms in waiting until ready players start the match", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const clientA: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    const before = getLatestSnapshot(clientA).players[0];

    room.handleClientMessage("socket-a", {
      type: "input",
      requestId: "input-before-start",
      payload: { playerId: "p1", sequence: 1, moveX: 1, moveY: 0, clientX: before.x, clientY: before.y },
    });
    room.tick(100);

    expect(clientA).toContainEqual({
      type: "error",
      requestId: "input-before-start",
      code: "match-not-running",
      message: "Match must be started before gameplay actions.",
    });
    expect(room.getState()).toMatchObject({ status: "waiting" });
    expect(room.getSnapshot().players[0]).toMatchObject({
      x: before.x,
      lastProcessedInputSequence: 0,
    });

    startRoom(room, { p1: "socket-a" });
    expect(room.getState()).toMatchObject({ status: "running" });
  });

  it("treats duplicate ready intents as idempotent no-ops", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const clientA: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });

    room.handleClientMessage("socket-a", {
      type: "ready",
      requestId: "ready-a",
      payload: { playerId: "p1", ready: true },
    });
    const afterFirstReadyCount = clientA.length;

    room.handleClientMessage("socket-a", {
      type: "ready",
      requestId: "ready-a-again",
      payload: { playerId: "p1", ready: true },
    });

    expect(clientA).toHaveLength(afterFirstReadyCount);
    expect(room.getSnapshot().readyPlayerIds).toEqual(["p1"]);

    room.handleClientMessage("socket-a", {
      type: "ready",
      requestId: "unready-a",
      payload: { playerId: "p1", ready: false },
    });
    const afterFirstUnreadyCount = clientA.length;

    room.handleClientMessage("socket-a", {
      type: "ready",
      requestId: "unready-a-again",
      payload: { playerId: "p1", ready: false },
    });

    expect(clientA).toHaveLength(afterFirstUnreadyCount);
    expect(room.getSnapshot().readyPlayerIds).toEqual([]);
  });

  it("clears waiting ready state when a reserved player disconnects", () => {
    const room = createAuthoritativeRoom({ matchOptions, sessionGraceMs: 1000, waitingSessionReleaseMs: 200 });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        sessionId: "session-a",
        playerId: "p1",
        teamId: "blue",
      }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({
        clientId: "client-b",
        sessionId: "session-b",
        playerId: "p2",
        teamId: "red",
      }),
    });
    expect(room.getPresenceSummary()).toEqual({
      reservedPlayerCount: 2,
      offlinePlayerCount: 0,
      hostPlayerId: "p1",
      offlinePlayerReleaseInMs: null,
    });

    room.handleClientMessage("socket-a", {
      type: "ready",
      requestId: "ready-a",
      payload: { playerId: "p1", ready: true },
    });
    expect(room.getSnapshot().readyPlayerIds).toEqual(["p1"]);

    room.disconnectClient("socket-a");

    expect(room.getSnapshot().readyPlayerIds).toEqual([]);
    expect(room.getPresenceSummary()).toEqual({
      reservedPlayerCount: 2,
      offlinePlayerCount: 1,
      hostPlayerId: "p2",
      offlinePlayerReleaseInMs: 200,
    });
    expect(clientB).toContainEqual({
      type: "event",
      event: expect.objectContaining({
        type: "playerReadyChanged",
        playerId: "p1",
        ready: false,
      }),
    });
    expect(getLatestSnapshot(clientB).readyPlayerIds).toEqual([]);

    room.handleClientMessage("socket-b", {
      type: "ready",
      requestId: "ready-b",
      payload: { playerId: "p2", ready: true },
    });
    room.handleClientMessage("socket-b", {
      type: "start",
      requestId: "start-b",
      payload: { playerId: "p2" },
    });

    expect(clientB).toContainEqual({
      type: "error",
      requestId: "start-b",
      code: "start-rejected",
      message: "players-not-ready",
    });
    expect(room.getState()).toMatchObject({ status: "waiting" });
  });

  it("only lets the host start and transfers waiting host after disconnect", () => {
    const room = createAuthoritativeRoom({ matchOptions, sessionGraceMs: 1000, waitingSessionReleaseMs: 200 });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        sessionId: "session-a",
        playerId: "p1",
        teamId: "blue",
      }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({
        clientId: "client-b",
        sessionId: "session-b",
        playerId: "p2",
        teamId: "red",
      }),
    });

    expect(room.getPresenceSummary().hostPlayerId).toBe("p1");

    room.handleClientMessage("socket-a", {
      type: "ready",
      requestId: "ready-a",
      payload: { playerId: "p1", ready: true },
    });
    room.handleClientMessage("socket-b", {
      type: "ready",
      requestId: "ready-b",
      payload: { playerId: "p2", ready: true },
    });
    room.handleClientMessage("socket-b", {
      type: "start",
      requestId: "start-b-not-host",
      payload: { playerId: "p2" },
    });

    expect(clientB).toContainEqual({
      type: "error",
      requestId: "start-b-not-host",
      code: "start-rejected",
      message: "host-only",
    });
    expect(room.getState()).toMatchObject({ status: "waiting" });

    room.disconnectClient("socket-a");
    expect(room.getPresenceSummary()).toMatchObject({
      hostPlayerId: "p2",
      offlinePlayerCount: 1,
    });
    room.tick(200);
    expect(room.getSnapshot().players.map((player) => player.id)).toEqual(["p2"]);
    expect(room.getPresenceSummary()).toMatchObject({
      hostPlayerId: "p2",
      reservedPlayerCount: 1,
      offlinePlayerCount: 0,
    });

    room.handleClientMessage("socket-b", {
      type: "start",
      requestId: "start-b-host",
      payload: { playerId: "p2" },
    });

    expect(room.getState()).toMatchObject({ status: "running" });
  });

  it("rejects new late joins after start while allowing reserved sessions to resume", () => {
    const room = createAuthoritativeRoom({ matchOptions, sessionGraceMs: 1000 });
    const firstMessages: ServerToClientMessage[] = [];
    const recoveredMessages: ServerToClientMessage[] = [];
    const lateMessages: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => firstMessages.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        sessionId: "session-a",
        playerId: "p1",
        teamId: "blue",
      }),
    });
    startRoom(room, { p1: "socket-a" });

    room.connectClient("socket-late", (message) => lateMessages.push(message));
    room.handleClientMessage("socket-late", {
      type: "join",
      requestId: "join-late",
      payload: createCompatibleJoinRequest({ clientId: "client-late", playerId: "p2", teamId: "red" }),
    });

    expect(lateMessages).toContainEqual({
      type: "error",
      requestId: "join-late",
      code: "join-rejected",
      message: "match-already-started",
    });
    expect(room.getSnapshot().players.map((player) => player.id)).toEqual(["p1"]);

    room.disconnectClient("socket-a");
    room.tick(100);
    room.connectClient("socket-a-refresh", (message) => recoveredMessages.push(message));
    room.handleClientMessage("socket-a-refresh", {
      type: "join",
      requestId: "join-a-refresh",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        sessionId: "session-a",
        playerId: "p1",
        teamId: "blue",
      }),
    });

    expect(recoveredMessages.find((message) => message.type === "welcome")).toMatchObject({
      type: "welcome",
      playerId: "p1",
      sessionId: "session-a",
      recovered: true,
    });
    expect(room.getSnapshot()).toMatchObject({
      status: "running",
      players: [expect.objectContaining({ id: "p1" })],
    });
  });

  it("broadcasts the server-owned post-input snapshot to every joined client", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({ clientId: "client-b", playerId: "p2", teamId: "red" }),
    });
    startRoom(room, { p1: "socket-a", p2: "socket-b" });
    const before = getLatestSnapshot(clientA).players.find((player) => player.id === "p1");

    room.handleClientMessage("socket-a", {
      type: "input",
      requestId: "input-a",
      payload: { playerId: "p1", sequence: 1, moveX: 1, moveY: 0, clientX: before?.x, clientY: before?.y },
    });
    room.tick(100);

    const snapshotA = getLatestSnapshot(clientA);
    const snapshotB = getLatestSnapshot(clientB);
    const moved = snapshotA.players.find((player) => player.id === "p1");

    expect(snapshotA).toEqual(snapshotB);
    expect(moved?.x).toBeGreaterThan(before?.x ?? 0);
    expect(moved?.lastProcessedInputSequence).toBe(1);
  });

  it("records room soak metrics for tick time and outbound wire payloads", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({ clientId: "client-b", playerId: "p2", teamId: "red" }),
    });

    const afterJoin = room.getMetrics();
    expect(afterJoin).toMatchObject({
      roomId: "room-test",
      clientCount: 2,
      tickCount: 0,
    });
    expect(afterJoin.snapshotMessageCount).toBe(
      afterJoin.messageCountByType.snapshot + afterJoin.messageCountByType.welcome,
    );
    expect(afterJoin.snapshotBytes).toBe(afterJoin.messageBytesByType.snapshot + afterJoin.messageBytesByType.welcome);
    expect(afterJoin.eventMessageCount).toBe(afterJoin.messageCountByType.event);
    expect(afterJoin.eventBytes).toBe(afterJoin.messageBytesByType.event);
    expect(afterJoin.outboundMessageCount).toBe(afterJoin.directMessageCount + afterJoin.broadcastMessageCount);
    expect(afterJoin.outboundBytes).toBe(afterJoin.directBytes + afterJoin.broadcastBytes);
    expect(afterJoin.broadcastMessageCount).toBeGreaterThan(0);
    expect(afterJoin.broadcastBytes).toBeGreaterThan(0);
    expect(afterJoin.snapshotBytes).toBeGreaterThan(0);
    expect(afterJoin.eventBytes).toBeGreaterThan(0);
    expect(afterJoin.droppedMessageCount).toBe(0);
    expect(afterJoin.playerDownedCount).toBe(0);
    expect(afterJoin.playerSpectatingCount).toBe(0);
    expect(afterJoin.antiCheatRejectCount).toBe(0);
    expect(afterJoin.lastSnapshotBytes).toBe(getWireBytes(createSnapshotMessage(getLatestSnapshot(clientA))));

    const broadcastBytesBeforeTick = afterJoin.broadcastBytes;
    room.tick(100);

    const afterTick = room.getMetrics();
    expect(afterTick.tickCount).toBe(1);
    expect(afterTick.lastTickDurationMs).toBeGreaterThanOrEqual(0);
    expect(afterTick.totalTickDurationMs).toBeGreaterThanOrEqual(afterTick.lastTickDurationMs);
    expect(afterTick.averageTickDurationMs).toBe(afterTick.totalTickDurationMs);
    expect(afterTick.maxTickDurationMs).toBeGreaterThanOrEqual(afterTick.lastTickDurationMs);
    expect(afterTick.broadcastBytes).toBeGreaterThan(broadcastBytesBeforeTick);
    expect(afterTick.maxSnapshotBytes).toBeGreaterThanOrEqual(afterTick.lastSnapshotBytes ?? 0);
  });

  it("records anti-cheat reject metrics by authoritative guard reason", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const clientA: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    startRoom(room, { p1: "socket-a" });

    const player = getLatestSnapshot(clientA).players[0];
    room.handleClientMessage("socket-a", {
      type: "input",
      requestId: "input-other-player",
      payload: { playerId: "p2", sequence: 1, moveX: 0, moveY: 0 },
    });
    room.handleClientMessage("socket-a", {
      type: "input",
      requestId: "input-impossible",
      payload: {
        playerId: "p1",
        sequence: 1,
        moveX: 1,
        moveY: 0,
        clientX: player.x + 9999,
        clientY: player.y,
      },
    });
    room.handleClientMessage("socket-a", {
      type: "attack",
      requestId: "skill-a",
      payload: { playerId: "p1", sequence: 1, attackKind: "skill", skillId: "swordBreak", skillSlot: 1, facing: 0 },
    });
    room.handleClientMessage("socket-a", {
      type: "attack",
      requestId: "skill-b",
      payload: { playerId: "p1", sequence: 2, attackKind: "skill", skillId: "swordBreak", skillSlot: 1, facing: 0 },
    });

    const state = room.getState();
    const currentPlayer = state.players[0];
    state.lootDrops.push({
      id: "loot-far",
      kind: "healthPotion",
      sourceEnemyId: "enemy-fake",
      ownerPlayerId: null,
      ownerTeamId: null,
      status: "available",
      createdAtMs: state.serverTimeMs,
      claimedByPlayerId: null,
      claimedAtMs: null,
      x: currentPlayer.x + 999,
      y: currentPlayer.y,
    });
    room.handleClientMessage("socket-a", {
      type: "claimLoot",
      requestId: "loot-far",
      payload: { playerId: "p1", lootDropId: "loot-far", sequence: 1 },
    });

    const metrics = room.getMetrics();
    expect(metrics.antiCheatRejectCount).toBe(4);
    expect(metrics.antiCheatRejectCountByReason).toMatchObject({
      "unauthorized-player": 1,
      "input:impossible-position": 1,
      "attack:skill-cooldown": 1,
      "reward:loot:loot-too-far": 1,
    });
  });

  it("routes reward claim messages through the authoritative room", () => {
    const room = createAuthoritativeRoom({
      matchOptions: createLocalRoomMatchOptions({
        matchId: "reward-claim-room-test",
        selectedNodeIds: ["hundredTrades"],
        poiAnchors: [{ id: "hundredTrades", label: "Hundred Trades", x: 0, y: 0 }],
        config: {
          enemySpawnCountPerPoi: 0,
          poiArrivalRadius: 120,
        },
      }),
    });
    const clientA: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    startRoom(room, { p1: "socket-a" });
    const state = room.getState();
    state.players[0] = { ...state.players[0], x: 0, y: 0, qi: state.players[0].maxQi - 5 };
    const expectedMaxQi = PlayerConfig.maxQi + 12;
    const expectedQi = PlayerConfig.maxQi - 5 + 12;
    const opportunityId = state.opportunityStates.find((opportunity) => opportunity.kind === "poiService")?.id;

    room.handleClientMessage("socket-a", {
      type: "interactPoi",
      requestId: "poi-a",
      payload: { playerId: "p1", poiId: opportunityId ?? "", sequence: 1 },
    });
    const offer = room.getSnapshot().players[0].pendingRewardOffer;
    room.handleClientMessage("socket-a", {
      type: "claimReward",
      requestId: "reward-a",
      payload: { playerId: "p1", offerId: offer?.id ?? "", optionId: offer?.options[0]?.id ?? "", sequence: 1 },
    });

    const player = room.getSnapshot().players[0];
    expect(player).toMatchObject({
      maxQi: expectedMaxQi,
      qi: expectedQi,
      lastProcessedRewardSequence: 1,
      pendingRewardOffer: null,
    });
    expect(clientA.some((message) => message.type === "error" && message.requestId === "reward-a")).toBe(false);
    expect(clientA).toContainEqual({
      type: "event",
      event: expect.objectContaining({ type: "rewardClaimed", playerId: "p1", offerId: offer?.id }),
    });
  });

  it("records dropped inbound and outbound room messages", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const messages: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => messages.push(message));

    room.handleRawClientMessage("socket-a", "{bad json");
    room.handleClientMessage("missing-socket", {
      type: "ping",
      requestId: "ghost-ping",
      clientTimeMs: 123,
    });
    room.connectClient("socket-b", () => false);
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({ clientId: "client-b", playerId: "p2", teamId: "red" }),
    });

    const metrics = room.getMetrics();
    expect(messages).toContainEqual({
      type: "error",
      code: "invalid-json",
      message: "Message must be valid JSON.",
    });
    expect(metrics.droppedMessageCountByReason.invalidClientMessage).toBe(1);
    expect(metrics.droppedMessageCountByReason.unknownConnection).toBe(1);
    expect(metrics.droppedMessageCountByReason.sendFailed).toBeGreaterThan(0);
    expect(metrics.droppedMessageCount).toBe(
      metrics.droppedMessageCountByReason.invalidClientMessage +
        metrics.droppedMessageCountByReason.unknownConnection +
        metrics.droppedMessageCountByReason.sendFailed,
    );
    expect(metrics.droppedMessageBytes).toBeGreaterThan(0);
    expect(metrics.droppedMessageBytesByReason.invalidClientMessage).toBe(getTextBytes("{bad json"));
  });

  it("records player down and spectator metrics by source", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const messages: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => messages.push(message));
    room.connectClient("socket-b", (message) => messages.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({ clientId: "client-b", playerId: "p2", teamId: "red" }),
    });
    startRoom(room, { p1: "socket-a", p2: "socket-b" });

    const state = room.getState();
    const firstEventId = state.nextEventId;
    state.events.push(
      { id: firstEventId, type: "playerDowned", serverTimeMs: state.serverTimeMs, playerId: "p1", reason: "circle" },
      {
        id: firstEventId + 1,
        type: "playerDowned",
        serverTimeMs: state.serverTimeMs,
        playerId: "p2",
        enemyId: "enemy-a",
        reason: "enemy",
      },
      {
        id: firstEventId + 2,
        type: "playerDowned",
        serverTimeMs: state.serverTimeMs,
        playerId: "p2",
        attackerPlayerId: "p1",
        reason: "player",
      },
      {
        id: firstEventId + 3,
        type: "playerSpectating",
        serverTimeMs: state.serverTimeMs,
        playerId: "p2",
        reason: "enemy",
      },
    );
    state.nextEventId += 4;

    const player = state.players.find((entry) => entry.id === "p1");
    if (!player) throw new Error("Expected p1.");
    room.handleClientMessage("socket-a", {
      type: "input",
      requestId: "flush-death-events",
      payload: { playerId: "p1", sequence: 1, moveX: 0, moveY: 0, clientX: player.x, clientY: player.y },
    });

    const metrics = room.getMetrics();
    expect(metrics.playerDownedCount).toBe(3);
    expect(metrics.playerDownedCountBySource).toEqual({
      circle: 1,
      enemy: 1,
      player: 1,
      unknown: 0,
    });
    expect(metrics.playerSpectatingCount).toBe(1);
    expect(metrics.playerSpectatingCountBySource).toEqual({
      circle: 0,
      enemy: 1,
      player: 0,
      unknown: 0,
    });
  });

  it("sends per-client interest snapshots without broadcasting every combat entity", () => {
    const room = createAuthoritativeRoom({
      interest: { enabled: true, radius: 520 },
      matchOptions: createLocalRoomMatchOptions({
        matchId: "interest-room-test",
        enemySpawns: [
          { id: "north-enemy", kind: "raider", poiId: "north_gate", x: -1750, y: -1900 },
          { id: "east-enemy", kind: "archer", poiId: "east_camp", x: 1830, y: -1080 },
        ],
        config: {
          enemySpawnCountPerPoi: 0,
        },
      }),
    });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    expect(clientB.some((message) => message.type === "snapshot")).toBe(false);
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({
        clientId: "client-b",
        playerId: "p2",
        teamId: "red",
        preferredSpawnId: "east_camp",
      }),
    });

    expect(
      getLatestSnapshot(clientA)
        .players.map((player) => player.id)
        .sort(),
    ).toEqual(["p1", "p2"]);
    expect(getLatestSnapshot(clientA).enemies.map((enemy) => enemy.id)).toEqual(["north-enemy"]);
    expect(getLatestSnapshot(clientB).enemies.map((enemy) => enemy.id)).toEqual(["east-enemy"]);
    expect(room.getSnapshot().enemies.map((enemy) => enemy.id)).toEqual(["north-enemy", "east-enemy"]);

    const state = room.getState();
    const playerA = state.players.find((player) => player.id === "p1");
    const playerB = state.players.find((player) => player.id === "p2");
    if (!playerA || !playerB) throw new Error("Expected both players to be joined.");

    state.lootDrops = [
      {
        id: "loot-near-p1",
        kind: "healthPotion",
        sourceEnemyId: "north-enemy",
        ownerPlayerId: "p1",
        ownerTeamId: "blue",
        status: "available",
        x: playerA.x + 24,
        y: playerA.y,
        createdAtMs: state.serverTimeMs,
        claimedByPlayerId: null,
        claimedAtMs: null,
      },
      {
        id: "loot-near-p2",
        kind: "qiPotion",
        sourceEnemyId: "east-enemy",
        ownerPlayerId: "p2",
        ownerTeamId: "red",
        status: "available",
        x: playerB.x + 24,
        y: playerB.y,
        createdAtMs: state.serverTimeMs,
        claimedByPlayerId: null,
        claimedAtMs: null,
      },
    ];
    state.activeSkillEffects = [
      {
        id: "effect-near-p1",
        kind: "attackArea",
        skillId: "swordRain",
        ownerPlayerId: "p1",
        ownerTeamId: "blue",
        facing: 0,
        startedAtMs: state.serverTimeMs,
        expiresAtMs: state.serverTimeMs + 5000,
        nextTickAtMs: state.serverTimeMs + 5000,
        tickIntervalMs: 5000,
        tickIndex: 0,
        followOwner: false,
        attackSpec: null,
        damageMultiplier: 1,
        healPerTick: 0,
        x: playerA.x + 48,
        y: playerA.y,
      },
      {
        id: "effect-near-p2",
        kind: "attackArea",
        skillId: "swordRain",
        ownerPlayerId: "p2",
        ownerTeamId: "red",
        facing: 0,
        startedAtMs: state.serverTimeMs,
        expiresAtMs: state.serverTimeMs + 5000,
        nextTickAtMs: state.serverTimeMs + 5000,
        tickIntervalMs: 5000,
        tickIndex: 0,
        followOwner: false,
        attackSpec: null,
        damageMultiplier: 1,
        healPerTick: 0,
        x: playerB.x + 48,
        y: playerB.y,
      },
    ];
    room.tick(0);

    const snapshotA = getLatestSnapshot(clientA);
    const snapshotB = getLatestSnapshot(clientB);

    expect(snapshotA.lootDrops.map((drop) => drop.id)).toEqual(["loot-near-p1"]);
    expect(snapshotB.lootDrops.map((drop) => drop.id)).toEqual(["loot-near-p2"]);
    expect(snapshotA.activeSkillEffects.map((effect) => effect.id)).toEqual(["effect-near-p1"]);
    expect(snapshotB.activeSkillEffects.map((effect) => effect.id)).toEqual(["effect-near-p2"]);
    expect(room.getSnapshot().lootDrops.map((drop) => drop.id)).toEqual(["loot-near-p1", "loot-near-p2"]);
    expect(room.getSnapshot().activeSkillEffects.map((effect) => effect.id)).toEqual([
      "effect-near-p1",
      "effect-near-p2",
    ]);
  });

  it("sends distant combat entities on a lower-frequency snapshot lane", () => {
    const room = createAuthoritativeRoom({
      interest: {
        enabled: true,
        radius: 900,
        nearRadius: 180,
        distantSnapshotEveryTicks: 3,
      },
      matchOptions: createLocalRoomMatchOptions({
        matchId: "interest-distant-lane-room-test",
        enemySpawns: [
          { id: "near-enemy", kind: "raider", poiId: "north_gate", x: -1750, y: -1900 },
          { id: "distant-enemy", kind: "archer", poiId: "north_gate", x: -1320, y: -1900 },
        ],
        config: {
          enemySpawnCountPerPoi: 0,
        },
      }),
    });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({
        clientId: "client-b",
        playerId: "p2",
        teamId: "red",
        preferredSpawnId: "east_camp",
      }),
    });
    startRoom(room, { p1: "socket-a", p2: "socket-b" });

    const state = room.getState();
    const player = state.players.find((entry) => entry.id === "p1");
    if (!player) throw new Error("Expected player to be joined.");

    state.lootDrops = [
      {
        id: "near-loot",
        kind: "healthPotion",
        sourceEnemyId: "near-enemy",
        ownerPlayerId: "p1",
        ownerTeamId: "blue",
        status: "available",
        x: player.x + 24,
        y: player.y,
        createdAtMs: state.serverTimeMs,
        claimedByPlayerId: null,
        claimedAtMs: null,
      },
      {
        id: "distant-loot",
        kind: "qiPotion",
        sourceEnemyId: "distant-enemy",
        ownerPlayerId: "p1",
        ownerTeamId: "blue",
        status: "available",
        x: player.x + 520,
        y: player.y,
        createdAtMs: state.serverTimeMs,
        claimedByPlayerId: null,
        claimedAtMs: null,
      },
    ];
    state.activeSkillEffects = [
      {
        id: "near-effect",
        kind: "attackArea",
        skillId: "swordRain",
        ownerPlayerId: "p2",
        ownerTeamId: "red",
        facing: 0,
        startedAtMs: state.serverTimeMs,
        expiresAtMs: state.serverTimeMs + 5000,
        nextTickAtMs: state.serverTimeMs + 5000,
        tickIntervalMs: 5000,
        tickIndex: 0,
        followOwner: false,
        attackSpec: null,
        damageMultiplier: 1,
        healPerTick: 0,
        x: player.x + 48,
        y: player.y,
      },
      {
        id: "distant-effect",
        kind: "attackArea",
        skillId: "swordRain",
        ownerPlayerId: "p2",
        ownerTeamId: "red",
        facing: 0,
        startedAtMs: state.serverTimeMs,
        expiresAtMs: state.serverTimeMs + 5000,
        nextTickAtMs: state.serverTimeMs + 5000,
        tickIntervalMs: 5000,
        tickIndex: 0,
        followOwner: false,
        attackSpec: null,
        damageMultiplier: 1,
        healPerTick: 0,
        x: player.x + 520,
        y: player.y,
      },
    ];

    room.tick(0);
    const tickOne = getLatestSnapshot(clientA);
    room.tick(0);
    const tickTwo = getLatestSnapshot(clientA);
    room.tick(0);
    const tickThree = getLatestSnapshot(clientA);

    expect(tickOne.interest).toMatchObject({
      radius: 900,
      nearRadius: 180,
      distantSnapshotEveryTicks: 3,
      partialCombatEntities: true,
      visibleEnemyIds: ["near-enemy", "distant-enemy"],
      visibleLootDropIds: ["near-loot", "distant-loot"],
      visibleActiveSkillEffectIds: ["near-effect", "distant-effect"],
    });
    expect(tickOne.enemies.map((enemy) => enemy.id)).toEqual(["near-enemy"]);
    expect(tickOne.lootDrops.map((drop) => drop.id)).toEqual(["near-loot"]);
    expect(tickOne.activeSkillEffects.map((effect) => effect.id)).toEqual(["near-effect"]);
    expect(tickTwo.enemies.map((enemy) => enemy.id)).toEqual(["near-enemy"]);
    expect(tickThree.enemies.map((enemy) => enemy.id)).toEqual(["near-enemy", "distant-enemy"]);
    expect(tickThree.lootDrops.map((drop) => drop.id)).toEqual(["near-loot", "distant-loot"]);
    expect(tickThree.activeSkillEffects.map((effect) => effect.id)).toEqual(["near-effect", "distant-effect"]);
    expect(room.getSnapshot().enemies.map((enemy) => enemy.id)).toEqual(["near-enemy", "distant-enemy"]);
  });

  it("filters combat events to nearby interested clients", () => {
    const room = createAuthoritativeRoom({
      interest: { enabled: true, radius: 520 },
      matchOptions: createLocalRoomMatchOptions({
        matchId: "interest-events-room-test",
        enemySpawns: [
          { id: "north-enemy", kind: "raider", poiId: "north_gate", x: -1750, y: -1900 },
          { id: "east-enemy", kind: "archer", poiId: "east_camp", x: 1830, y: -1080 },
        ],
        config: {
          enemySpawnCountPerPoi: 0,
        },
      }),
    });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({
        clientId: "client-b",
        playerId: "p2",
        teamId: "red",
        preferredSpawnId: "east_camp",
      }),
    });
    startRoom(room, { p1: "socket-a", p2: "socket-b" });

    const state = room.getState();
    const playerA = state.players.find((player) => player.id === "p1");
    const playerB = state.players.find((player) => player.id === "p2");
    if (!playerA || !playerB) throw new Error("Expected both players to be joined.");

    state.lootDrops = [
      {
        id: "loot-near-p2",
        kind: "qiPotion",
        sourceEnemyId: "east-enemy",
        ownerPlayerId: "p2",
        ownerTeamId: "red",
        status: "available",
        x: playerB.x + 24,
        y: playerB.y,
        createdAtMs: state.serverTimeMs,
        claimedByPlayerId: null,
        claimedAtMs: null,
      },
    ];

    const northHitId = state.nextEventId;
    const eastHitId = state.nextEventId + 1;
    const eastDropId = state.nextEventId + 2;
    const eastSkillTickId = state.nextEventId + 3;
    const northSkillTickId = state.nextEventId + 4;
    state.events.push(
      {
        id: northHitId,
        type: "enemyHit",
        serverTimeMs: state.serverTimeMs,
        playerId: "p1",
        enemyId: "north-enemy",
        damage: 12,
      },
      {
        id: eastHitId,
        type: "enemyHit",
        serverTimeMs: state.serverTimeMs,
        playerId: "p2",
        enemyId: "east-enemy",
        damage: 12,
      },
      {
        id: eastDropId,
        type: "lootDropped",
        serverTimeMs: state.serverTimeMs,
        playerId: "p2",
        enemyId: "east-enemy",
        lootDropId: "loot-near-p2",
      },
      {
        id: eastSkillTickId,
        type: "skillTick",
        serverTimeMs: state.serverTimeMs,
        playerId: "p2",
        skillId: "swordRain",
        effectId: "effect-near-p2",
        tickIndex: 1,
        x: playerB.x + 48,
        y: playerB.y,
        damage: 8,
      },
      {
        id: northSkillTickId,
        type: "skillTick",
        serverTimeMs: state.serverTimeMs,
        playerId: "p1",
        skillId: "swordRain",
        effectId: "effect-near-p1",
        tickIndex: 1,
        x: playerA.x + 48,
        y: playerA.y,
        damage: 8,
      },
    );
    state.nextEventId += 5;

    room.handleClientMessage("socket-a", {
      type: "input",
      requestId: "flush-events",
      payload: { playerId: "p1", sequence: 1, moveX: 0, moveY: 0, clientX: playerA.x, clientY: playerA.y },
    });

    const trackedEventIds = [northHitId, eastHitId, eastDropId, eastSkillTickId, northSkillTickId];
    expect(getDeliveredEventIds(clientA, trackedEventIds)).toEqual([northHitId, northSkillTickId]);
    expect(getDeliveredEventIds(clientB, trackedEventIds)).toEqual([eastHitId, eastDropId, eastSkillTickId]);
  });

  it("routes server-authoritative attack requests through the room", () => {
    const room = createAuthoritativeRoom({
      matchOptions: createLocalRoomMatchOptions({
        matchId: "combat-room-test",
        enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "north_gate", x: -1750, y: -1900 }],
        config: {
          enemySpawnCountPerPoi: 0,
          enemyLootDropChance: 1,
          playerAttackDamageScale: 3,
        },
      }),
    });
    const clientA: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    startRoom(room, { p1: "socket-a" });

    room.handleClientMessage("socket-a", {
      type: "attack",
      requestId: "attack-a",
      payload: { playerId: "p1", sequence: 1, attackKind: "heavy", weaponKind: "sword", facing: 0 },
    });

    const snapshot = getLatestSnapshot(clientA);
    expect(snapshot.enemies[0]).toMatchObject({
      id: "enemy-a",
      status: "dead",
      lastHitByPlayerId: "p1",
    });
    expect(snapshot.lootDrops).toHaveLength(1);
    expect(clientA.some((message) => message.type === "event" && message.event.type === "enemyKilled")).toBe(true);
  });

  it("routes server-authoritative skill attacks and cooldown rejections through the room", () => {
    const room = createAuthoritativeRoom({
      matchOptions: createLocalRoomMatchOptions({
        matchId: "skill-room-test",
        enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "north_gate", x: -1750, y: -1900 }],
        config: {
          enemySpawnCountPerPoi: 0,
          enemyLootDropChance: 0,
          playerAttackDamageScale: 3,
        },
      }),
    });
    const clientA: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    startRoom(room, { p1: "socket-a" });

    room.handleClientMessage("socket-a", {
      type: "attack",
      requestId: "skill-a",
      payload: { playerId: "p1", sequence: 1, attackKind: "skill", skillId: "swordBreak", skillSlot: 1, facing: 0 },
    });
    room.handleClientMessage("socket-a", {
      type: "attack",
      requestId: "skill-b",
      payload: { playerId: "p1", sequence: 2, attackKind: "skill", skillId: "swordBreak", skillSlot: 1, facing: 0 },
    });

    const snapshot = getLatestSnapshot(clientA);
    expect(snapshot.players[0]).toMatchObject({
      qi: PlayerConfig.qi - SkillConfigs.swordBreak.qiCost,
      lastProcessedAttackSequence: 1,
    });
    expect(snapshot.players[0].skillCooldowns[1]).toBeGreaterThan(snapshot.serverTimeMs);
    expect(snapshot.enemies[0]).toMatchObject({
      id: "enemy-a",
      status: "dead",
      lastHitByPlayerId: "p1",
    });
    expect(clientA.some((message) => message.type === "event" && message.event.type === "skillUsed")).toBe(true);
    expect(
      clientA.some(
        (message) =>
          message.type === "event" &&
          message.event.type === "attackRejected" &&
          message.event.reason === "skill-cooldown",
      ),
    ).toBe(true);
    expect(clientA).toContainEqual({
      type: "error",
      requestId: "skill-b",
      code: "attack-rejected",
      message: "skill-cooldown",
    });
  });

  it("routes authoritative loot claims through the room", () => {
    const room = createAuthoritativeRoom({
      matchOptions: createLocalRoomMatchOptions({
        matchId: "loot-room-test",
        enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "north_gate", x: -1780, y: -1900 }],
        config: {
          enemySpawnCountPerPoi: 0,
          enemyLootDropChance: 1,
          playerAttackDamageScale: 3,
        },
      }),
    });
    const clientA: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    startRoom(room, { p1: "socket-a" });
    room.handleClientMessage("socket-a", {
      type: "attack",
      requestId: "attack-a",
      payload: { playerId: "p1", sequence: 1, attackKind: "heavy", weaponKind: "sword", facing: 0 },
    });
    const lootDropId = getLatestSnapshot(clientA).lootDrops[0].id;

    room.handleClientMessage("socket-a", {
      type: "claimLoot",
      requestId: "loot-a",
      payload: { playerId: "p1", lootDropId, sequence: 1 },
    });

    const snapshot = getLatestSnapshot(clientA);
    expect(snapshot.players[0].lastProcessedLootSequence).toBe(1);
    expect(snapshot.players[0].inventory).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "healthPotion", count: 3 }),
        expect.objectContaining({ id: "qiPotion", count: 2 }),
        expect.objectContaining({ id: "poisePotion", count: 2 }),
        {
          id: snapshot.lootDrops[0].kind,
          count: 1,
          firstClaimedAtMs: snapshot.serverTimeMs,
          updatedAtMs: snapshot.serverTimeMs,
        },
      ]),
    );
    expect(snapshot.lootDrops[0]).toMatchObject({
      id: lootDropId,
      status: "claimed",
      claimedByPlayerId: "p1",
    });
    expect(clientA.some((message) => message.type === "event" && message.event.type === "lootClaimed")).toBe(true);
  });

  it("routes server-authoritative item use through the room", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const clientA: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    startRoom(room, { p1: "socket-a" });
    const player = room.getState().players[0];
    player.health = 60;
    player.inventory = [
      {
        id: "healthPotion",
        count: 1,
        firstClaimedAtMs: room.getState().serverTimeMs,
        updatedAtMs: room.getState().serverTimeMs,
      },
    ];

    room.handleClientMessage("socket-a", {
      type: "useItem",
      requestId: "item-a",
      payload: { playerId: "p1", itemId: "healthPotion", sequence: 1 },
    });

    const snapshot = getLatestSnapshot(clientA);
    expect(snapshot.players[0]).toMatchObject({
      health: 100,
      lastProcessedItemSequence: 1,
      inventory: [],
    });
    expect(clientA.some((message) => message.type === "event" && message.event.type === "itemUsed")).toBe(true);
  });

  it("routes server-authoritative revive requests through the room", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const clientA: ServerToClientMessage[] = [];
    const clientB: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => clientA.push(message));
    room.connectClient("socket-b", (message) => clientB.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });
    room.handleClientMessage("socket-b", {
      type: "join",
      requestId: "join-b",
      payload: createCompatibleJoinRequest({ clientId: "client-b", playerId: "p2", teamId: "blue" }),
    });
    startRoom(room, { p1: "socket-a", p2: "socket-b" });
    const state = room.getState();
    state.players = state.players.map((player) =>
      player.id === "p1"
        ? { ...player, x: 0, y: 0 }
        : {
            ...player,
            x: 40,
            y: 0,
            health: 0,
            status: "downed" as const,
            downedBy: "enemy" as const,
            downedAtMs: state.serverTimeMs,
            reviveAvailableAtMs: state.serverTimeMs,
            spectatingAtMs: state.serverTimeMs + 30000,
          },
    );

    room.handleClientMessage("socket-a", {
      type: "revive",
      requestId: "revive-a",
      payload: { playerId: "p1", targetPlayerId: "p2", sequence: 1 },
    });

    const snapshot = getLatestSnapshot(clientA);
    expect(snapshot.players.find((player) => player.id === "p1")?.lastProcessedReviveSequence).toBe(1);
    expect(snapshot.players.find((player) => player.id === "p2")).toMatchObject({
      status: "alive",
      health: 45,
      downedBy: null,
    });
    expect(clientA.some((message) => message.type === "event" && message.event.type === "playerRevived")).toBe(true);
    expect(getLatestSnapshot(clientB)).toEqual(snapshot);
  });

  it("rejects invalid raw messages without mutating the room", () => {
    const room = createAuthoritativeRoom({ matchOptions });
    const messages: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => messages.push(message));

    room.handleRawClientMessage("socket-a", "{bad json");
    room.handleRawClientMessage("socket-a", JSON.stringify({ type: "ping", requestId: "ping-1", clientTimeMs: 456 }));

    expect(messages).toContainEqual({
      type: "error",
      code: "invalid-json",
      message: "Message must be valid JSON.",
    });
    expect(messages).toContainEqual({
      type: "pong",
      requestId: "ping-1",
      clientTimeMs: 456,
      serverTimeMs: 1000,
    });
    expect(room.getSnapshot().players).toHaveLength(0);
  });

  it("keeps a disconnected session reserved and resumes it before the grace timeout", () => {
    const room = createAuthoritativeRoom({ matchOptions, sessionGraceMs: 1000 });
    const firstMessages: ServerToClientMessage[] = [];
    const secondMessages: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => firstMessages.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        sessionId: "session-a",
        playerId: "p1",
        teamId: "blue",
      }),
    });
    const joinedAtMs = getLatestSnapshot(firstMessages).players[0].joinedAtMs;

    room.disconnectClient("socket-a");
    expect(room.getSnapshot().players).toHaveLength(1);
    expect(room.getSnapshot().players[0]).toMatchObject({
      id: "p1",
      moveX: 0,
      moveY: 0,
    });

    room.connectClient("socket-a-refresh", (message) => secondMessages.push(message));
    room.handleClientMessage("socket-a-refresh", {
      type: "join",
      requestId: "join-a-refresh",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        sessionId: "session-a",
        playerId: "p1",
        teamId: "blue",
      }),
    });

    expect(firstMessages.some((message) => message.type === "welcome")).toBe(true);
    expect(secondMessages.find((message) => message.type === "welcome")).toMatchObject({
      type: "welcome",
      playerId: "p1",
      sessionId: "session-a",
      recovered: true,
    });
    expect(room.getSnapshot().players.map((player) => player.id)).toEqual(["p1"]);
    expect(room.getSnapshot().players[0].joinedAtMs).toBe(joinedAtMs);
  });

  it("expires disconnected sessions after the grace window and frees the player slot", () => {
    const room = createAuthoritativeRoom({ matchOptions, sessionGraceMs: 100 });
    const firstMessages: ServerToClientMessage[] = [];
    const secondMessages: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => firstMessages.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        sessionId: "session-a",
        playerId: "p1",
        teamId: "blue",
      }),
    });

    room.disconnectClient("socket-a");
    room.tick(100);

    expect(room.getSnapshot().players).toHaveLength(0);
    expect(
      room.getState().events.some((event) => event.type === "playerLeft" && event.reason === "waiting-session-release"),
    ).toBe(true);

    room.connectClient("socket-a-refresh", (message) => secondMessages.push(message));
    room.handleClientMessage("socket-a-refresh", {
      type: "join",
      requestId: "join-a-refresh",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        sessionId: "session-a",
        playerId: "p1",
        teamId: "blue",
      }),
    });

    expect(secondMessages.find((message) => message.type === "welcome")).toMatchObject({
      type: "welcome",
      playerId: "p1",
      sessionId: "session-a",
      recovered: false,
    });
    expect(room.getSnapshot().players.map((player) => player.id)).toEqual(["p1"]);
  });

  it("serves the same authoritative snapshot over local WebSocket clients", async () => {
    runningServer = await startLocalWebSocketRoomServer({
      host: "127.0.0.1",
      port: 0,
      path: "/rooms/test",
      tickRateHz: 20,
      matchOptions,
    });
    const clientA = await connectWebSocketClient(runningServer.url);
    const clientB = await connectWebSocketClient(runningServer.url);

    try {
      clientA.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-a",
          payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
        }),
      );
      clientB.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-b",
          payload: createCompatibleJoinRequest({ clientId: "client-b", playerId: "p2", teamId: "red" }),
        }),
      );

      const snapshotA = await waitForSnapshot(clientA.messages, 2);
      const snapshotB = await waitForSnapshot(clientB.messages, 2);

      expect(snapshotA).toEqual(snapshotB);
      expect(snapshotA.matchId).toBe("room-test");
    } finally {
      clientA.socket.close();
      clientB.socket.close();
    }
  });

  it("creates isolated websocket rooms from dynamic room paths", async () => {
    const registryServer = await startLocalWebSocketRoomRegistryServer({
      host: "127.0.0.1",
      port: 0,
      pathPrefix: "/rooms",
      tickRateHz: 20,
      roomIdleTtlMs: 60_000,
      matchOptions: (roomId) =>
        createLocalRoomMatchOptions({
          matchId: roomId,
          seed: roomId === "alpha" ? 11 : 22,
        }),
    });
    runningServer = registryServer;
    const alphaA = await connectWebSocketClient(registryServer.getRoomUrl("alpha"));
    const alphaB = await connectWebSocketClient(registryServer.getRoomUrl("alpha"));
    const betaA = await connectWebSocketClient(registryServer.getRoomUrl("beta"));

    try {
      alphaA.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-alpha-a",
          payload: createCompatibleJoinRequest({ clientId: "client-alpha-a", playerId: "alpha-a", teamId: "blue" }),
        }),
      );
      alphaB.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-alpha-b",
          payload: createCompatibleJoinRequest({ clientId: "client-alpha-b", playerId: "alpha-b", teamId: "red" }),
        }),
      );
      betaA.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-beta-a",
          payload: createCompatibleJoinRequest({ clientId: "client-beta-a", playerId: "beta-a", teamId: "blue" }),
        }),
      );

      const alphaSnapshot = await waitForSnapshot(alphaA.messages, 2);
      const betaSnapshot = await waitForSnapshot(betaA.messages, 1);

      expect(alphaSnapshot.matchId).toBe("alpha");
      expect(betaSnapshot.matchId).toBe("beta");
      expect(alphaSnapshot.players.map((player) => player.id).sort()).toEqual(["alpha-a", "alpha-b"]);
      expect(betaSnapshot.players.map((player) => player.id)).toEqual(["beta-a"]);
      expect(registryServer.getRoomIds().sort()).toEqual(["alpha", "beta"]);
    } finally {
      alphaA.socket.close();
      alphaB.socket.close();
      betaA.socket.close();
    }

    await delay(20);
    expect(registryServer.pruneIdleRooms(Date.now() + 120_000).sort()).toEqual(["alpha", "beta"]);
    expect(registryServer.getRoomIds()).toEqual([]);
  });

  it("serves lobby room list, create, and status endpoints", async () => {
    const registryServer = await startLocalWebSocketRoomRegistryServer({
      host: "127.0.0.1",
      port: 0,
      pathPrefix: "/rooms",
      tickRateHz: 20,
      matchOptions: (roomId) => createGeneratedLocalRoomMatchOptions(roomId, 33),
    });
    runningServer = registryServer;

    const initialList = await fetchJson<{ rooms: Array<{ roomId: string }> }>(`${registryServer.httpUrl}/api/rooms`);
    expect(initialList.rooms).toEqual([]);

    const created = await fetchJson<{
      room: {
        roomId: string;
        url: string;
        status: string;
        matchStatus: string;
        playerCount: number;
        reservedPlayerCount: number;
        offlinePlayerCount: number;
        hostPlayerId: string | null;
        offlinePlayerReleaseInMs: number | null;
        readyCount: number;
        canStart: boolean;
        joinable: boolean;
        matchState: {
          matchId: string;
          status: string;
          seed: number;
          selectedNodeIds: string[];
          poiAnchors: Array<{ id: string }>;
          nightlord: { selectedNodeIds: string[] };
          safeZone: { phaseId: string };
          safeZonePhaseCount: number;
          enemyCount: number;
        };
      };
    }>(`${registryServer.httpUrl}/api/rooms`, {
      method: "POST",
      body: JSON.stringify({ roomId: "lobby-alpha" }),
      headers: { "content-type": "application/json" },
    });
    expect(created.room).toMatchObject({
      roomId: "lobby-alpha",
      url: registryServer.getRoomUrl("lobby-alpha"),
      status: "empty",
      matchStatus: "waiting",
      playerCount: 0,
      reservedPlayerCount: 0,
      offlinePlayerCount: 0,
      hostPlayerId: null,
      offlinePlayerReleaseInMs: null,
      readyCount: 0,
      canStart: false,
      joinable: true,
    });
    expect(created.room.matchState).toMatchObject({
      matchId: "lobby-alpha",
      status: "waiting",
      safeZonePhaseCount: 5,
    });
    expect(created.room.matchState.seed).not.toBe(33);
    expect(created.room.matchState.selectedNodeIds).toHaveLength(4);
    expect(created.room.matchState.poiAnchors.map((poi) => poi.id)).toEqual(created.room.matchState.selectedNodeIds);
    expect(created.room.matchState.nightlord.selectedNodeIds).toEqual(created.room.matchState.selectedNodeIds);
    expect(created.room.matchState.enemyCount).toBeGreaterThanOrEqual(created.room.matchState.poiAnchors.length);

    const client = await connectWebSocketClient(registryServer.getRoomUrl("lobby-alpha"));
    try {
      client.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-lobby-a",
          payload: createCompatibleJoinRequest({ clientId: "client-lobby-a", playerId: "lobby-a", teamId: "blue" }),
        }),
      );
      await waitForSnapshot(client.messages, 1);

      const roomStatus = await fetchJson<{
        room: {
          roomId: string;
          clientCount: number;
          playerCount: number;
          aliveCount: number;
          reservedPlayerCount: number;
          offlinePlayerCount: number;
          hostPlayerId: string | null;
          offlinePlayerReleaseInMs: number | null;
          readyCount: number;
          canStart: boolean;
          joinable: boolean;
          status: string;
          matchStatus: string;
          matchState: { status: string; elapsedMs: number };
        };
      }>(`${registryServer.httpUrl}/api/rooms/lobby-alpha`);
      const roomList = await fetchJson<{ rooms: Array<{ roomId: string }> }>(`${registryServer.httpUrl}/api/rooms`);

      expect(roomStatus.room).toMatchObject({
        roomId: "lobby-alpha",
        clientCount: 1,
        playerCount: 1,
        aliveCount: 1,
        reservedPlayerCount: 1,
        offlinePlayerCount: 0,
        hostPlayerId: "lobby-a",
        offlinePlayerReleaseInMs: null,
        readyCount: 0,
        canStart: false,
        joinable: true,
        status: "open",
        matchStatus: "waiting",
      });
      expect(roomStatus.room.matchState.status).toBe("waiting");
      expect(roomStatus.room.matchState.elapsedMs).toBeGreaterThanOrEqual(0);
      expect(roomList.rooms.map((room) => room.roomId)).toEqual(["lobby-alpha"]);

      client.socket.send(
        JSON.stringify({
          type: "ready",
          requestId: "ready-lobby-a",
          payload: { playerId: "lobby-a", ready: true },
        }),
      );
      await waitForEvent(client.messages, "playerReadyChanged");
      const readyStatus = await fetchJson<{
        room: {
          readyCount: number;
          reservedPlayerCount: number;
          offlinePlayerCount: number;
          hostPlayerId: string | null;
          offlinePlayerReleaseInMs: number | null;
          canStart: boolean;
          joinable: boolean;
          matchStatus: string;
          matchState: { status: string };
        };
      }>(`${registryServer.httpUrl}/api/rooms/lobby-alpha`);
      expect(readyStatus.room).toMatchObject({
        readyCount: 1,
        reservedPlayerCount: 1,
        offlinePlayerCount: 0,
        hostPlayerId: "lobby-a",
        offlinePlayerReleaseInMs: null,
        canStart: true,
        joinable: true,
        matchStatus: "waiting",
      });

      client.socket.send(
        JSON.stringify({
          type: "start",
          requestId: "start-lobby-a",
          payload: { playerId: "lobby-a" },
        }),
      );
      await waitForEvent(client.messages, "matchStarted");
      const runningStatus = await fetchJson<{
        room: {
          readyCount: number;
          reservedPlayerCount: number;
          offlinePlayerCount: number;
          hostPlayerId: string | null;
          offlinePlayerReleaseInMs: number | null;
          canStart: boolean;
          joinable: boolean;
          matchStatus: string;
          matchState: { status: string };
        };
      }>(`${registryServer.httpUrl}/api/rooms/lobby-alpha`);
      expect(runningStatus.room).toMatchObject({
        readyCount: 1,
        reservedPlayerCount: 1,
        offlinePlayerCount: 0,
        hostPlayerId: "lobby-a",
        offlinePlayerReleaseInMs: null,
        canStart: false,
        joinable: false,
        matchStatus: "running",
      });
      expect(runningStatus.room.matchState.status).toBe("running");
    } finally {
      client.socket.close();
    }

    const invalidCreate = await fetch(`${registryServer.httpUrl}/api/rooms`, {
      method: "POST",
      body: JSON.stringify({ roomId: "bad room id" }),
      headers: { "content-type": "application/json" },
    });
    expect(invalidCreate.status).toBe(400);
  });

  it("serves gated reward replacement debug setup for smoke checks", async () => {
    const registryServer = await startLocalWebSocketRoomRegistryServer({
      host: "127.0.0.1",
      port: 0,
      pathPrefix: "/rooms",
      roomAccessToken: "debug-token",
      debug: { rewardReplacementScenarios: true },
      tickRateHz: 20,
      matchOptions: (roomId) => createGeneratedLocalRoomMatchOptions(roomId, 77),
    });
    runningServer = registryServer;
    const client = await connectWebSocketClient(`${registryServer.getRoomUrl("debug-alpha")}?token=debug-token`);

    try {
      client.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-debug-a",
          payload: createCompatibleJoinRequest({ clientId: "client-debug-a", playerId: "debug-a", teamId: "blue" }),
        }),
      );
      await waitForSnapshot(client.messages, 1);

      const rejected = await fetch(`${registryServer.httpUrl}/api/debug/rooms/debug-alpha/reward-replacement`, {
        method: "POST",
        body: JSON.stringify({ playerId: "debug-a", scenario: "fullSkill" }),
        headers: { "content-type": "application/json" },
      });
      expect(rejected.status).toBe(401);

      const setup = await fetchJson<{
        result: {
          ok: true;
          offerId: string;
          optionId: string;
          playerId: string;
          scenario: string;
        };
      }>(`${registryServer.httpUrl}/api/debug/rooms/debug-alpha/reward-replacement`, {
        method: "POST",
        body: JSON.stringify({ playerId: "debug-a", scenario: "fullSkill" }),
        headers: { authorization: "Bearer debug-token", "content-type": "application/json" },
      });

      expect(setup.result).toMatchObject({
        ok: true,
        playerId: "debug-a",
        scenario: "fullSkill",
        optionId: "newSkill:bladeStorm",
      });
      const snapshot = await waitForSnapshotWhere(
        client.messages,
        (entry) => entry.players[0]?.pendingRewardOffer?.id === setup.result.offerId,
      );
      const player = snapshot.players[0];
      expect(player?.skillBar).toEqual([
        "swordDash",
        "swordBreak",
        "swordRain",
        "inkBurst",
        "shadowStep",
        "rejuvenation",
      ]);
      expect(player?.pendingRewardOffer?.options[0]).toMatchObject({ kind: "newSkill", skillId: "bladeStorm" });
    } finally {
      client.socket.close();
    }
  });

  it("serves gated revive-pressure debug setup for smoke checks", async () => {
    const registryServer = await startLocalWebSocketRoomRegistryServer({
      host: "127.0.0.1",
      port: 0,
      pathPrefix: "/rooms",
      roomAccessToken: "debug-token",
      debug: { revivePressureScenarios: true },
      tickRateHz: 20,
      matchOptions: (roomId) => createGeneratedLocalRoomMatchOptions(roomId, 77),
    });
    runningServer = registryServer;
    const clientA = await connectWebSocketClient(`${registryServer.getRoomUrl("debug-revive")}?token=debug-token`);
    const clientB = await connectWebSocketClient(`${registryServer.getRoomUrl("debug-revive")}?token=debug-token`);

    try {
      clientA.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-debug-a",
          payload: createCompatibleJoinRequest({ clientId: "client-debug-a", playerId: "debug-a", teamId: "blue" }),
        }),
      );
      clientB.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-debug-b",
          payload: createCompatibleJoinRequest({ clientId: "client-debug-b", playerId: "debug-b", teamId: "blue" }),
        }),
      );
      await waitForSnapshotWhere(clientA.messages, (entry) => entry.players.length === 2);

      const setup = await fetchJson<{
        result: {
          ok: true;
          playerId: string;
          targetPlayerId: string;
          distance: number;
        };
      }>(`${registryServer.httpUrl}/api/debug/rooms/debug-revive/revive-pressure`, {
        method: "POST",
        body: JSON.stringify({
          playerId: "debug-a",
          targetPlayerId: "debug-b",
          readyNow: true,
          offsetX: 32,
        }),
        headers: { authorization: "Bearer debug-token", "content-type": "application/json" },
      });

      expect(setup.result).toMatchObject({
        ok: true,
        playerId: "debug-a",
        targetPlayerId: "debug-b",
        distance: 32,
      });
      const snapshot = await waitForSnapshotWhere(
        clientA.messages,
        (entry) => entry.players.find((player) => player.id === "debug-b")?.status === "downed",
      );
      expect(snapshot.revivePressure).toMatchObject({
        downedCount: 1,
        readyCount: 1,
        nearestDownedPlayerId: "debug-b",
        nearestReviverPlayerId: "debug-a",
        nearestReviveDistance: 32,
      });
    } finally {
      clientA.socket.close();
      clientB.socket.close();
    }
  });

  it("serves a health summary for room registry monitoring", async () => {
    const registryServer = await startLocalWebSocketRoomRegistryServer({
      host: "127.0.0.1",
      port: 0,
      pathPrefix: "/rooms",
      tickRateHz: 20,
      matchOptions: (roomId) => createGeneratedLocalRoomMatchOptions(roomId, 44),
    });
    runningServer = registryServer;

    const initialHealth = await fetchJson<{
      ok: boolean;
      roomCount: number;
      clientCount: number;
      playerCount: number;
      waitingRoomCount: number;
      runningRoomCount: number;
      idleRoomCount: number;
    }>(`${registryServer.httpUrl}/api/health`);
    expect(initialHealth).toMatchObject({
      ok: true,
      roomCount: 0,
      clientCount: 0,
      playerCount: 0,
      waitingRoomCount: 0,
      runningRoomCount: 0,
      idleRoomCount: 0,
    });

    registryServer.createRoom("health-alpha");
    const client = await connectWebSocketClient(registryServer.getRoomUrl("health-alpha"));
    try {
      client.socket.send(
        JSON.stringify({
          type: "join",
          requestId: "join-health-a",
          payload: createCompatibleJoinRequest({ clientId: "client-health-a", playerId: "health-a", teamId: "blue" }),
        }),
      );
      await waitForSnapshot(client.messages, 1);

      const activeHealth = await fetchJson<{
        ok: boolean;
        roomCount: number;
        clientCount: number;
        playerCount: number;
        waitingRoomCount: number;
        runningRoomCount: number;
        idleRoomCount: number;
      }>(`${registryServer.httpUrl}/api/health`);
      expect(activeHealth).toMatchObject({
        ok: true,
        roomCount: 1,
        clientCount: 1,
        playerCount: 1,
        waitingRoomCount: 1,
        runningRoomCount: 0,
        idleRoomCount: 0,
      });
    } finally {
      client.socket.close();
    }
  });

  it("requires the configured room token for lobby API and websocket upgrades", async () => {
    const registryServer = await startLocalWebSocketRoomRegistryServer({
      host: "127.0.0.1",
      port: 0,
      pathPrefix: "/rooms",
      roomAccessToken: "secret-token",
      tickRateHz: 20,
      matchOptions: (roomId) => createGeneratedLocalRoomMatchOptions(roomId, 55),
    });
    runningServer = registryServer;

    const rejectedList = await fetch(`${registryServer.httpUrl}/api/rooms`);
    expect(rejectedList.status).toBe(401);

    const authorizedList = await fetchJson<{ rooms: Array<{ roomId: string }> }>(
      `${registryServer.httpUrl}/api/rooms?token=secret-token`,
    );
    expect(authorizedList.rooms).toEqual([]);

    const created = await fetchJson<{ room: { roomId: string; url: string } }>(`${registryServer.httpUrl}/api/rooms`, {
      method: "POST",
      body: JSON.stringify({ roomId: "secure-alpha" }),
      headers: { authorization: "Bearer secret-token", "content-type": "application/json" },
    });
    expect(created.room.roomId).toBe("secure-alpha");

    await expectWebSocketUpgradeStatus(created.room.url, 401);
    const client = await connectWebSocketClient(`${created.room.url}?token=secret-token`);
    client.socket.close();
  });

  it("rate limits repeated lobby requests by client address when configured", async () => {
    const registryServer = await startLocalWebSocketRoomRegistryServer({
      host: "127.0.0.1",
      port: 0,
      pathPrefix: "/rooms",
      rateLimit: { windowMs: 10_000, maxRequests: 2 },
      tickRateHz: 20,
      matchOptions: (roomId) => createGeneratedLocalRoomMatchOptions(roomId, 66),
    });
    runningServer = registryServer;

    const health = await fetch(`${registryServer.httpUrl}/api/health`);
    expect(health.status).toBe(200);
    expect((await fetch(`${registryServer.httpUrl}/api/rooms`)).status).toBe(200);
    expect((await fetch(`${registryServer.httpUrl}/api/rooms`)).status).toBe(200);

    const limited = await fetch(`${registryServer.httpUrl}/api/rooms`);
    expect(limited.status).toBe(429);
    await expect(limited.json()).resolves.toMatchObject({ error: "rate-limited" });
  });
});

function getLatestSnapshot(messages: readonly ServerToClientMessage[]) {
  const snapshot = [...messages].reverse().find((message) => message.type === "snapshot");
  if (!snapshot || snapshot.type !== "snapshot") throw new Error("Expected snapshot message.");
  return snapshot.snapshot;
}

function getDeliveredEventIds(messages: readonly ServerToClientMessage[], eventIds: readonly number[]): number[] {
  const trackedIds = new Set(eventIds);
  return messages.flatMap((message) =>
    message.type === "event" && trackedIds.has(message.event.id) ? [message.event.id] : [],
  );
}

function getWireBytes(message: ServerToClientMessage): number {
  return new TextEncoder().encode(encodeServerMessage(message)).length;
}

function getTextBytes(value: string): number {
  return new TextEncoder().encode(value).length;
}

function startRoom(room: ReturnType<typeof createAuthoritativeRoom>, socketByPlayerId: Record<string, string>) {
  const players = [...room.getState().players];
  for (const player of players) {
    const socketId = socketByPlayerId[player.id];
    if (!socketId) throw new Error(`Missing test socket for ${player.id}.`);
    room.handleClientMessage(socketId, {
      type: "ready",
      requestId: `ready-${player.id}`,
      payload: { playerId: player.id, ready: true },
    });
  }

  const starter = players[0];
  if (!starter) throw new Error("Cannot start a room with no players.");
  room.handleClientMessage(socketByPlayerId[starter.id], {
    type: "start",
    requestId: `start-${starter.id}`,
    payload: { playerId: starter.id },
  });
}

async function connectWebSocketClient(url: string): Promise<{ socket: WebSocket; messages: ServerToClientMessage[] }> {
  const socket = new WebSocket(url);
  const messages: ServerToClientMessage[] = [];
  socket.on("message", (data) => {
    messages.push(decodeServerMessage(data.toString()));
  });
  await new Promise<void>((resolve, reject) => {
    socket.once("open", resolve);
    socket.once("error", reject);
  });
  return { socket, messages };
}

async function expectWebSocketUpgradeStatus(url: string, expectedStatus: number): Promise<void> {
  const socket = new WebSocket(url);
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.close();
      reject(new Error(`Timed out waiting for websocket HTTP ${expectedStatus}.`));
    }, 1500);
    socket.once("open", () => {
      clearTimeout(timeout);
      socket.close();
      reject(new Error(`Expected websocket upgrade to fail with HTTP ${expectedStatus}.`));
    });
    socket.once("unexpected-response", (_request, response) => {
      clearTimeout(timeout);
      socket.close();
      try {
        expect(response.statusCode).toBe(expectedStatus);
        resolve();
      } catch (error) {
        reject(error);
      }
    });
    socket.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}

async function waitForSnapshot(messages: readonly ServerToClientMessage[], playerCount: number) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 1500) {
    const snapshot = [...messages]
      .reverse()
      .find((message) => message.type === "snapshot" && message.snapshot.players.length === playerCount);
    if (snapshot?.type === "snapshot") return snapshot.snapshot;
    await delay(20);
  }
  throw new Error(`Timed out waiting for snapshot with ${playerCount} players.`);
}

async function waitForSnapshotWhere(
  messages: readonly ServerToClientMessage[],
  predicate: (snapshot: Extract<ServerToClientMessage, { type: "snapshot" }>["snapshot"]) => boolean,
) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 1500) {
    const snapshot = [...messages].reverse().find((message) => message.type === "snapshot");
    if (snapshot?.type === "snapshot" && predicate(snapshot.snapshot)) return snapshot.snapshot;
    await delay(20);
  }
  throw new Error("Timed out waiting for matching snapshot.");
}

async function waitForEvent(messages: readonly ServerToClientMessage[], eventType: string) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 1500) {
    const event = messages.find((message) => message.type === "event" && message.event.type === eventType);
    if (event) return event;
    await delay(20);
  }
  throw new Error(`Timed out waiting for ${eventType} event.`);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  expect(response.ok).toBe(true);
  return (await response.json()) as T;
}
