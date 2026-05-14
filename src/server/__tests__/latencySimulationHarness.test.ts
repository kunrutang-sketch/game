import { describe, expect, it } from "vitest";
import { createLocalRoomMatchOptions } from "../LocalRoomDefaults";
import { createLatencySimulationHarness } from "../LatencySimulationHarness";
import { createCompatibleJoinRequest, type ServerToClientMessage } from "../Protocol";

const matchOptions = createLocalRoomMatchOptions({
  matchId: "latency-test",
  seed: 11,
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
    maxClientPositionError: 240,
    enemySpawnCountPerPoi: 0,
  },
});

describe("latency simulation harness", () => {
  it("delivers server messages after configured server-to-client latency", () => {
    const harness = createLatencySimulationHarness({
      matchOptions,
      serverToClientLatencyMs: 40,
    });
    const client = harness.connectClient("socket-a");

    harness.sendClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    harness.flushDue();
    expect(client.messages).toEqual([]);

    harness.advanceTime(39);
    expect(client.messages).toEqual([]);

    harness.advanceTime(1);
    expect(client.messages.some((message) => message.type === "welcome")).toBe(true);
    expect(harness.deliveredServerMessages.some((message) => message.type === "welcome" && message.lagMs === 40)).toBe(
      true,
    );
  });

  it("pressure-tests stale input reconciliation under out-of-order delivery", () => {
    const harness = createLatencySimulationHarness({ matchOptions });
    const client = harness.connectClient("socket-a");
    harness.sendClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    harness.flushDue();
    const joined = getLatestSnapshot(client.messages).players.find((player) => player.id === "p1");
    expect(joined).toBeDefined();
    startHarnessRoom(harness, "socket-a", "p1");

    harness.sendClientMessage(
      "socket-a",
      {
        type: "input",
        requestId: "input-1",
        payload: {
          playerId: "p1",
          sequence: 1,
          moveX: 1,
          moveY: 0,
          clientX: joined?.x,
          clientY: joined?.y,
        },
      },
      { latencyMs: 80 },
    );
    harness.sendClientMessage(
      "socket-a",
      {
        type: "input",
        requestId: "input-2",
        payload: {
          playerId: "p1",
          sequence: 2,
          moveX: 0,
          moveY: 1,
          clientX: joined?.x,
          clientY: joined?.y,
        },
      },
      { latencyMs: 20 },
    );

    harness.runFrame(20, 100);
    expect(harness.room.getSnapshot().players.find((player) => player.id === "p1")?.lastProcessedInputSequence).toBe(2);

    harness.runFrame(60, 50);
    const deliveredInputSequences = harness.deliveredClientMessages
      .filter((message) => message.type === "input")
      .map((message) => message.sequence);
    const reconcile = client.messages.find((message) => message.type === "reconcile");

    expect(deliveredInputSequences).toEqual([2, 1]);
    expect(reconcile).toMatchObject({
      type: "reconcile",
      playerId: "p1",
      lastProcessedInputSequence: 2,
      reason: "inputRejected",
    });
    expect(
      client.messages.some(
        (message) => message.type === "event" && message.event.type === "inputRejected" && message.event.sequence === 1,
      ),
    ).toBe(true);
  });

  it("pressure-tests stale attack rejection under out-of-order delivery", () => {
    const harness = createLatencySimulationHarness({ matchOptions });
    const client = harness.connectClient("socket-a");
    harness.sendClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    });
    harness.flushDue();
    startHarnessRoom(harness, "socket-a", "p1");

    harness.sendClientMessage(
      "socket-a",
      {
        type: "attack",
        requestId: "attack-1",
        payload: { playerId: "p1", sequence: 1, attackKind: "light", weaponKind: "sword", facing: 0 },
      },
      { latencyMs: 80 },
    );
    harness.sendClientMessage(
      "socket-a",
      {
        type: "attack",
        requestId: "attack-2",
        payload: { playerId: "p1", sequence: 2, attackKind: "heavy", weaponKind: "sword", facing: 0 },
      },
      { latencyMs: 20 },
    );

    harness.runFrame(20, 0);
    expect(harness.room.getSnapshot().players.find((player) => player.id === "p1")?.lastProcessedAttackSequence).toBe(
      2,
    );

    harness.runFrame(60, 0);
    const deliveredAttackSequences = harness.deliveredClientMessages
      .filter((message) => message.type === "attack")
      .map((message) => message.sequence);

    expect(deliveredAttackSequences).toEqual([2, 1]);
    expect(getLatestSnapshot(client.messages).players.find((player) => player.id === "p1")).toMatchObject({
      lastProcessedAttackSequence: 2,
    });
    expect(
      client.messages.some(
        (message) =>
          message.type === "event" &&
          message.event.type === "attackRejected" &&
          message.event.sequence === 1 &&
          message.event.reason === "stale-sequence",
      ),
    ).toBe(true);
    expect(client.messages).toContainEqual({
      type: "error",
      requestId: "attack-1",
      code: "attack-rejected",
      message: "stale-sequence",
    });
  });
});

function getLatestSnapshot(messages: readonly ServerToClientMessage[]) {
  const snapshot = [...messages].reverse().find((message) => message.type === "snapshot");
  if (!snapshot || snapshot.type !== "snapshot") throw new Error("Expected snapshot message.");
  return snapshot.snapshot;
}

function startHarnessRoom(
  harness: ReturnType<typeof createLatencySimulationHarness>,
  connectionId: string,
  playerId: string,
) {
  harness.sendClientMessage(connectionId, {
    type: "ready",
    requestId: `ready-${playerId}`,
    payload: { playerId, ready: true },
  });
  harness.sendClientMessage(connectionId, {
    type: "start",
    requestId: `start-${playerId}`,
    payload: { playerId },
  });
  harness.flushDue();
}
