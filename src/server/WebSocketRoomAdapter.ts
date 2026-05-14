import { Buffer } from "node:buffer";
import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { WebSocketServer, type RawData, WebSocket } from "ws";
import {
  createAuthoritativeMatchMapSummary,
  getAuthoritativeMatchReadySummary,
  getAuthoritativeMatchLifecycleStatus,
  type AuthoritativeMatchLifecycleStatus,
  type AuthoritativeMatchMapSummary,
  type CreateAuthoritativeMatchOptions,
} from "./AuthoritativeMatch";
import {
  createAuthoritativeRoom,
  type AuthoritativeRoom,
  type AuthoritativeRoomDebugRevivePressureOptions,
  type AuthoritativeRoomDebugRewardReplacementScenario,
  type AuthoritativeRoomInterestOptions,
} from "./RoomServer";
import { encodeServerMessage } from "./Protocol";

export interface LocalWebSocketRoomServerOptions {
  host?: string;
  port?: number;
  path?: string;
  roomId?: string;
  tickRateHz?: number;
  sessionGraceMs?: number;
  waitingSessionReleaseMs?: number;
  interest?: AuthoritativeRoomInterestOptions;
  matchOptions: CreateAuthoritativeMatchOptions;
}

export interface LocalWebSocketRoomRegistryServerOptions {
  host?: string;
  port?: number;
  pathPrefix?: string;
  defaultRoomId?: string;
  roomAccessToken?: string;
  rateLimit?: LocalWebSocketRoomRateLimitOptions;
  tickRateHz?: number;
  sessionGraceMs?: number;
  waitingSessionReleaseMs?: number;
  roomIdleTtlMs?: number;
  interest?: AuthoritativeRoomInterestOptions;
  debug?: LocalWebSocketRoomDebugOptions;
  matchOptions: CreateAuthoritativeMatchOptions | ((roomId: string) => CreateAuthoritativeMatchOptions);
}

export interface LocalWebSocketRoomRateLimitOptions {
  enabled?: boolean;
  windowMs?: number;
  maxRequests?: number;
}

export interface LocalWebSocketRoomDebugOptions {
  rewardReplacementScenarios?: boolean;
  revivePressureScenarios?: boolean;
}

export interface RunningLocalWebSocketRoomServer {
  url: string;
  room: AuthoritativeRoom;
  close: () => Promise<void>;
}

export interface RunningLocalWebSocketRoomRegistryServer {
  url: string;
  httpUrl: string;
  pathPrefix: string;
  getRoomUrl: (roomId: string) => string;
  createRoom: (roomId?: string) => AuthoritativeRoom | null;
  getRoom: (roomId: string) => AuthoritativeRoom | null;
  getRoomIds: () => string[];
  getRooms: () => AuthoritativeRoom[];
  getRoomSummary: (roomId: string) => LocalRoomSummary | null;
  getRoomSummaries: () => LocalRoomSummary[];
  getHealthSummary: () => LocalRoomRegistryHealthSummary;
  pruneIdleRooms: (nowMs?: number) => string[];
  close: () => Promise<void>;
}

export interface LocalRoomRegistryHealthSummary {
  ok: true;
  uptimeMs: number;
  roomCount: number;
  clientCount: number;
  playerCount: number;
  waitingRoomCount: number;
  runningRoomCount: number;
  endedRoomCount: number;
  idleRoomCount: number;
}

export interface LocalRoomSummary {
  roomId: string;
  url: string;
  clientCount: number;
  playerCount: number;
  aliveCount: number;
  maxPlayers: number;
  reservedPlayerCount: number;
  offlinePlayerCount: number;
  hostPlayerId: string | null;
  offlinePlayerReleaseInMs: number | null;
  readyCount: number;
  canStart: boolean;
  joinable: boolean;
  tick: number;
  seed: number;
  status: "empty" | "open" | "full";
  matchStatus: AuthoritativeMatchLifecycleStatus;
  matchState: AuthoritativeMatchMapSummary;
  createdAtMs: number;
  lastActiveAtMs: number;
}

