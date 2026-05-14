import type {
  AuthoritativeAttackRequest,
  AuthoritativeItemUseRequest,
  AuthoritativeLootClaimRequest,
  AuthoritativeMatchEvent,
  AuthoritativePlayerInput,
  AuthoritativePlayerReadyRequest,
  AuthoritativePoiInteractionRequest,
  AuthoritativeRewardClaimRequest,
  AuthoritativeReviveRequest,
  AuthoritativeNightlordCoopScalingSummary,
  AuthoritativeRevivePressureSummary,
  AuthoritativeServerSnapshot,
  AuthoritativeStartMatchRequest,
  AuthoritativeSnapshotInterestMeta,
  JoinAuthoritativeProgressionRequest,
  ServerPlayerState,
  ServerRewardOffer,
  ServerRewardOfferOption,
} from "../server/AuthoritativeMatch";
import {
  createCompatibleJoinRequest,
  decodeServerMessage,
  type ClientToServerMessage,
  type ServerToClientMessage,
} from "../server/Protocol";
import type { PlayerArtVariantId } from "../assets/PlayerArt";
import { ItemConfigs, PlayerConfig, type ItemId } from "../config/GameConfig";
import { MartialInsightConfigs, type MartialInsightId } from "../combat/MartialInsights";
import { getRandomSkillSlots } from "../combat/SkillLoadout";
import { getSkillSynergyRuntime } from "../combat/SkillSynergies";
import { RelicConfigs, RelicStorageKey, parseRelicSave, type RelicId } from "../progression/Relics";
import { RunTreasureConfigs, type RunTreasureId } from "../progression/RunTreasures";
import { SectBuildStorageKey, parseSectId } from "../progression/SectBuilds";
import { getCharacterIdentity } from "./CharacterIdentity";

export type MultiplayerConnectionStatus =
  | "disabled"
  | "connecting"
  | "open"
  | "joined"
  | "reconnecting"
  | "closed"
  | "error";

export type MultiplayerCoopRoleId = "damage" | "guard" | "support" | "control";

export interface MultiplayerTeammateHudState {
  id: string;
  teamId: string;
  playerVariantId: PlayerArtVariantId;
  role: MultiplayerCoopRoleId;
  roleLabel: string;
  roleDetail: string;
  health: number;
  maxHealth: number;
  healthRatio: number;
  distance: number;
  distanceLabel: string;
  status: "alive" | "downed" | "spectating";
  statusLabel: string;
  downedByLabel: string | null;
  reviveAvailable: boolean;
  reviveAvailableInMs: number | null;
  reviveWindowRemainingMs: number | null;
  pendingRewardLabel: string | null;
}

export interface MultiplayerTeamRewardPendingPlayerHudState {
  playerId: string;
  isLocal: boolean;
  offerId: string;
  offerKind: ServerRewardOffer["kind"];
  offerLabel: string;
  optionCount: number;
  replacementRequired: boolean;
  replacementLabel: string | null;
}

export interface MultiplayerRecentRewardClaimHudState {
  playerId: string;
  isLocal: boolean;
  offerId: string | null;
  optionId: string | null;
  offerKind: ServerRewardOffer["kind"] | null;
  offerLabel: string | null;
  optionKind: ServerRewardOfferOption["kind"] | null;
  optionLabel: string | null;
  replacementRequired: boolean;
  replaceSlot: number | null;
  claimedAtServerTimeMs: number;
  summaryLabel: string;
  replacementLabel: string | null;
}

export interface MultiplayerTeamRewardHudState {
  pendingCount: number;
  localPending: boolean;
  teammatePendingCount: number;
  pendingPlayers: MultiplayerTeamRewardPendingPlayerHudState[];
  summaryLabel: string | null;
  replacementDecisionLabel: string | null;
  recentClaim: MultiplayerRecentRewardClaimHudState | null;
}

export interface MultiplayerRevivePressureHudState extends AuthoritativeRevivePressureSummary {
  localCanReviveNow: boolean;
  localNearestDownedPlayerId: string | null;
  localNearestDownedDistance: number | null;
  localReviveHint: string | null;
}

export type MultiplayerNightlordCoopScalingHudState = AuthoritativeNightlordCoopScalingSummary;

export interface MultiplayerDebugConfig {
  enabled: boolean;
  playtestMode: boolean;
  url: string;
  roomToken?: string;
  clientId: string;
  sessionId: string;
  playerId: string;
  teamId: string;
  preferredSpawnId?: string;
  playerVariantId: PlayerArtVariantId;
  progression?: JoinAuthoritativeProgressionRequest;
  predictionSpeed: number;
  predictionStepMs: number;
  correctionThreshold: number;
  correctionHardSnapThreshold: number;
  correctionSmoothingAlpha: number;
  correctionJitterGraceDistance: number;
  jitterPreset: MultiplayerJitterPresetId;
  remoteInterpolationDelayMs: number;
  remoteInterpolationAdaptiveDelay: boolean;
  remoteInterpolationMinDelayMs: number;
  remoteInterpolationMaxDelayMs: number;
  remoteInterpolationAdjustmentStepMs: number;
  remoteInterpolationMaxBufferSize: number;
  remoteInterpolationExtrapolationLimitMs: number;
  remoteInterpolationTeleportThreshold: number;
  reconnectEnabled: boolean;
  reconnectBaseDelayMs: number;
  reconnectMaxDelayMs: number;
}

export interface MultiplayerLobbyRoomSummary {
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
  matchStatus: "waiting" | "running" | "ended";
  matchState: {
    matchId: string;
    seed: number;
    status: "waiting" | "running" | "ended";
    startedAtMs: number;
    serverTimeMs: number;
    elapsedMs: number;
    arenaBounds: { x: number; y: number; width: number; height: number };
    spawnRegions: Array<{
      id: string;
      label: string;
      x: number;
      y: number;
      width: number;
      height: number;
      role: "solo" | "player" | "generic";
    }>;
    poiAnchors: Array<{ id: string; label: string; x: number; y: number }>;
    selectedNodeIds: string[];
    safeZone: {
      center: { x: number; y: number };
      radius: number;
      previousRadius: number;
      targetRadius: number;
      phaseIndex: number;
      phaseId: string;
      phaseLabel: string;
      phaseElapsedMs: number;
      phaseDurationMs: number;
      phaseRemainingMs: number;
      progress: number;
      damagePerSecond: number;
      isFinalPhase: boolean;
    };
    safeZonePhaseCount: number;
    nightlord: { id: string; label: string; selectedNodeIds: string[] };
    calamity: { tier: number; label: string; affixIds: string[] };
    mapMutation: { id: string; label: string; targetNodeId: string } | null;
    boss: {
      enemyId: string;
      poiId: string | null;
      x: number;
      y: number;
      health: number;
      maxHealth: number;
      phase: number | null;
    } | null;
    enemyCount: number;
    aliveEnemyCount: number;
    lootDropCount: number;
    opportunityCount: number;
  };
  createdAtMs: number;
  lastActiveAtMs: number;
}

export interface MultiplayerDebugHudState {
  active: boolean;
  playtestMode: boolean;
  status: MultiplayerConnectionStatus;
  url: string;
  clientId: string;
  sessionId: string;
  playerId: string | null;
  matchId: string | null;
  matchStatus: MultiplayerLobbyRoomSummary["matchStatus"] | null;
  tick: number | null;
  serverTimeMs: number | null;
  playerCount: number;
  aliveCount: number;
  readyCount: number;
  canStart: boolean;
  localReady: boolean;
  claimedPoiCount: number;
  contestedPoiCount: number;
  safeZonePhase: string | null;
  safeZoneRadius: number | null;
  lastEvent: string | null;
  lastError: string | null;
  lastPongLatencyMs: number | null;
  reconnectEnabled: boolean;
  reconnectAttempt: number;
  reconnectCount: number;
  reconnectRecoveredCount: number;
  lastReconnectDelayMs: number | null;
  nextReconnectDelayMs: number | null;
  lastDisconnectReason: string | null;
  lastWelcomeRecovered: boolean;
  networkReport: MultiplayerNetworkReportHudState;
  pendingInputCount: number;
  pendingAttackCount: number;
  lastSentInputSequence: number;
  lastProcessedInputSequence: number;
  lastSentAttackSequence: number;
  lastProcessedAttackSequence: number;
  lastRejectedAttackSequence: number | null;
  lastAttackRejectReason: string | null;
  lastAttackRejectCooldownUntilMs: number | null;
  lastSentLootSequence: number;
  lastProcessedLootSequence: number;
  lastSentItemSequence: number;
  lastProcessedItemSequence: number;
  lastSentReviveSequence: number;
  lastProcessedReviveSequence: number;
  lastSentRewardSequence: number;
  lastProcessedRewardSequence: number;
  pendingRewardOffer: ServerRewardOffer | null;
  teamReward: MultiplayerTeamRewardHudState;
  localInventory: Array<{
    id: ItemId;
    label: string;
    count: number;
  }>;
  localResources: {
    health: number;
    maxHealth: number;
    qi: number;
    maxQi: number;
    poise: number;
    maxPoise: number;
    activeBuffs: string[];
  } | null;
  revivePressure: MultiplayerRevivePressureHudState;
  nightlordCoopScaling: MultiplayerNightlordCoopScalingHudState;
  teammates: MultiplayerTeammateHudState[];
  correctionCount: number;
  lastCorrectionDistance: number | null;
  lastPredictionErrorDistance: number | null;
  lastCorrectionMode: MultiplayerCorrectionMode | null;
  effectiveCorrectionThreshold: number;
  jitterPreset: MultiplayerJitterPresetId;
  netQuality: MultiplayerNetQuality;
  netQualityReason: string | null;
  remoteInterpolationAdaptiveDelay: boolean;
  remoteInterpolationBaseDelayMs: number;
  remoteInterpolationDelayMs: number;
  remoteInterpolationTargetDelayMs: number;
  remoteInterpolationBufferHitRatio: number | null;
  remoteInterpolationDegradedRatio: number | null;
  remoteInterpolationModeSampleCount: number;
  remoteInterpolationPlayerCount: number;
  remoteInterpolationEnemyCount: number;
  remoteInterpolationEffectCount: number;
  remoteInterpolationAverageBufferSize: number;
  remoteInterpolationMode: MultiplayerRemoteInterpolationMode | null;
  remoteEnemyInterpolationMode: MultiplayerRemoteInterpolationMode | null;
  remoteEffectInterpolationMode: MultiplayerRemoteInterpolationMode | null;
  lastSnapshotIntervalMs: number | null;
  averageSnapshotIntervalMs: number | null;
  snapshotJitterMs: number | null;
  snapshotCadenceSampleCount: number;
}

