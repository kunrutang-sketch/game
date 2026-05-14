import { describe, expect, it } from "vitest";
import { createLocalRoomMatchOptions } from "../LocalRoomDefaults";
import { createAuthoritativeRoom } from "../RoomServer";
import {
  createCompatibleJoinRequest,
  createSnapshotMessage,
  decodeClientMessage,
  decodeServerMessage,
  encodeServerMessage,
  getProtocolCompatibilityError,
  AuthoritativeProtocolVersion,
  type ServerToClientMessage,
} from "../Protocol";

describe("server protocol wire encoding", () => {
  it("encodes snapshots as compact wire messages and decodes them back", () => {
    const room = createAuthoritativeRoom({
      interest: {
        enabled: true,
        radius: 900,
        nearRadius: 180,
        distantSnapshotEveryTicks: 3,
      },
      matchOptions: createLocalRoomMatchOptions({
        matchId: "protocol-compression-test",
        enemySpawns: [
          { id: "near-enemy", kind: "raider", poiId: "north_gate", x: -1750, y: -1900 },
          { id: "distant-enemy", kind: "archer", poiId: "north_gate", x: -1320, y: -1900 },
        ],
        config: {
          enemySpawnCountPerPoi: 0,
        },
      }),
    });
    const messages: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => messages.push(message));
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
    room.tick(0);

    const snapshotMessage = createSnapshotMessage(getLatestSnapshot(messages));
    const objectWire = JSON.stringify(snapshotMessage);
    const compactWire = encodeServerMessage(snapshotMessage);

    expect(JSON.parse(compactWire)).toMatchObject({ t: "s", v: 1 });
    expect(compactWire.length).toBeLessThan(Math.round(objectWire.length * 0.7));
    expect(decodeServerMessage(compactWire)).toEqual(snapshotMessage);
  });

  it("encodes welcome snapshots compactly and preserves legacy messages", () => {
    const room = createAuthoritativeRoom({ matchOptions: createLocalRoomMatchOptions({ matchId: "welcome-test" }) });
    const messages: ServerToClientMessage[] = [];
    room.connectClient("socket-a", (message) => messages.push(message));
    room.handleClientMessage("socket-a", {
      type: "join",
      requestId: "join-a",
      payload: createCompatibleJoinRequest({ clientId: "client-a", playerId: "p1", teamId: "blue" }),
    });

    const welcome = messages.find((message) => message.type === "welcome");
    if (!welcome || welcome.type !== "welcome") throw new Error("Expected welcome message.");
    const compactWelcome = encodeServerMessage(welcome);
    const event: ServerToClientMessage = {
      type: "event",
      event: { id: 1, type: "poiClaimed", serverTimeMs: 1000, playerId: "p1", poiId: "north_gate" },
    };
    const legacyEvent = encodeServerMessage(event);

    expect(JSON.parse(compactWelcome)).toMatchObject({ t: "w", v: 1, p: "p1" });
    expect(decodeServerMessage(compactWelcome)).toEqual(welcome);
    expect(decodeServerMessage(legacyEvent)).toEqual(event);
  });

  it("decodes missing join protocol versions so the room can return a compatibility error", () => {
    const decoded = decodeClientMessage(
      JSON.stringify({
        type: "join",
        requestId: "join-old",
        payload: { clientId: "old-client", playerId: "old-player" },
      }),
    );

    expect(decoded.ok).toBe(true);
    if (!decoded.ok || decoded.message.type !== "join") throw new Error("Expected decoded join.");
    expect(getProtocolCompatibilityError(decoded.message.payload)).toContain(
      `Expected ${AuthoritativeProtocolVersion}, received missing`,
    );
  });

  it("decodes ready and start control intents", () => {
    const ready = decodeClientMessage(
      JSON.stringify({ type: "ready", requestId: "ready-1", payload: { playerId: "p1", ready: true } }),
    );
    const start = decodeClientMessage(
      JSON.stringify({ type: "start", requestId: "start-1", payload: { playerId: "p1" } }),
    );

    expect(ready).toMatchObject({ ok: true, message: { type: "ready", payload: { playerId: "p1", ready: true } } });
    expect(start).toMatchObject({ ok: true, message: { type: "start", payload: { playerId: "p1" } } });
  });

  it("decodes reward claim intents", () => {
    const decoded = decodeClientMessage(
      JSON.stringify({
        type: "claimReward",
        requestId: "reward-1",
        payload: { playerId: "p1", offerId: "offer-a", optionId: "skillStat:maxQi", sequence: 3, replaceSlot: 0 },
      }),
    );

    expect(decoded).toMatchObject({
      ok: true,
      message: {
        type: "claimReward",
        payload: {
          playerId: "p1",
          offerId: "offer-a",
          optionId: "skillStat:maxQi",
          sequence: 3,
          replaceSlot: 0,
        },
      },
    });
  });
});

function getLatestSnapshot(messages: readonly ServerToClientMessage[]) {
  const snapshot = [...messages].reverse().find((message) => message.type === "snapshot");
  if (!snapshot || snapshot.type !== "snapshot") throw new Error("Expected snapshot message.");
  return snapshot.snapshot;
}