interface RoomRegistryEntry {
  room: AuthoritativeRoom;
  connectionCount: number;
  nextConnectionId: number;
  createdAtMs: number;
  lastActiveAtMs: number;
}

const WebSocketOpenState = 1;
const DefaultRoomIdleTtlMs = 60_000;

export async function startLocalWebSocketRoomServer(
  options: LocalWebSocketRoomServerOptions,
): Promise<RunningLocalWebSocketRoomServer> {
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 8787;
  const path = options.path ?? "/rooms/local";
  const room = createAuthoritativeRoom({
    roomId: options.roomId ?? options.matchOptions.matchId,
    matchOptions: options.matchOptions,
    sessionGraceMs: options.sessionGraceMs,
    waitingSessionReleaseMs: options.waitingSessionReleaseMs,
    interest: options.interest,
  });
  const httpServer = createServer();
  const wsServer = new WebSocketServer({ server: httpServer, path });
  const tickRateHz = options.tickRateHz ?? options.matchOptions.config?.tickRateHz ?? 20;
  const tickMs = 1000 / Math.max(1, tickRateHz);
  let nextConnectionId = 1;

  wsServer.on("connection", (socket) => {
    const connectionId = `socket-${nextConnectionId++}`;
    attachSocketToRoom(socket, room, connectionId);
  });

  const tickTimer = setInterval(() => {
    room.tick(tickMs);
  }, tickMs);

  await listen(httpServer, port, host);
  const address = httpServer.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  const url = `ws://${host}:${actualPort}${path}`;

  return {
    url,
    room,
    close: async () => {
      clearInterval(tickTimer);
      await closeWebSocketServer(wsServer);
      await closeHttpServer(httpServer);
    },
  };
}

