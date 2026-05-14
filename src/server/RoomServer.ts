import { SkillConfigs, type SkillSlot } from "../config/GameConfig";
import { RunTreasureConfigs, getRunTreasureRarityLabel, type RunTreasureId } from "../progression/RunTreasures";
import {
  claimAuthoritativeLoot,
  claimAuthoritativeReward,
  createAuthoritativeMatch,
  createAuthoritativeSnapshot,
  enqueueAuthoritativeInput,
  getAuthoritativeMatchLifecycleStatus,
  interactAuthoritativePoi,
  joinAuthoritativeMatch,
  leaveAuthoritativeMatch,
  reviveAuthoritativePlayer,
  resolveAuthoritativeAttack,
  setAuthoritativePlayerReady,
  startAuthoritativeMatch,
  tickAuthoritativeMatch,
  useAuthoritativeItem,
  type AuthoritativeMatchEvent,
  type AuthoritativeMatchState,
  type AuthoritativeAttackRequest,
  type AuthoritativeItemUseRequest,
  type AuthoritativeLootClaimRequest,
  type AuthoritativePlayerInput,
  type AuthoritativePlayerReadyRequest,
  type AuthoritativePoiInteractionRequest,
  type AuthoritativeRewardClaimRequest,
  type AuthoritativeReviveRequest,
  type AuthoritativeServerSnapshot,
  type AuthoritativeStartMatchRequest,
  type AuthoritativeSnapshotInterestMeta,
  type CreateAuthoritativeMatchOptions,
  type ServerRewardOffer,
  type ServerPoint,
  type ServerPlayerState,
} from "./AuthoritativeMatch";
import {
  ProtocolVersionMismatchCode,
  createReconcileMessage,
  createSnapshotMessage,
  decodeClientMessage,
  encodeServerMessage,
  getProtocolCompatibilityError,
  type ClientToServerMessage,
  type ServerToClientMessage,
} from "./Protocol";

export type RoomMessageSender = (message: ServerToClientMessage) => unknown;
export type AuthoritativeRoomMetricMessageType = ServerToClientMessage["type"];
export type AuthoritativeRoomDroppedMessageReason = "invalidClientMessage" | "unknownConnection" | "sendFailed";
export type AuthoritativeRoomPlayerDeathSource = NonNullable<ServerPlayerState["downedBy"]> | "unknown";
export type AuthoritativeRoomAntiCheatRejectReason = string;
type ServerMessageType = AuthoritativeRoomMetricMessageType;
type RoomMessageSendScope = "broadcast" | "direct";

export interface AuthoritativeRoomClient {
  connectionId: string;
  playerId: string | null;
  clientId: string | null;
  sessionId: string | null;
  send: RoomMessageSender;
}

export interface AuthoritativeRoom {
  readonly roomId: string;
  readonly clientCount: number;
  connectClient(connectionId: string, send: RoomMessageSender): AuthoritativeRoomClient;
  disconnectClient(connectionId: string): void;
  handleClientMessage(connectionId: string, message: ClientToServerMessage): void;
  handleRawClientMessage(connectionId: string, raw: string): void;
  tick(deltaMs: number): void;
  getSnapshot(): ReturnType<typeof createAuthoritativeSnapshot>;
  getState(): AuthoritativeMatchState;
  getPresenceSummary(): AuthoritativeRoomPresenceSummary;
  getMetrics(): AuthoritativeRoomMetrics;
  debugSetRewardReplacementScenario(
    playerId: string,
    scenario: AuthoritativeRoomDebugRewardReplacementScenario,
  ): AuthoritativeRoomDebugRewardReplacementResult;
  debugSetPlayerDownedForRevive(
    playerId: string,
    targetPlayerId: string,
    options?: AuthoritativeRoomDebugRevivePressureOptions,
  ): AuthoritativeRoomDebugRevivePressureResult;
}

export type AuthoritativeRoomDebugRewardReplacementScenario = "fullSkill" | "fullTreasure";

export type AuthoritativeRoomDebugRewardReplacementResult =
  | {
      ok: true;
      roomId: string;
      playerId: string;
      scenario: AuthoritativeRoomDebugRewardReplacementScenario;
      offerId: string;
      optionId: string;
      skillBar: SkillSlot[];
      runTreasures: RunTreasureId[];
    }
  | {
      ok: false;
      roomId: string;
      playerId: string;
      scenario: AuthoritativeRoomDebugRewardReplacementScenario;
      reason: "unknown-player";
    };

export interface AuthoritativeRoomDebugRevivePressureOptions {
  readyNow?: boolean;
  source?: NonNullable<ServerPlayerState["downedBy"]>;
  offsetX?: number;
  offsetY?: number;
}

export type AuthoritativeRoomDebugRevivePressureResult =
  | {
      ok: true;
      roomId: string;
      playerId: string;
      targetPlayerId: string;
      reviveAvailableAtMs: number;
      spectatingAtMs: number;
      distance: number;
    }
  | {
      ok: false;
      roomId: string;
      playerId: string;
      targetPlayerId: string;
      reason: "unknown-player" | "unknown-target" | "not-teammate";
    };

export interface AuthoritativeRoomPresenceSummary {
  reservedPlayerCount: number;
  offlinePlayerCount: number;
  hostPlayerId: string | null;
  offlinePlayerReleaseInMs: number | null;
}

export interface AuthoritativeRoomMetrics {
  roomId: string;
  clientCount: number;
  tickCount: number;
  totalTickDurationMs: number;
  lastTickDurationMs: number;
  maxTickDurationMs: number;
  averageTickDurationMs: number;
  outboundMessageCount: number;
  outboundBytes: number;
  directMessageCount: number;
  directBytes: number;
  broadcastMessageCount: number;
  broadcastBytes: number;
  snapshotMessageCount: number;
  snapshotBytes: number;
  lastSnapshotBytes: number | null;
  maxSnapshotBytes: number;
  eventMessageCount: number;
  eventBytes: number;
  lastEventBytes: number | null;
  maxEventBytes: number;
  droppedMessageCount: number;
  droppedMessageBytes: number;
  droppedMessageCountByReason: Record<AuthoritativeRoomDroppedMessageReason, number>;
  droppedMessageBytesByReason: Record<AuthoritativeRoomDroppedMessageReason, number>;
  playerDownedCount: number;
  playerDownedCountBySource: Record<AuthoritativeRoomPlayerDeathSource, number>;
  playerSpectatingCount: number;
  playerSpectatingCountBySource: Record<AuthoritativeRoomPlayerDeathSource, number>;
  antiCheatRejectCount: number;
  antiCheatRejectCountByReason: Record<AuthoritativeRoomAntiCheatRejectReason, number>;
  messageCountByType: Record<ServerMessageType, number>;
  messageBytesByType: Record<ServerMessageType, number>;
}

export interface AuthoritativeRoomInterestOptions {
  enabled?: boolean;
  radius?: number;
  nearRadius?: number;
  distantSnapshotEveryTicks?: number;
}

interface NormalizedAuthoritativeRoomInterestOptions {
  enabled: boolean;
  radius: number;
  nearRadius: number;
  distantSnapshotEveryTicks: number;
}

