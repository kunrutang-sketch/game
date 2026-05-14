import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MultiplayerRoomClient,
  applyMultiplayerRoomToken,
  createMultiplayerDebugConfig,
  createMultiplayerDebugHudState,
  createMultiplayerLobbyApiUrl,
  createMultiplayerLobbyRoom,
  fetchMultiplayerLobbyRooms,
  type MultiplayerDebugConfig,
} from "../MultiplayerRoomClient";
import type { AuthoritativeServerSnapshot, ServerRewardOffer } from "../../server/AuthoritativeMatch";
import {
  AuthoritativeClientVersion,
  AuthoritativeProtocolVersion,
  ProtocolVersionMismatchCode,
  encodeServerMessage,
  type ClientToServerMessage,
} from "../../server/Protocol";
import { createLocalRoomMatchOptions } from "../../server/LocalRoomDefaults";
import { createLatencySimulationHarness } from "../../server/LatencySimulationHarness";
import { PlayerConfig, SurvivalMapWorldBounds } from "../../config/GameConfig";

const emptyBuffs = {
  attackDamageBonus: 0,
  attackBonusUntilMs: 0,
  speedBonus: 0,
  speedBonusUntilMs: 0,
  damageReduction: 0,
  damageReductionUntilMs: 0,
};

const emptySkillEffects = {
  invulnerableUntilMs: 0,
  ironWallUntilMs: 0,
  damageReduction: 0,
  damageReductionUntilMs: 0,
  speedBonus: 0,
  speedBonusUntilMs: 0,
};

const emptyControl = {
  moveSpeedMultiplier: 1,
  moveSpeedMultiplierUntilMs: 0,
  immobilizedUntilMs: 0,
  attackDisabledUntilMs: 0,
};

const emptyAction = {
  dashX: 0,
  dashY: 0,
  dashUntilMs: 0,
  dashSkillDamageUntilMs: 0,
  isGuarding: false,
  guardStartedAtMs: null,
  parryWindowUntilMs: 0,
  counterUntilMs: 0,
};

const emptyProgression = {
  sectId: "wanderingSword" as const,
  martialInsights: [],
  relics: [],
  runTreasures: [],
  sectDamageBonus: 0,
  sectQiRegenBonus: 0,
  sectMoveSpeedBonus: 0,
  sectMaxPoiseBonus: 0,
  insightDamageBonus: 0,
  insightMaxPoiseBonus: 0,
  insightQiRegenBonus: 0,
  insightMoveSpeedBonus: 0,
  insightDamageReduction: 0,
  insightHeavyPoiseBonus: 0,
  insightSkillCooldownReduction: 0,
  insightItemHealBonus: 0,
  insightGuardCounterDamageBonus: 0,
  relicDamageBonus: 0,
  relicQiRegenBonus: 0,
  relicMoveSpeedBonus: 0,
  relicSkillCooldownReduction: 0,
  relicItemHealBonus: 0,
  relicPoiseDamageBonus: 0,
  relicDamageReduction: 0,
  runTreasureDamageBonus: 0,
  runTreasureSkillDamageBonus: 0,
  runTreasurePoiseDamageBonus: 0,
  runTreasureDamageReduction: 0,
  runTreasureMoveSpeedBonus: 0,
  runTreasureItemHealBonus: 0,
  runTreasureLowHealthDamageBonus: 0,
  runTreasureLowHealthLifeStealRatio: 0,
  runTreasureSkillCooldownReduction: 0,
  runTreasureDashSkillDamageBonus: 0,
  runTreasurePoiseBreakCooldownRefundMs: 0,
  runTreasureFlawlessDamageBonus: 0,
  runTreasureFlawlessWindowMs: 0,
};

const emptyRewardStats = {
  lootClaimed: 0,
  itemsUsed: 0,
  qiAttacksUsed: 0,
  skillsUsed: 0,
  qiSpent: 0,
  healthRestored: 0,
  qiRestored: 0,
  poiseRestored: 0,
  buffsApplied: 0,
};

const emptySkillRewardStats = {
  skillMaxHealthBonus: 0,
  skillMaxQiBonus: 0,
  skillDamageBonus: 0,
  skillMoveSpeedBonus: 0,
  skillWeaponDamageBonus: 0,
  skillWeaponPoiseDamageBonus: 0,
  skillWeaponCooldownReduction: 0,
};

const emptySkillRewardOfferHistory = {
  offersWithoutDefense: 0,
  offersWithoutMobility: 0,
};

const snapshot: AuthoritativeServerSnapshot = {
  matchId: "match-debug",
  seed: 7,
  status: "running",
  readyPlayerIds: ["p1", "p2"],
  tick: 12,
  serverTimeMs: 1600,
  players: [
    {
      id: "p1",
      clientId: "client-a",
      teamId: "blue",
      spawnId: "north",
      playerVariantId: "default",
      weaponKind: "sword",
      x: 10,
      y: 20,
      maxHealth: 100,
      health: 90,
      maxQi: 100,
      qi: 70,
      maxPoise: 80,
      poise: 80,
      status: "alive",
      moveX: 0,
      moveY: 0,
      aimAngle: 0,
      lastProcessedInputSequence: 2,
      lastProcessedAttackSequence: 0,
      lastProcessedLootSequence: 0,
      lastProcessedItemSequence: 0,
      lastProcessedReviveSequence: 0,
      lastProcessedPoiSequence: 0,
      lastProcessedRewardSequence: 0,
      nextLightAttackAtMs: 0,
      nextHeavyAttackAtMs: 0,
      nextQiAttackAtMs: 0,
      nextItemUseAtMs: 0,
      comboCount: 0,
      comboWindowUntilMs: 0,
      skillBar: ["swordDash", "swordBreak", "swordRain", null, null, null],
      skillLevels: {},
      skillCooldowns: [0, 0, 0, 0, 0, 0],
      inventory: [{ id: "healthPotion", count: 2, firstClaimedAtMs: 1400, updatedAtMs: 1500 }],
      buffs: { ...emptyBuffs },
      skillEffects: { ...emptySkillEffects },
      control: { ...emptyControl },
      action: { ...emptyAction },
      progression: { ...emptyProgression },
      skillRewardStats: { ...emptySkillRewardStats },
      skillRewardOfferHistory: { ...emptySkillRewardOfferHistory },
      pendingRewardOffer: null,
      lastDamageTakenAtMs: 1000,
      rewardStats: { ...emptyRewardStats, lootClaimed: 2 },
      downedBy: null,
      downedAtMs: null,
      reviveAvailableAtMs: null,
      spectatingAtMs: null,
      joinedAtMs: 1000,
    },
    {
      id: "p2",
      clientId: "client-b",
      teamId: "red",
      spawnId: "south",
      playerVariantId: "default",
      weaponKind: "sword",
      x: 110,
      y: 120,
      maxHealth: 100,
      health: 0,
      maxQi: 100,
      qi: 0,
      maxPoise: 80,
      poise: 0,
      status: "downed",
      moveX: 0,
      moveY: 0,
      aimAngle: 0,
      lastProcessedInputSequence: 1,
      lastProcessedAttackSequence: 0,
      lastProcessedLootSequence: 0,
      lastProcessedItemSequence: 0,
      lastProcessedReviveSequence: 0,
      lastProcessedPoiSequence: 0,
      lastProcessedRewardSequence: 0,
      nextLightAttackAtMs: 0,
      nextHeavyAttackAtMs: 0,
      nextQiAttackAtMs: 0,
      nextItemUseAtMs: 0,
      comboCount: 0,
      comboWindowUntilMs: 0,
      skillBar: ["swordDash", "swordBreak", "swordRain", null, null, null],
      skillLevels: {},
      skillCooldowns: [0, 0, 0, 0, 0, 0],
      inventory: [],
      buffs: { ...emptyBuffs },
      skillEffects: { ...emptySkillEffects },
      control: { ...emptyControl },
      action: { ...emptyAction },
      progression: { ...emptyProgression },
      skillRewardStats: { ...emptySkillRewardStats },
      skillRewardOfferHistory: { ...emptySkillRewardOfferHistory },
      pendingRewardOffer: null,
      lastDamageTakenAtMs: 1000,
      rewardStats: { ...emptyRewardStats },
      downedBy: "circle",
      downedAtMs: 1400,
      reviveAvailableAtMs: 2600,
      spectatingAtMs: 31400,
      joinedAtMs: 1000,
    },
  ],
  enemies: [],
  lootDrops: [],
  activeSkillEffects: [],
  safeZone: {
    center: { x: 0, y: 0 },
    radius: 540,
    previousRadius: 800,
    targetRadius: 540,
    phaseIndex: 3,
    phaseId: "nightlord",
    phaseLabel: "Nightlord",
    phaseElapsedMs: 600,
    phaseDurationMs: 1000,
    phaseRemainingMs: 400,
    progress: 0.6,
    damagePerSecond: 12,
    isFinalPhase: false,
  },
  poiStates: [
    {
      id: "forge",
      label: "Forge",
      x: 80,
      y: 90,
      status: "claimed",
      ownerTeamId: "blue",
      ownerPlayerId: "p1",
      occupantPlayerIds: ["p1"],
      firstClaimedAtMs: 1200,
      lastUpdatedAtMs: 1200,
    },
  ],
  opportunityStates: [],
  nightlord: { id: "inkBlade", label: "墨刃夜枭", selectedNodeIds: [] },
  calamity: {
    tier: 0,
    label: "无劫",
    enemyHealthMultiplier: 1,
    enemyPoiseMultiplier: 1,
    attackDelayMultiplier: 1,
    extraRouteSpawnBudget: 0,
    affixIds: [],
  },
  mapMutation: null,
  telemetry: {
    playerCount: 2,
    aliveCount: 1,
    downedCount: 1,
    claimedPoiCount: 1,
    contestedPoiCount: 0,
    circleDownCount: 1,
    averageDistanceToSafeZoneEdge: 400,
    averageDistanceToNearestOpponent: null,
    availableOpportunityCount: 0,
  },
  revivePressure: {
    downedCount: 1,
    readyCount: 0,
    nearestDownedPlayerId: "p2",
    nearestReviverPlayerId: null,
    nearestReviveDistance: null,
    reviveRadius: 72,
    reviveDelayMs: 1200,
    downedSpectateAfterMs: 30000,
    reviveHealthRatio: 0.45,
    shortestReviveAvailableInMs: 1000,
    shortestReviveWindowMs: 29800,
    pressureLevel: "waiting",
    pressureLabel: "1 ally down, revive window arming",
  },
  nightlordCoopScaling: {
    playerCount: 2,
    extraPlayers: 1,
    bossHealthMultiplier: 1.32,
    bossPoiseMultiplier: 1.2,
    bossAttackDelayMultiplier: 0.96,
    appliedBossCount: 0,
    label: "Co-op Nightlord x1.32 HP / x1.20 poise",
  },
  rewardSummary: null,
};