export async function startLocalWebSocketRoomRegistryServer(
  options: LocalWebSocketRoomRegistryServerOptions,
): Promise<RunningLocalWebSocketRoomRegistryServer> {
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 8787;
  const pathPrefix = normalizePathPrefix(options.pathPrefix ?? "/rooms");
  const defaultRoomId = normalizeRoomId(options.defaultRoomId ?? "local") ?? "local";
  const roomAccessToken = normalizeAccessToken(options.roomAccessToken);
  const rateLimiter = createRequestRateLimiter(options.rateLimit);
  const httpServer = createServer();
  const wsServer = new WebSocketServer({ noServer: true });
  const startedAtMs = Date.now();
  const tickRateHz =
    options.tickRateHz ??
    (typeof options.matchOptions === "function" ? undefined : options.matchOptions.config?.tickRateHz) ??
    20;
  const tickMs = 1000 / Math.max(1, tickRateHz);
  const roomIdleTtlMs = Math.max(0, options.roomIdleTtlMs ?? DefaultRoomIdleTtlMs);
  const rooms = new Map<string, RoomRegistryEntry>();
  let nextGeneratedRoomIndex = 1;

  const getOrCreateRoom = (roomId: string, nowMs = Date.now()): RoomRegistryEntry => {
    const existing = rooms.get(roomId);
    if (existing) {
      existing.lastActiveAtMs = nowMs;
      return existing;
    }

    const matchOptions = createMatchOptionsForRoom(options.matchOptions, roomId);
    const entry: RoomRegistryEntry = {
      room: createAuthoritativeRoom({
        roomId,
        matchOptions,
        sessionGraceMs: options.sessionGraceMs,
        waitingSessionReleaseMs: options.waitingSessionReleaseMs,
        interest: options.interest,
      }),
      connectionCount: 0,
      nextConnectionId: 1,
      createdAtMs: nowMs,
      lastActiveAtMs: nowMs,
    };
    rooms.set(roomId, entry);
    return entry;
  };

  const createRoom = (roomId = createGeneratedRoomId(() => nextGeneratedRoomIndex++)): AuthoritativeRoom | null => {
    const normalizedRoomId = normalizeRoomId(roomId);
    if (!normalizedRoomId) return null;
    return getOrCreateRoom(normalizedRoomId).room;
  };

  const getRoomSummary = (roomId: string): LocalRoomSummary | null => {
    const entry = rooms.get(roomId);
    return entry ? createRoomSummary(entry, getRoomUrl(roomId)) : null;
  };

  const getRoomSummaries = (): LocalRoomSummary[] =>
    [...rooms.entries()]
      .map(([roomId, entry]) => createRoomSummary(entry, getRoomUrl(roomId)))
      .sort((a, b) => b.lastActiveAtMs - a.lastActiveAtMs || a.roomId.localeCompare(b.roomId));

  const getHealthSummary = (): LocalRoomRegistryHealthSummary =>
    createRegistryHealthSummary(getRoomSummaries(), startedAtMs);

  const pruneIdleRooms = (nowMs = Date.now()): string[] => {
    const removed: string[] = [];
    for (const [roomId, entry] of rooms) {
      if (entry.connectionCount > 0) continue;
      if (nowMs - entry.lastActiveAtMs < roomIdleTtlMs) continue;
      rooms.delete(roomId);
      removed.push(roomId);
    }
    return removed;
  };

  const handleLobbyRequest = (request: IncomingMessage, response: ServerResponse): void => {
    const path = getRequestPathname(request.url);
    if (request.method === "GET" && path === "/api/health") {
      writeJson(response, 200, getHealthSummary());
      return;
    }

    if (path && isRoomDebugEnabledForPath(path, options.debug) && isRoomDebugApiPath(path)) {
      if (request.method !== "OPTIONS") {
        const rateLimitResult = rateLimiter?.consume(getRequestRateLimitKey(request));
        if (rateLimitResult && !rateLimitResult.allowed) {
          response.setHeader("Retry-After", Math.max(1, Math.ceil(rateLimitResult.retryAfterMs / 1000)).toString());
          writeJson(response, 429, {
            error: "rate-limited",
            message: "Too many room debug requests. Please retry shortly.",
          });
          return;
        }

        if (!isAuthorizedRequest(request, roomAccessToken)) {
          writeJson(response, 401, {
            error: "unauthorized",
            message: "A valid room token is required.",
          });
          return;
        }
      }

      handleRoomDebugHttpRequest({
        request,
        response,
        getRoom: (roomId) => rooms.get(roomId)?.room ?? null,
      }).catch((error: unknown) => {
        if (!response.headersSent) {
          writeJson(response, 500, { error: "internal-error", message: "Failed to process room debug request." });
        }
        console.error("Room debug request handler error:", error);
      });
      return;
    }

    if (path && isLobbyApiPath(path) && request.method !== "OPTIONS") {
      const rateLimitResult = rateLimiter?.consume(getRequestRateLimitKey(request));
      if (rateLimitResult && !rateLimitResult.allowed) {
        response.setHeader("Retry-After", Math.max(1, Math.ceil(rateLimitResult.retryAfterMs / 1000)).toString());
        writeJson(response, 429, {
          error: "rate-limited",
          message: "Too many room requests. Please retry shortly.",
        });
        return;
      }

      if (!isAuthorizedRequest(request, roomAccessToken)) {
        writeJson(response, 401, {
          error: "unauthorized",
          message: "A valid room token is required.",
        });
        return;
      }
    }

    handleLobbyHttpRequest({
      request,
      response,
      createRoom,
      getRoomSummary,
      getRoomSummaries,
      getHealthSummary,
    }).catch((error: unknown) => {
      if (!response.headersSent) {
        writeJson(response, 500, { error: "internal-error", message: "Failed to process lobby request." });
      }
      console.error("Lobby request handler error:", error);
    });
  };

  httpServer.on("request", handleLobbyRequest);
  httpServer.on("upgrade", (request, socket, head) => {
    const roomId = getRoomIdFromRequestUrl(request.url, pathPrefix);
    if (!roomId) {
      socket.destroy();
      return;
    }

    const rateLimitResult = rateLimiter?.consume(getRequestRateLimitKey(request));
    if (rateLimitResult && !rateLimitResult.allowed) {
      rejectWebSocketUpgrade(socket, 429, {
        error: "rate-limited",
        message: "Too many room connection attempts. Please retry shortly.",
      });
      return;
    }

    if (!isAuthorizedRequest(request, roomAccessToken)) {
      rejectWebSocketUpgrade(socket, 401, {
        error: "unauthorized",
        message: "A valid room token is required.",
      });
      return;
    }

    wsServer.handleUpgrade(request, socket, head, (webSocket) => {
      attachSocketToRegistryRoom(webSocket, roomId);
    });
  });

  const attachSocketToRegistryRoom = (socket: WebSocket, roomId: string): void => {
    const entry = getOrCreateRoom(roomId);
    const connectionId = `${roomId}-socket-${entry.nextConnectionId++}`;
    entry.connectionCount += 1;
    entry.lastActiveAtMs = Date.now();
    attachSocketToRoom(socket, entry.room, connectionId, () => {
      entry.lastActiveAtMs = Date.now();
    });
    socket.on("close", () => {
      entry.connectionCount = Math.max(0, entry.connectionCount - 1);
      entry.lastActiveAtMs = Date.now();
    });
  };

  const tickTimer = setInterval(() => {
    for (const entry of rooms.values()) {
      entry.room.tick(tickMs);
    }
    pruneIdleRooms();
  }, tickMs);

  await listen(httpServer, port, host);
  const address = httpServer.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  const getRoomUrl = (roomId: string): string =>
    `ws://${host}:${actualPort}${pathPrefix}/${encodeURIComponent(roomId)}`;

  return {
    url: getRoomUrl(defaultRoomId),
    httpUrl: `http://${host}:${actualPort}`,
    pathPrefix,
    getRoomUrl,
    createRoom,
    getRoom: (roomId) => rooms.get(roomId)?.room ?? null,
    getRoomIds: () => [...rooms.keys()],
    getRooms: () => [...rooms.values()].map((entry) => entry.room),
    getRoomSummary,
    getRoomSummaries,
    getHealthSummary,
    pruneIdleRooms,
    close: async () => {
      clearInterval(tickTimer);
      await closeWebSocketServer(wsServer);
      await closeHttpServer(httpServer);
    },
  };
}

