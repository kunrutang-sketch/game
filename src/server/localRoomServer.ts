import process from "node:process";
import {
  ThreePlayerNetplayRoomPreset,
  createGeneratedLocalRoomMatchOptions,
  createThreePlayerVerticalSliceRoomMatchOptions,
} from "./LocalRoomDefaults";
import type { AuthoritativeRoomMetrics } from "./RoomServer";
import { startLocalWebSocketRoomRegistryServer } from "./WebSocketRoomAdapter";

const host = process.env.HOST ?? "127.0.0.1";
const port = readPort(process.env.PORT, 8787);
const pathPrefix = process.env.ROOM_PATH_PREFIX ?? "/rooms";
const defaultRoomId = sanitizeRoomId(process.env.DEFAULT_ROOM_ID ?? "local");
const tickRateHz = readPort(process.env.TICK_RATE_HZ, 20);
const sessionGraceMs = readPort(process.env.SESSION_GRACE_MS, 15_000);
const waitingSessionReleaseMs = readPort(process.env.WAITING_SESSION_RELEASE_MS, Math.min(sessionGraceMs, 5_000));
const roomIdleTtlMs = readPort(process.env.ROOM_IDLE_TTL_MS, 60_000);
const roomAccessToken = process.env.ROOM_ACCESS_TOKEN?.trim() || undefined;
const roomRateLimitWindowMs = readPort(process.env.ROOM_RATE_LIMIT_WINDOW_MS, 10_000);
const roomRateLimitMaxRequests = readPort(process.env.ROOM_RATE_LIMIT_MAX_REQUESTS, 0);
const interestManagementEnabled = readBoolean(process.env.INTEREST_MANAGEMENT, true);
const interestRadius = readPort(process.env.INTEREST_RADIUS, 1400);
const interestNearRadius = readPort(process.env.INTEREST_NEAR_RADIUS, 760);
const distantSnapshotEveryTicks = readPort(process.env.DISTANT_SNAPSHOT_EVERY_TICKS, 3);
const roomMetricsIntervalMs = readPort(process.env.ROOM_METRICS_INTERVAL_MS, 0);
const enemyDamageScale = readOptionalNumber(process.env.ENEMY_DAMAGE_SCALE);
const rewardReplacementDebugApiEnabled = readBoolean(process.env.ENABLE_ROOM_DEBUG_API, false);
const roomPreset = readRoomPreset(process.env.ROOM_PRESET);
const serverSeed = Date.now() % 100_000;
const runtimeConfigOverrides = {
  ...(enemyDamageScale === undefined ? {} : { enemyDamageScale }),
};

const server = await startLocalWebSocketRoomRegistryServer({
  host,
  port,
  pathPrefix,
  defaultRoomId,
  roomAccessToken,
  rateLimit:
    roomRateLimitMaxRequests > 0
      ? {
          windowMs: roomRateLimitWindowMs,
          maxRequests: roomRateLimitMaxRequests,
        }
      : undefined,
  tickRateHz,
  sessionGraceMs,
  waitingSessionReleaseMs,
  roomIdleTtlMs,
  interest: {
    enabled: interestManagementEnabled,
    radius: interestRadius,
    nearRadius: interestNearRadius,
    distantSnapshotEveryTicks,
  },
  debug: rewardReplacementDebugApiEnabled
    ? { rewardReplacementScenarios: true, revivePressureScenarios: true }
    : undefined,
  matchOptions: (roomId) =>
    roomPreset === ThreePlayerNetplayRoomPreset.id
      ? createThreePlayerVerticalSliceRoomMatchOptions(roomId, serverSeed, {
          config: runtimeConfigOverrides,
        })
      : createGeneratedLocalRoomMatchOptions(roomId, serverSeed, {
          config: runtimeConfigOverrides,
        }),
});

console.log(`Authoritative local room registry listening at ${server.url}`);
console.log(`Dynamic rooms are available under ${server.pathPrefix}/:roomId`);
console.log(`Health endpoint: ${server.httpUrl}/api/health`);
if (roomAccessToken) console.log("Room access token is required for lobby API and room WebSocket connections.");
if (roomRateLimitMaxRequests > 0) {
  console.log(`Room request rate limit: ${roomRateLimitMaxRequests} per ${roomRateLimitWindowMs}ms per client IP.`);
}
if (rewardReplacementDebugApiEnabled) {
  console.log("Room debug API is enabled for reward replacement and revive-pressure smoke checks.");
}
if (roomPreset === ThreePlayerNetplayRoomPreset.id) {
  console.log(
    `Room preset: ${ThreePlayerNetplayRoomPreset.label} (${ThreePlayerNetplayRoomPreset.maxPlayers} players).`,
  );
}
console.log("Send a join message from each browser WebSocket client after connecting to the desired room URL.");

const metricsTimer =
  roomMetricsIntervalMs > 0
    ? setInterval(() => {
        const rooms = server.getRooms();
        console.log(
          JSON.stringify({
            type: "roomMetrics",
            roomCount: rooms.length,
            rooms: rooms.map((room) => createRoomMetricsPayload(room.getMetrics())),
          }),
        );
      }, roomMetricsIntervalMs)
    : null;

const shutdown = async (): Promise<void> => {
  if (metricsTimer) clearInterval(metricsTimer);
  await server.close();
  process.exit(0);
};

process.on("SIGINT", () => {
  void shutdown();
});
process.on("SIGTERM", () => {
  void shutdown();
});

function readPort(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readOptionalNumber(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readBoolean(value: string | undefined, fallback: boolean): boolean {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function readRoomPreset(value: string | undefined): typeof ThreePlayerNetplayRoomPreset.id | "generated" {
  const normalized = value?.trim();
  return normalized === ThreePlayerNetplayRoomPreset.id ? ThreePlayerNetplayRoomPreset.id : "generated";
}

function sanitizeRoomId(value: string): string {
  const normalized = value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 48);
  return normalized.length > 0 ? normalized : "local";
}

function createRoomMetricsPayload(metrics: AuthoritativeRoomMetrics) {
  return {
    roomId: metrics.roomId,
    clientCount: metrics.clientCount,
    tickCount: metrics.tickCount,
    tickMs: {
      last: roundMetric(metrics.lastTickDurationMs),
      avg: roundMetric(metrics.averageTickDurationMs),
      max: roundMetric(metrics.maxTickDurationMs),
    },
    outbound: {
      messages: metrics.outboundMessageCount,
      bytes: metrics.outboundBytes,
      broadcastMessages: metrics.broadcastMessageCount,
      broadcastBytes: metrics.broadcastBytes,
    },
    snapshots: {
      messages: metrics.snapshotMessageCount,
      bytes: metrics.snapshotBytes,
      lastBytes: metrics.lastSnapshotBytes,
      maxBytes: metrics.maxSnapshotBytes,
    },
    events: {
      messages: metrics.eventMessageCount,
      bytes: metrics.eventBytes,
      lastBytes: metrics.lastEventBytes,
      maxBytes: metrics.maxEventBytes,
    },
    droppedMessages: {
      messages: metrics.droppedMessageCount,
      bytes: metrics.droppedMessageBytes,
      byReason: metrics.droppedMessageCountByReason,
    },
    playerDeaths: {
      downed: metrics.playerDownedCount,
      downedBySource: metrics.playerDownedCountBySource,
      spectating: metrics.playerSpectatingCount,
      spectatingBySource: metrics.playerSpectatingCountBySource,
    },
  };
}

function roundMetric(value: number): number {
  return Math.round(value * 100) / 100;
}