interface AuthoritativeRoomOptions {
  roomId?: string;
  matchOptions: CreateAuthoritativeMatchOptions;
  sessionGraceMs?: number;
  waitingSessionReleaseMs?: number;
  interest?: AuthoritativeRoomInterestOptions;
}

interface AuthoritativeRoomSession {
  sessionId: string;
  clientId: string;
  playerId: string;
  connectionId: string | null;
  disconnectedAtMs: number | null;
  lastSeenAtMs: number;
}

interface MutableAuthoritativeRoomMetrics {
  tickCount: number;
  totalTickDurationMs: number;
  lastTickDurationMs: number;
  maxTickDurationMs: number;
  outboundMessageCount: number;
  outboundBytes: number;
  directMessageCount: number;
  directBytes: number;
  broadcastMessageCount: number;
  broadcastBytes: number;
  snapshotMessageCount: number;
  snapshotBytes: number;
  lastSnapshotBytes: number | null;
  maxSnapshotBytes: number;
  eventMessageCount: number;
  eventBytes: number;
  lastEventBytes: number | null;
  maxEventBytes: number;
  droppedMessageCount: number;
  droppedMessageBytes: number;
  droppedMessageCountByReason: Record<AuthoritativeRoomDroppedMessageReason, number>;
  droppedMessageBytesByReason: Record<AuthoritativeRoomDroppedMessageReason, number>;
  playerDownedCount: number;
  playerDownedCountBySource: Record<AuthoritativeRoomPlayerDeathSource, number>;
  playerSpectatingCount: number;
  playerSpectatingCountBySource: Record<AuthoritativeRoomPlayerDeathSource, number>;
  antiCheatRejectCount: number;
  antiCheatRejectCountByReason: Record<AuthoritativeRoomAntiCheatRejectReason, number>;
  messageCountByType: Record<ServerMessageType, number>;
  messageBytesByType: Record<ServerMessageType, number>;
}

const DefaultSessionGraceMs = 15_000;
const DefaultWaitingSessionReleaseMs = 5_000;
const DefaultInterestRadius = 1400;
const DefaultInterestNearRadius = 760;
const DefaultDistantSnapshotEveryTicks = 3;
const ServerMessageTypes: readonly ServerMessageType[] = ["welcome", "snapshot", "event", "reconcile", "pong", "error"];
const DroppedMessageReasons: readonly AuthoritativeRoomDroppedMessageReason[] = [
  "invalidClientMessage",
  "unknownConnection",
  "sendFailed",
];
const PlayerDeathSources: readonly AuthoritativeRoomPlayerDeathSource[] = ["circle", "enemy", "player", "unknown"];
const WireTextEncoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
const GlobalInterestEventTypes: ReadonlySet<AuthoritativeMatchEvent["type"]> = new Set([
  "playerJoined",
  "playerLeft",
  "playerReadyChanged",
  "matchStarted",
  "poiClaimed",
  "poiContested",
  "opportunityClaimed",
  "opportunityExpired",
  "nightlordPhaseChanged",
]);
const DirectOnlyInterestEventTypes: ReadonlySet<AuthoritativeMatchEvent["type"]> = new Set([
  "inputAccepted",
  "inputRejected",
  "joinRejected",
  "attackRejected",
  "lootRejected",
  "itemUsed",
  "itemUseRejected",
  "reviveRejected",
  "opportunityRejected",
  "rewardRejected",
]);
const DebugFullSkillBar: readonly SkillSlot[] = [
  "swordDash",
  "swordBreak",
  "swordRain",
  "inkBurst",
  "shadowStep",
  "rejuvenation",
];
const DebugFullRunTreasures: readonly RunTreasureId[] = [
  "windBellPendant",
  "cloudTreadBoots",
  "ironBuddhaBeads",
  "blackIronMirror",
  "bloodJadePendant",
  "springJade",
];
const DebugReplacementSkillId = "bladeStorm";
const DebugReplacementTreasureId = "thunderSwordHeart";

export function createAuthoritativeRoom(options: AuthoritativeRoomOptions): AuthoritativeRoom {
  return new LocalAuthoritativeRoom(options);
}

class LocalAuthoritativeRoom implements AuthoritativeRoom {
  public readonly roomId: string;

  private state: AuthoritativeMatchState;
  private readonly clients = new Map<string, AuthoritativeRoomClient>();
  private readonly sessions = new Map<string, AuthoritativeRoomSession>();
  private readonly sessionGraceMs: number;
  private readonly waitingSessionReleaseMs: number;
  private readonly interest: NormalizedAuthoritativeRoomInterestOptions;
  private readonly metrics = createEmptyRoomMetrics();
  private lastBroadcastEventId = 0;
  private hostPlayerId: string | null = null;

  public constructor(options: AuthoritativeRoomOptions) {
    this.roomId = options.roomId ?? options.matchOptions.matchId;
    this.state = createAuthoritativeMatch(options.matchOptions);
    this.sessionGraceMs = Math.max(0, options.sessionGraceMs ?? DefaultSessionGraceMs);
    this.waitingSessionReleaseMs = Math.max(
      0,
      options.waitingSessionReleaseMs ?? Math.min(this.sessionGraceMs, DefaultWaitingSessionReleaseMs),
    );
    this.interest = normalizeInterestOptions(options.interest);
  }

  public get clientCount(): number {
    return this.clients.size;
  }

  public connectClient(connectionId: string, send: RoomMessageSender): AuthoritativeRoomClient {
    const client: AuthoritativeRoomClient = {
      connectionId,
      playerId: null,
      clientId: null,
      sessionId: null,
      send,
    };
    this.clients.set(connectionId, client);
    return client;
  }

  public disconnectClient(connectionId: string): void {
    const client = this.clients.get(connectionId);
    this.clients.delete(connectionId);
    if (!client?.playerId) return;

    const session = client.sessionId ? this.sessions.get(client.sessionId) : null;
    if (!session || session.connectionId !== connectionId) {
      this.state = leaveAuthoritativeMatch(this.state, {
        playerId: client.playerId,
        reason: "disconnect",
      });
      this.reassignHostIfNeeded();
      this.flushEvents();
      this.broadcastSnapshot();
      return;
    }

    session.connectionId = null;
    session.disconnectedAtMs = this.state.serverTimeMs;
    session.lastSeenAtMs = this.state.serverTimeMs;
    this.state = pauseDisconnectedPlayer(this.state, session.playerId);
    this.clearWaitingReadyForDisconnectedPlayer(session.playerId);
    this.reassignHostIfNeeded();
    this.flushEvents();
    this.broadcastSnapshot();
  }

  public handleRawClientMessage(connectionId: string, raw: string): void {
    if (!this.clients.has(connectionId)) {
      recordDroppedMessage(this.metrics, "unknownConnection", getTextWireBytes(raw));
      return;
    }

    const decoded = decodeClientMessage(raw);
    if (!decoded.ok) {
      recordDroppedMessage(this.metrics, "invalidClientMessage", getTextWireBytes(raw));
      this.sendError(connectionId, decoded.code, decoded.message, decoded.requestId);
      return;
    }
    this.handleClientMessage(connectionId, decoded.message);
  }