function attachSocketToRoom(
  socket: WebSocket,
  room: AuthoritativeRoom,
  connectionId: string,
  onActivity?: () => void,
): void {
  const MAX_WS_MESSAGE_SIZE = 1024 * 50; // 50KB limit to prevent DoS attacks

  room.connectClient(connectionId, (message) => {
    if (socket.readyState !== WebSocketOpenState) return false;
    socket.send(encodeServerMessage(message));
    return true;
  });
  socket.on("message", (data) => {
    onActivity?.();
    const str = rawDataToString(data);
    if (str.length > MAX_WS_MESSAGE_SIZE) {
      socket.close(1009, "Message too large");
      return;
    }
    room.handleRawClientMessage(connectionId, str);
  });
  socket.on("close", () => {
    room.disconnectClient(connectionId);
    onActivity?.();
  });
}

function createMatchOptionsForRoom(
  matchOptions: CreateAuthoritativeMatchOptions | ((roomId: string) => CreateAuthoritativeMatchOptions),
  roomId: string,
): CreateAuthoritativeMatchOptions {
  const options = typeof matchOptions === "function" ? matchOptions(roomId) : matchOptions;
  return {
    ...options,
    matchId: options.matchId === "local-night-room" ? roomId : options.matchId,
  };
}

async function handleLobbyHttpRequest(options: {
  request: IncomingMessage;
  response: ServerResponse;
  createRoom: (roomId?: string) => AuthoritativeRoom | null;
  getRoomSummary: (roomId: string) => LocalRoomSummary | null;
  getRoomSummaries: () => LocalRoomSummary[];
  getHealthSummary: () => LocalRoomRegistryHealthSummary;
}): Promise<void> {
  const { request, response } = options;
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;

  if (request.method === "OPTIONS" && isLobbyApiPath(path)) {
    writeJson(response, 204, null);
    return;
  }

  if (request.method === "GET" && path === "/api/health") {
    writeJson(response, 200, options.getHealthSummary());
    return;
  }

  if (request.method === "GET" && path === "/api/rooms") {
    writeJson(response, 200, { rooms: options.getRoomSummaries() });
    return;
  }

  if (request.method === "POST" && path === "/api/rooms") {
    const body = await readJsonBody(request);
    if (body === null) {
      writeJson(response, 400, { error: "invalid-json", message: "Request body must be valid JSON." });
      return;
    }

    const requestedRoomId = getRequestedRoomId(body);
    const room = options.createRoom(requestedRoomId);
    if (!room) {
      writeJson(response, 400, {
        error: "invalid-room-id",
        message: "roomId must use 1-48 letters, numbers, underscores, or dashes.",
      });
      return;
    }

    const summary = options.getRoomSummary(room.roomId);
    writeJson(response, 201, { room: summary });
    return;
  }

  const roomId = getLobbyRoomIdFromPath(path);
  if (request.method === "GET" && roomId) {
    const summary = options.getRoomSummary(roomId);
    if (!summary) {
      writeJson(response, 404, { error: "room-not-found", message: `Room ${roomId} does not exist.` });
      return;
    }
    writeJson(response, 200, { room: summary });
    return;
  }

  writeJson(response, 404, { error: "not-found", message: "Lobby endpoint was not found." });
}