export interface MultiplayerDebugTextSnapshot extends MultiplayerDebugHudState {
  snapshot: {
    players: Array<{
      id: string;
      teamId: string;
      x: number;
      y: number;
      health: number;
      maxHealth: number;
      qi: number;
      maxQi: number;
      poise: number;
      maxPoise: number;
      status: string;
      lastProcessedInputSequence: number;
      lastProcessedAttackSequence: number;
      lastProcessedReviveSequence: number;
      lastProcessedItemSequence: number;
      lastProcessedRewardSequence: number;
      nextLightAttackAtMs: number;
      nextHeavyAttackAtMs: number;
      nextQiAttackAtMs: number;
      nextItemUseAtMs: number;
      weaponKind: string;
      downedAtMs: number | null;
      reviveAvailableAtMs: number | null;
      spectatingAtMs: number | null;
      control: {
        moveSpeedMultiplier: number;
        moveSpeedMultiplierUntilMs: number;
        immobilizedUntilMs: number;
        attackDisabledUntilMs: number;
      };
      action: {
        dashUntilMs: number;
        isGuarding: boolean;
        parryWindowUntilMs: number;
        counterUntilMs: number;
      };
      skillBar: Array<string | null>;
      skillCooldowns: number[];
      inventory: Array<{ id: string; count: number }>;
      pendingRewardOffer: ServerRewardOffer | null;
      skillRewardStats: {
        skillMaxHealthBonus: number;
        skillMaxQiBonus: number;
        skillDamageBonus: number;
        skillMoveSpeedBonus: number;
        skillWeaponDamageBonus: number;
        skillWeaponPoiseDamageBonus: number;
        skillWeaponCooldownReduction: number;
      };
      progression: {
        sectId: string;
        martialInsights: string[];
        relics: string[];
        runTreasures: string[];
      };
      activeBuffs: string[];
      rewardStats: {
        lootClaimed: number;
        itemsUsed: number;
        qiAttacksUsed: number;
        skillsUsed: number;
        qiSpent: number;
        healthRestored: number;
        qiRestored: number;
        poiseRestored: number;
        buffsApplied: number;
      };
    }>;
    enemies: Array<{
      id: string;
      kind: string;
      x: number;
      y: number;
      health: number;
      status: string;
      targetPlayerId: string | null;
    }>;
    lootDrops: Array<{
      id: string;
      kind: string;
      x: number;
      y: number;
      status: string;
    }>;
    activeSkillEffects: Array<{
      id: string;
      skillId: string;
      ownerPlayerId: string;
      kind: string;
      x: number;
      y: number;
      tickIndex: number;
    }>;
    poiStates: Array<{
      id: string;
      label: string;
      status: string;
      ownerTeamId: string | null;
      occupantPlayerIds: string[];
    }>;
    opportunityStates: Array<{
      id: string;
      label: string;
      x: number;
      y: number;
      status: string;
      rewardEffect: { kind: string };
    }>;
  } | null;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

type MultiplayerLobbyFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface PredictedMultiplayerPlayer {
  playerId: string;
  x: number;
  y: number;
  lastProcessedInputSequence: number;
  lastPredictedInputSequence: number;
}

export type MultiplayerCorrectionMode = "none" | "smooth" | "snap";
export type MultiplayerJitterPresetId = "lan" | "wifi" | "rough";
export type MultiplayerRemoteInterpolationMode = "hold" | "interpolate" | "extrapolate" | "snap";
export type MultiplayerNetQuality = "GOOD" | "WARN" | "POOR";
export type MultiplayerNetworkReportLevel = "stable" | "recovering" | "recovered" | "unstable" | "desynced" | "offline";
export type MultiplayerNetworkReportSeverity = "info" | "warn" | "danger";

export interface MultiplayerNetworkReportHudState {
  visible: boolean;
  level: MultiplayerNetworkReportLevel;
  severity: MultiplayerNetworkReportSeverity;
  reason:
    | "stable"
    | "reconnecting"
    | "recovered"
    | "connection-error"
    | "connection-closed"
    | "network-quality"
    | "prediction-correction";
  label: string;
  detail: string | null;
  actionLabel: string | null;
  nextReconnectDelayMs: number | null;
  recoveredCount: number;
  correctionDistance: number | null;
  correctionMode: MultiplayerCorrectionMode | null;
  averageSnapshotIntervalMs: number | null;
  snapshotJitterMs: number | null;
  remoteBufferHealth: number | null;
}

export interface InterpolatedRemoteMultiplayerPlayer {
  playerId: string;
  x: number;
  y: number;
  mode: MultiplayerRemoteInterpolationMode;
  renderServerTimeMs: number;
  fromServerTimeMs: number;
  toServerTimeMs: number;
  alpha: number;
  bufferedSampleCount: number;
}

export interface InterpolatedRemoteMultiplayerEnemy {
  enemyId: string;
  x: number;
  y: number;
  mode: MultiplayerRemoteInterpolationMode;
  renderServerTimeMs: number;
  fromServerTimeMs: number;
  toServerTimeMs: number;
  alpha: number;
  bufferedSampleCount: number;
}

export interface InterpolatedRemoteMultiplayerSkillEffect {
  effectId: string;
  x: number;
  y: number;
  mode: MultiplayerRemoteInterpolationMode;
  renderServerTimeMs: number;
  fromServerTimeMs: number;
  toServerTimeMs: number;
  alpha: number;
  bufferedSampleCount: number;
}

interface InterpolatedRemoteEntity {
  entityId: string;
  x: number;
  y: number;
  mode: MultiplayerRemoteInterpolationMode;
  renderServerTimeMs: number;
  fromServerTimeMs: number;
  toServerTimeMs: number;
  alpha: number;
  bufferedSampleCount: number;
}

interface PendingPredictionInput {
  sequence: number;
  moveX: number;
  moveY: number;
  dash?: boolean;
  aimAngle?: number;
  sentAtMs?: number;
}

interface PendingAttackRequest {
  sequence: number;
  attackKind: AuthoritativeAttackRequest["attackKind"];
  skillId?: AuthoritativeAttackRequest["skillId"];
  sentAtMs?: number;
}

interface MultiplayerPredictionState {
  initialized: boolean;
  x: number;
  y: number;
  lastServerX: number;
  lastServerY: number;
  lastProcessedInputSequence: number;
  lastSentInputSequence: number;
  correctionCount: number;
  lastCorrectionDistance: number | null;
  lastPredictionErrorDistance: number | null;
  lastCorrectionMode: MultiplayerCorrectionMode | null;
  effectiveCorrectionThreshold: number;
}

interface RemoteInterpolationSample {
  serverTimeMs: number;
  x: number;
  y: number;
  canExtrapolate: boolean;
}

interface RemoteInterpolationBuffer {
  entityId: string;
  samples: RemoteInterpolationSample[];
}

interface RemoteInterpolationModeSample {
  mode: MultiplayerRemoteInterpolationMode;
  recordedAtMs: number;
}

interface RemoteInterpolationModeStats {
  sampleCount: number;
  hitRatio: number | null;
  degradedRatio: number | null;
  snapRatio: number;
}

interface SnapshotCadenceMetrics {
  averageIntervalMs: number | null;
  jitterMs: number | null;
  lastIntervalMs: number | null;
  sampleCount: number;
}

interface MultiplayerNetworkReportSourceState {
  status: MultiplayerConnectionStatus;
  matchStatus?: MultiplayerLobbyRoomSummary["matchStatus"] | null;
  lastError: string | null;
  reconnectEnabled: boolean;
  reconnectAttempt: number;
  reconnectRecoveredCount: number;
  playerCount?: number;
  nextReconnectDelayMs: number | null;
  lastDisconnectReason: string | null;
  lastReconnectRecoveredAgeMs?: number | null;
  lastPredictionCorrectionAgeMs?: number | null;
  lastCorrectionDistance: number | null;
  lastCorrectionMode: MultiplayerCorrectionMode | null;
  effectiveCorrectionThreshold: number;
  netQuality: MultiplayerNetQuality;
  netQualityReason: string | null;
  remoteInterpolationDelayMs: number;
  remoteInterpolationTargetDelayMs: number;
  remoteInterpolationDegradedRatio: number | null;
  averageSnapshotIntervalMs: number | null;
  snapshotJitterMs: number | null;
}

interface MultiplayerJitterPreset {
  correctionThreshold: number;
  correctionHardSnapThreshold: number;
  correctionSmoothingAlpha: number;
  correctionJitterGraceDistance: number;
  remoteInterpolationDelayMs: number;
  remoteInterpolationMinDelayMs: number;
  remoteInterpolationMaxDelayMs: number;
  remoteInterpolationAdjustmentStepMs: number;
  remoteInterpolationExtrapolationLimitMs: number;
  remoteInterpolationTeleportThreshold: number;
}

const DefaultRoomUrl = "ws://127.0.0.1:8787/rooms/local";
const DefaultRoomBaseUrl = "ws://127.0.0.1:8787/rooms";
const TabClientStorageKey = "ink-wuxia-multiplayer-client-id";
const TabSessionStorageKey = "ink-wuxia-multiplayer-session-id";
const OpenState = 1;
const DefaultPredictionSpeed = 205;
const DefaultPredictionStepMs = 50;
const DefaultReconnectBaseDelayMs = 250;
const DefaultReconnectMaxDelayMs = 4_000;
const DefaultRemoteInterpolationMaxBufferSize = 8;
const MaxSnapshotCadenceSamples = 24;
const MaxRemoteInterpolationModeSamples = 180;
const AdaptiveInterpolationUpdateIntervalMs = 50;
const NetworkReportRecoveryVisibleMs = 8_000;
const NetworkReportCorrectionVisibleMs = 5_000;
const DefaultJitterPresetId: MultiplayerJitterPresetId = "wifi";
const JitterPresets: Record<MultiplayerJitterPresetId, MultiplayerJitterPreset> = {
  lan: {
    correctionThreshold: 12,
    correctionHardSnapThreshold: 80,
    correctionSmoothingAlpha: 0.55,
    correctionJitterGraceDistance: 8,
    remoteInterpolationDelayMs: 70,
    remoteInterpolationMinDelayMs: 45,
    remoteInterpolationMaxDelayMs: 140,
    remoteInterpolationAdjustmentStepMs: 4,
    remoteInterpolationExtrapolationLimitMs: 50,
    remoteInterpolationTeleportThreshold: 180,
  },
  wifi: {
    correctionThreshold: 18,
    correctionHardSnapThreshold: 96,
    correctionSmoothingAlpha: 0.45,
    correctionJitterGraceDistance: 14,
    remoteInterpolationDelayMs: 120,
    remoteInterpolationMinDelayMs: 80,
    remoteInterpolationMaxDelayMs: 240,
    remoteInterpolationAdjustmentStepMs: 6,
    remoteInterpolationExtrapolationLimitMs: 80,
    remoteInterpolationTeleportThreshold: 220,
  },
  rough: {
    correctionThreshold: 26,
    correctionHardSnapThreshold: 150,
    correctionSmoothingAlpha: 0.32,
    correctionJitterGraceDistance: 32,
    remoteInterpolationDelayMs: 180,
    remoteInterpolationMinDelayMs: 120,
    remoteInterpolationMaxDelayMs: 340,
    remoteInterpolationAdjustmentStepMs: 8,
    remoteInterpolationExtrapolationLimitMs: 120,
    remoteInterpolationTeleportThreshold: 280,
  },
};
const PlayerVariantIds: readonly PlayerArtVariantId[] = ["default", "female", "monk", "nun", "tangmen", "wudu"];

export class MultiplayerRoomClient {
  private socket: WebSocket | null = null;
  private requestSequence = 0;
  private inputSequence = 0;
  private attackSequence = 0;
  private lootClaimSequence = 0;
  private itemUseSequence = 0;
  private reviveSequence = 0;
  private poiInteractionSequence = 0;
  private rewardClaimSequence = 0;
  private pendingInputs: PendingPredictionInput[] = [];
  private pendingAttacks: PendingAttackRequest[] = [];
  private prediction: MultiplayerPredictionState = createEmptyPredictionState();
  private readonly remotePlayerInterpolationBuffers = new Map<string, RemoteInterpolationBuffer>();
  private readonly remoteEnemyInterpolationBuffers = new Map<string, RemoteInterpolationBuffer>();
  private readonly remoteSkillEffectInterpolationBuffers = new Map<string, RemoteInterpolationBuffer>();
  private readonly remoteInterpolationModeSamples: RemoteInterpolationModeSample[] = [];
  private latestSnapshotReceivedAtMs: number | null = null;
  private lastRemotePlayerInterpolationMode: MultiplayerRemoteInterpolationMode | null = null;
  private lastRemoteEnemyInterpolationMode: MultiplayerRemoteInterpolationMode | null = null;
  private lastRemoteSkillEffectInterpolationMode: MultiplayerRemoteInterpolationMode | null = null;
  private lastSnapshotArrivalAtMs: number | null = null;
  private lastSnapshotIntervalMs: number | null = null;
  private readonly snapshotIntervalSamples: number[] = [];
  private effectiveRemoteInterpolationDelayMs: number;
  private targetRemoteInterpolationDelayMs: number;
  private lastAdaptiveInterpolationUpdateAtMs: number | null = null;
  private manualDisconnectRequested = false;
  private reconnectAttempt = 0;
  private reconnectCount = 0;
  private reconnectRecoveredCount = 0;
  private lastReconnectDelayMs: number | null = null;
  private nextReconnectAtMs: number | null = null;
  private lastDisconnectReason: string | null = null;
  private lastReconnectRecoveredAtMs: number | null = null;
  private lastPredictionCorrectionAtMs: number | null = null;
  private lastWelcomeRecovered = false;
  private lastRejectedAttack: {
    sequence: number;
    reason: string | null;
    cooldownUntilMs: number | null;
  } | null = null;
  private state = {
    status: "disabled" as MultiplayerConnectionStatus,
    assignedPlayerId: null as string | null,
    latestSnapshot: null as AuthoritativeServerSnapshot | null,
    lastEvent: null as AuthoritativeMatchEvent | null,
    lastRewardClaimEvent: null as AuthoritativeMatchEvent | null,
    lastError: null as string | null,
    lastPongLatencyMs: null as number | null,
  };
  private readonly serverEvents: AuthoritativeMatchEvent[] = [];

  public constructor(private readonly config: MultiplayerDebugConfig) {
    this.state.status = config.enabled ? "closed" : "disabled";
    this.effectiveRemoteInterpolationDelayMs = clampNumber(
      config.remoteInterpolationDelayMs,
      config.remoteInterpolationMinDelayMs,
      config.remoteInterpolationMaxDelayMs,
    );
    this.targetRemoteInterpolationDelayMs = this.effectiveRemoteInterpolationDelayMs;
  }

  public connect(): void {
    if (!this.config.enabled || this.socket || typeof WebSocket === "undefined") return;

    this.manualDisconnectRequested = false;
    this.nextReconnectAtMs = null;
    this.state.status = "connecting";
    this.state.lastError = null;
    const socket = new WebSocket(this.config.url);
    this.socket = socket;

    socket.addEventListener("open", () => {
      this.state.status = "open";
      this.sendJoin();
    });
    socket.addEventListener("message", (event) => {
      this.handleRawMessage(String(event.data));
    });
    socket.addEventListener("error", () => {
      if (this.socket === socket) this.state.status = "error";
      this.state.lastError = "WebSocket connection error";
    });
    socket.addEventListener("close", (event) => {
      if (this.socket === socket) this.socket = null;
      const closedAtMs = getEventNowMs(event, Date.now());
      this.handleSocketClosed(closedAtMs, this.manualDisconnectRequested ? "manual" : "socket-close");
    });
  }

  public disconnect(): void {
    this.manualDisconnectRequested = true;
    this.nextReconnectAtMs = null;
    const socket = this.socket;
    this.socket = null;
    socket?.close();
    this.state.status = this.config.enabled ? "closed" : "disabled";
  }

  public forceUnexpectedDisconnectForTest(): boolean {
    const socket = this.socket;
    if (!socket) return false;
    this.manualDisconnectRequested = false;
    socket.close();
    return true;
  }

  public updateConnection(nowMs = Date.now()): void {
    if (!this.config.enabled || this.socket || !this.config.reconnectEnabled) return;
    if (this.state.status !== "reconnecting") return;
    if (this.nextReconnectAtMs === null || nowMs < this.nextReconnectAtMs) return;
    this.connect();
  }

  public sendInput(input: Omit<AuthoritativePlayerInput, "playerId" | "sequence">): AuthoritativePlayerInput | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen() || !this.isMatchRunning()) return null;