  public handleClientMessage(connectionId: string, message: ClientToServerMessage): void {
    const client = this.clients.get(connectionId);
    if (!client) {
      recordDroppedMessage(this.metrics, "unknownConnection", getClientMessageWireBytes(message));
      return;
    }

    if (message.type === "join") {
      this.handleJoin(client, message);
      return;
    }

    if (message.type === "ping") {
      this.touchClientSession(client);
      this.sendDirect(client, {
        type: "pong",
        requestId: message.requestId,
        clientTimeMs: message.clientTimeMs,
        serverTimeMs: this.state.serverTimeMs,
      });
      return;
    }

    if (!client.playerId) {
      this.sendError(connectionId, "not-joined", "Client must join before sending match actions.", message.requestId);
      return;
    }
    this.touchClientSession(client);

    if (message.payload.playerId !== client.playerId) {
      recordAntiCheatReject(this.metrics, "unauthorized-player");
      this.sendError(connectionId, "unauthorized-player", "Client cannot control another player.", message.requestId);
      return;
    }

    if (message.type === "ready") {
      this.handleReady(client, message.requestId, message.payload);
      return;
    }

    if (message.type === "start") {
      this.handleStart(client, message.requestId, message.payload);
      return;
    }

    if (!this.ensureMatchRunning(client, message.requestId)) return;

    if (message.type === "input") {
      this.handleInput(client, message.requestId, message.payload);
      return;
    }

    if (message.type === "attack") {
      this.handleAttack(client, message.requestId, message.payload);
      return;
    }

    if (message.type === "claimLoot") {
      this.handleLootClaim(client, message.requestId, message.payload);
      return;
    }

    if (message.type === "useItem") {
      this.handleItemUse(client, message.requestId, message.payload);
      return;
    }

    if (message.type === "revive") {
      this.handleRevive(client, message.requestId, message.payload);
      return;
    }

    if (message.type === "interactPoi") {
      this.handlePoiInteraction(client, message.requestId, message.payload);
      return;
    }

    if (message.type === "claimReward") {
      this.handleRewardClaim(client, message.requestId, message.payload);
    }
  }

  public tick(deltaMs: number): void {
    const startedAtMs = getNowMs();
    try {
      const lifecycleStatus = getAuthoritativeMatchLifecycleStatus(this.state);
      if (lifecycleStatus === "running") {
        this.state = tickAuthoritativeMatch(this.state, deltaMs);
      } else if (lifecycleStatus === "waiting") {
        this.state = tickWaitingRoomClock(this.state, deltaMs);
      } else {
        this.state = tickEndedRoomClock(this.state, deltaMs);
      }
      this.expireDisconnectedSessions();
      this.flushEvents();
      this.broadcastSnapshot();
    } finally {
      recordTickDuration(this.metrics, getNowMs() - startedAtMs);
    }
  }

  public getSnapshot(): ReturnType<typeof createAuthoritativeSnapshot> {
    return createAuthoritativeSnapshot(this.state);
  }

  public getState(): AuthoritativeMatchState {
    return this.state;
  }

  public getPresenceSummary(): AuthoritativeRoomPresenceSummary {
    let offlinePlayerCount = 0;
    let offlinePlayerReleaseInMs: number | null = null;
    const releaseMs = this.getDisconnectedSessionReleaseMs();
    for (const session of this.sessions.values()) {
      if (session.connectionId !== null) continue;
      offlinePlayerCount += 1;
      if (session.disconnectedAtMs === null) continue;
      if (releaseMs <= 0) continue;
      const remainingMs = Math.max(0, releaseMs - (this.state.serverTimeMs - session.disconnectedAtMs));
      offlinePlayerReleaseInMs =
        offlinePlayerReleaseInMs === null ? remainingMs : Math.min(offlinePlayerReleaseInMs, remainingMs);
    }
    return {
      reservedPlayerCount: this.sessions.size,
      offlinePlayerCount,
      hostPlayerId: this.hostPlayerId,
      offlinePlayerReleaseInMs,
    };
  }

  public getMetrics(): AuthoritativeRoomMetrics {
    return {
      roomId: this.roomId,
      clientCount: this.clientCount,
      tickCount: this.metrics.tickCount,
      totalTickDurationMs: this.metrics.totalTickDurationMs,
      lastTickDurationMs: this.metrics.lastTickDurationMs,
      maxTickDurationMs: this.metrics.maxTickDurationMs,
      averageTickDurationMs: this.metrics.tickCount > 0 ? this.metrics.totalTickDurationMs / this.metrics.tickCount : 0,
      outboundMessageCount: this.metrics.outboundMessageCount,
      outboundBytes: this.metrics.outboundBytes,
      directMessageCount: this.metrics.directMessageCount,
      directBytes: this.metrics.directBytes,
      broadcastMessageCount: this.metrics.broadcastMessageCount,
      broadcastBytes: this.metrics.broadcastBytes,
      snapshotMessageCount: this.metrics.snapshotMessageCount,
      snapshotBytes: this.metrics.snapshotBytes,
      lastSnapshotBytes: this.metrics.lastSnapshotBytes,
      maxSnapshotBytes: this.metrics.maxSnapshotBytes,
      eventMessageCount: this.metrics.eventMessageCount,
      eventBytes: this.metrics.eventBytes,
      lastEventBytes: this.metrics.lastEventBytes,
      maxEventBytes: this.metrics.maxEventBytes,
      droppedMessageCount: this.metrics.droppedMessageCount,
      droppedMessageBytes: this.metrics.droppedMessageBytes,
      droppedMessageCountByReason: { ...this.metrics.droppedMessageCountByReason },
      droppedMessageBytesByReason: { ...this.metrics.droppedMessageBytesByReason },
      playerDownedCount: this.metrics.playerDownedCount,
      playerDownedCountBySource: { ...this.metrics.playerDownedCountBySource },
      playerSpectatingCount: this.metrics.playerSpectatingCount,
      playerSpectatingCountBySource: { ...this.metrics.playerSpectatingCountBySource },
      antiCheatRejectCount: this.metrics.antiCheatRejectCount,
      antiCheatRejectCountByReason: { ...this.metrics.antiCheatRejectCountByReason },
      messageCountByType: { ...this.metrics.messageCountByType },
      messageBytesByType: { ...this.metrics.messageBytesByType },
    };
  }

  public debugSetRewardReplacementScenario(
    playerId: string,
    scenario: AuthoritativeRoomDebugRewardReplacementScenario,
  ): AuthoritativeRoomDebugRewardReplacementResult {
    const player = this.state.players.find((entry) => entry.id === playerId);
    if (!player) {
      return {
        ok: false,
        roomId: this.roomId,
        playerId,
        scenario,
        reason: "unknown-player",
      };
    }

    const updatedPlayer =
      scenario === "fullSkill"
        ? this.createDebugFullSkillRewardPlayer(player)
        : this.createDebugFullTreasureRewardPlayer(player);
    this.state = {
      ...this.state,
      players: this.state.players.map((entry) => (entry.id === playerId ? updatedPlayer : entry)),
    };
    this.broadcastSnapshot();

    return {
      ok: true,
      roomId: this.roomId,
      playerId,
      scenario,
      offerId: updatedPlayer.pendingRewardOffer?.id ?? "",
      optionId: updatedPlayer.pendingRewardOffer?.options[0]?.id ?? "",
      skillBar: [...updatedPlayer.skillBar],
      runTreasures: [...updatedPlayer.progression.runTreasures],
    };
  }