type TestSocketListener = (event: { data?: string; nowMs?: number }) => void;

class TestSocket {
  public static instances: TestSocket[] = [];
  public readyState = 0;
  public readonly sent: string[] = [];
  private readonly listeners = new Map<string, TestSocketListener[]>();

  public constructor(public readonly url: string) {
    TestSocket.instances.push(this);
  }

  public addEventListener(type: string, listener: TestSocketListener): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  public send(data: unknown): void {
    this.sent.push(String(data));
  }

  public close(nowMs?: number): void {
    this.readyState = 3;
    this.emit("close", typeof nowMs === "number" ? { nowMs } : {});
  }

  public open(): void {
    this.readyState = 1;
    this.emit("open");
  }

  public receive(data: string): void {
    this.emit("message", { data });
  }

  private emit(type: string, event: { data?: string; nowMs?: number } = {}): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}

let originalWebSocket: typeof WebSocket | undefined;

function createConfig(overrides: Partial<MultiplayerDebugConfig> = {}): MultiplayerDebugConfig {
  return {
    enabled: true,
    playtestMode: false,
    url: "ws://127.0.0.1:8787/rooms/local",
    clientId: "client-a",
    sessionId: "session-a",
    playerId: "p1",
    teamId: "blue",
    playerVariantId: "default",
    predictionSpeed: 205,
    predictionStepMs: 50,
    correctionThreshold: 18,
    correctionHardSnapThreshold: 96,
    correctionSmoothingAlpha: 0.45,
    correctionJitterGraceDistance: 14,
    jitterPreset: "wifi",
    remoteInterpolationDelayMs: 120,
    remoteInterpolationAdaptiveDelay: true,
    remoteInterpolationMinDelayMs: 80,
    remoteInterpolationMaxDelayMs: 240,
    remoteInterpolationAdjustmentStepMs: 6,
    remoteInterpolationMaxBufferSize: 8,
    remoteInterpolationExtrapolationLimitMs: 80,
    remoteInterpolationTeleportThreshold: 220,
    reconnectEnabled: true,
    reconnectBaseDelayMs: 250,
    reconnectMaxDelayMs: 4000,
    ...overrides,
  };
}

function createSnapshotWithLocal(overrides: Partial<AuthoritativeServerSnapshot["players"][number]>) {
  return {
    ...snapshot,
    players: snapshot.players.map((player) => (player.id === "p1" ? { ...player, ...overrides } : player)),
  };
}

function createSnapshotWithRemote(
  snapshotOverrides: Partial<AuthoritativeServerSnapshot>,
  remoteOverrides: Partial<AuthoritativeServerSnapshot["players"][number]>,
) {
  return {
    ...snapshot,
    ...snapshotOverrides,
    players: snapshot.players.map((player) =>
      player.id === "p2" ? { ...player, status: "alive" as const, health: 100, ...remoteOverrides } : player,
    ),
  };
}

function createSkillRewardOffer(overrides: Partial<ServerRewardOffer> = {}): ServerRewardOffer {
  return {
    id: "skill-offer",
    kind: "skill",
    source: "opportunity",
    rewardKind: "attack",
    label: "Skill Cache",
    createdAtMs: 1600,
    options: [
      {
        id: "newSkill:bladeStorm",
        kind: "newSkill",
        skillId: "bladeStorm",
        label: "Blade Storm",
        description: "Test skill reward",
        category: "attack",
        categoryLabel: "攻击",
        recommendation: "test",
      },
    ],
    ...overrides,
  };
}

function createTreasureRewardOffer(overrides: Partial<ServerRewardOffer> = {}): ServerRewardOffer {
  return {
    id: "treasure-offer",
    kind: "treasure",
    source: "opportunity",
    rewardKind: "rare",
    label: "Treasure Cache",
    createdAtMs: 1600,
    options: [
      {
        id: "runTreasure:thunderSwordHeart",
        kind: "runTreasure",
        treasureId: "thunderSwordHeart",
        label: "Thunder Sword Heart",
        description: "Test treasure reward",
        effectLabel: "test",
        rarity: "epic",
        replacementRequired: true,
      },
    ],
    ...overrides,
  };
}

function createSnapshotWithNetworkEntities(
  snapshotOverrides: Partial<AuthoritativeServerSnapshot>,
  entityOverrides: {
    enemy?: Partial<AuthoritativeServerSnapshot["enemies"][number]>;
    effect?: Partial<AuthoritativeServerSnapshot["activeSkillEffects"][number]>;
  },
): AuthoritativeServerSnapshot {
  return {
    ...createSnapshotWithRemote(snapshotOverrides, { status: "alive", health: 100 }),
    enemies: [
      {
        id: "enemy-a",
        kind: "raider",
        poiId: null,
        homeX: 0,
        homeY: 0,
        x: 0,
        y: 80,
        health: 80,
        maxHealth: 80,
        poise: 50,
        maxPoise: 50,
        bossPhase: null,
        status: "chase",
        targetPlayerId: "p1",
        facing: 0,
        lastHitByPlayerId: null,
        nextAttackAtMs: 0,
        control: {
          moveSpeedMultiplier: 1,
          moveSpeedMultiplierUntilMs: 0,
          immobilizedUntilMs: 0,
          attackDisabledUntilMs: 0,
        },
        lastUpdatedAtMs: snapshotOverrides.serverTimeMs ?? snapshot.serverTimeMs,
        ...entityOverrides.enemy,
      },
    ],
    activeSkillEffects: [
      {
        id: "effect-a",
        kind: "attackArea",
        skillId: "inkRain",
        ownerPlayerId: "p1",
        ownerTeamId: "blue",
        x: 100,
        y: 160,
        facing: 0,
        startedAtMs: 1000,
        expiresAtMs: 2000,
        nextTickAtMs: 1100,
        tickIntervalMs: 200,
        tickIndex: 0,
        followOwner: false,
        attackSpec: null,
        damageMultiplier: 0.7,
        healPerTick: 0,
        ...entityOverrides.effect,
      },
    ],
  };
}

function scheduleSocketMessages(
  socket: TestSocket,
  roomHarness: ReturnType<typeof createLatencySimulationHarness>,
  connectionId: string,
  startIndex: number,
  getLatencyMs: (message: ClientToServerMessage) => number,
): number {
  for (let index = startIndex; index < socket.sent.length; index++) {
    const message = JSON.parse(socket.sent[index]) as ClientToServerMessage;
    roomHarness.sendClientMessage(connectionId, message, { latencyMs: getLatencyMs(message) });
  }
  return socket.sent.length;
}