    const player = this.getLocalSnapshotPlayer();
    const sequence = ++this.inputSequence;
    const payload: AuthoritativePlayerInput = {
      playerId,
      sequence,
      moveX: clampAxis(input.moveX),
      moveY: clampAxis(input.moveY),
      dash: input.dash === true,
      guard: input.guard === true,
      aimAngle: input.aimAngle,
      clientX: input.clientX ?? player?.x,
      clientY: input.clientY ?? player?.y,
      sentAtMs: input.sentAtMs,
    };
    this.sendMessage({
      type: "input",
      requestId: this.nextRequestId("input"),
      payload,
    });
    this.pendingInputs.push({
      sequence,
      moveX: payload.moveX,
      moveY: payload.moveY,
      dash: payload.dash,
      aimAngle: payload.aimAngle,
      sentAtMs: payload.sentAtMs,
    });
    if (payload.dash === true) this.predictLocalDash(payload.moveX, payload.moveY, payload.aimAngle);
    this.prediction.lastSentInputSequence = sequence;
    return payload;
  }

  public sendAttack(
    attack: Omit<AuthoritativeAttackRequest, "playerId" | "sequence">,
  ): AuthoritativeAttackRequest | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen() || !this.isMatchRunning()) return null;

    const sequence = ++this.attackSequence;
    const payload: AuthoritativeAttackRequest = {
      playerId,
      sequence,
      attackKind: attack.attackKind,
      weaponKind: attack.weaponKind,
      skillId: attack.skillId,
      skillSlot: attack.skillSlot,
      facing: attack.facing,
      sentAtMs: attack.sentAtMs,
    };
    this.sendMessage({
      type: "attack",
      requestId: this.nextRequestId("attack"),
      payload,
    });
    this.pendingAttacks.push({
      sequence,
      attackKind: payload.attackKind,
      skillId: payload.skillId,
      sentAtMs: payload.sentAtMs,
    });
    return payload;
  }

  public sendLootClaim(
    claim: Omit<AuthoritativeLootClaimRequest, "playerId" | "sequence">,
  ): AuthoritativeLootClaimRequest | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen() || !this.isMatchRunning()) return null;

    const sequence = ++this.lootClaimSequence;
    const payload: AuthoritativeLootClaimRequest = {
      playerId,
      sequence,
      lootDropId: claim.lootDropId,
      sentAtMs: claim.sentAtMs,
    };
    this.sendMessage({
      type: "claimLoot",
      requestId: this.nextRequestId("loot"),
      payload,
    });
    return payload;
  }

  public sendItemUse(
    use: Omit<AuthoritativeItemUseRequest, "playerId" | "sequence">,
  ): AuthoritativeItemUseRequest | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen() || !this.isMatchRunning()) return null;

    const sequence = ++this.itemUseSequence;
    const payload: AuthoritativeItemUseRequest = {
      playerId,
      sequence,
      itemId: use.itemId,
      sentAtMs: use.sentAtMs,
    };
    this.sendMessage({
      type: "useItem",
      requestId: this.nextRequestId("item"),
      payload,
    });
    return payload;
  }

  public sendRevive(
    revive: Omit<AuthoritativeReviveRequest, "playerId" | "sequence">,
  ): AuthoritativeReviveRequest | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen() || !this.isMatchRunning()) return null;

    const sequence = ++this.reviveSequence;
    const payload: AuthoritativeReviveRequest = {
      playerId,
      sequence,
      targetPlayerId: revive.targetPlayerId,
      sentAtMs: revive.sentAtMs,
    };
    this.sendMessage({
      type: "revive",
      requestId: this.nextRequestId("revive"),
      payload,
    });
    return payload;
  }

  public sendReady(ready = true, sentAtMs = Date.now()): AuthoritativePlayerReadyRequest | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen()) return null;

    const payload: AuthoritativePlayerReadyRequest = {
      playerId,
      ready,
      sentAtMs,
    };
    this.sendMessage({
      type: "ready",
      requestId: this.nextRequestId("ready"),
      payload,
    });
    return payload;
  }

  public sendStart(sentAtMs = Date.now()): AuthoritativeStartMatchRequest | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen()) return null;

    const payload: AuthoritativeStartMatchRequest = {
      playerId,
      sentAtMs,
    };
    this.sendMessage({
      type: "start",
      requestId: this.nextRequestId("start"),
      payload,
    });
    return payload;
  }

  public sendPoiInteraction(
    interaction: Omit<AuthoritativePoiInteractionRequest, "playerId" | "sequence">,
  ): AuthoritativePoiInteractionRequest | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen() || !this.isMatchRunning()) return null;

    const sequence = ++this.poiInteractionSequence;
    const payload: AuthoritativePoiInteractionRequest = {
      playerId,
      sequence,
      poiId: interaction.poiId,
      sentAtMs: interaction.sentAtMs,
    };
    this.sendMessage({
      type: "interactPoi",
      requestId: this.nextRequestId("poi"),
      payload,
    });
    return payload;
  }

  public sendRewardClaim(
    claim: Omit<AuthoritativeRewardClaimRequest, "playerId" | "sequence">,
  ): AuthoritativeRewardClaimRequest | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.isSocketOpen() || !this.isMatchRunning()) return null;

    const sequence = ++this.rewardClaimSequence;
    const payload: AuthoritativeRewardClaimRequest = {
      playerId,
      sequence,
      offerId: claim.offerId,
      optionId: claim.optionId,
      replaceSlot: claim.replaceSlot,
      sentAtMs: claim.sentAtMs,
    };
    this.sendMessage({
      type: "claimReward",
      requestId: this.nextRequestId("reward"),
      payload,
    });
    return payload;
  }

  public ping(nowMs = Date.now()): boolean {
    if (!this.isSocketOpen()) return false;
    this.sendMessage({
      type: "ping",
      requestId: this.nextRequestId("ping"),
      clientTimeMs: nowMs,
    });
    return true;
  }

  public applyServerMessage(message: ServerToClientMessage, receivedAtMs = Date.now()): void {
    switch (message.type) {
      case "welcome":
        this.state.status = "joined";
        this.state.assignedPlayerId = message.playerId;
        this.state.lastError = null;
        this.reconnectCount += this.reconnectAttempt > 0 ? 1 : 0;
        this.lastWelcomeRecovered = message.recovered === true;
        if (message.recovered === true) {
          this.reconnectRecoveredCount += 1;
          this.lastReconnectRecoveredAtMs = receivedAtMs;
        }
        this.reconnectAttempt = 0;
        this.nextReconnectAtMs = null;
        this.lastReconnectDelayMs = null;
        this.applySnapshot(message.snapshot, receivedAtMs);
        break;
      case "snapshot":
        this.applySnapshot(message.snapshot, receivedAtMs);
        break;
      case "event":
        this.state.lastEvent = message.event;
        if (message.event.type === "rewardClaimed") this.state.lastRewardClaimEvent = message.event;
        if (shouldClearStaleServerError(message.event)) this.state.lastError = null;
        this.serverEvents.push(message.event);
        this.reconcilePendingAttackEvent(message.event);
        break;
      case "reconcile":
        this.state.lastEvent = {
          id: -1,
          type: "inputRejected",
          serverTimeMs: this.state.latestSnapshot?.serverTimeMs ?? 0,
          playerId: message.playerId,
          sequence: message.lastProcessedInputSequence,
          reason: message.reason,
        };
        break;
      case "pong":
        this.state.lastPongLatencyMs = Math.max(0, receivedAtMs - message.clientTimeMs);
        break;
      case "error":
        this.state.lastError = `${message.code}: ${message.message}`;
        break;
    }
  }

  public getSnapshot(): AuthoritativeServerSnapshot | null {
    return this.state.latestSnapshot;
  }

  public drainServerEvents(): AuthoritativeMatchEvent[] {
    return this.serverEvents.splice(0, this.serverEvents.length);
  }

  public predictLocalPlayer(moveX: number, moveY: number, deltaMs: number): PredictedMultiplayerPlayer | null {
    if (!this.config.playtestMode) return this.getPredictedLocalPlayer();

    const player = this.getLocalSnapshotPlayer();
    const playerId = this.state.assignedPlayerId;
    if (!player || !playerId) return null;
    const serverTimeMs = this.state.latestSnapshot?.serverTimeMs ?? 0;
    if (player.status !== "alive" || serverTimeMs < player.control.immobilizedUntilMs) {
      this.prediction = {
        ...this.prediction,
        initialized: true,
        x: player.x,
        y: player.y,
        lastServerX: player.x,
        lastServerY: player.y,
        lastProcessedInputSequence: player.lastProcessedInputSequence,
        lastSentInputSequence: this.inputSequence,
      };
      return this.getPredictedLocalPlayer();
    }

    if (!this.prediction.initialized) {
      this.prediction = {
        ...this.prediction,
        initialized: true,
        x: player.x,
        y: player.y,
        lastServerX: player.x,
        lastServerY: player.y,
        lastProcessedInputSequence: player.lastProcessedInputSequence,
      };
    }

    const axis = normalizeAxis(clampAxis(moveX), clampAxis(moveY));
    const distance =
      this.config.predictionSpeed *
      getServerPredictionSpeedMultiplier(player, serverTimeMs) *
      (Math.max(0, deltaMs) / 1000);
    this.prediction.x += axis.x * distance;
    this.prediction.y += axis.y * distance;
    return this.getPredictedLocalPlayer();
  }

  private predictLocalDash(moveX: number, moveY: number, aimAngle: number | undefined): void {
    const player = this.getLocalSnapshotPlayer();
    if (!player || player.status !== "alive") return;
    if (!this.prediction.initialized) {
      this.prediction = {
        ...this.prediction,
        initialized: true,
        x: player.x,
        y: player.y,
        lastServerX: player.x,
        lastServerY: player.y,
        lastProcessedInputSequence: player.lastProcessedInputSequence,
      };
    }

    const axis = normalizeAxis(clampAxis(moveX), clampAxis(moveY));
    const dashAxis =
      axis.x * axis.x + axis.y * axis.y > 0
        ? axis
        : {
            x: Math.cos(typeof aimAngle === "number" && Number.isFinite(aimAngle) ? aimAngle : player.aimAngle),
            y: Math.sin(typeof aimAngle === "number" && Number.isFinite(aimAngle) ? aimAngle : player.aimAngle),
          };
    const distance = PlayerConfig.dashSpeed * (PlayerConfig.dashDuration / 1000);
    this.prediction.x += dashAxis.x * distance;
    this.prediction.y += dashAxis.y * distance;
  }

  public getPredictedLocalPlayer(): PredictedMultiplayerPlayer | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || !this.prediction.initialized) return null;

    return {
      playerId,
      x: this.prediction.x,
      y: this.prediction.y,
      lastProcessedInputSequence: this.prediction.lastProcessedInputSequence,
      lastPredictedInputSequence: this.prediction.lastSentInputSequence,
    };
  }

  public getInterpolatedRemotePlayers(nowMs = Date.now()): InterpolatedRemoteMultiplayerPlayer[] {
    const snapshot = this.state.latestSnapshot;
    const localPlayerId = this.getLocalPlayerId();
    if (!snapshot || !localPlayerId) return [];

    const renderServerTimeMs = this.getRemoteRenderServerTimeMs(nowMs);
    const players: InterpolatedRemoteMultiplayerPlayer[] = [];

    for (const player of snapshot.players) {
      if (player.id === localPlayerId) continue;
      const buffer = this.remotePlayerInterpolationBuffers.get(player.id);
      const sample = buffer
        ? getInterpolatedRemoteEntitySample(player.id, buffer.samples, renderServerTimeMs, this.config)
        : createRemoteEntityHoldSample(player.id, player.x, player.y, renderServerTimeMs);
      players.push({
        ...sample,
        playerId: sample.entityId,
      });
    }

    this.lastRemotePlayerInterpolationMode = players[0]?.mode ?? null;
    this.recordRemoteInterpolationModes(
      players.map((player) => player.mode),
      nowMs,
    );
    return players;
  }

  public getInterpolatedRemoteEnemies(nowMs = Date.now()): InterpolatedRemoteMultiplayerEnemy[] {
    const snapshot = this.state.latestSnapshot;
    if (!snapshot) return [];

    const renderServerTimeMs = this.getRemoteRenderServerTimeMs(nowMs);
    const enemies = snapshot.enemies.map((enemy) => {
      const buffer = this.remoteEnemyInterpolationBuffers.get(enemy.id);
      const sample = buffer
        ? getInterpolatedRemoteEntitySample(enemy.id, buffer.samples, renderServerTimeMs, this.config)
        : createRemoteEntityHoldSample(enemy.id, enemy.x, enemy.y, renderServerTimeMs);
      return {
        ...sample,
        enemyId: sample.entityId,
      };
    });
    this.lastRemoteEnemyInterpolationMode = enemies[0]?.mode ?? null;
    this.recordRemoteInterpolationModes(
      enemies.map((enemy) => enemy.mode),
      nowMs,
    );
    return enemies;
  }

  public getInterpolatedRemoteSkillEffects(nowMs = Date.now()): InterpolatedRemoteMultiplayerSkillEffect[] {
    const snapshot = this.state.latestSnapshot;
    if (!snapshot) return [];

    const renderServerTimeMs = this.getRemoteRenderServerTimeMs(nowMs);
    const effects = snapshot.activeSkillEffects.map((effect) => {
      const buffer = this.remoteSkillEffectInterpolationBuffers.get(effect.id);
      const sample = buffer
        ? getInterpolatedRemoteEntitySample(effect.id, buffer.samples, renderServerTimeMs, this.config)
        : createRemoteEntityHoldSample(effect.id, effect.x, effect.y, renderServerTimeMs);
      return {
        ...sample,
        effectId: sample.entityId,
      };
    });
    this.lastRemoteSkillEffectInterpolationMode = effects[0]?.mode ?? null;
    this.recordRemoteInterpolationModes(
      effects.map((effect) => effect.mode),
      nowMs,
    );
    return effects;
  }

  public getLocalPlayerId(): string | null {
    return this.state.assignedPlayerId ?? (this.config.enabled ? this.config.playerId : null);
  }

  public getLocalInventory(): MultiplayerDebugHudState["localInventory"] {
    return getPlayerInventoryHudItems(this.getLocalSnapshotPlayer());
  }

  public getHudState(): MultiplayerDebugHudState {
    const nowMs = Date.now();
    return createMultiplayerDebugHudState(this.config, {
      status: this.state.status,
      assignedPlayerId: this.state.assignedPlayerId,
      latestSnapshot: this.state.latestSnapshot,
      lastEvent: this.state.lastEvent,
      lastRewardClaimEvent: this.state.lastRewardClaimEvent,
      lastError: this.state.lastError,
      lastPongLatencyMs: this.state.lastPongLatencyMs,
      reconnectEnabled: this.config.reconnectEnabled,
      reconnectAttempt: this.reconnectAttempt,
      reconnectCount: this.reconnectCount,
      reconnectRecoveredCount: this.reconnectRecoveredCount,
      lastReconnectDelayMs: this.lastReconnectDelayMs,
      nextReconnectDelayMs:
        this.nextReconnectAtMs === null ? null : Math.max(0, Math.round(this.nextReconnectAtMs - nowMs)),
      lastDisconnectReason: this.lastDisconnectReason,
      lastWelcomeRecovered: this.lastWelcomeRecovered,
      lastReconnectRecoveredAgeMs:
        this.lastReconnectRecoveredAtMs === null
          ? null
          : Math.max(0, Math.round(nowMs - this.lastReconnectRecoveredAtMs)),
      lastPredictionCorrectionAgeMs:
        this.lastPredictionCorrectionAtMs === null
          ? null
          : Math.max(0, Math.round(nowMs - this.lastPredictionCorrectionAtMs)),
      pendingInputCount: this.pendingInputs.length,
      pendingAttackCount: this.pendingAttacks.length,
      lastSentInputSequence: this.inputSequence,
      lastProcessedInputSequence: this.prediction.lastProcessedInputSequence,
      lastSentAttackSequence: this.attackSequence,
      lastProcessedAttackSequence: this.getLocalSnapshotPlayer()?.lastProcessedAttackSequence ?? 0,
      lastRejectedAttackSequence: this.lastRejectedAttack?.sequence ?? null,
      lastAttackRejectReason: this.lastRejectedAttack?.reason ?? null,
      lastAttackRejectCooldownUntilMs: this.lastRejectedAttack?.cooldownUntilMs ?? null,
      lastSentLootSequence: this.lootClaimSequence,
      lastProcessedLootSequence: this.getLocalSnapshotPlayer()?.lastProcessedLootSequence ?? 0,
      lastSentItemSequence: this.itemUseSequence,
      lastProcessedItemSequence: this.getLocalSnapshotPlayer()?.lastProcessedItemSequence ?? 0,
      lastSentReviveSequence: this.reviveSequence,
      lastProcessedReviveSequence: this.getLocalSnapshotPlayer()?.lastProcessedReviveSequence ?? 0,
      lastSentRewardSequence: this.rewardClaimSequence,
      lastProcessedRewardSequence: this.getLocalSnapshotPlayer()?.lastProcessedRewardSequence ?? 0,
      pendingRewardOffer: cloneRewardOffer(this.getLocalSnapshotPlayer()?.pendingRewardOffer ?? null),
      localInventory: this.getLocalInventory(),
      localResources: getPlayerResourceHudState(this.getLocalSnapshotPlayer(), this.state.latestSnapshot?.serverTimeMs),
      correctionCount: this.prediction.correctionCount,
      lastCorrectionDistance: this.prediction.lastCorrectionDistance,
      lastPredictionErrorDistance: this.prediction.lastPredictionErrorDistance,
      lastCorrectionMode: this.prediction.lastCorrectionMode,
      effectiveCorrectionThreshold: this.prediction.effectiveCorrectionThreshold,
      jitterPreset: this.config.jitterPreset,
      netQuality: this.getNetQuality(),
      netQualityReason: this.getNetQualityReason(),
      remoteInterpolationAdaptiveDelay: this.config.remoteInterpolationAdaptiveDelay,
      remoteInterpolationBaseDelayMs: this.config.remoteInterpolationDelayMs,
      remoteInterpolationDelayMs: round(this.effectiveRemoteInterpolationDelayMs),
      remoteInterpolationTargetDelayMs: round(this.targetRemoteInterpolationDelayMs),
      ...this.getRemoteInterpolationHudStats(),
      ...this.getSnapshotCadenceHudStats(),
    });
  }

  public getTextSnapshot(): MultiplayerDebugTextSnapshot {
    const hud = this.getHudState();
    const snapshot = this.state.latestSnapshot;
    return {
      ...hud,
      snapshot: snapshot
        ? {
            players: snapshot.players.map((player) => ({
              id: player.id,
              teamId: player.teamId,
              x: round(player.x),
              y: round(player.y),
              health: round(player.health),
              maxHealth: round(player.maxHealth),
              qi: round(player.qi),
              maxQi: round(player.maxQi),
              poise: round(player.poise),
              maxPoise: round(player.maxPoise),
              status: player.status,
              lastProcessedInputSequence: player.lastProcessedInputSequence,
              lastProcessedAttackSequence: player.lastProcessedAttackSequence,
              lastProcessedReviveSequence: player.lastProcessedReviveSequence,
              lastProcessedItemSequence: player.lastProcessedItemSequence,
              lastProcessedRewardSequence: player.lastProcessedRewardSequence,
              nextLightAttackAtMs: player.nextLightAttackAtMs,
              nextHeavyAttackAtMs: player.nextHeavyAttackAtMs,
              nextQiAttackAtMs: player.nextQiAttackAtMs,
              nextItemUseAtMs: player.nextItemUseAtMs,
              weaponKind: player.weaponKind ?? "sword",
              downedAtMs: player.downedAtMs,
              reviveAvailableAtMs: player.reviveAvailableAtMs,
              spectatingAtMs: player.spectatingAtMs,
              control: { ...player.control },
              action: {
                dashUntilMs: player.action.dashUntilMs,
                isGuarding: player.action.isGuarding,
                parryWindowUntilMs: player.action.parryWindowUntilMs,
                counterUntilMs: player.action.counterUntilMs,
              },
              skillBar: [...player.skillBar],
              skillCooldowns: [...player.skillCooldowns],
              inventory: player.inventory.map((item) => ({ id: item.id, count: item.count })),
              pendingRewardOffer: cloneRewardOffer(player.pendingRewardOffer),
              skillRewardStats: { ...player.skillRewardStats },
              progression: {
                sectId: player.progression?.sectId ?? "wanderingSword",
                martialInsights: [...(player.progression?.martialInsights ?? [])],
                relics: [...(player.progression?.relics ?? [])],
                runTreasures: [...(player.progression?.runTreasures ?? [])],
              },
              activeBuffs: getActiveServerBuffLabels(player, snapshot.serverTimeMs),
              rewardStats: { ...player.rewardStats },
            })),
            enemies: snapshot.enemies.map((enemy) => ({
              id: enemy.id,
              kind: enemy.kind,
              x: round(enemy.x),
              y: round(enemy.y),
              health: round(enemy.health),
              status: enemy.status,
              targetPlayerId: enemy.targetPlayerId,
            })),
            lootDrops: snapshot.lootDrops.map((drop) => ({
              id: drop.id,
              kind: drop.kind,
              x: round(drop.x),
              y: round(drop.y),
              status: drop.status,
            })),
            activeSkillEffects: snapshot.activeSkillEffects.map((effect) => ({
              id: effect.id,
              skillId: effect.skillId,
              ownerPlayerId: effect.ownerPlayerId,
              kind: effect.kind,
              x: round(effect.x),
              y: round(effect.y),
              tickIndex: effect.tickIndex,
            })),
            poiStates: snapshot.poiStates.map((poi) => ({
              id: poi.id,
              label: poi.label,
              status: poi.status,
              ownerTeamId: poi.ownerTeamId,
              occupantPlayerIds: [...poi.occupantPlayerIds],
            })),
            opportunityStates: snapshot.opportunityStates.map((opportunity) => ({
              id: opportunity.id,
              label: opportunity.label,
              x: round(opportunity.x),
              y: round(opportunity.y),
              status: opportunity.status,
              rewardEffect: { kind: opportunity.rewardEffect.kind },
            })),
          }
        : null,
    };
  }

  private sendJoin(): void {
    this.sendMessage({
      type: "join",
      requestId: this.nextRequestId("join"),
      payload: createCompatibleJoinRequest({
        clientId: this.config.clientId,
        sessionId: this.config.sessionId,
        playerId: this.config.playerId,
        teamId: this.config.teamId,
        preferredSpawnId: this.config.preferredSpawnId,
        playerVariantId: this.config.playerVariantId,
        progression: this.config.progression,
      }),
    });
  }

  private handleRawMessage(raw: string): void {
    try {
      const value = decodeServerMessage(raw);
      this.applyServerMessage(value);
    } catch {
      this.state.lastError = "Invalid server message";
    }
  }

  private sendMessage(message: ClientToServerMessage): void {
    if (!this.isSocketOpen()) return;
    this.socket?.send(JSON.stringify(message));
  }

  private isMatchRunning(): boolean {
    return this.state.latestSnapshot?.status === "running";
  }

  private nextRequestId(prefix: string): string {
    this.requestSequence += 1;
    return `${this.config.clientId}-${prefix}-${this.requestSequence}`;
  }

  private isSocketOpen(): boolean {
    return this.socket?.readyState === OpenState;
  }

  private handleSocketClosed(nowMs: number, reason: string): void {
    this.lastDisconnectReason = reason;
    if (this.manualDisconnectRequested || !this.config.enabled) {
      this.state.status = this.config.enabled ? "closed" : "disabled";
      return;
    }

    if (!this.config.reconnectEnabled) {
      this.state.status = this.state.status === "error" ? "error" : "closed";
      return;
    }

    this.reconnectAttempt += 1;
    const delayMs = getReconnectDelayMs(
      this.reconnectAttempt,
      this.config.reconnectBaseDelayMs,
      this.config.reconnectMaxDelayMs,
    );
    this.lastReconnectDelayMs = delayMs;
    this.nextReconnectAtMs = nowMs + delayMs;
    this.state.status = "reconnecting";
  }

  private getLocalSnapshotPlayer(): ServerPlayerState | null {
    const playerId = this.state.assignedPlayerId;
    if (!playerId) return null;
    return this.state.latestSnapshot?.players.find((player) => player.id === playerId) ?? null;
  }

  private applySnapshot(snapshot: AuthoritativeServerSnapshot, receivedAtMs: number): void {
    this.recordSnapshotCadence(receivedAtMs);
    const latestServerTimeMs = this.state.latestSnapshot?.serverTimeMs;
    if (typeof latestServerTimeMs === "number" && snapshot.serverTimeMs < latestServerTimeMs) {
      this.recordRemoteInterpolationSamples(snapshot);
      return;
    }

    const mergedSnapshot = this.mergeInterestManagedSnapshot(snapshot);
    this.recordRemoteInterpolationSamples(snapshot);
    this.state.latestSnapshot = mergedSnapshot;
    this.state.lastError = null;
    this.latestSnapshotReceivedAtMs = receivedAtMs;
    this.reconcilePrediction(mergedSnapshot, receivedAtMs);
    this.reconcilePendingAttacks(mergedSnapshot);
  }

  private mergeInterestManagedSnapshot(snapshot: AuthoritativeServerSnapshot): AuthoritativeServerSnapshot {
    const previous = this.state.latestSnapshot;
    if (!previous || !snapshot.interest?.partialCombatEntities) return snapshot;

    return {
      ...snapshot,
      enemies: mergeInterestManagedEntities(previous.enemies, snapshot.enemies, snapshot.interest.visibleEnemyIds),
      lootDrops: mergeInterestManagedEntities(
        previous.lootDrops,
        snapshot.lootDrops,
        snapshot.interest.visibleLootDropIds,
      ),
      activeSkillEffects: mergeInterestManagedEntities(
        previous.activeSkillEffects,
        snapshot.activeSkillEffects,
        snapshot.interest.visibleActiveSkillEffectIds,
      ),
    };
  }

  private recordRemoteInterpolationSamples(snapshot: AuthoritativeServerSnapshot): void {
    this.recordRemotePlayerSamples(snapshot);
    this.recordRemoteEnemySamples(snapshot);
    this.recordRemoteSkillEffectSamples(snapshot);
  }

  private recordRemotePlayerSamples(snapshot: AuthoritativeServerSnapshot): void {
    const localPlayerId = this.state.assignedPlayerId;
    if (!localPlayerId) return;

    const remotePlayerIds = new Set<string>();
    for (const player of snapshot.players) {
      if (player.id === localPlayerId) continue;
      remotePlayerIds.add(player.id);
      const buffer = this.remotePlayerInterpolationBuffers.get(player.id) ?? {
        entityId: player.id,
        samples: [],
      };
      pushRemoteInterpolationSample(
        buffer,
        createRemoteInterpolationSample(snapshot.serverTimeMs, player.x, player.y, player.status === "alive"),
        this.config.remoteInterpolationMaxBufferSize,
      );
      this.remotePlayerInterpolationBuffers.set(player.id, buffer);
    }

    for (const playerId of this.remotePlayerInterpolationBuffers.keys()) {
      if (!remotePlayerIds.has(playerId)) this.remotePlayerInterpolationBuffers.delete(playerId);
    }
  }

  private recordRemoteEnemySamples(snapshot: AuthoritativeServerSnapshot): void {
    const activeEnemyIds = getSnapshotActiveEntityIds(
      snapshot.enemies.map((enemy) => enemy.id),
      snapshot.interest,
      "visibleEnemyIds",
    );
    for (const enemy of snapshot.enemies) {
      const buffer = this.remoteEnemyInterpolationBuffers.get(enemy.id) ?? {
        entityId: enemy.id,
        samples: [],
      };
      pushRemoteInterpolationSample(
        buffer,
        createRemoteInterpolationSample(snapshot.serverTimeMs, enemy.x, enemy.y, enemy.status !== "dead"),
        this.config.remoteInterpolationMaxBufferSize,
      );
      this.remoteEnemyInterpolationBuffers.set(enemy.id, buffer);
    }

    for (const enemyId of this.remoteEnemyInterpolationBuffers.keys()) {
      if (!activeEnemyIds.has(enemyId)) this.remoteEnemyInterpolationBuffers.delete(enemyId);
    }
  }

  private recordRemoteSkillEffectSamples(snapshot: AuthoritativeServerSnapshot): void {
    const activeEffectIds = getSnapshotActiveEntityIds(
      snapshot.activeSkillEffects.map((effect) => effect.id),
      snapshot.interest,
      "visibleActiveSkillEffectIds",
    );
    for (const effect of snapshot.activeSkillEffects) {
      const buffer = this.remoteSkillEffectInterpolationBuffers.get(effect.id) ?? {
        entityId: effect.id,
        samples: [],
      };
      pushRemoteInterpolationSample(
        buffer,
        createRemoteInterpolationSample(snapshot.serverTimeMs, effect.x, effect.y, true),
        this.config.remoteInterpolationMaxBufferSize,
      );
      this.remoteSkillEffectInterpolationBuffers.set(effect.id, buffer);
    }

    for (const effectId of this.remoteSkillEffectInterpolationBuffers.keys()) {
      if (!activeEffectIds.has(effectId)) this.remoteSkillEffectInterpolationBuffers.delete(effectId);
    }
  }

  private recordRemoteInterpolationModes(modes: MultiplayerRemoteInterpolationMode[], nowMs: number): void {
    if (modes.length === 0) return;
    for (const mode of modes) {
      this.remoteInterpolationModeSamples.push({ mode, recordedAtMs: nowMs });
    }
    while (this.remoteInterpolationModeSamples.length > MaxRemoteInterpolationModeSamples) {
      this.remoteInterpolationModeSamples.shift();
    }
    this.updateAdaptiveRemoteInterpolationDelay(nowMs);
  }

  private getRemoteInterpolationModeStats(): RemoteInterpolationModeStats {
    const samples = this.remoteInterpolationModeSamples;
    if (samples.length === 0) {
      return {
        sampleCount: 0,
        hitRatio: null,
        degradedRatio: null,
        snapRatio: 0,
      };
    }

    let interpolateCount = 0;
    let degradedCount = 0;
    let snapCount = 0;
    for (const sample of samples) {
      if (sample.mode === "interpolate") {
        interpolateCount += 1;
      } else {
        degradedCount += 1;
        if (sample.mode === "snap") snapCount += 1;
      }
    }

    return {
      sampleCount: samples.length,
      hitRatio: interpolateCount / samples.length,
      degradedRatio: degradedCount / samples.length,
      snapRatio: snapCount / samples.length,
    };
  }

  private getRemoteInterpolationHudStats(): Pick<
    MultiplayerDebugHudState,
    | "remoteInterpolationBufferHitRatio"
    | "remoteInterpolationDegradedRatio"
    | "remoteInterpolationModeSampleCount"
    | "remoteInterpolationPlayerCount"
    | "remoteInterpolationEnemyCount"
    | "remoteInterpolationEffectCount"
    | "remoteInterpolationAverageBufferSize"
    | "remoteInterpolationMode"
    | "remoteEnemyInterpolationMode"
    | "remoteEffectInterpolationMode"
  > {
    const playerBuffers = [...this.remotePlayerInterpolationBuffers.values()];
    const enemyBuffers = [...this.remoteEnemyInterpolationBuffers.values()];
    const effectBuffers = [...this.remoteSkillEffectInterpolationBuffers.values()];
    const buffers = [...playerBuffers, ...enemyBuffers, ...effectBuffers];
    const totalSamples = buffers.reduce((sum, buffer) => sum + buffer.samples.length, 0);
    const modeStats = this.getRemoteInterpolationModeStats();
    return {
      remoteInterpolationBufferHitRatio: modeStats.hitRatio === null ? null : round(modeStats.hitRatio),
      remoteInterpolationDegradedRatio: modeStats.degradedRatio === null ? null : round(modeStats.degradedRatio),
      remoteInterpolationModeSampleCount: modeStats.sampleCount,
      remoteInterpolationPlayerCount: playerBuffers.length,
      remoteInterpolationEnemyCount: enemyBuffers.length,
      remoteInterpolationEffectCount: effectBuffers.length,
      remoteInterpolationAverageBufferSize: buffers.length > 0 ? round(totalSamples / buffers.length) : 0,
      remoteInterpolationMode: this.lastRemotePlayerInterpolationMode,
      remoteEnemyInterpolationMode: this.lastRemoteEnemyInterpolationMode,
      remoteEffectInterpolationMode: this.lastRemoteSkillEffectInterpolationMode,
    };
  }

  private recordSnapshotCadence(receivedAtMs: number): void {
    if (this.lastSnapshotArrivalAtMs !== null && receivedAtMs >= this.lastSnapshotArrivalAtMs) {
      this.lastSnapshotIntervalMs = receivedAtMs - this.lastSnapshotArrivalAtMs;
      this.snapshotIntervalSamples.push(this.lastSnapshotIntervalMs);
      while (this.snapshotIntervalSamples.length > MaxSnapshotCadenceSamples) this.snapshotIntervalSamples.shift();
    }
    this.lastSnapshotArrivalAtMs = receivedAtMs;
    this.updateAdaptiveRemoteInterpolationDelay(receivedAtMs);
  }

  private getSnapshotCadenceHudStats(): Pick<
    MultiplayerDebugHudState,
    "lastSnapshotIntervalMs" | "averageSnapshotIntervalMs" | "snapshotJitterMs" | "snapshotCadenceSampleCount"
  > {
    const metrics = this.getSnapshotCadenceMetrics();
    return {
      lastSnapshotIntervalMs: metrics.lastIntervalMs === null ? null : round(metrics.lastIntervalMs),
      averageSnapshotIntervalMs: metrics.averageIntervalMs === null ? null : round(metrics.averageIntervalMs),
      snapshotJitterMs: metrics.jitterMs === null ? null : round(metrics.jitterMs),
      snapshotCadenceSampleCount: metrics.sampleCount,
    };
  }

  private getSnapshotCadenceMetrics(): SnapshotCadenceMetrics {
    const average = getAverage(this.snapshotIntervalSamples);
    return {
      lastIntervalMs: this.lastSnapshotIntervalMs,
      averageIntervalMs: average,
      jitterMs: average === null ? null : getMaxDeviation(this.snapshotIntervalSamples, average),
      sampleCount: this.snapshotIntervalSamples.length,
    };
  }

  private getNetQuality(): MultiplayerNetQuality {
    return getNetQualityAssessment(this.getSnapshotCadenceMetrics(), this.getRemoteInterpolationModeStats()).quality;
  }

  private getNetQualityReason(): string | null {
    return getNetQualityAssessment(this.getSnapshotCadenceMetrics(), this.getRemoteInterpolationModeStats()).reason;
  }

  private updateAdaptiveRemoteInterpolationDelay(nowMs: number): void {
    const targetDelayMs = getAdaptiveRemoteInterpolationTargetDelayMs(
      this.config,
      this.getSnapshotCadenceMetrics(),
      this.getRemoteInterpolationModeStats(),
    );
    this.targetRemoteInterpolationDelayMs = targetDelayMs;

    if (!this.config.remoteInterpolationAdaptiveDelay) {
      this.effectiveRemoteInterpolationDelayMs = clampNumber(
        this.config.remoteInterpolationDelayMs,
        this.config.remoteInterpolationMinDelayMs,
        this.config.remoteInterpolationMaxDelayMs,
      );
      return;
    }

    if (
      this.lastAdaptiveInterpolationUpdateAtMs !== null &&
      nowMs >= this.lastAdaptiveInterpolationUpdateAtMs &&
      nowMs - this.lastAdaptiveInterpolationUpdateAtMs < AdaptiveInterpolationUpdateIntervalMs
    ) {
      return;
    }

    const deltaMs = targetDelayMs - this.effectiveRemoteInterpolationDelayMs;
    const stepMs = Math.max(1, this.config.remoteInterpolationAdjustmentStepMs);
    if (Math.abs(deltaMs) <= stepMs) {
      this.effectiveRemoteInterpolationDelayMs = targetDelayMs;
    } else {
      this.effectiveRemoteInterpolationDelayMs += Math.sign(deltaMs) * stepMs;
    }
    this.lastAdaptiveInterpolationUpdateAtMs = nowMs;
  }

  private getRemoteRenderServerTimeMs(nowMs: number): number {
    const snapshot = this.state.latestSnapshot;
    if (!snapshot) return 0;
    const receivedAtMs = this.latestSnapshotReceivedAtMs ?? nowMs;
    const elapsedSinceLatestSnapshotMs = Math.max(0, nowMs - receivedAtMs);
    return snapshot.serverTimeMs + elapsedSinceLatestSnapshotMs - this.effectiveRemoteInterpolationDelayMs;
  }

  private reconcilePrediction(snapshot: AuthoritativeServerSnapshot, receivedAtMs: number): void {
    const playerId = this.state.assignedPlayerId;
    const player = playerId ? snapshot.players.find((entry) => entry.id === playerId) : null;
    if (!player) return;

    const predictedBeforeCorrection = this.prediction.initialized
      ? { x: this.prediction.x, y: this.prediction.y }
      : { x: player.x, y: player.y };
    this.pendingInputs = this.pendingInputs.filter((input) => input.sequence > player.lastProcessedInputSequence);

    let replayX = player.x;
    let replayY = player.y;
    const predictionLocked = player.status !== "alive" || snapshot.serverTimeMs < player.control.immobilizedUntilMs;
    const replayStepDistance = getReplayStepDistance(this.config, player, snapshot.serverTimeMs);
    if (!predictionLocked) {
      for (const input of this.pendingInputs) {
        const axis = normalizeAxis(input.moveX, input.moveY);
        if (input.dash === true) {
          const dashAxis =
            axis.x * axis.x + axis.y * axis.y > 0
              ? axis
              : {
                  x: Math.cos(
                    typeof input.aimAngle === "number" && Number.isFinite(input.aimAngle)
                      ? input.aimAngle
                      : player.aimAngle,
                  ),
                  y: Math.sin(
                    typeof input.aimAngle === "number" && Number.isFinite(input.aimAngle)
                      ? input.aimAngle
                      : player.aimAngle,
                  ),
                };
          const dashDistance = PlayerConfig.dashSpeed * (PlayerConfig.dashDuration / 1000);
          replayX += dashAxis.x * dashDistance;
          replayY += dashAxis.y * dashDistance;
        } else {
          replayX += axis.x * replayStepDistance;
          replayY += axis.y * replayStepDistance;
        }
      }
    }

    const errorDistance = Math.hypot(predictedBeforeCorrection.x - replayX, predictedBeforeCorrection.y - replayY);
    const effectiveThreshold = getEffectiveCorrectionThreshold(
      this.config,
      this.pendingInputs.length,
      replayStepDistance,
    );
    const hardSnapThreshold = Math.max(effectiveThreshold, this.config.correctionHardSnapThreshold);
    let correctionMode: MultiplayerCorrectionMode = "none";
    let shouldCountCorrection = false;
    let x: number;
    let y: number;

    if (!this.prediction.initialized || predictionLocked) {
      x = replayX;
      y = replayY;
      correctionMode = this.prediction.initialized && errorDistance > effectiveThreshold ? "snap" : "none";
      shouldCountCorrection = this.prediction.initialized && errorDistance > effectiveThreshold;
    } else if (errorDistance > hardSnapThreshold) {
      x = replayX;
      y = replayY;
      correctionMode = "snap";
      shouldCountCorrection = true;
    } else if (errorDistance > effectiveThreshold) {
      x = lerp(predictedBeforeCorrection.x, replayX, this.config.correctionSmoothingAlpha);
      y = lerp(predictedBeforeCorrection.y, replayY, this.config.correctionSmoothingAlpha);
      correctionMode = "smooth";
      shouldCountCorrection = true;
    } else {
      const settleAlpha = Math.min(0.18, this.config.correctionSmoothingAlpha * 0.35);
      x = lerp(predictedBeforeCorrection.x, replayX, settleAlpha);
      y = lerp(predictedBeforeCorrection.y, replayY, settleAlpha);
    }

    this.prediction = {
      initialized: true,
      x,
      y,
      lastServerX: player.x,
      lastServerY: player.y,
      lastProcessedInputSequence: player.lastProcessedInputSequence,
      lastSentInputSequence: this.inputSequence,
      correctionCount: this.prediction.correctionCount + (shouldCountCorrection ? 1 : 0),
      lastCorrectionDistance: shouldCountCorrection ? errorDistance : this.prediction.lastCorrectionDistance,
      lastPredictionErrorDistance: errorDistance,
      lastCorrectionMode: correctionMode,
      effectiveCorrectionThreshold: effectiveThreshold,
    };
    if (shouldCountCorrection) this.lastPredictionCorrectionAtMs = receivedAtMs;
  }

  private reconcilePendingAttacks(snapshot: AuthoritativeServerSnapshot): void {
    const playerId = this.state.assignedPlayerId;
    const player = playerId ? snapshot.players.find((entry) => entry.id === playerId) : null;
    if (!player) return;
    this.pendingAttacks = this.pendingAttacks.filter((attack) => attack.sequence > player.lastProcessedAttackSequence);
  }

  private reconcilePendingAttackEvent(event: AuthoritativeMatchEvent): void {
    const playerId = this.state.assignedPlayerId;
    if (!playerId || event.playerId !== playerId || typeof event.sequence !== "number") return;

    if (event.type === "attackRejected") {
      this.pendingAttacks = this.pendingAttacks.filter((attack) => attack.sequence !== event.sequence);
      this.lastRejectedAttack = {
        sequence: event.sequence,
        reason: event.reason ?? null,
        cooldownUntilMs: event.cooldownUntilMs ?? null,
      };
      return;
    }

    if (event.type === "qiUsed" || event.type === "skillUsed") {
      this.pendingAttacks = this.pendingAttacks.filter((attack) => attack.sequence !== event.sequence);
    }
  }
}