  public debugSetPlayerDownedForRevive(
    playerId: string,
    targetPlayerId: string,
    options: AuthoritativeRoomDebugRevivePressureOptions = {},
  ): AuthoritativeRoomDebugRevivePressureResult {
    const player = this.state.players.find((entry) => entry.id === playerId);
    if (!player) {
      return { ok: false, roomId: this.roomId, playerId, targetPlayerId, reason: "unknown-player" };
    }
    const target = this.state.players.find((entry) => entry.id === targetPlayerId);
    if (!target) {
      return { ok: false, roomId: this.roomId, playerId, targetPlayerId, reason: "unknown-target" };
    }
    if (player.teamId !== target.teamId) {
      return { ok: false, roomId: this.roomId, playerId, targetPlayerId, reason: "not-teammate" };
    }

    const offsetX = finiteDebugOffset(options.offsetX, 36);
    const offsetY = finiteDebugOffset(options.offsetY, 0);
    const targetX = player.x + offsetX;
    const targetY = player.y + offsetY;
    const reviveAvailableAtMs = options.readyNow
      ? this.state.serverTimeMs
      : this.state.serverTimeMs + this.state.config.reviveDelayMs;
    const spectatingAtMs = this.state.serverTimeMs + this.state.config.downedSpectateAfterMs;
    this.state = {
      ...this.state,
      players: this.state.players.map((entry) =>
        entry.id === targetPlayerId
          ? {
              ...entry,
              x: targetX,
              y: targetY,
              health: 0,
              poise: 0,
              status: "downed" as const,
              moveX: 0,
              moveY: 0,
              downedBy: options.source ?? "enemy",
              downedAtMs: this.state.serverTimeMs,
              reviveAvailableAtMs,
              spectatingAtMs,
            }
          : entry,
      ),
    };
    this.broadcastSnapshot();

    return {
      ok: true,
      roomId: this.roomId,
      playerId,
      targetPlayerId,
      reviveAvailableAtMs,
      spectatingAtMs,
      distance: Math.round(Math.hypot(offsetX, offsetY)),
    };
  }

  private createDebugFullSkillRewardPlayer(player: ServerPlayerState): ServerPlayerState {
    const skill = SkillConfigs[DebugReplacementSkillId];
    const skillBar = [...DebugFullSkillBar];
    const offer: ServerRewardOffer = {
      id: `debug-full-skill-${player.id}-${Math.round(this.state.serverTimeMs)}-${this.state.tick}`,
      kind: "skill",
      source: "opportunity",
      rewardKind: "attack",
      label: "Debug Skill Replacement",
      createdAtMs: this.state.serverTimeMs,
      options: [
        {
          id: `newSkill:${DebugReplacementSkillId}`,
          kind: "newSkill",
          skillId: DebugReplacementSkillId,
          label: skill.label,
          description: skill.desc,
          category: "attack",
          categoryLabel: "攻击",
          recommendation: "满槽替换专项检查",
        },
      ],
    };
    return {
      ...player,
      skillBar,
      skillCooldowns: skillBar.map(() => 0),
      pendingRewardOffer: offer,
    };
  }

  private createDebugFullTreasureRewardPlayer(player: ServerPlayerState): ServerPlayerState {
    const config = RunTreasureConfigs[DebugReplacementTreasureId];
    const runTreasures = [...DebugFullRunTreasures];
    const offer: ServerRewardOffer = {
      id: `debug-full-treasure-${player.id}-${Math.round(this.state.serverTimeMs)}-${this.state.tick}`,
      kind: "treasure",
      source: "opportunity",
      rewardKind: "rare",
      label: "Debug Treasure Replacement",
      createdAtMs: this.state.serverTimeMs,
      options: [
        {
          id: `runTreasure:${DebugReplacementTreasureId}`,
          kind: "runTreasure",
          treasureId: DebugReplacementTreasureId,
          label: config.label,
          description: config.description,
          effectLabel: config.effectLabel,
          rarity: getRunTreasureRarityLabel(DebugReplacementTreasureId),
          replacementRequired: true,
        },
      ],
    };
    return {
      ...player,
      progression: {
        ...player.progression,
        runTreasures,
      },
      pendingRewardOffer: offer,
    };
  }