async function handleRoomDebugHttpRequest(options: {
  request: IncomingMessage;
  response: ServerResponse;
  getRoom: (roomId: string) => AuthoritativeRoom | null;
}): Promise<void> {
  const { request, response } = options;
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;

  if (request.method === "OPTIONS" && isRoomDebugApiPath(path)) {
    writeJson(response, 204, null);
    return;
  }

  const rewardReplacementRoomId = getRoomDebugRewardReplacementRoomIdFromPath(path);
  const revivePressureRoomId = getRoomDebugRevivePressureRoomIdFromPath(path);
  const roomId = rewardReplacementRoomId ?? revivePressureRoomId;
  if (!roomId) {
    writeJson(response, 404, { error: "not-found", message: "Room debug endpoint was not found." });
    return;
  }

  if (request.method !== "POST") {
    writeJson(response, 405, { error: "method-not-allowed", message: "Use POST for this room debug endpoint." });
    return;
  }

  const body = await readJsonBody(request);
  if (body === null) {
    writeJson(response, 400, { error: "invalid-json", message: "Request body must be valid JSON." });
    return;
  }

  const room = options.getRoom(roomId);
  if (!room) {
    writeJson(response, 404, { error: "room-not-found", message: `Room ${roomId} does not exist.` });
    return;
  }

  if (rewardReplacementRoomId) {
    const playerId = getRequestedDebugPlayerId(body);
    const scenario = getRequestedDebugRewardReplacementScenario(body);
    if (!playerId || !scenario) {
      writeJson(response, 400, {
        error: "invalid-debug-request",
        message: "playerId and scenario ('fullSkill' or 'fullTreasure') are required.",
      });
      return;
    }

    const result = room.debugSetRewardReplacementScenario(playerId, scenario);
    if (!result.ok) {
      writeJson(response, 400, { error: result.reason, result });
      return;
    }
    writeJson(response, 200, { result });
    return;
  }

  const playerId = getRequestedDebugPlayerId(body);
  const targetPlayerId = getRequestedDebugTargetPlayerId(body);
  if (!playerId || !targetPlayerId) {
    writeJson(response, 400, {
      error: "invalid-debug-request",
      message: "playerId and targetPlayerId are required.",
    });
    return;
  }

  const result = room.debugSetPlayerDownedForRevive(
    playerId,
    targetPlayerId,
    getRequestedDebugRevivePressureOptions(body),
  );
  if (!result.ok) {
    writeJson(response, 400, { error: result.reason, result });
    return;
  }
  writeJson(response, 200, { result });
}