export function createMultiplayerDebugConfig(
  search = getBrowserSearch(),
  storage: StorageLike | null = getSessionStorage(),
  progressionStorage: StorageLike | null = getLocalStorage(),
): MultiplayerDebugConfig {
  const params = new URLSearchParams(search);
  const jitterPreset = readJitterPresetId(
    params.get("jitterPreset") ?? params.get("netJitter") ?? params.get("jitter"),
  );
  const preset = JitterPresets[jitterPreset];
  const playtestMode = isTruthy(params.get("netplay")) || params.get("mode") === "netplay";
  const enabled =
    playtestMode ||
    isTruthy(params.get("multiplayer")) ||
    isTruthy(params.get("net")) ||
    params.has("roomUrl") ||
    params.has("room") ||
    params.has("roomId");
  const clientId = sanitizeId(
    params.get("client") ?? params.get("clientId") ?? storage?.getItem(TabClientStorageKey) ?? createTabClientId(),
    "client",
  );
  const sessionId = sanitizeId(
    params.get("session") ?? params.get("sessionId") ?? storage?.getItem(TabSessionStorageKey) ?? createTabSessionId(),
    clientId,
  );
  try {
    storage?.setItem(TabClientStorageKey, clientId);
    storage?.setItem(TabSessionStorageKey, sessionId);
  } catch {
    /* ignore storage failures */
  }
  const remoteInterpolationMinDelayMs = readNonNegativeNumber(
    params.get("remoteInterpolationMinDelayMs"),
    preset.remoteInterpolationMinDelayMs,
  );
  const remoteInterpolationMaxDelayMs = Math.max(
    remoteInterpolationMinDelayMs,
    readPositiveNumber(params.get("remoteInterpolationMaxDelayMs"), preset.remoteInterpolationMaxDelayMs),
  );
  const remoteInterpolationDelayMs = clampNumber(
    readNonNegativeNumber(params.get("remoteInterpolationDelayMs"), preset.remoteInterpolationDelayMs),
    remoteInterpolationMinDelayMs,
    remoteInterpolationMaxDelayMs,
  );
  const adaptiveDelayParam = params.get("remoteInterpolationAdaptiveDelay") ?? params.get("adaptiveInterpolationDelay");

  const roomUrl = readRoomUrl(params);
  const roomToken = readRoomToken(params, roomUrl);

  return {
    enabled,
    playtestMode,
    url: applyMultiplayerRoomToken(roomUrl, roomToken),
    roomToken,
    clientId,
    sessionId,
    playerId: sanitizeId(params.get("playerId") ?? clientId, clientId),
    teamId: sanitizeId(params.get("team") ?? params.get("teamId") ?? clientId, clientId),
    preferredSpawnId: params.get("spawn") ?? undefined,
    playerVariantId: readPlayerVariantId(params.get("playerVariantId") ?? params.get("player")),
    progression: readMultiplayerProgression(params, progressionStorage),
    predictionSpeed: readPositiveNumber(params.get("predictionSpeed"), DefaultPredictionSpeed),
    predictionStepMs: readPositiveNumber(params.get("predictionStepMs"), DefaultPredictionStepMs),
    correctionThreshold: readPositiveNumber(params.get("correctionThreshold"), preset.correctionThreshold),
    correctionHardSnapThreshold: readPositiveNumber(
      params.get("correctionHardSnapThreshold"),
      preset.correctionHardSnapThreshold,
    ),
    correctionSmoothingAlpha: readClampedNumber(
      params.get("correctionSmoothingAlpha"),
      preset.correctionSmoothingAlpha,
      0.05,
      1,
    ),
    correctionJitterGraceDistance: readNonNegativeNumber(
      params.get("correctionJitterGraceDistance"),
      preset.correctionJitterGraceDistance,
    ),
    jitterPreset,
    remoteInterpolationDelayMs,
    remoteInterpolationAdaptiveDelay: adaptiveDelayParam === null ? true : isTruthy(adaptiveDelayParam),
    remoteInterpolationMinDelayMs,
    remoteInterpolationMaxDelayMs,
    remoteInterpolationAdjustmentStepMs: readPositiveNumber(
      params.get("remoteInterpolationAdjustmentStepMs"),
      preset.remoteInterpolationAdjustmentStepMs,
    ),
    remoteInterpolationMaxBufferSize: Math.max(
      2,
      Math.round(
        readPositiveNumber(params.get("remoteInterpolationMaxBufferSize"), DefaultRemoteInterpolationMaxBufferSize),
      ),
    ),
    remoteInterpolationExtrapolationLimitMs: readNonNegativeNumber(
      params.get("remoteInterpolationExtrapolationLimitMs"),
      preset.remoteInterpolationExtrapolationLimitMs,
    ),
    remoteInterpolationTeleportThreshold: readPositiveNumber(
      params.get("remoteInterpolationTeleportThreshold"),
      preset.remoteInterpolationTeleportThreshold,
    ),
    reconnectEnabled: !isFalsy(params.get("reconnect")),
    reconnectBaseDelayMs: readPositiveNumber(params.get("reconnectBaseDelayMs"), DefaultReconnectBaseDelayMs),
    reconnectMaxDelayMs: readPositiveNumber(params.get("reconnectMaxDelayMs"), DefaultReconnectMaxDelayMs),
  };
}