describe("multiplayer room browser client", () => {
  beforeEach(() => {
    originalWebSocket = globalThis.WebSocket;
    TestSocket.instances = [];
    globalThis.WebSocket = TestSocket as unknown as typeof WebSocket;
  });

  afterEach(() => {
    globalThis.WebSocket = originalWebSocket as typeof WebSocket;
  });

  it("keeps multiplayer disabled unless a debug query parameter opts in", () => {
    const config = createMultiplayerDebugConfig("?player=monk", null);

    expect(config.enabled).toBe(false);
    expect(config.url).toBe("ws://127.0.0.1:8787/rooms/local");
    expect(config.playerVariantId).toBe("monk");
  });

  it("parses local room config from query params", () => {
    const config = createMultiplayerDebugConfig(
      "?multiplayer=1&client=browser-a&team=blue&spawn=north_gate&playerVariantId=tangmen&roomUrl=ws://127.0.0.1:9999/test",
      null,
    );

    expect(config).toMatchObject({
      enabled: true,
      playtestMode: false,
      url: "ws://127.0.0.1:9999/test",
      clientId: "browser-a",
      playerId: "browser-a",
      teamId: "blue",
      preferredSpawnId: "north_gate",
      playerVariantId: "tangmen",
    });
  });

  it("builds a dynamic local room URL from room id params", () => {
    const config = createMultiplayerDebugConfig("?room=duel-room&client=browser-a&team=blue", null);

    expect(config).toMatchObject({
      enabled: true,
      url: "ws://127.0.0.1:8787/rooms/duel-room",
      clientId: "browser-a",
      teamId: "blue",
    });
  });

  it("adds a room token to websocket and lobby API URLs", () => {
    const config = createMultiplayerDebugConfig("?room=duel-room&roomToken=secret-token&client=browser-a", null);

    expect(config).toMatchObject({
      enabled: true,
      roomToken: "secret-token",
      url: "ws://127.0.0.1:8787/rooms/duel-room?token=secret-token",
    });
    expect(applyMultiplayerRoomToken("wss://rooms.example.test/rooms/duel-room", "secret-token")).toBe(
      "wss://rooms.example.test/rooms/duel-room?token=secret-token",
    );
    expect(createMultiplayerLobbyApiUrl(config.url)).toBe("http://127.0.0.1:8787/api/rooms?token=secret-token");
  });

  it("builds and calls lobby room list/create API helpers", async () => {
    const room = {
      roomId: "duel-room",
      url: "ws://127.0.0.1:8787/rooms/duel-room",
      clientCount: 0,
      playerCount: 0,
      aliveCount: 0,
      maxPlayers: 8,
      reservedPlayerCount: 0,
      offlinePlayerCount: 0,
      hostPlayerId: null,
      offlinePlayerReleaseInMs: null,
      readyCount: 0,
      canStart: false,
      joinable: true,
      tick: 0,
      seed: 33,
      status: "empty" as const,
      matchStatus: "waiting" as const,
      matchState: {
        matchId: "duel-room",
        seed: 33,
        status: "waiting" as const,
        startedAtMs: 1000,
        serverTimeMs: 1000,
        elapsedMs: 0,
        arenaBounds: SurvivalMapWorldBounds,
        spawnRegions: [],
        poiAnchors: [],
        selectedNodeIds: ["medicineShop"],
        safeZone: {
          center: { x: 0, y: 0 },
          radius: 1200,
          previousRadius: 1200,
          targetRadius: 1200,
          phaseIndex: 0,
          phaseId: "open",
          phaseLabel: "Open",
          phaseElapsedMs: 0,
          phaseDurationMs: 1000,
          phaseRemainingMs: 1000,
          progress: 0,
          damagePerSecond: 0,
          isFinalPhase: false,
        },
        safeZonePhaseCount: 1,
        nightlord: { id: "inkBlade", label: "墨刃夜枭", selectedNodeIds: ["medicineShop"] },
        calamity: { tier: 0, label: "无劫", affixIds: [] },
        mapMutation: null,
        boss: null,
        enemyCount: 0,
        aliveEnemyCount: 0,
        lootDropCount: 0,
        opportunityCount: 0,
      },
      createdAtMs: 1000,
      lastActiveAtMs: 1000,
    };
    const calls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      calls.push({ input, init });
      return new Response(JSON.stringify(init?.method === "POST" ? { room } : { rooms: [room] }), {
        status: init?.method === "POST" ? 201 : 200,
        headers: { "content-type": "application/json" },
      });
    };

    expect(createMultiplayerLobbyApiUrl("ws://127.0.0.1:8787/rooms/duel-room")).toBe("http://127.0.0.1:8787/api/rooms");
    expect(createMultiplayerLobbyApiUrl("wss://rooms.example.test/rooms/duel-room", "secret-token")).toBe(
      "https://rooms.example.test/api/rooms?token=secret-token",
    );
    await expect(fetchMultiplayerLobbyRooms(room.url, fetcher)).resolves.toEqual([room]);
    await expect(createMultiplayerLobbyRoom("duel-room", room.url, fetcher)).resolves.toEqual(room);
    await expect(fetchMultiplayerLobbyRooms(room.url, fetcher, "secret-token")).resolves.toEqual([room]);
    expect(calls[1]).toMatchObject({
      input: "http://127.0.0.1:8787/api/rooms",
      init: {
        method: "POST",
        body: JSON.stringify({ roomId: "duel-room" }),
      },
    });
    expect(calls[2]).toMatchObject({
      input: "http://127.0.0.1:8787/api/rooms?token=secret-token",
    });
  });

  it("enables thin network playtest mode from netplay params", () => {
    const config = createMultiplayerDebugConfig(
      "?netplay=1&client=browser-a&team=blue&predictionSpeed=180&predictionStepMs=40&correctionThreshold=9&correctionHardSnapThreshold=72&correctionSmoothingAlpha=0.6&correctionJitterGraceDistance=11",
      null,
    );

    expect(config).toMatchObject({
      enabled: true,
      playtestMode: true,
      clientId: "browser-a",
      teamId: "blue",
      predictionSpeed: 180,
      predictionStepMs: 40,
      correctionThreshold: 9,
      correctionHardSnapThreshold: 72,
      correctionSmoothingAlpha: 0.6,
      correctionJitterGraceDistance: 11,
    });
  });

  it("reads progression choices for authoritative netplay joins", () => {
    const progressionStorage = {
      getItem: (key: string) =>
        key === "ink-wuxia-relics-v1"
          ? JSON.stringify({ unlocked: ["oldMedicineGourd"], equipped: ["oldMedicineGourd"] })
          : null,
      setItem: () => undefined,
    };
    const config = createMultiplayerDebugConfig(
      "?netplay=1&sect=cloudStep&insights=medicineLore,coolMind&runTreasures=windBellPendant",
      null,
      progressionStorage,
    );

    expect(config.progression).toEqual({
      sectId: "cloudStep",
      martialInsights: ["medicineLore", "coolMind"],
      relics: ["oldMedicineGourd"],
      runTreasures: ["windBellPendant"],
    });
  });

  it("applies jitter presets before explicit movement interpolation overrides", () => {
    const config = createMultiplayerDebugConfig(
      "?netplay=1&client=browser-a&team=blue&jitterPreset=rough&remoteInterpolationDelayMs=140&remoteInterpolationMaxBufferSize=5",
      null,
    );

    expect(config).toMatchObject({
      enabled: true,
      playtestMode: true,
      jitterPreset: "rough",
      correctionThreshold: 26,
      correctionHardSnapThreshold: 150,
      correctionSmoothingAlpha: 0.32,
      correctionJitterGraceDistance: 32,
      remoteInterpolationDelayMs: 140,
      remoteInterpolationAdaptiveDelay: true,
      remoteInterpolationMinDelayMs: 120,
      remoteInterpolationMaxDelayMs: 340,
      remoteInterpolationAdjustmentStepMs: 8,
      remoteInterpolationMaxBufferSize: 5,
      remoteInterpolationExtrapolationLimitMs: 120,
      remoteInterpolationTeleportThreshold: 280,
    });
  });

  it("applies welcome and snapshot messages into HUD state", () => {
    const client = new MultiplayerRoomClient(createConfig());

    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });
    client.applyServerMessage({
      type: "event",
      event: { id: 4, type: "poiClaimed", serverTimeMs: 1500, playerId: "p1", poiId: "forge" },
    });

    expect(client.getHudState()).toMatchObject({
      active: true,
      status: "joined",
      matchId: "match-debug",
      matchStatus: "running",
      playerId: "p1",
      playerCount: 2,
      aliveCount: 1,
      readyCount: 2,
      localReady: true,
      claimedPoiCount: 1,
      safeZonePhase: "Nightlord",
      lastEvent: "poiClaimed p1",
      localInventory: [{ id: "healthPotion", label: "金创药", count: 2 }],
    });
    expect(client.getTextSnapshot().snapshot?.players[0].inventory).toEqual([{ id: "healthPotion", count: 2 }]);
    expect(client.getTextSnapshot().snapshot?.players[0]).toMatchObject({
      nextLightAttackAtMs: 0,
      nextHeavyAttackAtMs: 0,
      nextQiAttackAtMs: 0,
      nextItemUseAtMs: 0,
      skillCooldowns: [0, 0, 0, 0, 0, 0],
    });
  });

  it("summarizes same-team roles, distance, and revive state for teammate HUD", () => {
    const client = new MultiplayerRoomClient(createConfig({ teamId: "blue" }));
    const threePlayerSnapshot: AuthoritativeServerSnapshot = {
      ...snapshot,
      serverTimeMs: 3000,
      readyPlayerIds: ["p1", "p2", "p3"],
      revivePressure: {
        downedCount: 1,
        readyCount: 1,
        nearestDownedPlayerId: "p2",
        nearestReviverPlayerId: "p1",
        nearestReviveDistance: 141,
        reviveRadius: 72,
        reviveDelayMs: 1200,
        downedSpectateAfterMs: 30000,
        reviveHealthRatio: 0.45,
        shortestReviveAvailableInMs: 0,
        shortestReviveWindowMs: 30_000,
        pressureLevel: "urgent",
        pressureLabel: "1 ally down, rotate now",
      },
      nightlordCoopScaling: {
        ...snapshot.nightlordCoopScaling,
        playerCount: 3,
        extraPlayers: 2,
        bossHealthMultiplier: 1.56,
        bossPoiseMultiplier: 1.36,
        bossAttackDelayMultiplier: 0.93,
        label: "Co-op Nightlord x1.56 HP / x1.36 poise",
      },
      players: [
        snapshot.players[0],
        {
          ...snapshot.players[1],
          teamId: "blue",
          playerVariantId: "monk",
          reviveAvailableAtMs: 2600,
          spectatingAtMs: 33_000,
        },
        {
          ...snapshot.players[0],
          id: "p3",
          clientId: "client-c",
          teamId: "blue",
          spawnId: "west",
          playerVariantId: "nun",
          x: 10,
          y: 220,
          maxHealth: 120,
          health: 84,
          joinedAtMs: 1200,
        },
      ],
    };

    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot: threePlayerSnapshot });

    expect(client.getHudState().teammates).toEqual([
      expect.objectContaining({
        id: "p2",
        role: "guard",
        roleLabel: "守护",
        distance: 141,
        status: "downed",
        statusLabel: "可救援",
        reviveAvailable: true,
        reviveWindowRemainingMs: 30000,
        downedByLabel: "安全圈",
      }),
      expect.objectContaining({
        id: "p3",
        role: "support",
        roleLabel: "支援",
        health: 84,
        maxHealth: 120,
        distance: 200,
        statusLabel: "战斗中",
      }),
    ]);
    expect(client.getHudState().revivePressure).toMatchObject({
      downedCount: 1,
      readyCount: 1,
      localCanReviveNow: false,
      localNearestDownedPlayerId: "p2",
      localNearestDownedDistance: 141,
      localReviveHint: "再靠近69m",
    });
    expect(client.getHudState().nightlordCoopScaling).toMatchObject({
      playerCount: 3,
      bossHealthMultiplier: 1.56,
      bossPoiseMultiplier: 1.36,
      bossAttackDelayMultiplier: 0.93,
    });
  });

  it("decodes compact server snapshot wire messages from the websocket", () => {
    const client = new MultiplayerRoomClient(createConfig());
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();

    socket.receive(encodeServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot }));

    expect(client.getHudState()).toMatchObject({
      status: "joined",
      playerId: "p1",
      matchId: "match-debug",
      tick: 12,
    });
  });

  it("derives local ready state from authoritative snapshots", () => {
    const client = new MultiplayerRoomClient(createConfig());

    client.applyServerMessage({
      type: "welcome",
      requestId: "join-1",
      playerId: "p1",
      snapshot: { ...snapshot, status: "waiting", readyPlayerIds: ["p2"] },
    });

    expect(client.getHudState()).toMatchObject({
      matchStatus: "waiting",
      readyCount: 1,
      canStart: false,
      localReady: false,
    });

    client.applyServerMessage({
      type: "snapshot",
      snapshot: { ...snapshot, status: "waiting", readyPlayerIds: ["p1", "p2"] },
    });

    expect(client.getHudState()).toMatchObject({
      matchStatus: "waiting",
      readyCount: 2,
      canStart: true,
      localReady: true,
    });
  });

  it("surfaces protocol compatibility errors in the HUD", () => {
    const client = new MultiplayerRoomClient(createConfig());

    client.applyServerMessage({
      type: "error",
      requestId: "join-1",
      code: ProtocolVersionMismatchCode,
      message: "Protocol version mismatch. Expected 1, received missing.",
    });

    expect(client.getHudState().lastError).toBe(
      "protocol-version-mismatch: Protocol version mismatch. Expected 1, received missing.",
    );
  });

  it("clears stale server errors after authoritative lobby progress", () => {
    const client = new MultiplayerRoomClient(createConfig());

    client.applyServerMessage({
      type: "error",
      requestId: "start-1",
      code: "start-rejected",
      message: "players-not-ready",
    });
    expect(client.getHudState().lastError).toBe("start-rejected: players-not-ready");

    client.applyServerMessage({
      type: "event",
      event: {
        id: 8,
        type: "playerReadyChanged",
        serverTimeMs: 1700,
        playerId: "p1",
        ready: true,
      },
    });
    expect(client.getHudState().lastError).toBeNull();

    client.applyServerMessage({
      type: "error",
      requestId: "start-2",
      code: "start-rejected",
      message: "players-not-ready",
    });
    client.applyServerMessage({
      type: "event",
      event: { id: 9, type: "matchStarted", serverTimeMs: 1800, playerId: "p1" },
    });

    expect(client.getHudState().lastError).toBeNull();
  });

  it("clears stale server errors after a fresh snapshot is accepted", () => {
    const client = new MultiplayerRoomClient(createConfig());

    client.applyServerMessage({
      type: "error",
      requestId: "ready-1",
      code: "ready-rejected",
      message: "match-not-waiting",
    });
    client.applyServerMessage({ type: "snapshot", snapshot });

    expect(client.getHudState().lastError).toBeNull();
  });

  it("queues server events once for scene presentation", () => {
    const client = new MultiplayerRoomClient(createConfig());
    const event = { id: 7, type: "lootClaimed" as const, serverTimeMs: 1800, playerId: "p1", lootDropId: "loot-a" };

    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });
    client.applyServerMessage({ type: "event", event });

    expect(client.getHudState().lastEvent).toBe("lootClaimed p1");
    expect(client.drainServerEvents()).toEqual([event]);
    expect(client.drainServerEvents()).toEqual([]);
  });

  it("sends stable session ids and reconnects after an unexpected socket close", () => {
    const client = new MultiplayerRoomClient(
      createConfig({
        sessionId: "session-browser-a",
        reconnectBaseDelayMs: 100,
        reconnectMaxDelayMs: 1000,
      }),
    );
    client.connect();
    const firstSocket = TestSocket.instances[0];
    firstSocket.open();
    const firstJoin = JSON.parse(firstSocket.sent[0]) as ClientToServerMessage;
    expect(firstJoin).toMatchObject({
      type: "join",
      payload: {
        protocolVersion: AuthoritativeProtocolVersion,
        clientVersion: AuthoritativeClientVersion,
        clientId: "client-a",
        sessionId: "session-browser-a",
        playerId: "p1",
      },
    });

    client.applyServerMessage({
      type: "welcome",
      requestId: "join-1",
      playerId: "p1",
      sessionId: "session-browser-a",
      recovered: false,
      snapshot,
    });
    firstSocket.close(1000);

    expect(client.getHudState()).toMatchObject({
      status: "reconnecting",
      reconnectAttempt: 1,
      lastReconnectDelayMs: 100,
      lastDisconnectReason: "socket-close",
      networkReport: {
        visible: true,
        level: "recovering",
        reason: "reconnecting",
        label: "正在重连",
      },
    });

    client.updateConnection(1099);
    expect(TestSocket.instances).toHaveLength(1);

    client.updateConnection(1100);
    expect(TestSocket.instances).toHaveLength(2);
    const secondSocket = TestSocket.instances[1];
    secondSocket.open();
    const secondJoin = JSON.parse(secondSocket.sent[0]) as ClientToServerMessage;
    expect(secondJoin).toMatchObject({
      type: "join",
      payload: {
        protocolVersion: AuthoritativeProtocolVersion,
        clientVersion: AuthoritativeClientVersion,
        sessionId: "session-browser-a",
      },
    });

    client.applyServerMessage({
      type: "welcome",
      requestId: "join-2",
      playerId: "p1",
      sessionId: "session-browser-a",
      recovered: true,
      snapshot,
    });

    expect(client.getHudState()).toMatchObject({
      status: "joined",
      reconnectAttempt: 0,
      reconnectCount: 1,
      reconnectRecoveredCount: 1,
      lastWelcomeRecovered: true,
      networkReport: {
        visible: true,
        level: "recovered",
        reason: "recovered",
        label: "已恢复同步",
      },
    });
  });

  it("sends the local progression snapshot with the join request", () => {
    const client = new MultiplayerRoomClient(
      createConfig({
        progression: {
          sectId: "cloudStep",
          martialInsights: ["medicineLore"],
          relics: ["oldMedicineGourd"],
          runTreasures: ["windBellPendant"],
        },
      }),
    );
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();

    const join = JSON.parse(socket.sent[0]) as ClientToServerMessage;
    expect(join).toMatchObject({
      type: "join",
      payload: {
        progression: {
          sectId: "cloudStep",
          martialInsights: ["medicineLore"],
          relics: ["oldMedicineGourd"],
          runTreasures: ["windBellPendant"],
        },
      },
    });
  });

  it("does not reconnect after a manual disconnect", () => {
    const client = new MultiplayerRoomClient(createConfig({ reconnectBaseDelayMs: 100 }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();

    client.disconnect();
    client.updateConnection(10_000);

    expect(client.getHudState()).toMatchObject({
      status: "closed",
      reconnectAttempt: 0,
    });
    expect(TestSocket.instances).toHaveLength(1);
  });

  it("sends sequenced input and exposes pending prediction telemetry", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const payload = client.sendInput({ moveX: 2, moveY: -2, guard: true, aimAngle: 0.25, sentAtMs: 1200 });
    const message = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(payload).toMatchObject({
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: -1,
      dash: false,
      guard: true,
      aimAngle: 0.25,
      clientX: 10,
      clientY: 20,
    });
    expect(message).toMatchObject({
      type: "input",
      payload,
    });
    expect(client.getHudState()).toMatchObject({
      pendingInputCount: 1,
      lastSentInputSequence: 1,
    });
  });

  it("sends dash inputs and predicts the local dash distance immediately", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const payload = client.sendInput({ moveX: 0, moveY: 0, dash: true, guard: false, aimAngle: 0, sentAtMs: 1210 });
    const message = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(payload).toMatchObject({
      playerId: "p1",
      sequence: 1,
      moveX: 0,
      moveY: 0,
      dash: true,
      guard: false,
      aimAngle: 0,
    });
    expect(message).toMatchObject({
      type: "input",
      payload,
    });
    expect(client.getPredictedLocalPlayer()).toMatchObject({
      playerId: "p1",
      x: 10 + PlayerConfig.dashSpeed * (PlayerConfig.dashDuration / 1000),
      y: 20,
      lastPredictedInputSequence: 1,
    });
  });

  it("does not send gameplay actions while the authoritative snapshot is still waiting", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({
      type: "welcome",
      requestId: "join-1",
      playerId: "p1",
      snapshot: { ...snapshot, status: "waiting", readyPlayerIds: ["p1"] },
    });
    const sentBefore = socket.sent.length;

    expect(client.sendInput({ moveX: 1, moveY: 0 })).toBeNull();
    expect(client.sendAttack({ attackKind: "light", weaponKind: "sword", facing: 0 })).toBeNull();
    expect(socket.sent).toHaveLength(sentBefore);
  });

  it("sends sequenced server attack requests", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const payload = client.sendAttack({
      attackKind: "heavy",
      weaponKind: "saber",
      facing: 0.75,
      sentAtMs: 1500,
    });
    const message = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(payload).toMatchObject({
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "saber",
      facing: 0.75,
    });
    expect(message).toMatchObject({
      type: "attack",
      payload: {
        playerId: "p1",
        sequence: 1,
        attackKind: "heavy",
        weaponKind: "saber",
        facing: 0.75,
        sentAtMs: 1500,
      },
    });
    expect(client.getHudState()).toMatchObject({
      pendingAttackCount: 1,
      lastSentAttackSequence: 1,
      lastProcessedAttackSequence: 0,
    });

    client.applyServerMessage({
      type: "snapshot",
      snapshot: createSnapshotWithLocal({ lastProcessedAttackSequence: 1 }),
    });

    expect(client.getHudState()).toMatchObject({
      pendingAttackCount: 0,
      lastProcessedAttackSequence: 1,
    });
  });

  it("sends ready and start intents after joining a room", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const ready = client.sendReady(true, 1700);
    const unready = client.sendReady(false, 1725);
    const start = client.sendStart(1750);
    const readyMessage = JSON.parse(socket.sent[socket.sent.length - 3]) as ClientToServerMessage;
    const unreadyMessage = JSON.parse(socket.sent[socket.sent.length - 2]) as ClientToServerMessage;
    const startMessage = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(ready).toEqual({ playerId: "p1", ready: true, sentAtMs: 1700 });
    expect(unready).toEqual({ playerId: "p1", ready: false, sentAtMs: 1725 });
    expect(start).toEqual({ playerId: "p1", sentAtMs: 1750 });
    expect(readyMessage).toMatchObject({ type: "ready", payload: ready });
    expect(unreadyMessage).toMatchObject({ type: "ready", payload: unready });
    expect(startMessage).toMatchObject({ type: "start", payload: start });
  });

  it("reconciles pending attacks from server rejection events", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    TestSocket.instances[0].open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    client.sendAttack({
      attackKind: "qi",
      facing: 0,
      sentAtMs: 1510,
    });
    client.applyServerMessage({
      type: "event",
      event: {
        id: 8,
        type: "attackRejected",
        serverTimeMs: 1610,
        playerId: "p1",
        sequence: 1,
        cooldownUntilMs: 2200,
        reason: "qi-cooldown",
      },
    });

    expect(client.getHudState()).toMatchObject({
      pendingAttackCount: 0,
      lastRejectedAttackSequence: 1,
      lastAttackRejectReason: "qi-cooldown",
      lastAttackRejectCooldownUntilMs: 2200,
    });
  });

  it("sends server skill attack slots without client-side damage authority", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const payload = client.sendAttack({
      attackKind: "skill",
      skillId: "swordDash",
      skillSlot: 0,
      facing: 0,
      sentAtMs: 1520,
    });
    const message = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(payload).toMatchObject({
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "swordDash",
      skillSlot: 0,
      facing: 0,
    });
    expect(message).toMatchObject({
      type: "attack",
      payload: {
        playerId: "p1",
        sequence: 1,
        attackKind: "skill",
        skillId: "swordDash",
        skillSlot: 0,
        facing: 0,
        sentAtMs: 1520,
      },
    });
  });

  it("sends sequenced server loot claim requests", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const payload = client.sendLootClaim({
      lootDropId: "loot-enemy-a-1",
      sentAtMs: 1700,
    });
    const message = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(payload).toMatchObject({
      playerId: "p1",
      sequence: 1,
      lootDropId: "loot-enemy-a-1",
      sentAtMs: 1700,
    });
    expect(message).toMatchObject({
      type: "claimLoot",
      payload: {
        playerId: "p1",
        sequence: 1,
        lootDropId: "loot-enemy-a-1",
        sentAtMs: 1700,
      },
    });
    expect(client.getHudState()).toMatchObject({
      lastSentLootSequence: 1,
      lastProcessedLootSequence: 0,
    });
  });

  it("sends sequenced server item use requests", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const payload = client.sendItemUse({
      itemId: "healthPotion",
      sentAtMs: 1800,
    });
    const message = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(payload).toMatchObject({
      playerId: "p1",
      sequence: 1,
      itemId: "healthPotion",
      sentAtMs: 1800,
    });
    expect(message).toMatchObject({
      type: "useItem",
      payload: {
        playerId: "p1",
        sequence: 1,
        itemId: "healthPotion",
        sentAtMs: 1800,
      },
    });
    expect(client.getHudState()).toMatchObject({
      lastSentItemSequence: 1,
      lastProcessedItemSequence: 0,
    });
  });

  it("sends sequenced server revive requests", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true, teamId: "blue" }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const payload = client.sendRevive({
      targetPlayerId: "p2",
      sentAtMs: 1900,
    });
    const message = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(payload).toMatchObject({
      playerId: "p1",
      sequence: 1,
      targetPlayerId: "p2",
      sentAtMs: 1900,
    });
    expect(message).toMatchObject({
      type: "revive",
      payload: {
        playerId: "p1",
        sequence: 1,
        targetPlayerId: "p2",
        sentAtMs: 1900,
      },
    });
    expect(client.getHudState()).toMatchObject({
      lastSentReviveSequence: 1,
      lastProcessedReviveSequence: 0,
    });
  });

  it("sends sequenced server reward claim requests", () => {
    const client = new MultiplayerRoomClient(createConfig({ playtestMode: true }));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    const payload = client.sendRewardClaim({
      offerId: "offer-a",
      optionId: "skillStat:maxQi",
      replaceSlot: 0,
      sentAtMs: 1950,
    });
    const message = JSON.parse(socket.sent[socket.sent.length - 1]) as ClientToServerMessage;

    expect(payload).toMatchObject({
      playerId: "p1",
      sequence: 1,
      offerId: "offer-a",
      optionId: "skillStat:maxQi",
      replaceSlot: 0,
      sentAtMs: 1950,
    });
    expect(message).toMatchObject({
      type: "claimReward",
      payload: {
        playerId: "p1",
        sequence: 1,
        offerId: "offer-a",
        optionId: "skillStat:maxQi",
        replaceSlot: 0,
        sentAtMs: 1950,
      },
    });
    expect(client.getHudState()).toMatchObject({
      lastSentRewardSequence: 1,
      lastProcessedRewardSequence: 0,
    });
  });

  it("predicts local movement and reconciles against processed server snapshots", () => {
    const client = new MultiplayerRoomClient(
      createConfig({
        playtestMode: true,
        predictionSpeed: 100,
        predictionStepMs: 50,
        correctionThreshold: 2,
        correctionSmoothingAlpha: 1,
      }),
    );
    client.connect();
    TestSocket.instances[0].open();
    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });

    client.sendInput({ moveX: 1, moveY: 0, aimAngle: 0, sentAtMs: 1300 });
    const predicted = client.predictLocalPlayer(1, 0, 50);
    expect(predicted).toMatchObject({
      playerId: "p1",
      x: 15,
      y: 20,
      lastPredictedInputSequence: 1,
    });

    client.applyServerMessage({
      type: "snapshot",
      snapshot: createSnapshotWithLocal({ x: 12, y: 20, lastProcessedInputSequence: 1 }),
    });

    expect(client.getPredictedLocalPlayer()).toMatchObject({
      x: 12,
      y: 20,
      lastProcessedInputSequence: 1,
      lastPredictedInputSequence: 1,
    });
    expect(client.getHudState()).toMatchObject({
      pendingInputCount: 0,
      lastProcessedInputSequence: 1,
      correctionCount: 1,
      lastPredictionErrorDistance: 3,
      lastCorrectionMode: "smooth",
      effectiveCorrectionThreshold: 2,
    });
  });

  it("smooths medium prediction errors and hard snaps extreme corrections", () => {
    const smoothClient = new MultiplayerRoomClient(
      createConfig({
        playtestMode: true,
        predictionSpeed: 100,
        correctionThreshold: 2,
        correctionHardSnapThreshold: 50,
        correctionSmoothingAlpha: 0.5,
        correctionJitterGraceDistance: 0,
      }),
    );
    smoothClient.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });
    smoothClient.predictLocalPlayer(1, 0, 200);
    smoothClient.applyServerMessage({
      type: "snapshot",
      snapshot: createSnapshotWithLocal({ x: 20, y: 20 }),
    });

    expect(smoothClient.getPredictedLocalPlayer()).toMatchObject({
      x: 25,
      y: 20,
    });
    expect(smoothClient.getHudState()).toMatchObject({
      correctionCount: 1,
      lastCorrectionMode: "smooth",
      lastCorrectionDistance: 10,
    });

    const snapClient = new MultiplayerRoomClient(
      createConfig({
        playtestMode: true,
        predictionSpeed: 100,
        correctionThreshold: 2,
        correctionHardSnapThreshold: 50,
        correctionSmoothingAlpha: 0.5,
        correctionJitterGraceDistance: 0,
      }),
    );
    snapClient.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot });
    snapClient.predictLocalPlayer(1, 0, 1000);
    snapClient.applyServerMessage({
      type: "snapshot",
      snapshot: createSnapshotWithLocal({ x: 20, y: 20 }),
    });

    expect(snapClient.getPredictedLocalPlayer()).toMatchObject({
      x: 20,
      y: 20,
    });
    expect(snapClient.getHudState()).toMatchObject({
      correctionCount: 1,
      lastCorrectionMode: "snap",
      lastCorrectionDistance: 90,
      networkReport: {
        visible: true,
        level: "desynced",
        reason: "prediction-correction",
        label: "位置已校正",
      },
    });
  });

  it("clears pending input and attack requests through a delayed out-of-order room harness", () => {
    const roomHarness = createLatencySimulationHarness({
      matchOptions: createLocalRoomMatchOptions({
        matchId: "client-latency-room",
        seed: 5,
        startedAtMs: 1000,
        config: {
          tickRateHz: 20,
          playerSpeed: 200,
          maxClientPositionError: 240,
          enemySpawnCountPerPoi: 0,
        },
      }),
    });
    const client = new MultiplayerRoomClient(
      createConfig({
        playtestMode: true,
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
      }),
    );
    roomHarness.connectClient("socket-a", (message) => client.applyServerMessage(message, roomHarness.nowMs));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    let sentCursor = scheduleSocketMessages(socket, roomHarness, "socket-a", 0, () => 0);
    roomHarness.flushDue();

    expect(client.getHudState()).toMatchObject({
      status: "joined",
      playerId: "p1",
    });
    client.sendReady(true, 1050);
    client.sendStart(1060);
    sentCursor = scheduleSocketMessages(socket, roomHarness, "socket-a", sentCursor, () => 0);
    roomHarness.flushDue();
    expect(client.getSnapshot()).toMatchObject({ status: "running" });

    client.sendInput({ moveX: 1, moveY: 0, aimAngle: 0, sentAtMs: 1100 });
    client.sendInput({ moveX: 0, moveY: 1, aimAngle: 0, sentAtMs: 1110 });
    sentCursor = scheduleSocketMessages(socket, roomHarness, "socket-a", sentCursor, (message) =>
      message.type === "input" && message.payload.sequence === 2 ? 20 : 80,
    );
    expect(client.getHudState().pendingInputCount).toBe(2);

    roomHarness.runFrame(20, 100);
    roomHarness.runFrame(60, 50);
    expect(client.getHudState()).toMatchObject({
      pendingInputCount: 0,
      lastProcessedInputSequence: 2,
    });

    client.sendAttack({ attackKind: "light", weaponKind: "sword", facing: 0, sentAtMs: 1200 });
    client.sendAttack({ attackKind: "heavy", weaponKind: "sword", facing: 0, sentAtMs: 1210 });
    scheduleSocketMessages(socket, roomHarness, "socket-a", sentCursor, (message) =>
      message.type === "attack" && message.payload.sequence === 2 ? 20 : 80,
    );
    expect(client.getHudState().pendingAttackCount).toBe(2);

    roomHarness.runFrame(20, 0);
    roomHarness.runFrame(60, 0);

    expect(client.getHudState()).toMatchObject({
      pendingAttackCount: 0,
      lastProcessedAttackSequence: 2,
      lastRejectedAttackSequence: 1,
      lastAttackRejectReason: "stale-sequence",
    });
  });

  it("uses the latency harness to smooth movement corrections under jitter", () => {
    const roomHarness = createLatencySimulationHarness({
      matchOptions: createLocalRoomMatchOptions({
        matchId: "client-smoothing-room",
        seed: 9,
        startedAtMs: 1000,
        config: {
          tickRateHz: 20,
          playerSpeed: 200,
          maxClientPositionError: 260,
          enemySpawnCountPerPoi: 0,
        },
      }),
      serverToClientLatencyMs: ({ message, order }) => {
        if (message.type !== "snapshot") return 0;
        return [30, 48, 24, 42, 36][order % 5];
      },
    });
    const client = new MultiplayerRoomClient(
      createConfig({
        playtestMode: true,
        clientId: "client-a",
        playerId: "p1",
        teamId: "blue",
        preferredSpawnId: "north_gate",
        predictionSpeed: 230,
        predictionStepMs: 50,
        correctionThreshold: 4,
        correctionHardSnapThreshold: 120,
        correctionSmoothingAlpha: 0.38,
        correctionJitterGraceDistance: 18,
      }),
    );
    roomHarness.connectClient("socket-a", (message) => client.applyServerMessage(message, roomHarness.nowMs));
    client.connect();
    const socket = TestSocket.instances[0];
    socket.open();
    let sentCursor = scheduleSocketMessages(socket, roomHarness, "socket-a", 0, () => 0);
    roomHarness.flushDue();

    expect(client.getHudState()).toMatchObject({
      status: "joined",
      playerId: "p1",
    });
    client.sendReady(true, 1050);
    client.sendStart(1060);
    sentCursor = scheduleSocketMessages(socket, roomHarness, "socket-a", sentCursor, () => 0);
    roomHarness.flushDue();

    const modes = new Set<string>();
    const inputLatency = [95, 18, 66, 34, 108, 44];
    for (let frame = 0; frame < 16; frame++) {
      const moveX = frame < 12 ? 1 : 0;
      client.sendInput({ moveX, moveY: 0, aimAngle: 0, sentAtMs: 1200 + frame * 50 });
      sentCursor = scheduleSocketMessages(socket, roomHarness, "socket-a", sentCursor, (message) => {
        if (message.type !== "input") return 0;
        return inputLatency[message.payload.sequence % inputLatency.length];
      });
      client.predictLocalPlayer(moveX, 0, 50);
      roomHarness.runFrame(50, 50);
      const mode = client.getHudState().lastCorrectionMode;
      if (mode) modes.add(mode);
    }

    for (let frame = 0; frame < 12; frame++) {
      client.predictLocalPlayer(0, 0, 50);
      roomHarness.runFrame(50, 50);
      const mode = client.getHudState().lastCorrectionMode;
      if (mode) modes.add(mode);
    }

    const hud = client.getHudState();
    expect(hud.pendingInputCount).toBe(0);
    expect(hud.correctionCount).toBeGreaterThan(0);
    expect(hud.effectiveCorrectionThreshold).toBeGreaterThanOrEqual(4);
    expect(hud.lastPredictionErrorDistance ?? 0).toBeLessThan(120);
    expect(modes.has("smooth")).toBe(true);
    expect(modes.has("snap")).toBe(false);
  });

  it("interpolates remote player snapshots behind latest server time", () => {
    const client = new MultiplayerRoomClient(
      createConfig({
        remoteInterpolationDelayMs: 100,
        remoteInterpolationExtrapolationLimitMs: 80,
      }),
    );

    client.applyServerMessage(
      {
        type: "welcome",
        requestId: "join-1",
        playerId: "p1",
        snapshot: createSnapshotWithRemote({ serverTimeMs: 1000, tick: 1 }, { x: 100, y: 120 }),
      },
      0,
    );
    client.applyServerMessage(
      {
        type: "snapshot",
        snapshot: createSnapshotWithRemote({ serverTimeMs: 1100, tick: 2 }, { x: 200, y: 120 }),
      },
      100,
    );

    const [remote] = client.getInterpolatedRemotePlayers(150);

    expect(remote).toMatchObject({
      playerId: "p2",
      x: 150,
      y: 120,
      mode: "interpolate",
      renderServerTimeMs: 1050,
      bufferedSampleCount: 2,
    });
    expect(remote.alpha).toBe(0.5);
    expect(client.getHudState()).toMatchObject({
      remoteInterpolationPlayerCount: 1,
      remoteInterpolationAverageBufferSize: 2,
      remoteInterpolationMode: "interpolate",
    });
  });

  it("keeps latest snapshots monotonic while buffering out-of-order remote samples", () => {
    const client = new MultiplayerRoomClient(
      createConfig({
        remoteInterpolationDelayMs: 100,
      }),
    );

    client.applyServerMessage(
      {
        type: "welcome",
        requestId: "join-1",
        playerId: "p1",
        snapshot: createSnapshotWithRemote({ serverTimeMs: 1000, tick: 1 }, { x: 0, y: 120 }),
      },
      0,
    );
    client.applyServerMessage(
      {
        type: "snapshot",
        snapshot: createSnapshotWithRemote({ serverTimeMs: 1200, tick: 3 }, { x: 400, y: 120 }),
      },
      200,
    );
    client.applyServerMessage(
      {
        type: "snapshot",
        snapshot: createSnapshotWithRemote({ serverTimeMs: 1100, tick: 2 }, { x: 300, y: 120 }),
      },
      240,
    );

    const [remote] = client.getInterpolatedRemotePlayers(250);

    expect(client.getSnapshot()).toMatchObject({
      serverTimeMs: 1200,
      tick: 3,
    });
    expect(remote).toMatchObject({
      playerId: "p2",
      x: 350,
      y: 120,
      mode: "interpolate",
      renderServerTimeMs: 1150,
      bufferedSampleCount: 3,
    });
  });

  it("interpolates remote enemies and active skill effects while reporting snapshot cadence", () => {
    const client = new MultiplayerRoomClient(
      createConfig({
        remoteInterpolationDelayMs: 100,
      }),
    );

    client.applyServerMessage(
      {
        type: "welcome",
        requestId: "join-1",
        playerId: "p1",
        snapshot: createSnapshotWithNetworkEntities(
          { serverTimeMs: 1000, tick: 1 },
          {
            enemy: { x: 0, y: 80 },
            effect: { x: 100, y: 160 },
          },
        ),
      },
      0,
    );
    client.applyServerMessage(
      {
        type: "snapshot",
        snapshot: createSnapshotWithNetworkEntities(
          { serverTimeMs: 1100, tick: 2 },
          {
            enemy: { x: 100, y: 80 },
            effect: { x: 200, y: 160 },
          },
        ),
      },
      100,
    );
    client.applyServerMessage(
      {
        type: "snapshot",
        snapshot: createSnapshotWithNetworkEntities(
          { serverTimeMs: 1200, tick: 3 },
          {
            enemy: { x: 200, y: 80 },
            effect: { x: 300, y: 160 },
          },
        ),
      },
      180,
    );

    const [enemy] = client.getInterpolatedRemoteEnemies(230);
    const [effect] = client.getInterpolatedRemoteSkillEffects(230);

    expect(enemy).toMatchObject({
      enemyId: "enemy-a",
      x: 150,
      y: 80,
      mode: "interpolate",
      renderServerTimeMs: 1150,
      bufferedSampleCount: 3,
    });
    expect(effect).toMatchObject({
      effectId: "effect-a",
      x: 250,
      y: 160,
      mode: "interpolate",
      renderServerTimeMs: 1150,
      bufferedSampleCount: 3,
    });
    expect(client.getHudState()).toMatchObject({
      remoteInterpolationPlayerCount: 1,
      remoteInterpolationEnemyCount: 1,
      remoteInterpolationEffectCount: 1,
      remoteInterpolationAverageBufferSize: 3,
      remoteEnemyInterpolationMode: "interpolate",
      remoteEffectInterpolationMode: "interpolate",
      lastSnapshotIntervalMs: 80,
      averageSnapshotIntervalMs: 90,
      snapshotJitterMs: 10,
      snapshotCadenceSampleCount: 2,
    });
  });

  it("retains visible distant combat entities across partial interest snapshots", () => {
    const client = new MultiplayerRoomClient(createConfig());
    const interest = {
      radius: 900,
      nearRadius: 180,
      distantSnapshotEveryTicks: 3,
      partialCombatEntities: true,
      visibleEnemyIds: ["enemy-a"],
      visibleLootDropIds: ["loot-a"],
      visibleActiveSkillEffectIds: ["effect-a"],
    };
    const firstSnapshot: AuthoritativeServerSnapshot = {
      ...createSnapshotWithNetworkEntities(
        { serverTimeMs: 1000, tick: 1 },
        {
          enemy: { x: 520, y: 80 },
          effect: { x: 540, y: 160 },
        },
      ),
      lootDrops: [
        {
          id: "loot-a",
          kind: "healthPotion",
          sourceEnemyId: "enemy-a",
          ownerPlayerId: "p1",
          ownerTeamId: "blue",
          status: "available",
          x: 530,
          y: 90,
          createdAtMs: 1000,
          claimedByPlayerId: null,
          claimedAtMs: null,
        },
      ],
      interest,
    };
    const partialSnapshot: AuthoritativeServerSnapshot = {
      ...firstSnapshot,
      tick: 2,
      serverTimeMs: 1100,
      enemies: [],
      lootDrops: [],
      activeSkillEffects: [],
      interest,
    };
    const leftInterestSnapshot: AuthoritativeServerSnapshot = {
      ...partialSnapshot,
      tick: 3,
      serverTimeMs: 1200,
      interest: {
        ...interest,
        visibleEnemyIds: [],
        visibleLootDropIds: [],
        visibleActiveSkillEffectIds: [],
      },
    };

    client.applyServerMessage({ type: "welcome", requestId: "join-1", playerId: "p1", snapshot: firstSnapshot });
    client.applyServerMessage({ type: "snapshot", snapshot: partialSnapshot });

    expect(client.getSnapshot()?.enemies.map((enemy) => enemy.id)).toEqual(["enemy-a"]);
    expect(client.getSnapshot()?.lootDrops.map((drop) => drop.id)).toEqual(["loot-a"]);
    expect(client.getSnapshot()?.activeSkillEffects.map((effect) => effect.id)).toEqual(["effect-a"]);

    client.applyServerMessage({ type: "snapshot", snapshot: leftInterestSnapshot });

    expect(client.getSnapshot()?.enemies).toEqual([]);
    expect(client.getSnapshot()?.lootDrops).toEqual([]);
    expect(client.getSnapshot()?.activeSkillEffects).toEqual([]);
  });

  it("classifies poor snapshot cadence and raises the adaptive interpolation delay", () => {
    const client = new MultiplayerRoomClient(
      createConfig({
        remoteInterpolationDelayMs: 100,
        remoteInterpolationMinDelayMs: 60,
        remoteInterpolationMaxDelayMs: 260,
        remoteInterpolationAdjustmentStepMs: 20,
      }),
    );
    const arrivals = [0, 80, 500, 590, 1020];

    arrivals.forEach((receivedAtMs, index) => {
      const nextSnapshot = createSnapshotWithRemote(
        { serverTimeMs: 1000 + index * 100, tick: index + 1 },
        { x: 100 + index * 10, y: 120 },
      );
      if (index === 0) {
        client.applyServerMessage(
          { type: "welcome", requestId: "join-1", playerId: "p1", snapshot: nextSnapshot },
          receivedAtMs,
        );
      } else {
        client.applyServerMessage({ type: "snapshot", snapshot: nextSnapshot }, receivedAtMs);
      }
    });

    expect(client.getHudState()).toMatchObject({
      netQuality: "POOR",
      networkReport: {
        visible: true,
        level: "unstable",
        reason: "network-quality",
        label: "同步吃紧",
      },
      remoteInterpolationBaseDelayMs: 100,
      remoteInterpolationDelayMs: 120,
      remoteInterpolationTargetDelayMs: 260,
      averageSnapshotIntervalMs: 255,
      snapshotJitterMs: 175,
      snapshotCadenceSampleCount: 4,
    });
  });

  it("uses interpolation buffer misses to warn and grow adaptive delay", () => {
    const client = new MultiplayerRoomClient(
      createConfig({
        remoteInterpolationDelayMs: 80,
        remoteInterpolationMinDelayMs: 50,
        remoteInterpolationMaxDelayMs: 220,
        remoteInterpolationAdjustmentStepMs: 10,
        remoteInterpolationExtrapolationLimitMs: 10,
      }),
    );

    client.applyServerMessage(
      {
        type: "welcome",
        requestId: "join-1",
        playerId: "p1",
        snapshot: createSnapshotWithRemote({ serverTimeMs: 1000, tick: 1 }, { x: 100, y: 120 }),
      },
      0,
    );
    client.applyServerMessage(
      {
        type: "snapshot",
        snapshot: createSnapshotWithRemote({ serverTimeMs: 1100, tick: 2 }, { x: 200, y: 120 }),
      },
      100,
    );

    for (let nowMs = 350; nowMs <= 770; nowMs += 60) {
      const [remote] = client.getInterpolatedRemotePlayers(nowMs);
      expect(remote.mode).toBe("hold");
    }

    expect(client.getHudState()).toMatchObject({
      netQuality: "WARN",
      remoteInterpolationDelayMs: 90,
      remoteInterpolationTargetDelayMs: 220,
      remoteInterpolationBufferHitRatio: 0,
      remoteInterpolationDegradedRatio: 1,
      remoteInterpolationModeSampleCount: 8,
    });
  });

  it("summarizes shared reward pending and replacement decisions for the team HUD", () => {
    const client = new MultiplayerRoomClient(createConfig());
    const fullSkillBar: AuthoritativeServerSnapshot["players"][number]["skillBar"] = [
      "swordDash",
      "swordBreak",
      "swordRain",
      "inkBurst",
      "shadowStep",
      "rejuvenation",
    ];
    const sharedRewardSnapshot = {
      ...createSnapshotWithRemote(
        { serverTimeMs: 2100, tick: 18, readyPlayerIds: ["p1", "p2"] },
        {
          teamId: "blue",
          status: "alive",
          health: 100,
          pendingRewardOffer: createTreasureRewardOffer({ id: "ally-treasure-offer" }),
        },
      ),
      players: createSnapshotWithRemote(
        { serverTimeMs: 2100, tick: 18, readyPlayerIds: ["p1", "p2"] },
        {
          teamId: "blue",
          status: "alive",
          health: 100,
          pendingRewardOffer: createTreasureRewardOffer({ id: "ally-treasure-offer" }),
        },
      ).players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              skillBar: fullSkillBar,
              pendingRewardOffer: createSkillRewardOffer({ id: "local-skill-offer" }),
            }
          : player,
      ),
    };

    client.applyServerMessage({
      type: "welcome",
      requestId: "join-1",
      playerId: "p1",
      snapshot: sharedRewardSnapshot,
    });

    expect(client.getHudState().teamReward).toMatchObject({
      pendingCount: 2,
      localPending: true,
      teammatePendingCount: 1,
      summaryLabel: "你待选 秘籍 1选项 · 队友1人待选",
      replacementDecisionLabel: "你需要秘籍替换",
      pendingPlayers: [
        expect.objectContaining({
          playerId: "p1",
          offerId: "local-skill-offer",
          replacementRequired: true,
          replacementLabel: "秘籍满格",
        }),
        expect.objectContaining({
          playerId: "p2",
          offerId: "ally-treasure-offer",
          replacementRequired: true,
          replacementLabel: "宝物满格",
        }),
      ],
    });
  });

  it("keeps recent shared reward claims readable after the server claim event", () => {
    const client = new MultiplayerRoomClient(createConfig());
    client.applyServerMessage({
      type: "welcome",
      requestId: "join-1",
      playerId: "p1",
      snapshot: createSnapshotWithLocal({ pendingRewardOffer: null, lastProcessedRewardSequence: 1 }),
    });
    client.applyServerMessage({
      type: "event",
      event: {
        id: 31,
        type: "rewardClaimed",
        serverTimeMs: 2300,
        playerId: "p1",
        sequence: 1,
        offerId: "local-skill-offer",
        optionId: "newSkill:bladeStorm",
        rewardOfferKind: "skill",
        rewardOfferLabel: "Skill Cache",
        rewardOptionKind: "newSkill",
        rewardOptionLabel: "Blade Storm",
        replacementRequired: true,
        replaceSlot: 4,
      },
    });

    expect(client.getHudState().teamReward).toMatchObject({
      pendingCount: 0,
      summaryLabel: null,
      recentClaim: {
        playerId: "p1",
        isLocal: true,
        offerId: "local-skill-offer",
        optionId: "newSkill:bladeStorm",
        offerKind: "skill",
        optionKind: "newSkill",
        optionLabel: "Blade Storm",
        replacementRequired: true,
        replaceSlot: 4,
        summaryLabel: "你领取 秘籍 Blade Storm",
        replacementLabel: "替换 5号格",
      },
    });
  });

  it("formats a disabled HUD state without a snapshot", () => {
    const hud = createMultiplayerDebugHudState(
      createConfig({ enabled: false, url: "ws://local", playerId: "client-a", teamId: "client-a" }),
      {
        status: "disabled",
        assignedPlayerId: null,
        latestSnapshot: null,
        lastEvent: null,
        lastError: null,
        lastPongLatencyMs: null,
        reconnectEnabled: true,
        reconnectAttempt: 0,
        reconnectCount: 0,
        reconnectRecoveredCount: 0,
        lastReconnectDelayMs: null,
        nextReconnectDelayMs: null,
        lastDisconnectReason: null,
        lastWelcomeRecovered: false,
        pendingInputCount: 0,
        pendingAttackCount: 0,
        lastSentInputSequence: 0,
        lastProcessedInputSequence: 0,
        lastSentAttackSequence: 0,
        lastProcessedAttackSequence: 0,
        lastRejectedAttackSequence: null,
        lastAttackRejectReason: null,
        lastAttackRejectCooldownUntilMs: null,
        lastSentLootSequence: 0,
        lastProcessedLootSequence: 0,
        lastSentItemSequence: 0,
        lastProcessedItemSequence: 0,
        lastSentReviveSequence: 0,
        lastProcessedReviveSequence: 0,
        lastSentRewardSequence: 0,
        lastProcessedRewardSequence: 0,
        pendingRewardOffer: null,
        localInventory: [],
        localResources: null,
        correctionCount: 0,
        lastCorrectionDistance: null,
        lastPredictionErrorDistance: null,
        lastCorrectionMode: null,
        effectiveCorrectionThreshold: 18,
        jitterPreset: "wifi",
        netQuality: "GOOD",
        netQualityReason: "stable",
        remoteInterpolationAdaptiveDelay: true,
        remoteInterpolationBaseDelayMs: 120,
        remoteInterpolationDelayMs: 120,
        remoteInterpolationTargetDelayMs: 120,
        remoteInterpolationBufferHitRatio: null,
        remoteInterpolationDegradedRatio: null,
        remoteInterpolationModeSampleCount: 0,
        remoteInterpolationPlayerCount: 0,
        remoteInterpolationEnemyCount: 0,
        remoteInterpolationEffectCount: 0,
        remoteInterpolationAverageBufferSize: 0,
        remoteInterpolationMode: null,
        remoteEnemyInterpolationMode: null,
        remoteEffectInterpolationMode: null,
        lastSnapshotIntervalMs: null,
        averageSnapshotIntervalMs: null,
        snapshotJitterMs: null,
        snapshotCadenceSampleCount: 0,
      },
    );

    expect(hud).toMatchObject({
      active: false,
      status: "disabled",
      playerCount: 0,
      matchId: null,
      matchStatus: null,
      readyCount: 0,
      canStart: false,
      localReady: false,
    });
  });
});
