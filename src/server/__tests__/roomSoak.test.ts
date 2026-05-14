import { describe, expect, it } from "vitest";
import { createLocalRoomMatchOptions } from "../LocalRoomDefaults";
import { createAuthoritativeRoom, type AuthoritativeRoomMetrics } from "../RoomServer";
import { createCompatibleJoinRequest } from "../Protocol";

const SoakTickCount = 180;
const SoakTickMs = 50;
const SoakInputEveryTicks = 3;
const SoakAttackEveryTicks = 45;
const SoakThresholds = {
  maxAverageTickMs: 8,
  maxPeakTickMs: 80,
  maxAverageSnapshotBytes: 12_000,
  maxPeakSnapshotBytes: 24_000,
  maxAverageBroadcastBytesPerTick: 110_000,
  maxTotalOutboundBytes: 16_000_000,
  maxAverageEventBytes: 420,
  maxEventMessages: 1_200,
  maxStateEventLogEntries: 850,
};

const SoakPlayers = [
  { id: "p1", teamId: "blue", spawnId: "north_gate" },
  { id: "p2", teamId: "red", spawnId: "east_camp" },
  { id: "p3", teamId: "blue", spawnId: "south_watch" },
  { id: "p4", teamId: "red", spawnId: "west_shrine" },
  { id: "p5", teamId: "blue", spawnId: "north_gate" },
  { id: "p6", teamId: "red", spawnId: "east_camp" },
  { id: "p7", teamId: "blue", spawnId: "south_watch" },
  { id: "p8", teamId: "red", spawnId: "west_shrine" },
] as const;

describe("authoritative room soak thresholds", () => {
  it("keeps an 8-client interest-managed room under tick and bandwidth budgets", () => {
    const room = createAuthoritativeRoom({
      interest: {
        enabled: true,
        radius: 980,
        nearRadius: 420,
        distantSnapshotEveryTicks: 4,
      },
      matchOptions: createLocalRoomMatchOptions({
        matchId: "room-soak-threshold-test",
        seed: 91,
        enemySpawns: createSoakEnemySpawns(),
        config: {
          maxPlayers: SoakPlayers.length,
          tickRateHz: 20,
          maxClientPositionError: 10_000,
          enemySpawnCountPerPoi: 0,
          enemyAggroRange: 0,
          enemyDamageScale: 0,
          enemyLootDropChance: 0,
          playerAttackDamageScale: 1.2,
        },
      }),
    });
    const deliveredMessageCounts = new Map<string, number>();

    for (const player of SoakPlayers) {
      const socketId = getSocketId(player.id);
      deliveredMessageCounts.set(player.id, 0);
      room.connectClient(socketId, () => {
        deliveredMessageCounts.set(player.id, (deliveredMessageCounts.get(player.id) ?? 0) + 1);
      });
      room.handleClientMessage(socketId, {
        type: "join",
        requestId: `join-${player.id}`,
        payload: createCompatibleJoinRequest({
          clientId: `client-${player.id}`,
          sessionId: `session-${player.id}`,
          playerId: player.id,
          teamId: player.teamId,
          preferredSpawnId: player.spawnId,
        }),
      });
    }
    for (const player of SoakPlayers) {
      room.handleClientMessage(getSocketId(player.id), {
        type: "ready",
        requestId: `ready-${player.id}`,
        payload: { playerId: player.id, ready: true },
      });
    }
    room.handleClientMessage(getSocketId(SoakPlayers[0].id), {
      type: "start",
      requestId: `start-${SoakPlayers[0].id}`,
      payload: { playerId: SoakPlayers[0].id },
    });

    const inputSequences = new Map<string, number>(SoakPlayers.map((player) => [player.id, 0]));
    const attackSequences = new Map<string, number>(SoakPlayers.map((player) => [player.id, 0]));

    for (let tick = 0; tick < SoakTickCount; tick++) {
      if (tick % SoakInputEveryTicks === 0) {
        for (const [playerIndex, player] of SoakPlayers.entries()) {
          const snapshotPlayer = room.getState().players.find((entry) => entry.id === player.id);
          if (!snapshotPlayer) throw new Error(`Missing soak player ${player.id}`);
          const sequence = (inputSequences.get(player.id) ?? 0) + 1;
          inputSequences.set(player.id, sequence);
          const move = getSoakMoveVector(tick, playerIndex);
          room.handleClientMessage(getSocketId(player.id), {
            type: "input",
            requestId: `input-${player.id}-${sequence}`,
            payload: {
              playerId: player.id,
              sequence,
              moveX: move.x,
              moveY: move.y,
              clientX: snapshotPlayer.x,
              clientY: snapshotPlayer.y,
              sentAtMs: room.getState().serverTimeMs,
            },
          });
        }
      }

      if (tick > 0 && tick % SoakAttackEveryTicks === 0) {
        for (const [playerIndex, player] of SoakPlayers.entries()) {
          const sequence = (attackSequences.get(player.id) ?? 0) + 1;
          attackSequences.set(player.id, sequence);
          room.handleClientMessage(getSocketId(player.id), {
            type: "attack",
            requestId: `attack-${player.id}-${sequence}`,
            payload: {
              playerId: player.id,
              sequence,
              attackKind: playerIndex % 2 === 0 ? "light" : "heavy",
              weaponKind: playerIndex % 2 === 0 ? "sword" : "spear",
              facing: getSoakFacing(playerIndex),
              sentAtMs: room.getState().serverTimeMs,
            },
          });
        }
      }

      room.tick(SoakTickMs);
    }

    const metrics = room.getMetrics();
    const state = room.getState();
    const averageSnapshotBytes = getAverageSnapshotBytes(metrics);
    const averageEventBytes = getAverageEventBytes(metrics);
    const averageBroadcastBytesPerTick = metrics.broadcastBytes / Math.max(1, metrics.tickCount);

    expect(metrics.roomId).toBe("room-soak-threshold-test");
    expect(metrics.clientCount).toBe(SoakPlayers.length);
    expect(metrics.tickCount).toBe(SoakTickCount);
    expect(metrics.messageCountByType.error).toBe(0);
    expect(metrics.messageCountByType.reconcile).toBe(0);
    expect(metrics.droppedMessageCount).toBe(0);
    expect(metrics.playerDownedCount).toBe(0);
    expect(metrics.playerSpectatingCount).toBe(0);
    expect(metrics.averageTickDurationMs).toBeLessThan(SoakThresholds.maxAverageTickMs);
    expect(metrics.maxTickDurationMs).toBeLessThan(SoakThresholds.maxPeakTickMs);
    expect(averageSnapshotBytes).toBeLessThan(SoakThresholds.maxAverageSnapshotBytes);
    expect(metrics.maxSnapshotBytes).toBeLessThan(SoakThresholds.maxPeakSnapshotBytes);
    expect(averageBroadcastBytesPerTick).toBeLessThan(SoakThresholds.maxAverageBroadcastBytesPerTick);
    expect(metrics.outboundBytes).toBeLessThan(SoakThresholds.maxTotalOutboundBytes);
    expect(averageEventBytes).toBeLessThan(SoakThresholds.maxAverageEventBytes);
    expect(metrics.eventMessageCount).toBeLessThan(SoakThresholds.maxEventMessages);
    expect(state.events.length).toBeLessThan(SoakThresholds.maxStateEventLogEntries);
    expect(state.players).toHaveLength(SoakPlayers.length);
    expect(state.players.every((player) => player.status === "alive")).toBe(true);
    expect([...deliveredMessageCounts.values()].every((count) => count > SoakTickCount)).toBe(true);
  });
});