function createRoomSummary(entry: RoomRegistryEntry, url: string): LocalRoomSummary {
  const state = entry.room.getState();
  const playerCount = state.players.length;
  const aliveCount = state.players.filter((player) => player.status === "alive").length;
  const maxPlayers = state.config.maxPlayers;
  const presence = entry.room.getPresenceSummary();
  const ready = getAuthoritativeMatchReadySummary(state);
  const matchStatus = getAuthoritativeMatchLifecycleStatus(state);
  const joinable = matchStatus === "waiting" && playerCount < maxPlayers;
  return {
    roomId: entry.room.roomId,
    url,
    clientCount: entry.connectionCount,
    playerCount,
    aliveCount,
    maxPlayers,
    reservedPlayerCount: presence.reservedPlayerCount,
    offlinePlayerCount: presence.offlinePlayerCount,
    hostPlayerId: presence.hostPlayerId,
    offlinePlayerReleaseInMs: presence.offlinePlayerReleaseInMs,
    readyCount: ready.readyCount,
    canStart: ready.canStart,
    joinable,
    tick: state.tick,
    seed: state.seed,
    status: playerCount <= 0 && entry.connectionCount <= 0 ? "empty" : playerCount >= maxPlayers ? "full" : "open",
    matchStatus,
    matchState: createAuthoritativeMatchMapSummary(state),
    createdAtMs: entry.createdAtMs,
    lastActiveAtMs: entry.lastActiveAtMs,
  };
}

function createRegistryHealthSummary(
  rooms: readonly LocalRoomSummary[],
  startedAtMs: number,
): LocalRoomRegistryHealthSummary {
  return {
    ok: true,
    uptimeMs: Math.max(0, Date.now() - startedAtMs),
    roomCount: rooms.length,
    clientCount: rooms.reduce((sum, room) => sum + room.clientCount, 0),
    playerCount: rooms.reduce((sum, room) => sum + room.playerCount, 0),
    waitingRoomCount: rooms.filter((room) => room.matchStatus === "waiting").length,
    runningRoomCount: rooms.filter((room) => room.matchStatus === "running").length,
    endedRoomCount: rooms.filter((room) => room.matchStatus === "ended").length,
    idleRoomCount: rooms.filter((room) => room.clientCount <= 0).length,
  };
}

function getRequestedRoomId(body: Record<string, unknown>): string | undefined {
  const roomId = body.roomId ?? body.id;
  return typeof roomId === "string" && roomId.trim().length > 0 ? roomId.trim() : undefined;
}

function getRequestedDebugPlayerId(body: Record<string, unknown>): string | null {
  const playerId = body.playerId;
  return typeof playerId === "string" && playerId.trim().length > 0 ? playerId.trim() : null;
}

function getRequestedDebugTargetPlayerId(body: Record<string, unknown>): string | null {
  const targetPlayerId = body.targetPlayerId;
  return typeof targetPlayerId === "string" && targetPlayerId.trim().length > 0 ? targetPlayerId.trim() : null;
}

function getRequestedDebugRewardReplacementScenario(
  body: Record<string, unknown>,
): AuthoritativeRoomDebugRewardReplacementScenario | null {
  const scenario = body.scenario;
  return scenario === "fullSkill" || scenario === "fullTreasure" ? scenario : null;
}

function getRequestedDebugRevivePressureOptions(
  body: Record<string, unknown>,
): AuthoritativeRoomDebugRevivePressureOptions {
  const source = body.source;
  return {
    readyNow: body.readyNow === true,
    source: source === "circle" || source === "enemy" || source === "player" ? source : undefined,
    offsetX: typeof body.offsetX === "number" && Number.isFinite(body.offsetX) ? body.offsetX : undefined,
    offsetY: typeof body.offsetY === "number" && Number.isFinite(body.offsetY) ? body.offsetY : undefined,
  };
}