export function createMultiplayerLobbyApiUrl(roomUrl = DefaultRoomUrl, roomToken?: string): string {
  const url = new URL(roomUrl);
  const token = readRoomTokenFromUrl(url) ?? normalizeRoomToken(roomToken);
  url.protocol = url.protocol === "wss:" ? "https:" : "http:";
  url.pathname = "/api/rooms";
  url.search = "";
  url.hash = "";
  if (token) url.searchParams.set("token", token);
  return url.toString();
}

export async function fetchMultiplayerLobbyRooms(
  roomUrl = DefaultRoomUrl,
  fetcher: MultiplayerLobbyFetch = fetch,
  roomToken?: string,
): Promise<MultiplayerLobbyRoomSummary[]> {
  const response = await fetcher(createMultiplayerLobbyApiUrl(roomUrl, roomToken));
  if (!response.ok) throw new Error(`Lobby room list failed with HTTP ${response.status}.`);
  const payload = (await response.json()) as { rooms?: MultiplayerLobbyRoomSummary[] };
  return payload.rooms ?? [];
}

export async function createMultiplayerLobbyRoom(
  roomId: string | undefined,
  roomUrl = DefaultRoomUrl,
  fetcher: MultiplayerLobbyFetch = fetch,
  roomToken?: string,
): Promise<MultiplayerLobbyRoomSummary> {
  const response = await fetcher(createMultiplayerLobbyApiUrl(roomUrl, roomToken), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(roomId ? { roomId } : {}),
  });
  if (!response.ok) throw new Error(`Lobby room create failed with HTTP ${response.status}.`);
  const payload = (await response.json()) as { room?: MultiplayerLobbyRoomSummary };
  if (!payload.room) throw new Error("Lobby room create response did not include a room.");
  return payload.room;
}

function readRoomUrl(params: URLSearchParams): string {
  const explicitRoomUrl = params.get("roomUrl");
  if (explicitRoomUrl) return explicitRoomUrl;

  const roomParam = params.get("room");
  if (roomParam?.startsWith("ws://") || roomParam?.startsWith("wss://")) return roomParam;

  const roomId = sanitizeId(params.get("roomId") ?? roomParam ?? "local", "local");
  return roomId === "local" ? DefaultRoomUrl : `${DefaultRoomBaseUrl}/${encodeURIComponent(roomId)}`;
}