function createSoakEnemySpawns() {
  return [
    { id: "north-raider-a", kind: "raider" as const, poiId: "north_gate", x: -1740, y: -1900 },
    { id: "north-archer-a", kind: "archer" as const, poiId: "north_gate", x: -1320, y: -1900 },
    { id: "east-raider-a", kind: "raider" as const, poiId: "east_camp", x: 1840, y: -1080 },
    { id: "east-archer-a", kind: "archer" as const, poiId: "east_camp", x: 2260, y: -1080 },
    { id: "south-raider-a", kind: "raider" as const, poiId: "south_watch", x: 1170, y: 1880 },
    { id: "south-archer-a", kind: "archer" as const, poiId: "south_watch", x: 1590, y: 1880 },
    { id: "west-raider-a", kind: "raider" as const, poiId: "west_shrine", x: -1930, y: 1240 },
    { id: "west-archer-a", kind: "archer" as const, poiId: "west_shrine", x: -1510, y: 1240 },
    { id: "center-brute-a", kind: "brute" as const, poiId: "sunken_shrine", x: -560, y: -420 },
    { id: "center-assassin-a", kind: "assassin" as const, poiId: "moonwell", x: 820, y: -980 },
    { id: "center-monk-a", kind: "fallenMonk" as const, poiId: "charcoal_forge", x: 1120, y: 880 },
    { id: "center-swordsman-a", kind: "rogueSwordsman" as const, poiId: "nightlord_gate", x: -920, y: 940 },
  ];
}

function getSocketId(playerId: string): string {
  return `socket-${playerId}`;
}

function getSoakMoveVector(tick: number, playerIndex: number): { x: number; y: number } {
  const angle = ((tick / SoakInputEveryTicks + playerIndex * 1.7) % 12) * (Math.PI / 6);
  return {
    x: Math.round(Math.cos(angle) * 1000) / 1000,
    y: Math.round(Math.sin(angle) * 1000) / 1000,
  };
}

function getSoakFacing(playerIndex: number): number {
  return (playerIndex % 4) * (Math.PI / 2);
}

function getAverageSnapshotBytes(metrics: AuthoritativeRoomMetrics): number {
  return metrics.snapshotBytes / Math.max(1, metrics.snapshotMessageCount);
}

function getAverageEventBytes(metrics: AuthoritativeRoomMetrics): number {
  return metrics.eventBytes / Math.max(1, metrics.eventMessageCount);
}