function getLobbyRoomIdFromPath(path: string): string | null {
  if (!path.startsWith("/api/rooms/")) return null;
  const roomPath = path.slice("/api/rooms/".length);
  if (!roomPath || roomPath.includes("/")) return null;
  try {
    return normalizeRoomId(decodeURIComponent(roomPath));
  } catch {
    return null;
  }
}

function isLobbyApiPath(path: string): boolean {
  return path === "/api/rooms" || path.startsWith("/api/rooms/");
}

function getRoomDebugRewardReplacementRoomIdFromPath(path: string): string | null {
  const prefix = "/api/debug/rooms/";
  const suffix = "/reward-replacement";
  if (!path.startsWith(prefix) || !path.endsWith(suffix)) return null;
  const roomPath = path.slice(prefix.length, -suffix.length);
  if (!roomPath || roomPath.includes("/")) return null;
  try {
    return normalizeRoomId(decodeURIComponent(roomPath));
  } catch {
    return null;
  }
}

function getRoomDebugRevivePressureRoomIdFromPath(path: string): string | null {
  const prefix = "/api/debug/rooms/";
  const suffix = "/revive-pressure";
  if (!path.startsWith(prefix) || !path.endsWith(suffix)) return null;
  const roomPath = path.slice(prefix.length, -suffix.length);
  if (!roomPath || roomPath.includes("/")) return null;
  try {
    return normalizeRoomId(decodeURIComponent(roomPath));
  } catch {
    return null;
  }
}

function isRoomDebugApiPath(path: string): boolean {
  return path.startsWith("/api/debug/");
}

function isRoomDebugEnabledForPath(path: string, debug: LocalWebSocketRoomDebugOptions | undefined): boolean {
  if (!debug) return false;
  if (debug.rewardReplacementScenarios === true && getRoomDebugRewardReplacementRoomIdFromPath(path)) return true;
  if (debug.revivePressureScenarios === true && getRoomDebugRevivePressureRoomIdFromPath(path)) return true;
  return false;
}

function createGeneratedRoomId(nextIndex: () => number): string {
  return `room-${nextIndex().toString(36).padStart(3, "0")}`;
}

async function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown> | null> {
  const MAX_BODY_SIZE = 1024 * 100; // 100KB limit to prevent DoS attacks
  const chunks: Buffer[] = [];
  let totalSize = 0;

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalSize += buffer.length;

    if (totalSize > MAX_BODY_SIZE) {
      throw new Error("Request body too large");
    }

    chunks.push(buffer);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (raw.length === 0) return {};

  try {
    const value = JSON.parse(raw) as unknown;
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function writeJson(response: ServerResponse, statusCode: number, body: unknown): void {
  response.statusCode = statusCode;
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "authorization,content-type");
  if (body === null) {
    response.end();
    return;
  }
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.end(JSON.stringify(body));
}

function getRequestPathname(requestUrl: string | undefined): string | null {
  if (!requestUrl) return null;
  try {
    return new URL(requestUrl, "http://localhost").pathname;
  } catch {
    return null;
  }
}

function normalizeAccessToken(value: string | undefined): string | null {
  const token = value?.trim();
  return token ? token : null;
}

function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return timingSafeEqual(bufA, bufB);
}

function isAuthorizedRequest(request: IncomingMessage, roomAccessToken: string | null): boolean {
  if (!roomAccessToken) return true;

  const url = new URL(request.url ?? "/", "http://localhost");
  const queryToken = normalizeAccessToken(url.searchParams.get("token") ?? url.searchParams.get("roomToken") ?? "");
  if (queryToken && constantTimeCompare(queryToken, roomAccessToken)) return true;

  const authorization = request.headers.authorization;
  const bearerToken = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : "";
  return bearerToken ? constantTimeCompare(bearerToken, roomAccessToken) : false;
}

function getRequestRateLimitKey(request: IncomingMessage): string {
  return request.socket.remoteAddress ?? "unknown";
}