export function applyMultiplayerRoomToken(roomUrl: string, roomToken?: string): string {
  const token = normalizeRoomToken(roomToken);
  if (!token) return roomUrl;

  try {
    const url = new URL(roomUrl);
    if (!url.searchParams.has("token") && !url.searchParams.has("roomToken")) {
      url.searchParams.set("token", token);
    }
    return url.toString();
  } catch {
    return roomUrl;
  }
}

function readRoomToken(params: URLSearchParams, roomUrl: string): string | undefined {
  return normalizeRoomToken(params.get("roomToken") ?? params.get("token")) ?? readRoomTokenFromUrl(roomUrl);
}

function readRoomTokenFromUrl(roomUrl: string | URL): string | undefined {
  try {
    const url = typeof roomUrl === "string" ? new URL(roomUrl) : roomUrl;
    return normalizeRoomToken(url.searchParams.get("roomToken") ?? url.searchParams.get("token"));
  } catch {
    return undefined;
  }
}

function normalizeRoomToken(value: string | null | undefined): string | undefined {
  const token = value?.trim();
  return token ? token : undefined;
}

function readMultiplayerProgression(
  params: URLSearchParams,
  storage: StorageLike | null,
): JoinAuthoritativeProgressionRequest {
  const sectId = parseSectId(
    params.get("sect") ?? params.get("sectId") ?? readStorageItem(storage, SectBuildStorageKey),
  );
  const relicSave = parseRelicSave(readStorageItem(storage, RelicStorageKey));
  return {
    sectId,
    martialInsights: normalizeProgressionIds(
      readStringListParams(params, ["insights", "martialInsights", "martialInsight"]),
      isMartialInsightId,
    ),
    relics: normalizeProgressionIds(readStringListParams(params, ["relics", "relic"]) ?? relicSave.equipped, isRelicId),
    runTreasures: normalizeProgressionIds(
      readStringListParams(params, ["runTreasures", "runTreasure", "treasures", "treasure"]),
      isRunTreasureId,
    ),
  };
}

function readStringListParams(params: URLSearchParams, keys: readonly string[]): string[] | null {
  const values = keys.flatMap((key) => params.getAll(key));
  if (values.length <= 0) return null;
  const ids = values
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
  return ids.length > 0 ? ids : null;
}

function normalizeProgressionIds<T extends string>(
  ids: readonly string[] | null,
  isValid: (id: string) => id is T,
): T[] {
  const result: T[] = [];
  for (const id of ids ?? []) {
    if (isValid(id) && !result.includes(id)) result.push(id);
  }
  return result;
}