  private handleJoin(client: AuthoritativeRoomClient, message: Extract<ClientToServerMessage, { type: "join" }>): void {
    if (client.playerId) {
      this.sendError(client.connectionId, "already-joined", "Client has already joined this room.", message.requestId);
      return;
    }

    const protocolError = getProtocolCompatibilityError(message.payload);
    if (protocolError) {
      this.sendError(client.connectionId, ProtocolVersionMismatchCode, protocolError, message.requestId);
      return;
    }

    const sessionId = normalizeSessionId(message.payload.sessionId ?? message.payload.clientId);
    const existingSession = this.sessions.get(sessionId);
    if (existingSession) {
      this.resumeSession(client, message, existingSession);
      return;
    }

    const joined = joinAuthoritativeMatch(this.state, message.payload);
    this.state = joined.state;

    if (!joined.player) {
      this.sendError(
        client.connectionId,
        "join-rejected",
        joined.event.reason ?? "Join was rejected.",
        message.requestId,
      );
      this.flushEvents();
      return;
    }

    client.playerId = joined.player.id;
    client.clientId = message.payload.clientId;
    client.sessionId = sessionId;
    this.sessions.set(sessionId, {
      sessionId,
      clientId: message.payload.clientId,
      playerId: joined.player.id,
      connectionId: client.connectionId,
      disconnectedAtMs: null,
      lastSeenAtMs: this.state.serverTimeMs,
    });
    this.reassignHostIfNeeded(joined.player.id);
    this.sendDirect(client, {
      type: "welcome",
      requestId: message.requestId,
      playerId: joined.player.id,
      sessionId,
      recovered: false,
      snapshot: this.getSnapshotForClient(client),
    });
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private resumeSession(
    client: AuthoritativeRoomClient,
    message: Extract<ClientToServerMessage, { type: "join" }>,
    session: AuthoritativeRoomSession,
  ): void {
    const requestedPlayerId = message.payload.playerId ?? message.payload.clientId;
    const player = this.state.players.find((entry) => entry.id === session.playerId);
    if (!player) {
      this.sessions.delete(session.sessionId);
      this.handleJoin(client, message);
      return;
    }

    if (
      session.connectionId &&
      session.connectionId !== client.connectionId &&
      this.clients.has(session.connectionId)
    ) {
      this.sendError(client.connectionId, "session-active", "Session is already connected.", message.requestId);
      return;
    }

    if (session.clientId !== message.payload.clientId || player.id !== requestedPlayerId) {
      this.sendError(
        client.connectionId,
        "session-mismatch",
        "Session does not match the requested player.",
        message.requestId,
      );
      return;
    }

    session.connectionId = client.connectionId;
    session.disconnectedAtMs = null;
    session.lastSeenAtMs = this.state.serverTimeMs;
    client.playerId = player.id;
    client.clientId = session.clientId;
    client.sessionId = session.sessionId;
    this.reassignHostIfNeeded(player.id);
    this.sendDirect(client, {
      type: "welcome",
      requestId: message.requestId,
      playerId: player.id,
      sessionId: session.sessionId,
      recovered: true,
      snapshot: this.getSnapshotForClient(client),
    });
    this.broadcastSnapshot();
  }

  private ensureMatchRunning(client: AuthoritativeRoomClient, requestId: string): boolean {
    if (getAuthoritativeMatchLifecycleStatus(this.state) === "running") return true;
    recordAntiCheatReject(this.metrics, "match-not-running");
    this.sendError(
      client.connectionId,
      "match-not-running",
      "Match must be started before gameplay actions.",
      requestId,
    );
    return false;
  }

  private handleInput(client: AuthoritativeRoomClient, requestId: string, input: AuthoritativePlayerInput): void {
    if (input.playerId !== client.playerId) {
      recordAntiCheatReject(this.metrics, "unauthorized-player");
      this.sendError(client.connectionId, "unauthorized-player", "Client cannot control another player.", requestId);
      return;
    }

    const latestEventId = getLatestEventId(this.state.events);
    this.state = enqueueAuthoritativeInput(this.state, input);
    const rejected = this.state.events.find(
      (event) =>
        event.id > latestEventId &&
        event.type === "inputRejected" &&
        event.playerId === input.playerId &&
        event.sequence === input.sequence,
    );
    if (rejected) {
      recordAntiCheatReject(this.metrics, getAntiCheatRejectReason("input", rejected.reason));
      this.sendReconcile(client, rejected);
    }
    this.flushEvents();
  }

  private handleAttack(client: AuthoritativeRoomClient, requestId: string, attack: AuthoritativeAttackRequest): void {
    const latestEventId = getLatestEventId(this.state.events);
    this.state = resolveAuthoritativeAttack(this.state, attack);
    const rejected = this.state.events.find(
      (event) =>
        event.id > latestEventId &&
        event.type === "attackRejected" &&
        event.playerId === attack.playerId &&
        event.sequence === attack.sequence,
    );
    if (rejected) {
      recordAntiCheatReject(this.metrics, getAntiCheatRejectReason("attack", rejected.reason));
      this.sendError(client.connectionId, "attack-rejected", rejected.reason ?? "Attack was rejected.", requestId);
    }
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private handleLootClaim(
    client: AuthoritativeRoomClient,
    requestId: string,
    claim: AuthoritativeLootClaimRequest,
  ): void {
    const latestEventId = getLatestEventId(this.state.events);
    this.state = claimAuthoritativeLoot(this.state, claim);
    const rejected = this.state.events.find(
      (event) =>
        event.id > latestEventId &&
        event.type === "lootRejected" &&
        event.playerId === claim.playerId &&
        event.lootDropId === claim.lootDropId &&
        event.sequence === claim.sequence,
    );
    if (rejected) {
      recordAntiCheatReject(this.metrics, getAntiCheatRejectReason("reward:loot", rejected.reason));
      this.sendError(client.connectionId, "loot-rejected", rejected.reason ?? "Loot claim was rejected.", requestId);
    }
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private handleItemUse(client: AuthoritativeRoomClient, requestId: string, use: AuthoritativeItemUseRequest): void {
    const latestEventId = getLatestEventId(this.state.events);
    this.state = useAuthoritativeItem(this.state, use);
    const rejected = this.state.events.find(
      (event) =>
        event.id > latestEventId &&
        event.type === "itemUseRejected" &&
        event.playerId === use.playerId &&
        event.sequence === use.sequence,
    );
    if (rejected) {
      recordAntiCheatReject(this.metrics, getAntiCheatRejectReason("item", rejected.reason));
      this.sendError(client.connectionId, "item-use-rejected", rejected.reason ?? "Item use was rejected.", requestId);
    }
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private handleRevive(client: AuthoritativeRoomClient, requestId: string, revive: AuthoritativeReviveRequest): void {
    const latestEventId = getLatestEventId(this.state.events);
    this.state = reviveAuthoritativePlayer(this.state, revive);
    const rejected = this.state.events.find(
      (event) =>
        event.id > latestEventId &&
        event.type === "reviveRejected" &&
        event.playerId === revive.playerId &&
        event.sequence === revive.sequence,
    );
    if (rejected) {
      recordAntiCheatReject(this.metrics, getAntiCheatRejectReason("revive", rejected.reason));
      this.sendError(client.connectionId, "revive-rejected", rejected.reason ?? "Revive was rejected.", requestId);
    }
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private handleReady(
    client: AuthoritativeRoomClient,
    requestId: string,
    ready: AuthoritativePlayerReadyRequest,
  ): void {
    const result = setAuthoritativePlayerReady(this.state, ready);
    this.state = result.state;
    if (result.reason) {
      this.sendError(client.connectionId, "ready-rejected", result.reason, requestId);
      return;
    }
    if (!result.event) return;
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private handleStart(client: AuthoritativeRoomClient, requestId: string, start: AuthoritativeStartMatchRequest): void {
    if (this.hostPlayerId === null) {
      this.sendError(client.connectionId, "start-rejected", "host-required", requestId);
      return;
    }
    if (start.playerId !== this.hostPlayerId) {
      this.sendError(client.connectionId, "start-rejected", "host-only", requestId);
      return;
    }

    const result = startAuthoritativeMatch(this.state, start);
    this.state = result.state;
    if (result.reason) {
      this.sendError(client.connectionId, "start-rejected", result.reason, requestId);
      return;
    }
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private handlePoiInteraction(
    client: AuthoritativeRoomClient,
    requestId: string,
    interaction: AuthoritativePoiInteractionRequest,
  ): void {
    const latestEventId = getLatestEventId(this.state.events);
    this.state = interactAuthoritativePoi(this.state, interaction);
    const rejected = this.state.events.find(
      (event) =>
        event.id > latestEventId &&
        event.type === "opportunityRejected" &&
        event.playerId === interaction.playerId &&
        event.sequence === interaction.sequence,
    );
    if (rejected) {
      recordAntiCheatReject(this.metrics, getAntiCheatRejectReason("reward:opportunity", rejected.reason));
      this.sendError(
        client.connectionId,
        "poi-interaction-rejected",
        rejected.reason ?? "POI interaction was rejected.",
        requestId,
      );
    }
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private handleRewardClaim(
    client: AuthoritativeRoomClient,
    requestId: string,
    claim: AuthoritativeRewardClaimRequest,
  ): void {
    const latestEventId = getLatestEventId(this.state.events);
    this.state = claimAuthoritativeReward(this.state, claim);
    const rejected = this.state.events.find(
      (event) =>
        event.id > latestEventId &&
        event.type === "rewardRejected" &&
        event.playerId === claim.playerId &&
        event.sequence === claim.sequence,
    );
    if (rejected) {
      recordAntiCheatReject(this.metrics, getAntiCheatRejectReason("reward:claim", rejected.reason));
      this.sendError(
        client.connectionId,
        "reward-claim-rejected",
        rejected.reason ?? "Reward claim was rejected.",
        requestId,
      );
    }
    this.flushEvents();
    this.broadcastSnapshot();
  }

  private clearWaitingReadyForDisconnectedPlayer(playerId: string): void {
    if (getAuthoritativeMatchLifecycleStatus(this.state) !== "waiting") return;
    if (!this.state.readyPlayerIds.includes(playerId)) return;

    const result = setAuthoritativePlayerReady(this.state, {
      playerId,
      ready: false,
      sentAtMs: this.state.serverTimeMs,
    });
    this.state = result.state;
  }

  private touchClientSession(client: AuthoritativeRoomClient): void {
    if (!client.sessionId) return;
    const session = this.sessions.get(client.sessionId);
    if (!session) return;
    session.lastSeenAtMs = this.state.serverTimeMs;
  }

  private expireDisconnectedSessions(): void {
    const releaseMs = this.getDisconnectedSessionReleaseMs();
    if (releaseMs <= 0) return;

    for (const session of [...this.sessions.values()]) {
      if (session.disconnectedAtMs === null) continue;
      if (this.state.serverTimeMs - session.disconnectedAtMs < releaseMs) continue;

      this.sessions.delete(session.sessionId);
      this.state = leaveAuthoritativeMatch(this.state, {
        playerId: session.playerId,
        reason:
          getAuthoritativeMatchLifecycleStatus(this.state) === "waiting"
            ? "waiting-session-release"
            : "session-timeout",
      });
      this.reassignHostIfNeeded();
    }
  }

  private getDisconnectedSessionReleaseMs(): number {
    return getAuthoritativeMatchLifecycleStatus(this.state) === "waiting"
      ? this.waitingSessionReleaseMs
      : this.sessionGraceMs;
  }

  private reassignHostIfNeeded(preferredPlayerId?: string): void {
    if (this.isHostPlayerValid(this.hostPlayerId)) return;

    const preferred = preferredPlayerId ? this.state.players.find((player) => player.id === preferredPlayerId) : null;
    if (preferred && this.isPlayerOnline(preferred.id)) {
      this.hostPlayerId = preferred.id;
      return;
    }

    const onlinePlayer = this.state.players.find((player) => this.isPlayerOnline(player.id));
    if (onlinePlayer) {
      this.hostPlayerId = onlinePlayer.id;
      return;
    }

    this.hostPlayerId =
      getAuthoritativeMatchLifecycleStatus(this.state) === "running" ? (this.state.players[0]?.id ?? null) : null;
  }

  private isHostPlayerValid(playerId: string | null): boolean {
    if (!playerId) return false;
    if (!this.state.players.some((player) => player.id === playerId)) return false;
    if (getAuthoritativeMatchLifecycleStatus(this.state) !== "waiting") return true;
    return this.isPlayerOnline(playerId);
  }

  private isPlayerOnline(playerId: string): boolean {
    for (const session of this.sessions.values()) {
      if (session.playerId === playerId && session.connectionId !== null) return true;
    }
    return false;
  }

  private sendReconcile(client: AuthoritativeRoomClient, event: AuthoritativeMatchEvent): void {
    const player = this.state.players.find((entry) => entry.id === event.playerId);
    if (!player) return;
    this.sendDirect(client, createPlayerReconcileMessage(player));
  }

  private flushEvents(): void {
    const events = this.state.events.filter((event) => event.id > this.lastBroadcastEventId);
    const snapshot = this.interest.enabled ? this.getSnapshot() : null;
    for (const event of events) {
      recordMatchEventMetrics(this.metrics, event);
      if (snapshot) {
        this.broadcastInterestEvent(event, snapshot);
      } else {
        this.broadcast({
          type: "event",
          event,
        });
      }
    }
    this.lastBroadcastEventId = getLatestEventId(this.state.events);
  }

  private broadcastInterestEvent(event: AuthoritativeMatchEvent, snapshot: AuthoritativeServerSnapshot): void {
    for (const client of this.clients.values()) {
      if (!this.shouldSendEventToClient(client, event, snapshot)) continue;
      this.sendBroadcast(client, {
        type: "event",
        event,
      });
    }
  }

  private shouldSendEventToClient(
    client: AuthoritativeRoomClient,
    event: AuthoritativeMatchEvent,
    snapshot: AuthoritativeServerSnapshot,
  ): boolean {
    if (!client.playerId) return false;
    const player = snapshot.players.find((entry) => entry.id === client.playerId);
    if (!player) return false;

    if (GlobalInterestEventTypes.has(event.type)) return true;
    if (isEventDirectlyInvolvingPlayer(event, player.id)) return true;
    if (DirectOnlyInterestEventTypes.has(event.type)) return false;

    const point = getEventInterestPoint(event, snapshot);
    return point ? isWithinInterestRadius(player, point, this.interest.radius) : false;
  }

  private broadcastSnapshot(): void {
    const snapshot = this.getSnapshot();
    for (const client of this.clients.values()) {
      if (this.interest.enabled && !client.playerId) continue;
      this.sendBroadcast(client, createSnapshotMessage(this.getSnapshotForClient(client, snapshot)));
    }
  }

  private getSnapshotForClient(
    client: AuthoritativeRoomClient,
    snapshot: AuthoritativeServerSnapshot = this.getSnapshot(),
  ): AuthoritativeServerSnapshot {
    if (!this.interest.enabled || !client.playerId) return snapshot;

    const player = snapshot.players.find((entry) => entry.id === client.playerId);
    if (!player) return snapshot;

    const enemies = filterInterestSnapshotEntities({
      entities: snapshot.enemies,
      player,
      tick: snapshot.tick,
      interest: this.interest,
    });
    const lootDrops = filterInterestSnapshotEntities({
      entities: snapshot.lootDrops,
      player,
      tick: snapshot.tick,
      interest: this.interest,
    });
    const activeSkillEffects = filterInterestSnapshotEntities({
      entities: snapshot.activeSkillEffects,
      player,
      tick: snapshot.tick,
      interest: this.interest,
      alwaysInclude: (effect) => effect.ownerPlayerId === player.id,
    });
    return {
      ...snapshot,
      enemies: enemies.includedEntities,
      lootDrops: lootDrops.includedEntities,
      activeSkillEffects: activeSkillEffects.includedEntities,
      interest: createSnapshotInterestMeta(this.interest, {
        visibleEnemyIds: enemies.visibleEntityIds,
        visibleLootDropIds: lootDrops.visibleEntityIds,
        visibleActiveSkillEffectIds: activeSkillEffects.visibleEntityIds,
      }),
    };
  }

  private broadcast(message: ServerToClientMessage): void {
    for (const client of this.clients.values()) {
      this.sendBroadcast(client, message);
    }
  }

  private sendError(connectionId: string, code: string, message: string, requestId?: string): void {
    const client = this.clients.get(connectionId);
    if (!client) return;
    this.sendDirect(client, {
      type: "error",
      requestId,
      code,
      message,
    });
  }

  private sendDirect(client: AuthoritativeRoomClient, message: ServerToClientMessage): void {
    this.sendTracked(client, message, "direct");
  }

  private sendBroadcast(client: AuthoritativeRoomClient, message: ServerToClientMessage): void {
    this.sendTracked(client, message, "broadcast");
  }

  private sendTracked(
    client: AuthoritativeRoomClient,
    message: ServerToClientMessage,
    scope: RoomMessageSendScope,
  ): void {
    const bytes = recordOutboundMessage(this.metrics, message, scope);
    const delivered = client.send(message);
    if (delivered === false) recordDroppedMessage(this.metrics, "sendFailed", bytes);
  }
}

function createPlayerReconcileMessage(player: ServerPlayerState): ServerToClientMessage {
  return createReconcileMessage({
    playerId: player.id,
    lastProcessedInputSequence: player.lastProcessedInputSequence,
    x: player.x,
    y: player.y,
    reason: "inputRejected",
  });
}

function tickWaitingRoomClock(state: AuthoritativeMatchState, deltaMs: number): AuthoritativeMatchState {
  const tickMs = 1000 / state.config.tickRateHz;
  const clampedDeltaMs = clampNumber(finiteOr(deltaMs, tickMs), 0, tickMs * 4);
  const serverTimeMs = state.serverTimeMs + clampedDeltaMs;
  return {
    ...state,
    tick: state.tick + 1,
    serverTimeMs,
    startedAtMs: serverTimeMs,
    safeZoneStartedAtMs: serverTimeMs,
    pendingInputs: [],
  };
}

function tickEndedRoomClock(state: AuthoritativeMatchState, deltaMs: number): AuthoritativeMatchState {
  const tickMs = 1000 / state.config.tickRateHz;
  const clampedDeltaMs = clampNumber(finiteOr(deltaMs, tickMs), 0, tickMs * 4);
  return {
    ...state,
    status: "ended",
    tick: state.tick + 1,
    serverTimeMs: state.serverTimeMs + clampedDeltaMs,
    pendingInputs: [],
  };
}

function createEmptyRoomMetrics(): MutableAuthoritativeRoomMetrics {
  return {
    tickCount: 0,
    totalTickDurationMs: 0,
    lastTickDurationMs: 0,
    maxTickDurationMs: 0,
    outboundMessageCount: 0,
    outboundBytes: 0,
    directMessageCount: 0,
    directBytes: 0,
    broadcastMessageCount: 0,
    broadcastBytes: 0,
    snapshotMessageCount: 0,
    snapshotBytes: 0,
    lastSnapshotBytes: null,
    maxSnapshotBytes: 0,
    eventMessageCount: 0,
    eventBytes: 0,
    lastEventBytes: null,
    maxEventBytes: 0,
    droppedMessageCount: 0,
    droppedMessageBytes: 0,
    droppedMessageCountByReason: createEmptyDroppedMessageReasonRecord(),
    droppedMessageBytesByReason: createEmptyDroppedMessageReasonRecord(),
    playerDownedCount: 0,
    playerDownedCountBySource: createEmptyPlayerDeathSourceRecord(),
    playerSpectatingCount: 0,
    playerSpectatingCountBySource: createEmptyPlayerDeathSourceRecord(),
    antiCheatRejectCount: 0,
    antiCheatRejectCountByReason: {},
    messageCountByType: createEmptyMessageMetricsRecord(),
    messageBytesByType: createEmptyMessageMetricsRecord(),
  };
}

function createEmptyMessageMetricsRecord(): Record<ServerMessageType, number> {
  return Object.fromEntries(ServerMessageTypes.map((type) => [type, 0])) as Record<ServerMessageType, number>;
}

function createEmptyDroppedMessageReasonRecord(): Record<AuthoritativeRoomDroppedMessageReason, number> {
  return Object.fromEntries(DroppedMessageReasons.map((reason) => [reason, 0])) as Record<
    AuthoritativeRoomDroppedMessageReason,
    number
  >;
}

function createEmptyPlayerDeathSourceRecord(): Record<AuthoritativeRoomPlayerDeathSource, number> {
  return Object.fromEntries(PlayerDeathSources.map((source) => [source, 0])) as Record<
    AuthoritativeRoomPlayerDeathSource,
    number
  >;
}

function recordTickDuration(metrics: MutableAuthoritativeRoomMetrics, durationMs: number): void {
  const safeDurationMs = Math.max(0, durationMs);
  metrics.tickCount += 1;
  metrics.totalTickDurationMs += safeDurationMs;
  metrics.lastTickDurationMs = safeDurationMs;
  metrics.maxTickDurationMs = Math.max(metrics.maxTickDurationMs, safeDurationMs);
}

function recordOutboundMessage(
  metrics: MutableAuthoritativeRoomMetrics,
  message: ServerToClientMessage,
  scope: RoomMessageSendScope,
): number {
  const bytes = getServerMessageWireBytes(message);
  metrics.outboundMessageCount += 1;
  metrics.outboundBytes += bytes;
  metrics.messageCountByType[message.type] += 1;
  metrics.messageBytesByType[message.type] += bytes;

  if (scope === "broadcast") {
    metrics.broadcastMessageCount += 1;
    metrics.broadcastBytes += bytes;
  } else {
    metrics.directMessageCount += 1;
    metrics.directBytes += bytes;
  }

  if (message.type === "snapshot" || message.type === "welcome") {
    metrics.snapshotMessageCount += 1;
    metrics.snapshotBytes += bytes;
    metrics.lastSnapshotBytes = bytes;
    metrics.maxSnapshotBytes = Math.max(metrics.maxSnapshotBytes, bytes);
  }

  if (message.type === "event") {
    metrics.eventMessageCount += 1;
    metrics.eventBytes += bytes;
    metrics.lastEventBytes = bytes;
    metrics.maxEventBytes = Math.max(metrics.maxEventBytes, bytes);
  }

  return bytes;
}

function recordDroppedMessage(
  metrics: MutableAuthoritativeRoomMetrics,
  reason: AuthoritativeRoomDroppedMessageReason,
  bytes: number,
): void {
  const safeBytes = Math.max(0, bytes);
  metrics.droppedMessageCount += 1;
  metrics.droppedMessageBytes += safeBytes;
  metrics.droppedMessageCountByReason[reason] += 1;
  metrics.droppedMessageBytesByReason[reason] += safeBytes;
}

function recordAntiCheatReject(metrics: MutableAuthoritativeRoomMetrics, reason: string): void {
  const normalizedReason = normalizeMetricReason(reason);
  metrics.antiCheatRejectCount += 1;
  metrics.antiCheatRejectCountByReason[normalizedReason] =
    (metrics.antiCheatRejectCountByReason[normalizedReason] ?? 0) + 1;
}

function getAntiCheatRejectReason(scope: string, reason: string | undefined): string {
  return `${scope}:${reason ?? "unknown"}`;
}

function normalizeMetricReason(reason: string): string {
  const trimmed = reason.trim();
  return trimmed.length > 0 ? trimmed : "unknown";
}

function recordMatchEventMetrics(metrics: MutableAuthoritativeRoomMetrics, event: AuthoritativeMatchEvent): void {
  if (event.type === "playerDowned") {
    const source = getPlayerDeathSource(event.reason);
    metrics.playerDownedCount += 1;
    metrics.playerDownedCountBySource[source] += 1;
  }

  if (event.type === "playerSpectating") {
    const source = getPlayerDeathSource(event.reason);
    metrics.playerSpectatingCount += 1;
    metrics.playerSpectatingCountBySource[source] += 1;
  }
}

function getPlayerDeathSource(reason: unknown): AuthoritativeRoomPlayerDeathSource {
  return reason === "circle" || reason === "enemy" || reason === "player" ? reason : "unknown";
}

function getServerMessageWireBytes(message: ServerToClientMessage): number {
  const encoded = encodeServerMessage(message);
  return getTextWireBytes(encoded);
}

function getClientMessageWireBytes(message: ClientToServerMessage): number {
  return getTextWireBytes(JSON.stringify(message));
}

function getTextWireBytes(value: string): number {
  return WireTextEncoder ? WireTextEncoder.encode(value).length : value.length;
}

function getNowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function pauseDisconnectedPlayer(state: AuthoritativeMatchState, playerId: string): AuthoritativeMatchState {
  return {
    ...state,
    pendingInputs: state.pendingInputs.filter((input) => input.playerId !== playerId),
    players: state.players.map((player) =>
      player.id === playerId
        ? {
            ...player,
            moveX: 0,
            moveY: 0,
          }
        : player,
    ),
  };
}

function normalizeSessionId(value: string): string {
  const normalized = value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 48);
  return normalized.length > 0 ? normalized : "session";
}

function normalizeInterestOptions(
  options: AuthoritativeRoomInterestOptions | undefined,
): NormalizedAuthoritativeRoomInterestOptions {
  const radius = options?.radius;
  const normalizedRadius =
    typeof radius === "number" && Number.isFinite(radius) ? Math.max(0, radius) : DefaultInterestRadius;
  const nearRadius = options?.nearRadius;
  const normalizedNearRadius =
    typeof nearRadius === "number" && Number.isFinite(nearRadius)
      ? clampNumber(nearRadius, 0, normalizedRadius)
      : Math.min(normalizedRadius, DefaultInterestNearRadius);
  const distantSnapshotEveryTicks = options?.distantSnapshotEveryTicks;
  return {
    enabled: options?.enabled ?? false,
    radius: normalizedRadius,
    nearRadius: normalizedNearRadius,
    distantSnapshotEveryTicks:
      typeof distantSnapshotEveryTicks === "number" && Number.isFinite(distantSnapshotEveryTicks)
        ? Math.max(1, Math.floor(distantSnapshotEveryTicks))
        : DefaultDistantSnapshotEveryTicks,
  };
}

function isWithinInterestRadius(origin: ServerPoint, target: ServerPoint, radius: number): boolean {
  return Math.hypot(target.x - origin.x, target.y - origin.y) <= radius;
}

function filterInterestSnapshotEntities<T extends ServerPoint & { id: string }>(options: {
  entities: readonly T[];
  player: ServerPoint;
  tick: number;
  interest: NormalizedAuthoritativeRoomInterestOptions;
  alwaysInclude?: (entity: T) => boolean;
}): { includedEntities: T[]; visibleEntityIds: string[] } {
  const includedEntities: T[] = [];
  const visibleEntityIds: string[] = [];
  const shouldSendDistant = shouldSendDistantInterestLane(options.tick, options.interest);

  for (const entity of options.entities) {
    const alwaysInclude = options.alwaysInclude?.(entity) ?? false;
    const distance = alwaysInclude ? 0 : Math.hypot(entity.x - options.player.x, entity.y - options.player.y);
    const visible = alwaysInclude || distance <= options.interest.radius;
    if (!visible) continue;

    visibleEntityIds.push(entity.id);
    if (alwaysInclude || distance <= options.interest.nearRadius || shouldSendDistant) {
      includedEntities.push(entity);
    }
  }

  return { includedEntities, visibleEntityIds };
}

function shouldSendDistantInterestLane(tick: number, interest: NormalizedAuthoritativeRoomInterestOptions): boolean {
  return interest.distantSnapshotEveryTicks <= 1 || positiveModulo(tick, interest.distantSnapshotEveryTicks) === 0;
}

function createSnapshotInterestMeta(
  interest: NormalizedAuthoritativeRoomInterestOptions,
  ids: Pick<
    AuthoritativeSnapshotInterestMeta,
    "visibleEnemyIds" | "visibleLootDropIds" | "visibleActiveSkillEffectIds"
  >,
): AuthoritativeSnapshotInterestMeta {
  return {
    radius: interest.radius,
    nearRadius: interest.nearRadius,
    distantSnapshotEveryTicks: interest.distantSnapshotEveryTicks,
    partialCombatEntities: interest.nearRadius < interest.radius && interest.distantSnapshotEveryTicks > 1,
    ...ids,
  };
}

function isEventDirectlyInvolvingPlayer(event: AuthoritativeMatchEvent, playerId: string): boolean {
  return event.playerId === playerId || event.attackerPlayerId === playerId || event.targetPlayerId === playerId;
}

function getEventInterestPoint(
  event: AuthoritativeMatchEvent,
  snapshot: AuthoritativeServerSnapshot,
): ServerPoint | null {
  if (typeof event.x === "number" && typeof event.y === "number") {
    return Number.isFinite(event.x) && Number.isFinite(event.y) ? { x: event.x, y: event.y } : null;
  }

  if (event.lootDropId) {
    const drop = snapshot.lootDrops.find((entry) => entry.id === event.lootDropId);
    if (drop) return drop;
  }

  if (event.enemyId) {
    const enemy = snapshot.enemies.find((entry) => entry.id === event.enemyId);
    if (enemy) return enemy;
  }

  if (event.targetPlayerId) {
    const target = snapshot.players.find((entry) => entry.id === event.targetPlayerId);
    if (target) return target;
  }

  if (event.playerId) {
    const player = snapshot.players.find((entry) => entry.id === event.playerId);
    if (player) return player;
  }

  if (event.attackerPlayerId) {
    const attacker = snapshot.players.find((entry) => entry.id === event.attackerPlayerId);
    if (attacker) return attacker;
  }

  if (event.poiId) {
    const poi =
      snapshot.poiStates.find((entry) => entry.id === event.poiId) ??
      snapshot.opportunityStates.find((entry) => entry.poiId === event.poiId);
    if (poi) return poi;
  }

  if (event.opportunityId) {
    const opportunity = snapshot.opportunityStates.find((entry) => entry.id === event.opportunityId);
    if (opportunity) return opportunity;
  }

  return null;
}

function getLatestEventId(events: readonly AuthoritativeMatchEvent[]): number {
  return events[events.length - 1]?.id ?? 0;
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function finiteDebugOffset(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function positiveModulo(value: number, modulo: number): number {
  return ((value % modulo) + modulo) % modulo;
}