function createRequestRateLimiter(options: LocalWebSocketRoomRateLimitOptions | undefined): {
  consume: (key: string, nowMs?: number) => { allowed: boolean; retryAfterMs: number };
} | null {
  const maxRequests = Math.max(0, Math.floor(options?.maxRequests ?? 0));
  const enabled = options?.enabled ?? maxRequests > 0;
  if (!enabled || maxRequests <= 0) return null;

  const windowMs = Math.max(1000, Math.floor(options?.windowMs ?? 10_000));
  const entries = new Map<string, { count: number; resetAtMs: number }>();
  let nextCleanupAtMs = 0;

  const cleanupExpiredEntries = (nowMs: number): void => {
    if (nowMs < nextCleanupAtMs) return;
    for (const [entryKey, entry] of entries) {
      if (nowMs >= entry.resetAtMs) entries.delete(entryKey);
    }
    nextCleanupAtMs = nowMs + windowMs;
  };

  return {
    consume: (key: string, nowMs = Date.now()) => {
      cleanupExpiredEntries(nowMs);
      const entry = entries.get(key);
      if (!entry || nowMs >= entry.resetAtMs) {
        entries.set(key, { count: 1, resetAtMs: nowMs + windowMs });
        return { allowed: true, retryAfterMs: 0 };
      }

      if (entry.count >= maxRequests) {
        return { allowed: false, retryAfterMs: Math.max(0, entry.resetAtMs - nowMs) };
      }

      entry.count += 1;
      return { allowed: true, retryAfterMs: 0 };
    },
  };
}

function rejectWebSocketUpgrade(
  socket: { write: (chunk: string) => unknown; destroy: () => void },
  statusCode: number,
  body: { error: string; message: string },
): void {
  const payload = JSON.stringify(body);
  socket.write(
    [
      `HTTP/1.1 ${statusCode} ${getHttpStatusText(statusCode)}`,
      "Connection: close",
      "Content-Type: application/json; charset=utf-8",
      `Content-Length: ${Buffer.byteLength(payload)}`,
      "",
      payload,
    ].join("\r\n"),
  );
  socket.destroy();
}

function getHttpStatusText(statusCode: number): string {
  switch (statusCode) {
    case 401:
      return "Unauthorized";
    case 429:
      return "Too Many Requests";
    default:
      return "Error";
  }
}

function getRoomIdFromRequestUrl(requestUrl: string | undefined, pathPrefix: string): string | null {
  if (!requestUrl) return null;
  const url = new URL(requestUrl, "ws://localhost");
  const prefix = normalizePathPrefix(pathPrefix);
  if (!url.pathname.startsWith(`${prefix}/`)) return null;
  const roomPath = url.pathname.slice(prefix.length + 1);
  if (!roomPath || roomPath.includes("/")) return null;

  try {
    return normalizeRoomId(decodeURIComponent(roomPath));
  } catch {
    return null;
  }
}

function normalizePathPrefix(pathPrefix: string): string {
  const withLeadingSlash = pathPrefix.startsWith("/") ? pathPrefix : `/${pathPrefix}`;
  const withoutTrailingSlash = withLeadingSlash.replace(/\/+$/u, "");
  return withoutTrailingSlash.length > 0 ? withoutTrailingSlash : "/rooms";
}

function normalizeRoomId(value: string): string | null {
  return /^[a-zA-Z0-9_-]{1,48}$/u.test(value) ? value : null;
}

function rawDataToString(data: RawData): string {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString("utf8");
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  return data.toString("utf8");
}

function listen(server: Server, port: number, host: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = (error: Error): void => {
      server.off("listening", onListening);
      reject(error);
    };
    const onListening = (): void => {
      server.off("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}

async function closeWebSocketServer(server: WebSocketServer): Promise<void> {
  const clientClosePromises = [...(server.clients as Set<WebSocket>)].map((client) => {
    return new Promise<void>((resolve) => {
      if (client.readyState === WebSocket.CLOSED || client.readyState === WebSocket.CLOSING) {
        resolve();
        return;
      }
      client.once("close", () => resolve());
      client.close();
    });
  });
  await Promise.all(clientClosePromises);
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}