function readStorageItem(storage: StorageLike | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function isMartialInsightId(id: string): id is MartialInsightId {
  return id in MartialInsightConfigs;
}

function isRelicId(id: string): id is RelicId {
  return id in RelicConfigs;
}

function isRunTreasureId(id: string): id is RunTreasureId {
  return id in RunTreasureConfigs;
}

export function createMultiplayerDebugHudState(
  config: MultiplayerDebugConfig,
  state: {
    status: MultiplayerConnectionStatus;
    assignedPlayerId: string | null;
    latestSnapshot: AuthoritativeServerSnapshot | null;
    lastEvent: AuthoritativeMatchEvent | null;
    lastRewardClaimEvent?: AuthoritativeMatchEvent | null;
    lastError: string | null;
    lastPongLatencyMs: number | null;
    reconnectEnabled: boolean;
    reconnectAttempt: number;
    reconnectCount: number;
    reconnectRecoveredCount: number;
    lastReconnectDelayMs: number | null;
    nextReconnectDelayMs: number | null;
    lastDisconnectReason: string | null;
    lastWelcomeRecovered: boolean;
    lastReconnectRecoveredAgeMs?: number | null;
    lastPredictionCorrectionAgeMs?: number | null;
    pendingInputCount: number;
    pendingAttackCount: number;
    lastSentInputSequence: number;
    lastProcessedInputSequence: number;
    lastSentAttackSequence: number;
    lastProcessedAttackSequence: number;
    lastRejectedAttackSequence: number | null;
    lastAttackRejectReason: string | null;
    lastAttackRejectCooldownUntilMs: number | null;
    lastSentLootSequence: number;
    lastProcessedLootSequence: number;
    lastSentItemSequence: number;
    lastProcessedItemSequence: number;
    lastSentReviveSequence: number;
    lastProcessedReviveSequence: number;
    lastSentRewardSequence: number;
    lastProcessedRewardSequence: number;
    pendingRewardOffer: ServerRewardOffer | null;
    localInventory: Array<{
      id: ItemId;
      label: string;
      count: number;
    }>;
    localResources: MultiplayerDebugHudState["localResources"];
    correctionCount: number;
    lastCorrectionDistance: number | null;
    lastPredictionErrorDistance: number | null;
    lastCorrectionMode: MultiplayerCorrectionMode | null;
    effectiveCorrectionThreshold: number;
    jitterPreset: MultiplayerJitterPresetId;
    netQuality: MultiplayerNetQuality;
    netQualityReason: string | null;
    remoteInterpolationAdaptiveDelay: boolean;
    remoteInterpolationBaseDelayMs: number;
    remoteInterpolationDelayMs: number;
    remoteInterpolationTargetDelayMs: number;
    remoteInterpolationBufferHitRatio: number | null;
    remoteInterpolationDegradedRatio: number | null;
    remoteInterpolationModeSampleCount: number;
    remoteInterpolationPlayerCount: number;
    remoteInterpolationEnemyCount: number;
    remoteInterpolationEffectCount: number;
    remoteInterpolationAverageBufferSize: number;
    remoteInterpolationMode: MultiplayerRemoteInterpolationMode | null;
    remoteEnemyInterpolationMode: MultiplayerRemoteInterpolationMode | null;
    remoteEffectInterpolationMode: MultiplayerRemoteInterpolationMode | null;
    lastSnapshotIntervalMs: number | null;
    averageSnapshotIntervalMs: number | null;
    snapshotJitterMs: number | null;
    snapshotCadenceSampleCount: number;
  },
): MultiplayerDebugHudState {
  const snapshot = state.latestSnapshot;
  const playerId = state.assignedPlayerId ?? (config.enabled ? config.playerId : null);
  const readyPlayerIds = snapshot?.readyPlayerIds ?? [];
  const playerCount = snapshot?.players.length ?? 0;
  return {
    active: config.enabled,
    playtestMode: config.playtestMode,
    status: state.status,
    url: config.url,
    clientId: config.clientId,
    sessionId: config.sessionId,
    playerId,
    matchId: snapshot?.matchId ?? null,
    matchStatus: snapshot?.status ?? null,
    tick: snapshot?.tick ?? null,
    serverTimeMs: snapshot?.serverTimeMs ?? null,
    playerCount,
    aliveCount: snapshot?.players.filter((player) => player.status === "alive").length ?? 0,
    readyCount: readyPlayerIds.length,
    canStart: snapshot?.status === "waiting" && playerCount > 0 && readyPlayerIds.length === playerCount,
    localReady: playerId !== null && readyPlayerIds.includes(playerId),
    claimedPoiCount: snapshot?.telemetry.claimedPoiCount ?? 0,
    contestedPoiCount: snapshot?.telemetry.contestedPoiCount ?? 0,
    safeZonePhase: snapshot?.safeZone.phaseLabel ?? null,
    safeZoneRadius: snapshot?.safeZone.radius ?? null,
    lastEvent: state.lastEvent ? formatServerEvent(state.lastEvent) : null,
    lastError: state.lastError,
    lastPongLatencyMs: state.lastPongLatencyMs,
    reconnectEnabled: state.reconnectEnabled,
    reconnectAttempt: state.reconnectAttempt,
    reconnectCount: state.reconnectCount,
    reconnectRecoveredCount: state.reconnectRecoveredCount,
    lastReconnectDelayMs: state.lastReconnectDelayMs,
    nextReconnectDelayMs: state.nextReconnectDelayMs,
    lastDisconnectReason: state.lastDisconnectReason,
    lastWelcomeRecovered: state.lastWelcomeRecovered,
    networkReport: createMultiplayerNetworkReportHudState(config, { ...state, playerCount }),
    pendingInputCount: state.pendingInputCount,
    pendingAttackCount: state.pendingAttackCount,
    lastSentInputSequence: state.lastSentInputSequence,
    lastProcessedInputSequence: state.lastProcessedInputSequence,
    lastSentAttackSequence: state.lastSentAttackSequence,
    lastProcessedAttackSequence: state.lastProcessedAttackSequence,
    lastRejectedAttackSequence: state.lastRejectedAttackSequence,
    lastAttackRejectReason: state.lastAttackRejectReason,
    lastAttackRejectCooldownUntilMs: state.lastAttackRejectCooldownUntilMs,
    lastSentLootSequence: state.lastSentLootSequence,
    lastProcessedLootSequence: state.lastProcessedLootSequence,
    lastSentItemSequence: state.lastSentItemSequence,
    lastProcessedItemSequence: state.lastProcessedItemSequence,
    lastSentReviveSequence: state.lastSentReviveSequence,
    lastProcessedReviveSequence: state.lastProcessedReviveSequence,
    lastSentRewardSequence: state.lastSentRewardSequence,
    lastProcessedRewardSequence: state.lastProcessedRewardSequence,
    pendingRewardOffer: cloneRewardOffer(state.pendingRewardOffer),
    teamReward: createMultiplayerTeamRewardHudState(snapshot, playerId, state.lastRewardClaimEvent ?? state.lastEvent),
    localInventory: state.localInventory,
    localResources: state.localResources,
    revivePressure: createMultiplayerRevivePressureHudState(snapshot, playerId),
    nightlordCoopScaling: createMultiplayerNightlordCoopScalingHudState(snapshot),
    teammates: createMultiplayerTeammateHudStates(snapshot, playerId),
    correctionCount: state.correctionCount,
    lastCorrectionDistance: state.lastCorrectionDistance,
    lastPredictionErrorDistance: state.lastPredictionErrorDistance,
    lastCorrectionMode: state.lastCorrectionMode,
    effectiveCorrectionThreshold: state.effectiveCorrectionThreshold,
    jitterPreset: state.jitterPreset,
    netQuality: state.netQuality,
    netQualityReason: state.netQualityReason,
    remoteInterpolationAdaptiveDelay: state.remoteInterpolationAdaptiveDelay,
    remoteInterpolationBaseDelayMs: state.remoteInterpolationBaseDelayMs,
    remoteInterpolationDelayMs: state.remoteInterpolationDelayMs,
    remoteInterpolationTargetDelayMs: state.remoteInterpolationTargetDelayMs,
    remoteInterpolationBufferHitRatio: state.remoteInterpolationBufferHitRatio,
    remoteInterpolationDegradedRatio: state.remoteInterpolationDegradedRatio,
    remoteInterpolationModeSampleCount: state.remoteInterpolationModeSampleCount,
    remoteInterpolationPlayerCount: state.remoteInterpolationPlayerCount,
    remoteInterpolationEnemyCount: state.remoteInterpolationEnemyCount,
    remoteInterpolationEffectCount: state.remoteInterpolationEffectCount,
    remoteInterpolationAverageBufferSize: state.remoteInterpolationAverageBufferSize,
    remoteInterpolationMode: state.remoteInterpolationMode,
    remoteEnemyInterpolationMode: state.remoteEnemyInterpolationMode,
    remoteEffectInterpolationMode: state.remoteEffectInterpolationMode,
    lastSnapshotIntervalMs: state.lastSnapshotIntervalMs,
    averageSnapshotIntervalMs: state.averageSnapshotIntervalMs,
    snapshotJitterMs: state.snapshotJitterMs,
    snapshotCadenceSampleCount: state.snapshotCadenceSampleCount,
  };
}

type InterestVisibleEntityKey = "visibleEnemyIds" | "visibleLootDropIds" | "visibleActiveSkillEffectIds";

function mergeInterestManagedEntities<T extends { id: string }>(
  previousEntities: readonly T[],
  freshEntities: readonly T[],
  visibleEntityIds: readonly string[],
): T[] {
  const previousById = new Map(previousEntities.map((entity) => [entity.id, entity]));
  const freshById = new Map(freshEntities.map((entity) => [entity.id, entity]));
  const merged: T[] = [];

  for (const entityId of visibleEntityIds) {
    const entity = freshById.get(entityId) ?? previousById.get(entityId);
    if (entity) merged.push(entity);
  }

  return merged;
}

function getSnapshotActiveEntityIds(
  freshEntityIds: readonly string[],
  interest: AuthoritativeSnapshotInterestMeta | undefined,
  visibleEntityKey: InterestVisibleEntityKey,
): Set<string> {
  return new Set(interest?.partialCombatEntities ? interest[visibleEntityKey] : freshEntityIds);
}

function getPlayerInventoryHudItems(player: ServerPlayerState | null): MultiplayerDebugHudState["localInventory"] {
  if (!player) return [];
  return player.inventory
    .filter((item) => item.count > 0)
    .map((item) => ({
      id: item.id,
      label: ItemConfigs[item.id]?.label ?? item.id,
      count: item.count,
    }));
}

function cloneRewardOffer(offer: ServerRewardOffer | null): ServerRewardOffer | null {
  if (!offer) return null;
  return {
    ...offer,
    options: offer.options.map((option) => ({ ...option })),
  };
}

function createMultiplayerNetworkReportHudState(
  config: MultiplayerDebugConfig,
  state: MultiplayerNetworkReportSourceState,
): MultiplayerNetworkReportHudState {
  const metricBase = {
    nextReconnectDelayMs: state.nextReconnectDelayMs,
    recoveredCount: state.reconnectRecoveredCount,
    correctionDistance: state.lastCorrectionDistance === null ? null : round(state.lastCorrectionDistance),
    correctionMode: state.lastCorrectionMode,
    averageSnapshotIntervalMs:
      state.averageSnapshotIntervalMs === null ? null : Math.round(state.averageSnapshotIntervalMs),
    snapshotJitterMs: state.snapshotJitterMs === null ? null : Math.round(state.snapshotJitterMs),
    remoteBufferHealth:
      state.remoteInterpolationDegradedRatio === null ? null : round(1 - state.remoteInterpolationDegradedRatio),
  };

  if (!config.enabled) {
    return {
      visible: false,
      level: "stable",
      severity: "info",
      reason: "stable",
      label: "同步稳定",
      detail: null,
      actionLabel: null,
      ...metricBase,
    };
  }

  if (state.lastError) {
    return {
      visible: true,
      level: "offline",
      severity: "danger",
      reason: "connection-error",
      label: "连接异常",
      detail: state.reconnectEnabled ? "正在尝试恢复" : "请重新进入房间",
      actionLabel: "保留当前操作",
      ...metricBase,
    };
  }

  if (state.status === "reconnecting" || state.reconnectAttempt > 0) {
    const retry =
      state.nextReconnectDelayMs === null
        ? "准备自动重连"
        : `${Math.max(1, Math.ceil(state.nextReconnectDelayMs / 1000))}秒后自动重连`;
    return {
      visible: true,
      level: "recovering",
      severity: "warn",
      reason: "reconnecting",
      label: "正在重连",
      detail: retry,
      actionLabel: "你的进度会尝试接回",
      ...metricBase,
    };
  }

  if (state.status === "closed" || state.status === "error") {
    return {
      visible: true,
      level: "offline",
      severity: "danger",
      reason: "connection-closed",
      label: "连接中断",
      detail: state.reconnectEnabled ? "等待自动恢复" : "需要重新进入房间",
      actionLabel: state.lastDisconnectReason === "manual" ? null : "先避开危险",
      ...metricBase,
    };
  }

  if (
    state.lastReconnectRecoveredAgeMs !== null &&
    state.lastReconnectRecoveredAgeMs !== undefined &&
    state.lastReconnectRecoveredAgeMs <= NetworkReportRecoveryVisibleMs
  ) {
    return {
      visible: true,
      level: "recovered",
      severity: "info",
      reason: "recovered",
      label: "已恢复同步",
      detail: "队伍进度已接回",
      actionLabel: null,
      ...metricBase,
    };
  }

  const recentCorrection =
    state.lastPredictionCorrectionAgeMs !== null &&
    state.lastPredictionCorrectionAgeMs !== undefined &&
    state.lastPredictionCorrectionAgeMs <= NetworkReportCorrectionVisibleMs &&
    state.lastCorrectionDistance !== null &&
    (state.lastCorrectionMode === "snap" ||
      state.lastCorrectionDistance > Math.max(24, state.effectiveCorrectionThreshold * 2));
  if (recentCorrection) {
    return {
      visible: true,
      level: "desynced",
      severity: "warn",
      reason: "prediction-correction",
      label: "位置已校正",
      detail: state.lastCorrectionMode === "snap" ? "已回到服务器位置" : "已平滑同步",
      actionLabel: "继续战斗",
      ...metricBase,
    };
  }

  const cadenceActionable = state.averageSnapshotIntervalMs !== null && state.averageSnapshotIntervalMs > 120;
  const remoteBufferActionable =
    (state.playerCount ?? 0) > 1 &&
    state.remoteInterpolationDegradedRatio !== null &&
    state.remoteInterpolationDegradedRatio > 0.18;
  const networkQualityActionable = cadenceActionable || remoteBufferActionable;
  if (state.netQuality !== "GOOD" && networkQualityActionable) {
    return {
      visible: true,
      level: "unstable",
      severity: state.netQuality === "POOR" ? "warn" : "info",
      reason: "network-quality",
      label: state.netQuality === "POOR" ? "同步吃紧" : "网络波动",
      detail:
        state.remoteInterpolationTargetDelayMs > state.remoteInterpolationDelayMs ? "正在增加缓冲" : "画面会自动平滑",
      actionLabel: state.netQuality === "POOR" ? "避免贪刀" : null,
      ...metricBase,
    };
  }

  return {
    visible: false,
    level: "stable",
    severity: "info",
    reason: "stable",
    label: "同步稳定",
    detail: null,
    actionLabel: null,
    ...metricBase,
  };
}

function createMultiplayerTeamRewardHudState(
  snapshot: AuthoritativeServerSnapshot | null,
  playerId: string | null,
  lastEvent: AuthoritativeMatchEvent | null,
): MultiplayerTeamRewardHudState {
  const localPlayer = snapshot && playerId ? snapshot.players.find((player) => player.id === playerId) : null;
  const teamPlayers =
    snapshot && localPlayer
      ? snapshot.players.filter((player) => player.teamId === localPlayer.teamId)
      : ([] as ServerPlayerState[]);
  const pendingPlayers = teamPlayers
    .filter((player) => player.pendingRewardOffer !== null)
    .map((player) => createMultiplayerTeamRewardPendingPlayer(player, player.id === playerId));
  const localPending = pendingPlayers.some((player) => player.isLocal);
  const teammatePendingCount = pendingPlayers.filter((player) => !player.isLocal).length;
  const replacementTarget =
    pendingPlayers.find((player) => player.isLocal && player.replacementRequired) ??
    pendingPlayers.find((player) => player.replacementRequired) ??
    null;
  return {
    pendingCount: pendingPlayers.length,
    localPending,
    teammatePendingCount,
    pendingPlayers,
    summaryLabel: formatTeamRewardSummaryLabel(pendingPlayers),
    replacementDecisionLabel: replacementTarget ? formatTeamRewardReplacementDecisionLabel(replacementTarget) : null,
    recentClaim: createMultiplayerRecentRewardClaimHudState(lastEvent, playerId),
  };
}

function createMultiplayerTeamRewardPendingPlayer(
  player: ServerPlayerState,
  isLocal: boolean,
): MultiplayerTeamRewardPendingPlayerHudState {
  const offer = player.pendingRewardOffer;
  if (!offer) {
    return {
      playerId: player.id,
      isLocal,
      offerId: "",
      offerKind: "skill",
      offerLabel: "",
      optionCount: 0,
      replacementRequired: false,
      replacementLabel: null,
    };
  }
  const replacementLabel = getRewardOfferReplacementLabel(player, offer);
  return {
    playerId: player.id,
    isLocal,
    offerId: offer.id,
    offerKind: offer.kind,
    offerLabel: offer.label,
    optionCount: offer.options.length,
    replacementRequired: replacementLabel !== null,
    replacementLabel,
  };
}

function getRewardOfferReplacementLabel(player: ServerPlayerState, offer: ServerRewardOffer): string | null {
  if (offer.options.some((option) => option.kind === "runTreasure" && option.replacementRequired)) {
    return "宝物满格";
  }
  if (
    offer.kind === "skill" &&
    offer.options.some((option) => option.kind === "newSkill") &&
    getRandomSkillSlots(player.skillBar).length >= 3
  ) {
    return "秘籍满格";
  }
  return null;
}

function formatTeamRewardSummaryLabel(players: readonly MultiplayerTeamRewardPendingPlayerHudState[]): string | null {
  if (players.length === 0) return null;
  const local = players.find((player) => player.isLocal) ?? null;
  const teammateCount = players.filter((player) => !player.isLocal).length;
  const parts: string[] = [];
  if (local) {
    parts.push(`你待选 ${getMultiplayerRewardKindLabel(local.offerKind)} ${local.optionCount}选项`);
  }
  if (teammateCount > 0) parts.push(`队友${teammateCount}人待选`);
  return parts.join(" · ");
}

function formatTeamRewardReplacementDecisionLabel(player: MultiplayerTeamRewardPendingPlayerHudState): string {
  const actor = player.isLocal ? "你" : `队友 ${player.playerId}`;
  const action = player.replacementLabel === "宝物满格" ? "宝物替换/转化" : "秘籍替换";
  return `${actor}需要${action}`;
}

function createMultiplayerRecentRewardClaimHudState(
  event: AuthoritativeMatchEvent | null,
  playerId: string | null,
): MultiplayerRecentRewardClaimHudState | null {
  if (!event || event.type !== "rewardClaimed" || !event.playerId) return null;
  const offerKind = event.rewardOfferKind ?? null;
  const optionLabel = event.rewardOptionLabel ?? null;
  const isLocal = event.playerId === playerId;
  const actor = isLocal ? "你" : event.playerId;
  const kindLabel = offerKind ? getMultiplayerRewardKindLabel(offerKind) : "奖励";
  const summaryLabel = `${actor}领取 ${kindLabel}${optionLabel ? ` ${optionLabel}` : ""}`;
  const replacementRequired = event.replacementRequired === true;
  const replaceSlot = typeof event.replaceSlot === "number" ? event.replaceSlot : null;
  return {
    playerId: event.playerId,
    isLocal,
    offerId: event.offerId ?? null,
    optionId: event.optionId ?? null,
    offerKind,
    offerLabel: event.rewardOfferLabel ?? null,
    optionKind: event.rewardOptionKind ?? null,
    optionLabel,
    replacementRequired,
    replaceSlot,
    claimedAtServerTimeMs: event.serverTimeMs,
    summaryLabel,
    replacementLabel: formatRecentRewardClaimReplacementLabel(event, replacementRequired, replaceSlot),
  };
}

function formatRecentRewardClaimReplacementLabel(
  event: AuthoritativeMatchEvent,
  replacementRequired: boolean,
  replaceSlot: number | null,
): string | null {
  if (replaceSlot !== null) return `替换 ${replaceSlot + 1}号格`;
  if (replacementRequired && event.rewardOptionKind === "runTreasure") return "转化为属性";
  return null;
}

function createMultiplayerRevivePressureHudState(
  snapshot: AuthoritativeServerSnapshot | null,
  playerId: string | null,
): MultiplayerRevivePressureHudState {
  const base = snapshot?.revivePressure ?? createEmptyRevivePressureSummary();
  const localPlayer = playerId ? snapshot?.players.find((player) => player.id === playerId) : null;
  const downedTeammates =
    snapshot && localPlayer
      ? snapshot.players
          .filter(
            (player) =>
              player.id !== localPlayer.id &&
              player.teamId === localPlayer.teamId &&
              player.status === "downed" &&
              player.reviveAvailableAtMs !== null &&
              snapshot.serverTimeMs >= player.reviveAvailableAtMs,
          )
          .map((player) => ({
            player,
            distance: Math.hypot(player.x - localPlayer.x, player.y - localPlayer.y),
          }))
          .sort((a, b) => a.distance - b.distance)
      : [];
  const nearest = downedTeammates[0] ?? null;
  const localCanReviveNow =
    localPlayer?.status === "alive" && nearest !== null && nearest.distance <= base.reviveRadius;
  return {
    ...base,
    localCanReviveNow,
    localNearestDownedPlayerId: nearest?.player.id ?? null,
    localNearestDownedDistance: nearest ? Math.round(nearest.distance) : null,
    localReviveHint: getLocalReviveHint(base, nearest?.distance ?? null, localCanReviveNow),
  };
}

function createMultiplayerNightlordCoopScalingHudState(
  snapshot: AuthoritativeServerSnapshot | null,
): MultiplayerNightlordCoopScalingHudState {
  return (
    snapshot?.nightlordCoopScaling ?? {
      playerCount: snapshot?.players.length ?? 0,
      extraPlayers: 0,
      bossHealthMultiplier: 1,
      bossPoiseMultiplier: 1,
      bossAttackDelayMultiplier: 1,
      appliedBossCount: 0,
      label: "Solo Nightlord baseline",
    }
  );
}

function createEmptyRevivePressureSummary(): AuthoritativeRevivePressureSummary {
  return {
    downedCount: 0,
    readyCount: 0,
    nearestDownedPlayerId: null,
    nearestReviverPlayerId: null,
    nearestReviveDistance: null,
    reviveRadius: 72,
    reviveDelayMs: 1200,
    downedSpectateAfterMs: 30000,
    reviveHealthRatio: 0.45,
    shortestReviveAvailableInMs: null,
    shortestReviveWindowMs: null,
    pressureLevel: "none",
    pressureLabel: "Party stable",
  };
}

function getLocalReviveHint(
  pressure: AuthoritativeRevivePressureSummary,
  distance: number | null,
  canReviveNow: boolean,
): string | null {
  if (pressure.downedCount <= 0) return null;
  if (canReviveNow) return "可救援";
  if (distance !== null) return `再靠近${Math.max(0, Math.round(distance - pressure.reviveRadius))}m`;
  if (pressure.shortestReviveAvailableInMs !== null && pressure.shortestReviveAvailableInMs > 0) {
    return `${Math.ceil(pressure.shortestReviveAvailableInMs / 1000)}秒后可救`;
  }
  return "寻找倒地队友";
}

function createMultiplayerTeammateHudStates(
  snapshot: AuthoritativeServerSnapshot | null,
  playerId: string | null,
): MultiplayerTeammateHudState[] {
  if (!snapshot || !playerId) return [];

  const localPlayer = snapshot.players.find((player) => player.id === playerId);
  if (!localPlayer) return [];

  return snapshot.players
    .filter((player) => player.id !== localPlayer.id && player.teamId === localPlayer.teamId)
    .map((player) => createMultiplayerTeammateHudState(player, localPlayer, snapshot.serverTimeMs));
}

function createMultiplayerTeammateHudState(
  player: ServerPlayerState,
  localPlayer: ServerPlayerState,
  serverTimeMs: number,
): MultiplayerTeammateHudState {
  const role = getMultiplayerCoopRole(player);
  const distance = Math.round(Math.hypot(player.x - localPlayer.x, player.y - localPlayer.y));
  const reviveAvailableInMs =
    player.status === "downed" && player.reviveAvailableAtMs !== null
      ? Math.max(0, Math.round(player.reviveAvailableAtMs - serverTimeMs))
      : null;
  const reviveWindowRemainingMs =
    player.status === "downed" && player.spectatingAtMs !== null
      ? Math.max(0, Math.round(player.spectatingAtMs - serverTimeMs))
      : null;
  const healthRatio = round(clampNumber(player.health / Math.max(1, player.maxHealth), 0, 1));
  return {
    id: player.id,
    teamId: player.teamId,
    playerVariantId: player.playerVariantId,
    ...role,
    health: round(player.health),
    maxHealth: round(player.maxHealth),
    healthRatio,
    distance,
    distanceLabel: `${distance}m`,
    status: player.status,
    statusLabel: getMultiplayerTeammateStatusLabel(player, serverTimeMs),
    downedByLabel: getMultiplayerDownedByLabel(player.downedBy),
    reviveAvailable: player.status === "downed" && reviveAvailableInMs !== null && reviveAvailableInMs <= 0,
    reviveAvailableInMs,
    reviveWindowRemainingMs,
    pendingRewardLabel: player.pendingRewardOffer
      ? `${getMultiplayerRewardKindLabel(player.pendingRewardOffer.kind)}待选`
      : null,
  };
}

function getMultiplayerCoopRole(player: ServerPlayerState): {
  role: MultiplayerCoopRoleId;
  roleLabel: string;
  roleDetail: string;
} {
  const identity = getCharacterIdentity(player.playerVariantId);
  const fantasies = identity.buildFantasyLabels;
  if (identity.id === "nun" || identity.sectId === "lotusHealer") {
    return { role: "support", roleLabel: "支援", roleDetail: identity.roleLabel };
  }
  if (fantasies.includes("guard")) return { role: "guard", roleLabel: "守护", roleDetail: identity.roleLabel };
  if (fantasies.includes("control") || fantasies.includes("ranged") || fantasies.includes("poison")) {
    return { role: "control", roleLabel: "控制", roleDetail: identity.roleLabel };
  }
  return { role: "damage", roleLabel: "输出", roleDetail: identity.roleLabel };
}

function getMultiplayerTeammateStatusLabel(player: ServerPlayerState, serverTimeMs: number): string {
  if (player.status === "alive") return "战斗中";
  if (player.status === "spectating") return "观战中";
  if (player.reviveAvailableAtMs !== null && player.reviveAvailableAtMs > serverTimeMs) {
    return `${Math.ceil((player.reviveAvailableAtMs - serverTimeMs) / 1000)}秒后可救`;
  }
  return "可救援";
}

function getMultiplayerDownedByLabel(downedBy: ServerPlayerState["downedBy"]): string | null {
  switch (downedBy) {
    case "circle":
      return "安全圈";
    case "enemy":
      return "敌人";
    case "player":
      return "玩家";
    default:
      return null;
  }
}

function getMultiplayerRewardKindLabel(kind: ServerRewardOffer["kind"]): string {
  switch (kind) {
    case "skill":
      return "秘籍";
    case "insight":
      return "顿悟";
    case "treasure":
      return "宝物";
  }
}

function getPlayerResourceHudState(
  player: ServerPlayerState | null,
  serverTimeMs: number | undefined,
): MultiplayerDebugHudState["localResources"] {
  if (!player) return null;
  return {
    health: round(player.health),
    maxHealth: round(player.maxHealth),
    qi: round(player.qi),
    maxQi: round(player.maxQi),
    poise: round(player.poise),
    maxPoise: round(player.maxPoise),
    activeBuffs: getActiveServerBuffLabels(player, serverTimeMs ?? 0),
  };
}

function getActiveServerBuffLabels(player: ServerPlayerState, serverTimeMs: number): string[] {
  const buffs: string[] = [];
  if (serverTimeMs < player.buffs.attackBonusUntilMs) buffs.push("atk");
  if (serverTimeMs < player.buffs.speedBonusUntilMs) buffs.push("spd");
  if (serverTimeMs < player.buffs.damageReductionUntilMs) buffs.push("shield");
  if (serverTimeMs < player.skillEffects.invulnerableUntilMs) buffs.push("i-frame");
  if (serverTimeMs < player.skillEffects.speedBonusUntilMs) buffs.push("skill-spd");
  if (serverTimeMs < player.skillEffects.damageReductionUntilMs) buffs.push("skill-shield");
  if (serverTimeMs < player.action.dashUntilMs) buffs.push("dash");
  if (player.action.isGuarding) buffs.push(serverTimeMs < player.action.parryWindowUntilMs ? "parry" : "guard");
  if (serverTimeMs < player.action.counterUntilMs) buffs.push("counter");
  if (serverTimeMs < player.control.immobilizedUntilMs) buffs.push("rooted");
  if (serverTimeMs < player.control.attackDisabledUntilMs) buffs.push("sealed");
  if (serverTimeMs < player.control.moveSpeedMultiplierUntilMs) buffs.push("slow");
  return buffs;
}

function getServerPredictionSpeedMultiplier(player: ServerPlayerState, serverTimeMs: number): number {
  const itemBonus = serverTimeMs < player.buffs.speedBonusUntilMs ? player.buffs.speedBonus : 0;
  const skillBonus = serverTimeMs < player.skillEffects.speedBonusUntilMs ? player.skillEffects.speedBonus : 0;
  const synergyBonus = getSkillSynergyRuntime(player.skillBar).skillMoveSpeedBonus;
  const progressionMultiplier =
    (1 + (player.progression?.sectMoveSpeedBonus ?? 0)) *
    (1 + (player.progression?.relicMoveSpeedBonus ?? 0)) *
    (1 + (player.progression?.insightMoveSpeedBonus ?? 0)) *
    (1 + (player.progression?.runTreasureMoveSpeedBonus ?? 0));
  const controlMultiplier =
    serverTimeMs < player.control.moveSpeedMultiplierUntilMs ? clampAxis(player.control.moveSpeedMultiplier) : 1;
  return (1 + Math.max(0, itemBonus, skillBonus, synergyBonus)) * progressionMultiplier * controlMultiplier;
}

function createEmptyPredictionState(): MultiplayerPredictionState {
  return {
    initialized: false,
    x: 0,
    y: 0,
    lastServerX: 0,
    lastServerY: 0,
    lastProcessedInputSequence: 0,
    lastSentInputSequence: 0,
    correctionCount: 0,
    lastCorrectionDistance: null,
    lastPredictionErrorDistance: null,
    lastCorrectionMode: null,
    effectiveCorrectionThreshold: JitterPresets[DefaultJitterPresetId].correctionThreshold,
  };
}

function formatServerEvent(event: AuthoritativeMatchEvent): string {
  const target = event.playerId ?? event.poiId ?? "";
  const ready = event.type === "playerReadyChanged" ? ` ${event.ready ? "ready" : "not-ready"}` : "";
  const reason = event.reason ? ` ${event.reason}` : "";
  return `${event.type}${target ? ` ${target}` : ""}${ready}${reason}`;
}

function shouldClearStaleServerError(event: AuthoritativeMatchEvent): boolean {
  return event.type === "playerReadyChanged" || event.type === "matchStarted";
}

function getBrowserSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getSessionStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function getLocalStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function createTabClientId(): string {
  return `client-${Math.random().toString(36).slice(2, 8)}`;
}

function createTabSessionId(): string {
  return `session-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeId(value: string, fallback: string): string {
  const normalized = value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 32);
  return normalized.length > 0 ? normalized : fallback;
}

function isTruthy(value: string | null): boolean {
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

function isFalsy(value: string | null): boolean {
  return value === "0" || value === "false" || value === "no" || value === "off";
}

function readPositiveNumber(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readNonNegativeNumber(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function readClampedNumber(value: string | null, fallback: number, min: number, max: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function readPlayerVariantId(value: string | null): PlayerArtVariantId {
  return PlayerVariantIds.includes(value as PlayerArtVariantId) ? (value as PlayerArtVariantId) : "default";
}

function readJitterPresetId(value: string | null): MultiplayerJitterPresetId {
  return value === "lan" || value === "wifi" || value === "rough" ? value : DefaultJitterPresetId;
}

function clampAxis(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

function normalizeAxis(x: number, y: number): { x: number; y: number } {
  const length = Math.hypot(x, y);
  if (length <= 1) return { x, y };
  return { x: x / length, y: y / length };
}

function getReplayStepDistance(
  config: MultiplayerDebugConfig,
  player: ServerPlayerState,
  serverTimeMs: number,
): number {
  return (
    config.predictionSpeed * getServerPredictionSpeedMultiplier(player, serverTimeMs) * (config.predictionStepMs / 1000)
  );
}

function getEffectiveCorrectionThreshold(
  config: MultiplayerDebugConfig,
  pendingInputCount: number,
  replayStepDistance: number,
): number {
  const pendingGrace = Math.min(config.correctionJitterGraceDistance, pendingInputCount * replayStepDistance * 0.35);
  return config.correctionThreshold + pendingGrace;
}

function lerp(from: number, to: number, alpha: number): number {
  return from + (to - from) * alpha;
}

function createRemoteInterpolationSample(
  serverTimeMs: number,
  x: number,
  y: number,
  canExtrapolate: boolean,
): RemoteInterpolationSample {
  return {
    serverTimeMs,
    x,
    y,
    canExtrapolate,
  };
}

function pushRemoteInterpolationSample(
  buffer: RemoteInterpolationBuffer,
  sample: RemoteInterpolationSample,
  maxBufferSize: number,
): void {
  const existing = buffer.samples.find((entry) => entry.serverTimeMs === sample.serverTimeMs);
  if (existing) {
    Object.assign(existing, sample);
  } else {
    buffer.samples.push(sample);
  }
  buffer.samples.sort((a, b) => a.serverTimeMs - b.serverTimeMs);
  while (buffer.samples.length > maxBufferSize) buffer.samples.shift();
}

function getInterpolatedRemoteEntitySample(
  entityId: string,
  samples: readonly RemoteInterpolationSample[],
  renderServerTimeMs: number,
  config: MultiplayerDebugConfig,
): InterpolatedRemoteEntity {
  if (samples.length === 0) {
    return {
      entityId,
      x: 0,
      y: 0,
      mode: "hold",
      renderServerTimeMs,
      fromServerTimeMs: renderServerTimeMs,
      toServerTimeMs: renderServerTimeMs,
      alpha: 0,
      bufferedSampleCount: 0,
    };
  }

  const first = samples[0];
  if (renderServerTimeMs <= first.serverTimeMs || samples.length === 1) {
    return createInterpolatedRemoteEntityResult(entityId, first, first, renderServerTimeMs, 0, "hold", samples.length);
  }

  for (let index = 1; index < samples.length; index++) {
    const from = samples[index - 1];
    const to = samples[index];
    if (renderServerTimeMs > to.serverTimeMs) continue;

    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (distance > config.remoteInterpolationTeleportThreshold) {
      return createInterpolatedRemoteEntityResult(entityId, to, to, renderServerTimeMs, 1, "snap", samples.length);
    }

    const durationMs = Math.max(1, to.serverTimeMs - from.serverTimeMs);
    const alpha = Math.max(0, Math.min(1, (renderServerTimeMs - from.serverTimeMs) / durationMs));
    return createInterpolatedRemoteEntityResult(
      entityId,
      from,
      to,
      renderServerTimeMs,
      alpha,
      "interpolate",
      samples.length,
    );
  }

  const last = samples[samples.length - 1];
  const previous = samples[samples.length - 2];
  const overshootMs = renderServerTimeMs - last.serverTimeMs;
  if (
    previous &&
    last.canExtrapolate &&
    overshootMs > 0 &&
    overshootMs <= config.remoteInterpolationExtrapolationLimitMs
  ) {
    const durationMs = Math.max(1, last.serverTimeMs - previous.serverTimeMs);
    const extrapolatedX = last.x + ((last.x - previous.x) / durationMs) * overshootMs;
    const extrapolatedY = last.y + ((last.y - previous.y) / durationMs) * overshootMs;
    const extrapolatedDistance = Math.hypot(extrapolatedX - last.x, extrapolatedY - last.y);
    if (extrapolatedDistance <= config.remoteInterpolationTeleportThreshold) {
      return {
        entityId,
        x: extrapolatedX,
        y: extrapolatedY,
        mode: "extrapolate",
        renderServerTimeMs,
        fromServerTimeMs: previous.serverTimeMs,
        toServerTimeMs: last.serverTimeMs,
        alpha: 1 + overshootMs / durationMs,
        bufferedSampleCount: samples.length,
      };
    }
  }

  return createInterpolatedRemoteEntityResult(entityId, last, last, renderServerTimeMs, 1, "hold", samples.length);
}

function createRemoteEntityHoldSample(
  entityId: string,
  x: number,
  y: number,
  renderServerTimeMs: number,
): InterpolatedRemoteEntity {
  const sample: RemoteInterpolationSample = {
    serverTimeMs: renderServerTimeMs,
    x,
    y,
    canExtrapolate: false,
  };
  return createInterpolatedRemoteEntityResult(entityId, sample, sample, renderServerTimeMs, 0, "hold", 1);
}

function createInterpolatedRemoteEntityResult(
  entityId: string,
  from: RemoteInterpolationSample,
  to: RemoteInterpolationSample,
  renderServerTimeMs: number,
  alpha: number,
  mode: MultiplayerRemoteInterpolationMode,
  bufferedSampleCount: number,
): InterpolatedRemoteEntity {
  return {
    entityId,
    x: lerp(from.x, to.x, alpha),
    y: lerp(from.y, to.y, alpha),
    mode,
    renderServerTimeMs,
    fromServerTimeMs: from.serverTimeMs,
    toServerTimeMs: to.serverTimeMs,
    alpha,
    bufferedSampleCount,
  };
}

function getNetQualityAssessment(
  cadence: SnapshotCadenceMetrics,
  modeStats: RemoteInterpolationModeStats,
): { quality: MultiplayerNetQuality; reason: string | null } {
  let score = 0;
  const reasons: string[] = [];

  if (cadence.sampleCount < 4 && modeStats.sampleCount < 8) {
    return { quality: "GOOD", reason: "warming" };
  }

  if (cadence.averageIntervalMs !== null) {
    if (cadence.averageIntervalMs > 220) {
      score += 2;
      reasons.push(`cadence ${Math.round(cadence.averageIntervalMs)}ms`);
    } else if (cadence.averageIntervalMs > 140) {
      score += 1;
      reasons.push(`cadence ${Math.round(cadence.averageIntervalMs)}ms`);
    }
  }

  if (cadence.averageIntervalMs !== null && cadence.jitterMs !== null) {
    const jitterRatio = cadence.jitterMs / Math.max(1, cadence.averageIntervalMs);
    if (cadence.jitterMs > 75 || jitterRatio > 0.65) {
      score += 2;
      reasons.push(`jitter ${Math.round(cadence.jitterMs)}ms`);
    } else if (cadence.jitterMs > 32 || jitterRatio > 0.35) {
      score += 1;
      reasons.push(`jitter ${Math.round(cadence.jitterMs)}ms`);
    }
  }

  if (modeStats.sampleCount >= 8 && modeStats.degradedRatio !== null) {
    if (modeStats.degradedRatio > 0.45) {
      score += 2;
      reasons.push(`buffer ${Math.round((1 - modeStats.degradedRatio) * 100)}%`);
    } else if (modeStats.degradedRatio > 0.18) {
      score += 1;
      reasons.push(`buffer ${Math.round((1 - modeStats.degradedRatio) * 100)}%`);
    }
  }

  if (modeStats.sampleCount >= 8 && modeStats.snapRatio > 0) {
    score += modeStats.snapRatio > 0.08 ? 2 : 1;
    reasons.push(`snap ${Math.round(modeStats.snapRatio * 100)}%`);
  }

  const quality: MultiplayerNetQuality = score >= 4 ? "POOR" : score >= 2 ? "WARN" : "GOOD";
  return { quality, reason: reasons.length > 0 ? reasons.join(", ") : "stable" };
}

function getAdaptiveRemoteInterpolationTargetDelayMs(
  config: MultiplayerDebugConfig,
  cadence: SnapshotCadenceMetrics,
  modeStats: RemoteInterpolationModeStats,
): number {
  const baseDelayMs = clampNumber(
    config.remoteInterpolationDelayMs,
    config.remoteInterpolationMinDelayMs,
    config.remoteInterpolationMaxDelayMs,
  );
  if (cadence.sampleCount < 4 && modeStats.sampleCount < 8) return baseDelayMs;

  const assessment = getNetQualityAssessment(cadence, modeStats);
  let targetDelayMs = baseDelayMs;

  if (cadence.averageIntervalMs !== null && cadence.jitterMs !== null) {
    const cadenceTargetMs = cadence.averageIntervalMs + cadence.jitterMs * 2 + 20;
    targetDelayMs =
      assessment.quality === "GOOD"
        ? Math.min(targetDelayMs, cadenceTargetMs)
        : Math.max(targetDelayMs, cadenceTargetMs);
  }

  if (modeStats.sampleCount >= 8 && modeStats.degradedRatio !== null) {
    targetDelayMs += Math.max(0, modeStats.degradedRatio - 0.12) * 120;
    targetDelayMs += modeStats.snapRatio * 160;
    if (assessment.quality === "GOOD" && (modeStats.hitRatio ?? 0) > 0.9) {
      targetDelayMs -= 10;
    }
  }

  if (assessment.quality === "POOR") {
    targetDelayMs += 30;
  } else if (assessment.quality === "WARN") {
    targetDelayMs += 10;
  }

  return clampNumber(
    Math.round(targetDelayMs),
    config.remoteInterpolationMinDelayMs,
    config.remoteInterpolationMaxDelayMs,
  );
}

function getAverage(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function getMaxDeviation(values: readonly number[], average: number): number {
  return values.reduce((max, value) => Math.max(max, Math.abs(value - average)), 0);
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getReconnectDelayMs(attempt: number, baseDelayMs: number, maxDelayMs: number): number {
  const safeAttempt = Math.max(1, Math.round(attempt));
  const delayMs = Math.max(0, baseDelayMs) * 2 ** (safeAttempt - 1);
  return Math.round(clampNumber(delayMs, 0, Math.max(0, maxDelayMs)));
}

function getEventNowMs(event: unknown, fallback: number): number {
  if (
    typeof event === "object" &&
    event !== null &&
    "nowMs" in event &&
    typeof (event as { nowMs?: unknown }).nowMs === "number"
  ) {
    return (event as { nowMs: number }).nowMs;
  }
  return fallback;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
