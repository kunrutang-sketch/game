import { describe, expect, it } from "vitest";
import {
  claimAuthoritativeReward,
  claimAuthoritativeLoot,
  createAuthoritativeNightlordCoopScalingSummary,
  createAuthoritativeMatch,
  createAuthoritativeMatchMapSummary,
  createAuthoritativeRevivePressureSummary,
  createAuthoritativeSnapshot,
  enqueueAuthoritativeInput,
  getAuthoritativeMatchReadySummary,
  interactAuthoritativePoi,
  joinAuthoritativeMatch,
  leaveAuthoritativeMatch,
  resolveAuthoritativeAttack,
  reviveAuthoritativePlayer,
  setAuthoritativePlayerReady,
  startAuthoritativeMatch,
  tickAuthoritativeMatch,
  useAuthoritativeItem,
  type CreateAuthoritativeMatchOptions,
} from "../AuthoritativeMatch";
import {
  createReconcileMessage,
  createSnapshotMessage,
  decodeClientMessage,
  type ClientToServerMessage,
} from "../Protocol";
import { DefaultItemBar, ItemEffects, ItemUseCooldownMs, PlayerConfig, SkillConfigs } from "../../config/GameConfig";
import { isTileCollisionPointWalkable, type TileCollisionGrid } from "../../game/TileCollision";
import { createLocalRoomMatchOptions } from "../LocalRoomDefaults";

const baseOptions: CreateAuthoritativeMatchOptions = {
  matchId: "match-test",
  seed: 2,
  startedAtMs: 1000,
  arenaBounds: { x: -1000, y: -1000, width: 2000, height: 2000 },
  spawnRegions: [
    { id: "spawn_a", label: "A", x: -500, y: 0, width: 100, height: 100, role: "player" },
    { id: "spawn_b", label: "B", x: 500, y: 0, width: 100, height: 100, role: "player" },
    { id: "spawn_c", label: "C", x: 0, y: 500, width: 100, height: 100, role: "player" },
  ],
  poiAnchors: [
    { id: "shrine", label: "Shrine", x: 0, y: 0 },
    { id: "dock", label: "Dock", x: 700, y: 0 },
  ],
  safeZoneConfig: {
    center: { x: 0, y: 0 },
    initialRadius: 600,
    phases: [{ id: "closing", label: "Closing", durationMs: 1000, radius: 160, damagePerSecond: 40 }],
  },
  config: {
    playerSpeed: 200,
    playerHealth: 100,
    poiArrivalRadius: 80,
    maxClientPositionError: 120,
  },
};

const wallNavigationGrid: TileCollisionGrid = {
  originX: -128,
  originY: -128,
  width: 4,
  height: 4,
  tileWidth: 64,
  tileHeight: 64,
  data: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
};

describe("authoritative match server core", () => {
  it("assigns server-owned spawn points to joined players", () => {
    let state = createAuthoritativeMatch(baseOptions);
    const first = joinAuthoritativeMatch(state, { clientId: "client-a", teamId: "blue" });
    state = first.state;
    const second = joinAuthoritativeMatch(state, { clientId: "client-b", teamId: "red" });

    expect(first.player?.spawnId).not.toBe(second.player?.spawnId);
    expect(first.player?.inventory.map((item) => ({ id: item.id, count: item.count }))).toEqual(
      DefaultItemBar.filter((item) => item.count > 0),
    );
    expect(second.state.players).toHaveLength(2);
    expect(second.event.type).toBe("playerJoined");
  });

  it("applies client progression to the authoritative player loadout and snapshot", () => {
    let state = createAuthoritativeMatch(baseOptions);
    const joined = joinAuthoritativeMatch(state, {
      clientId: "client-a",
      playerId: "p1",
      progression: {
        sectId: "cloudStep",
        martialInsights: ["ironSkin"],
        relics: ["oldMedicineGourd", "namelessManual"],
        runTreasures: ["windBellPendant"],
      },
    });
    state = joined.state;
    const player = joined.player!;
    const snapshot = createAuthoritativeSnapshot(state);

    expect(player.weaponKind).toBe("spear");
    expect(player.skillBar.slice(0, 3)).toEqual(["flowerStep", "windPierce", "petalFlurry"]);
    expect(player.maxPoise).toBe(103);
    expect(player.inventory.find((item) => item.id === "healthPotion")?.count).toBe(4);
    expect(player.progression).toMatchObject({
      sectId: "cloudStep",
      martialInsights: ["ironSkin"],
      relics: ["oldMedicineGourd", "namelessManual"],
      runTreasures: ["windBellPendant"],
      sectQiRegenBonus: 0.08,
      relicQiRegenBonus: 0.1,
      runTreasureMoveSpeedBonus: 0.07,
    });
    expect(snapshot.players[0].progression.runTreasures).toEqual(["windBellPendant"]);
  });

  it("rejects new player joins once the match has started", () => {
    let state = createAuthoritativeMatch(baseOptions);
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = setAuthoritativePlayerReady(state, { playerId: "p1", ready: true }).state;
    state = startAuthoritativeMatch(state, { playerId: "p1" }).state;

    const rejected = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" });

    expect(rejected.player).toBeNull();
    expect(rejected.state.players.map((player) => player.id)).toEqual(["p1"]);
    expect(rejected.event).toMatchObject({
      type: "joinRejected",
      playerId: "p2",
      reason: "match-already-started",
    });
  });

  it("advances movement from queued input and exposes snapshots", () => {
    let state = createAuthoritativeMatch(baseOptions);
    const joined = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" });
    state = enqueueAuthoritativeInput(joined.state, {
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: 0,
      clientX: joined.player?.x,
      clientY: joined.player?.y,
    });

    state = tickAuthoritativeMatch(state, 100);
    const player = state.players.find((entry) => entry.id === "p1");
    const snapshot = createAuthoritativeSnapshot(state);

    expect(player?.x).toBeGreaterThan(joined.player?.x ?? 0);
    expect(player?.lastProcessedInputSequence).toBe(1);
    expect(snapshot.safeZone.phaseId).toBe("closing");
    expect(createSnapshotMessage(snapshot)).toMatchObject({ type: "snapshot" });
  });

  it("keeps authoritative player movement out of map collision tiles", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      navigationGrid: wallNavigationGrid,
      spawnRegions: [{ id: "spawn_a", label: "A", x: -96, y: 0, width: 64, height: 64, role: "player" }],
      enemySpawns: [],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0, playerSpeed: 205 },
    });
    const joined = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" });
    state = enqueueAuthoritativeInput(joined.state, {
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: 0,
      clientX: joined.player?.x,
      clientY: joined.player?.y,
    });

    for (let i = 0; i < 12; i++) {
      state = tickAuthoritativeMatch(state, 100);
    }

    const player = state.players.find((entry) => entry.id === "p1");
    expect(player?.x).toBeLessThan(-20);
    expect(isTileCollisionPointWalkable(wallNavigationGrid, player?.x ?? 0, player?.y ?? 0)).toBe(true);
  });

  it("loads the local survival map collision grid and blocks the waterfall ridge online", () => {
    const options = createLocalRoomMatchOptions({
      enemySpawns: [],
      config: { enemySpawnCountPerPoi: 0, maxClientPositionError: 10_000, playerSpeed: 260 },
    });
    expect(options.navigationGrid).toBeTruthy();
    expect(isTileCollisionPointWalkable(options.navigationGrid, 0, -1760)).toBe(true);
    expect(isTileCollisionPointWalkable(options.navigationGrid, 700, -2100)).toBe(false);
    expect(isTileCollisionPointWalkable(options.navigationGrid, 0, -2200)).toBe(false);
  });

  it("applies progression movement and qi regeneration bonuses on server ticks", () => {
    let base = createAuthoritativeMatch(baseOptions);
    base = joinAuthoritativeMatch(base, { clientId: "client-a", playerId: "p1" }).state;
    const baseStartX = base.players[0].x;
    base = {
      ...base,
      players: base.players.map((player) => (player.id === "p1" ? { ...player, qi: 0 } : player)),
    };
    base = enqueueAuthoritativeInput(base, {
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: 0,
      clientX: base.players[0].x,
      clientY: base.players[0].y,
    });
    base = tickAuthoritativeMatch(base, 1000);

    let progressed = createAuthoritativeMatch(baseOptions);
    progressed = joinAuthoritativeMatch(progressed, {
      clientId: "client-a",
      playerId: "p1",
      progression: {
        sectId: "cloudStep",
        martialInsights: ["qiBreath", "swiftStep"],
        relics: ["namelessManual", "windBoots"],
        runTreasures: ["windBellPendant"],
      },
    }).state;
    const progressedStartX = progressed.players[0].x;
    progressed = {
      ...progressed,
      players: progressed.players.map((player) => (player.id === "p1" ? { ...player, qi: 0 } : player)),
    };
    progressed = enqueueAuthoritativeInput(progressed, {
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: 0,
      clientX: progressed.players[0].x,
      clientY: progressed.players[0].y,
    });
    progressed = tickAuthoritativeMatch(progressed, 1000);

    expect(progressed.players[0].x - progressedStartX).toBeGreaterThan(base.players[0].x - baseStartX);
    expect(progressed.players[0].qi).toBeGreaterThan(base.players[0].qi);
  });

  it("spawns server-owned enemies into authoritative snapshots", () => {
    const state = createAuthoritativeMatch(baseOptions);
    const snapshot = createAuthoritativeSnapshot(state);

    expect(snapshot.enemies).toHaveLength(baseOptions.poiAnchors.length);
    expect(snapshot.enemies[0]).toMatchObject({
      status: "idle",
      health: expect.any(Number),
      targetPlayerId: null,
    });
    expect(snapshot.lootDrops).toEqual([]);
  });

  it("applies nightlord, calamity, map mutation, and opportunity state on the authoritative server", () => {
    const state = createAuthoritativeMatch({
      ...baseOptions,
      selectedNodeIds: ["medicineShop", "oreCave"],
      nightlordId: "bloodMoonGeneral",
      calamityTier: 5,
      poiAnchors: [
        { id: "medicineShop", label: "药铺", x: 0, y: 0 },
        { id: "oreCave", label: "矿洞", x: 260, y: 0 },
      ],
      enemySpawns: [{ id: "boss-a", kind: "boss", poiId: "oreCave", x: 260, y: 0 }],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0 },
    });
    const snapshot = createAuthoritativeSnapshot(state);

    expect(snapshot.nightlord).toMatchObject({ id: "bloodMoonGeneral", selectedNodeIds: ["medicineShop", "oreCave"] });
    expect(snapshot.calamity.tier).toBe(5);
    expect(snapshot.enemies[0]).toMatchObject({ kind: "boss", bossPhase: 1 });
    expect(snapshot.enemies[0].maxHealth).toBeGreaterThan(300);
    expect(snapshot.opportunityStates.some((opportunity) => opportunity.kind === "poiService")).toBe(true);
  });

  it("summarizes server-owned match map state for lobby and room browsing", () => {
    const waitingState = createAuthoritativeMatch({
      ...baseOptions,
      selectedNodeIds: ["medicineShop", "oreCave"],
      nightlordId: "bloodMoonGeneral",
      calamityTier: 3,
      poiAnchors: [
        { id: "medicineShop", label: "Medicine Shop", x: -120, y: 0 },
        { id: "oreCave", label: "Ore Cave", x: 320, y: 0 },
      ],
    });
    const waitingSummary = createAuthoritativeMatchMapSummary(waitingState);

    expect(waitingSummary).toMatchObject({
      matchId: "match-test",
      seed: 2,
      status: "waiting",
      selectedNodeIds: ["medicineShop", "oreCave"],
      nightlord: { id: "bloodMoonGeneral" },
      calamity: { tier: 3 },
      safeZonePhaseCount: 1,
    });
    expect(waitingSummary.poiAnchors.map((poi) => poi.id)).toEqual(["medicineShop", "oreCave"]);
    expect(waitingSummary.opportunityCount).toBeGreaterThan(0);

    const joinedState = joinAuthoritativeMatch(waitingState, { clientId: "client-a", playerId: "p1" }).state;
    expect(createAuthoritativeMatchMapSummary(joinedState).status).toBe("waiting");

    const readyState = setAuthoritativePlayerReady(joinedState, { playerId: "p1", ready: true }).state;
    expect(getAuthoritativeMatchReadySummary(readyState)).toMatchObject({ readyCount: 1, canStart: true });

    const duplicateReady = setAuthoritativePlayerReady(readyState, { playerId: "p1", ready: true });
    expect(duplicateReady.event).toBeNull();
    expect(duplicateReady.state).toBe(readyState);

    const unreadyState = setAuthoritativePlayerReady(readyState, { playerId: "p1", ready: false }).state;
    const duplicateUnready = setAuthoritativePlayerReady(unreadyState, { playerId: "p1", ready: false });
    expect(duplicateUnready.event).toBeNull();
    expect(duplicateUnready.state).toBe(unreadyState);

    const runningState = startAuthoritativeMatch(readyState, { playerId: "p1" }).state;
    expect(createAuthoritativeMatchMapSummary(runningState).status).toBe("running");

    const endedState = {
      ...runningState,
      players: runningState.players.map((player) => ({ ...player, status: "spectating" as const })),
    };
    expect(createAuthoritativeMatchMapSummary(endedState).status).toBe("ended");
  });

  it("exposes server-validated reward summaries only after authoritative match end", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      selectedNodeIds: ["oreCave"],
      enemySpawns: [{ id: "boss-a", kind: "boss", poiId: "dock", x: 70, y: 0 }],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = setAuthoritativePlayerReady(state, { playerId: "p1", ready: true }).state;
    state = startAuthoritativeMatch(state, { playerId: "p1" }).state;

    expect(createAuthoritativeSnapshot(state).rewardSummary).toBeNull();

    state = {
      ...state,
      serverTimeMs: state.serverTimeMs + 1500,
      players: state.players.map((player) => ({
        ...player,
        rewardStats: { ...player.rewardStats, lootClaimed: 2, skillsUsed: 1 },
      })),
      enemies: state.enemies.map((enemy) =>
        enemy.id === "boss-a" ? { ...enemy, health: 0, status: "dead" as const, lastHitByPlayerId: "p1" } : enemy,
      ),
    };

    const snapshot = createAuthoritativeSnapshot(state);
    expect(snapshot.status).toBe("ended");
    expect(snapshot.rewardSummary).toMatchObject({
      matchId: "match-test",
      seed: 2,
      status: "ended",
      cleared: true,
      reason: "nightlord-defeated",
      elapsedMs: 1500,
      rewardSeed: 120,
      routeDepth: 1,
      calamityTier: 0,
      selectedNodeIds: ["oreCave"],
      playerResults: [
        expect.objectContaining({
          playerId: "p1",
          survivedMs: 1500,
          rewardStats: expect.objectContaining({ lootClaimed: 2, skillsUsed: 1 }),
        }),
      ],
    });
    expect(createAuthoritativeMatchMapSummary(state).rewardSummary?.cleared).toBe(true);
  });

  it("validates explicit POI opportunity interactions and grants rewards server-side", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      selectedNodeIds: ["medicineShop"],
      poiAnchors: [{ id: "medicineShop", label: "药铺", x: 0, y: 0 }],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0, poiArrivalRadius: 90 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0 } : player)),
    };

    const opportunityId = state.opportunityStates.find((opportunity) => opportunity.kind === "poiService")?.id;
    expect(opportunityId).toBeTruthy();
    state = interactAuthoritativePoi(state, {
      playerId: "p1",
      poiId: opportunityId ?? "",
      sequence: 1,
    });

    expect(state.players[0].lastProcessedPoiSequence).toBe(1);
    expect(state.players[0].inventory.find((item) => item.id === "healthPotion")?.count).toBe(4);
    expect(state.opportunityStates.find((opportunity) => opportunity.id === opportunityId)).toMatchObject({
      status: "claimed",
      claimedByPlayerId: "p1",
    });
    expect(
      state.events.some((event) => event.type === "opportunityClaimed" && event.opportunityId === opportunityId),
    ).toBe(true);
  });

  it("keeps qi-restoration opportunities immediate like single-player instead of opening a reward choice", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      selectedNodeIds: ["oldTemple"],
      poiAnchors: [{ id: "oldTemple", label: "Old Temple", x: 0, y: 0 }],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0, poiArrivalRadius: 90 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => ({ ...player, x: 0, y: 0, qi: 20 })),
    };

    const opportunityId = state.opportunityStates.find((opportunity) => opportunity.kind === "poiService")?.id;
    state = interactAuthoritativePoi(state, { playerId: "p1", poiId: opportunityId ?? "", sequence: 1 });
    const expectedQiRestored = PlayerConfig.maxQi * 0.36;

    expect(state.players[0]).toMatchObject({
      qi: 20 + expectedQiRestored,
      pendingRewardOffer: null,
      rewardStats: expect.objectContaining({ qiRestored: expectedQiRestored }),
    });
    expect(state.events.some((event) => event.type === "rewardOffered")).toBe(false);
  });

  it("offers and claims server-authoritative run treasures instead of falling back to items", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      selectedNodeIds: ["nightMarket"],
      poiAnchors: [{ id: "nightMarket", label: "Night Market", x: 0, y: 0 }],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0, poiArrivalRadius: 90 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0 } : player)),
    };

    const opportunityId = state.opportunityStates.find((opportunity) => opportunity.kind === "poiService")?.id;
    state = interactAuthoritativePoi(state, {
      playerId: "p1",
      poiId: opportunityId ?? "",
      sequence: 1,
    });

    const offer = state.players[0].pendingRewardOffer;
    expect(offer).toMatchObject({
      kind: "treasure",
      opportunityId,
      options: [expect.objectContaining({ kind: "runTreasure", treasureId: "ghostMarketCoin" })],
    });
    expect(state.players[0].progression.runTreasures).toEqual([]);
    expect(state.players[0].inventory.some((item) => item.id === "attackScroll")).toBe(false);
    expect(state.events.some((event) => event.type === "rewardOffered" && event.offerId === offer?.id)).toBe(true);

    state = claimAuthoritativeReward(state, {
      playerId: "p1",
      offerId: offer?.id ?? "",
      optionId: offer?.options[0]?.id ?? "",
      sequence: 1,
    });

    expect(state.players[0].pendingRewardOffer).toBeNull();
    expect(state.players[0].lastProcessedRewardSequence).toBe(1);
    expect(state.players[0].progression.runTreasures).toEqual(["ghostMarketCoin"]);
    expect(state.players[0].progression.runTreasureMoveSpeedBonus).toBeGreaterThan(0);
    expect(state.events.find((event) => event.type === "rewardClaimed" && event.offerId === offer?.id)).toMatchObject({
      rewardOfferKind: "treasure",
      rewardOptionKind: "runTreasure",
      rewardOptionLabel: offer?.options[0]?.label,
      replacementRequired: false,
    });
  });

  it("claims server skill stat rewards with the same resource math as single-player", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      selectedNodeIds: ["hundredTrades"],
      poiAnchors: [{ id: "hundredTrades", label: "Hundred Trades", x: 0, y: 0 }],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0, poiArrivalRadius: 90 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1" ? { ...player, x: 0, y: 0, qi: player.maxQi - 5 } : player,
      ),
    };

    const opportunityId = state.opportunityStates.find((opportunity) => opportunity.kind === "poiService")?.id;
    state = interactAuthoritativePoi(state, { playerId: "p1", poiId: opportunityId ?? "", sequence: 1 });
    const offer = state.players[0].pendingRewardOffer;

    expect(offer?.options[0]).toMatchObject({ kind: "skillStat", statId: "maxQi" });
    state = claimAuthoritativeReward(state, {
      playerId: "p1",
      offerId: offer?.id ?? "",
      optionId: offer?.options[0]?.id ?? "",
      sequence: 1,
    });
    const expectedMaxQi = PlayerConfig.maxQi + 12;
    const expectedQi = PlayerConfig.maxQi - 5 + 12;

    expect(state.players[0]).toMatchObject({
      maxQi: expectedMaxQi,
      qi: expectedQi,
      skillRewardStats: expect.objectContaining({ skillMaxQiBonus: 12 }),
      pendingRewardOffer: null,
    });
  });

  it("honors explicit reward replacement slots like single-player choice panels", () => {
    let state = createAuthoritativeMatch(baseOptions);
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    const fullSkillBar = ["swordDash", "swordBreak", "swordRain", "inkBurst", "shadowStep", "rejuvenation"] as const;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              skillBar: [...fullSkillBar],
              skillCooldowns: fullSkillBar.map(() => 0),
              pendingRewardOffer: {
                id: "skill-replace-offer",
                kind: "skill",
                source: "opportunity",
                rewardKind: "attack",
                label: "Skill Replace",
                createdAtMs: state.serverTimeMs,
                options: [
                  {
                    id: "newSkill:bladeStorm",
                    kind: "newSkill",
                    skillId: "bladeStorm",
                    label: SkillConfigs.bladeStorm.label,
                    description: SkillConfigs.bladeStorm.desc,
                    category: "attack",
                    categoryLabel: "攻击",
                    recommendation: "test",
                  },
                ],
              },
            }
          : player,
      ),
    };

    state = claimAuthoritativeReward(state, {
      playerId: "p1",
      offerId: "skill-replace-offer",
      optionId: "newSkill:bladeStorm",
      replaceSlot: 4,
      sequence: 1,
    });

    expect(state.players[0].skillBar[3]).toBe("inkBurst");
    expect(state.players[0].skillBar[4]).toBe("bladeStorm");
    expect(state.players[0].pendingRewardOffer).toBeNull();
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "rewardClaimed",
      rewardOfferKind: "skill",
      rewardOptionKind: "newSkill",
      rewardOptionLabel: SkillConfigs.bladeStorm.label,
      replacementRequired: true,
      replaceSlot: 4,
    });

    const fullTreasures = [
      "windBellPendant",
      "cloudTreadBoots",
      "ironBuddhaBeads",
      "blackIronMirror",
      "bloodJadePendant",
      "springJade",
    ] as const;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              progression: { ...player.progression, runTreasures: [...fullTreasures] },
              pendingRewardOffer: {
                id: "treasure-replace-offer",
                kind: "treasure",
                source: "opportunity",
                rewardKind: "rare",
                label: "Treasure Replace",
                createdAtMs: state.serverTimeMs,
                options: [
                  {
                    id: "runTreasure:thunderSwordHeart",
                    kind: "runTreasure",
                    treasureId: "thunderSwordHeart",
                    label: "鸣雷剑胆",
                    description: "test",
                    effectLabel: "test",
                    rarity: "epic",
                    replacementRequired: true,
                  },
                ],
              },
            }
          : player,
      ),
    };

    state = claimAuthoritativeReward(state, {
      playerId: "p1",
      offerId: "treasure-replace-offer",
      optionId: "runTreasure:thunderSwordHeart",
      replaceSlot: 2,
      sequence: 2,
    });

    expect(state.players[0].progression.runTreasures[1]).toBe("cloudTreadBoots");
    expect(state.players[0].progression.runTreasures[2]).toBe("thunderSwordHeart");
    expect(state.players[0].pendingRewardOffer).toBeNull();
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "rewardClaimed",
      rewardOfferKind: "treasure",
      rewardOptionKind: "runTreasure",
      rewardOptionLabel: "鸣雷剑胆",
      replacementRequired: true,
      replaceSlot: 2,
    });

    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              progression: { ...player.progression, runTreasures: [...fullTreasures] },
              pendingRewardOffer: {
                id: "treasure-conversion-offer",
                kind: "treasure",
                source: "opportunity",
                rewardKind: "rare",
                label: "Treasure Conversion",
                createdAtMs: state.serverTimeMs,
                options: [
                  {
                    id: "runTreasure:thunderSwordHeart",
                    kind: "runTreasure",
                    treasureId: "thunderSwordHeart",
                    label: "鸣雷剑胆",
                    description: "test",
                    effectLabel: "test",
                    rarity: "epic",
                    replacementRequired: true,
                  },
                ],
              },
            }
          : player,
      ),
    };

    const damageBonusBeforeConversion = state.players[0].skillRewardStats.skillDamageBonus;
    state = claimAuthoritativeReward(state, {
      playerId: "p1",
      offerId: "treasure-conversion-offer",
      optionId: "runTreasure:thunderSwordHeart",
      sequence: 3,
    });

    expect(state.players[0].progression.runTreasures).toEqual([...fullTreasures]);
    expect(state.players[0].skillRewardStats.skillDamageBonus).toBeCloseTo(damageBonusBeforeConversion + 0.05);
    expect(state.players[0].pendingRewardOffer).toBeNull();
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "rewardClaimed",
      rewardOfferKind: "treasure",
      rewardOptionKind: "runTreasure",
      rewardOptionLabel: "鸣雷剑胆",
      replacementRequired: true,
      replaceSlot: undefined,
    });
  });

  it("rejects invalid or stale reward claims", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      selectedNodeIds: ["nightMarket"],
      poiAnchors: [{ id: "nightMarket", label: "Night Market", x: 0, y: 0 }],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0, poiArrivalRadius: 90 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;

    state = claimAuthoritativeReward(state, {
      playerId: "p1",
      offerId: "missing",
      optionId: "missing",
      sequence: 1,
    });

    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "rewardRejected",
      playerId: "p1",
      reason: "no-pending-reward",
    });
  });

  it("rejects impossible client movement claims before they enter the tick", () => {
    let state = createAuthoritativeMatch(baseOptions);
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;

    state = enqueueAuthoritativeInput(state, {
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: 0,
      clientX: 900,
      clientY: 900,
    });

    expect(state.pendingInputs).toHaveLength(0);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "inputRejected",
      reason: "impossible-position",
      playerId: "p1",
    });
    expect(
      createReconcileMessage({
        playerId: "p1",
        lastProcessedInputSequence: 0,
        x: state.players[0].x,
        y: state.players[0].y,
        reason: "inputRejected",
      }),
    ).toMatchObject({ type: "reconcile", reason: "inputRejected" });
  });

  it("removes players and queued inputs when a client leaves", () => {
    let state = createAuthoritativeMatch(baseOptions);
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = enqueueAuthoritativeInput(state, {
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: 0,
    });

    state = leaveAuthoritativeMatch(state, { clientId: "client-a" });

    expect(state.players).toHaveLength(0);
    expect(state.pendingInputs).toHaveLength(0);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "playerLeft",
      playerId: "p1",
      reason: "disconnect",
    });
  });

  it("applies circle damage and records server-owned down events", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      config: { ...baseOptions.config, circleDamageScale: 10 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", preferredSpawnId: "spawn_b" }).state;

    for (let i = 0; i < 5; i++) {
      state = tickAuthoritativeMatch(state, 200);
    }

    expect(state.players[0].status).toBe("downed");
    expect(state.players[0].downedBy).toBe("circle");
    expect(state.telemetry.circleDownCount).toBe(1);
    expect(state.events.some((event) => event.type === "playerDowned" && event.reason === "circle")).toBe(true);
  });

  it("resolves player attacks, enemy deaths, and loot drops on the server", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 70, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 1,
        playerAttackDamageScale: 3,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : player)),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "sword",
      facing: 0,
    });

    expect(state.players[0].lastProcessedAttackSequence).toBe(1);
    expect(state.enemies[0]).toMatchObject({
      status: "dead",
      health: 0,
      lastHitByPlayerId: "p1",
    });
    expect(state.lootDrops).toHaveLength(1);
    expect(state.events.some((event) => event.type === "enemyHit" && event.enemyId === "enemy-a")).toBe(true);
    expect(state.events.some((event) => event.type === "enemyKilled" && event.enemyId === "enemy-a")).toBe(true);
    expect(
      state.events.some((event) => event.type === "lootDropped" && event.lootDropId === state.lootDrops[0].id),
    ).toBe(true);
  });

  it("keeps weapon attacks locked to the joined sect weapon", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 124, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 0,
        playerAttackDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, {
      clientId: "client-a",
      playerId: "p1",
      progression: { sectId: "cloudStep" },
    }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : player)),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "saber",
      facing: 0,
    });

    expect(state.players[0].weaponKind).toBe("spear");
    expect(state.enemies[0].health).toBeLessThan(46);
    expect(state.events.some((event) => event.type === "enemyHit" && event.enemyId === "enemy-a")).toBe(true);
  });

  it("resolves qi attacks and rejects qi cooldown or resource cheats on the server", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 90, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 0,
        playerAttackDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : player)),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "qi",
      facing: 0,
    });

    expect(state.players[0]).toMatchObject({
      qi: PlayerConfig.qi - PlayerConfig.qiCost,
      nextQiAttackAtMs: baseOptions.startedAtMs! + PlayerConfig.qiCooldownMs,
      lastProcessedAttackSequence: 1,
      rewardStats: {
        qiAttacksUsed: 1,
        qiSpent: PlayerConfig.qiCost,
      },
    });
    expect(state.enemies[0].health).toBe(16);
    expect(state.events.some((event) => event.type === "qiUsed" && event.qiSpent === PlayerConfig.qiCost)).toBe(true);

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 2,
      attackKind: "qi",
      facing: 0,
    });

    expect(state.players[0].lastProcessedAttackSequence).toBe(1);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "attackRejected",
      playerId: "p1",
      sequence: 2,
      cooldownUntilMs: baseOptions.startedAtMs! + PlayerConfig.qiCooldownMs,
      reason: "qi-cooldown",
    });

    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1" ? { ...player, qi: 10, nextQiAttackAtMs: 0 } : player,
      ),
    };
    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 3,
      attackKind: "qi",
      facing: 0,
    });

    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "attackRejected",
      playerId: "p1",
      sequence: 3,
      reason: "not-enough-qi",
    });
  });

  it("resolves equipped skill attacks and rejects client-side skill cooldown bypasses", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 150, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 0,
        playerAttackDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : player)),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "swordDash",
      skillSlot: 0,
      facing: 0,
    });

    expect(state.players[0]).toMatchObject({
      qi: PlayerConfig.qi - SkillConfigs.swordDash.qiCost,
      lastProcessedAttackSequence: 1,
      rewardStats: {
        skillsUsed: 1,
        qiSpent: SkillConfigs.swordDash.qiCost,
      },
    });
    expect(state.players[0].skillCooldowns[0]).toBe(baseOptions.startedAtMs! + SkillConfigs.swordDash.cooldownMs);
    expect(state.enemies[0].health).toBeCloseTo(21.6);
    expect(state.events.some((event) => event.type === "skillUsed" && event.skillId === "swordDash")).toBe(true);

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 2,
      attackKind: "skill",
      skillId: "swordDash",
      skillSlot: 0,
      facing: 0,
    });

    expect(state.players[0].lastProcessedAttackSequence).toBe(1);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "attackRejected",
      playerId: "p1",
      sequence: 2,
      skillId: "swordDash",
      skillSlot: 0,
      cooldownUntilMs: baseOptions.startedAtMs! + SkillConfigs.swordDash.cooldownMs,
      reason: "skill-cooldown",
    });

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 3,
      attackKind: "skill",
      skillId: "swordBreak",
      skillSlot: 0,
      facing: 0,
    });

    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "attackRejected",
      playerId: "p1",
      sequence: 3,
      skillId: "swordBreak",
      skillSlot: 0,
      reason: "skill-slot-mismatch",
    });
  });

  it("applies progression cooldown reductions to server-authoritative skills", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0 },
    });
    state = joinAuthoritativeMatch(state, {
      clientId: "client-a",
      playerId: "p1",
      progression: {
        sectId: "wanderingSword",
        martialInsights: ["coolMind"],
        relics: [],
        runTreasures: ["qiGatheringPendant"],
      },
    }).state;

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "swordDash",
      skillSlot: 0,
      facing: 0,
    });

    expect(state.players[0].skillCooldowns[0]).toBe(
      baseOptions.startedAtMs! + Math.round(SkillConfigs.swordDash.cooldownMs * 0.85),
    );
  });

  it("applies server-owned mobility for movement skills", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              aimAngle: 0,
              skillBar: ["swordDash", "swordBreak", "swordRain", "shadowStep", null, null],
            }
          : player,
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "shadowStep",
      skillSlot: 3,
      facing: 0,
    });

    expect(state.players[0].x).toBe(150);
    expect(state.players[0].qi).toBe(PlayerConfig.qi - SkillConfigs.shadowStep.qiCost);
    expect(state.events.some((event) => event.type === "playerMoved" && event.skillId === "shadowStep")).toBe(true);
  });

  it("ticks server-owned heal-over-time skills", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              health: 60,
              skillBar: ["swordDash", "swordBreak", "swordRain", "rejuvenation", null, null],
            }
          : player,
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "rejuvenation",
      skillSlot: 3,
      facing: 0,
    });
    for (let i = 0; i < 4; i++) state = tickAuthoritativeMatch(state, 200);

    expect(state.players[0].health).toBe(71);
    expect(state.players[0].rewardStats.healthRestored).toBe(11);
    expect(state.activeSkillEffects[0]).toMatchObject({ skillId: "rejuvenation", tickIndex: 1 });
    expect(state.events.some((event) => event.type === "playerHealed" && event.skillId === "rejuvenation")).toBe(true);
  });

  it("ticks server-owned multi-hit skill effects", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 78, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyDamageScale: 0,
        enemyLootDropChance: 0,
        playerAttackDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              aimAngle: 0,
              skillBar: ["swordDash", "swordBreak", "swordRain", "bladeStorm", null, null],
            }
          : player,
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "bladeStorm",
      skillSlot: 3,
      facing: 0,
    });
    const healthAfterCast = state.enemies[0].health;
    state = tickAuthoritativeMatch(state, 200);

    expect(healthAfterCast).toBe(36);
    expect(state.enemies[0].health).toBeLessThan(healthAfterCast);
    expect(state.activeSkillEffects[0]).toMatchObject({ skillId: "bladeStorm", tickIndex: 1 });
    expect(state.events.some((event) => event.type === "skillTick" && event.skillId === "bladeStorm")).toBe(true);
  });

  it("applies server-owned control and lifesteal skill specials", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 78, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyDamageScale: 0,
        enemyLootDropChance: 0,
        playerAttackDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              health: 60,
              aimAngle: 0,
              skillBar: ["swordDash", "swordBreak", "swordRain", "silkBind", "bloodBlade", null],
            }
          : player,
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "silkBind",
      skillSlot: 3,
      facing: 0,
    });

    expect(state.enemies[0].control).toMatchObject({
      moveSpeedMultiplier: 0.35,
      moveSpeedMultiplierUntilMs: baseOptions.startedAtMs! + 1600,
      immobilizedUntilMs: baseOptions.startedAtMs! + 620,
    });
    expect(state.events.some((event) => event.type === "enemyControlled" && event.skillId === "silkBind")).toBe(true);

    state = { ...state, players: state.players.map((player) => (player.id === "p1" ? { ...player, qi: 70 } : player)) };
    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 2,
      attackKind: "skill",
      skillId: "bloodBlade",
      skillSlot: 4,
      facing: 0,
    });

    expect(state.players[0].health).toBe(60);
    expect(state.players[0].rewardStats.healthRestored).toBe(7);
    expect(state.events.some((event) => event.type === "playerHealed" && event.skillId === "bloodBlade")).toBe(true);
  });

  it("applies authoritative dash input with i-frames, counter window, and attack lockout", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 42, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyDamageScale: 10,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : player)),
    };

    state = enqueueAuthoritativeInput(state, {
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: 0,
      dash: true,
      aimAngle: 0,
      clientX: 0,
      clientY: 0,
    });
    state = tickAuthoritativeMatch(state, 50);

    expect(state.players[0]).toMatchObject({
      lastProcessedInputSequence: 1,
      health: 100,
    });
    expect(state.players[0].x).toBeGreaterThan(20);
    expect(state.players[0].action).toMatchObject({
      dashX: 1,
      dashY: 0,
      dashUntilMs: baseOptions.startedAtMs! + 50 + PlayerConfig.dashDuration,
      counterUntilMs: baseOptions.startedAtMs! + 50 + PlayerConfig.counterWindowMs,
    });
    expect(state.players[0].skillEffects.invulnerableUntilMs).toBe(
      baseOptions.startedAtMs! + 50 + PlayerConfig.invulnerableMs,
    );
    expect(state.events.some((event) => event.type === "playerDodged" && event.playerId === "p1")).toBe(true);

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "light",
      weaponKind: "sword",
      facing: 0,
    });

    expect(state.players[0].lastProcessedAttackSequence).toBe(0);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "attackRejected",
      playerId: "p1",
      sequence: 1,
      reason: "player-dashing",
    });
  });

  it("applies authoritative guard and parry against enemy attacks", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 55, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyDamageScale: 10,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : player)),
    };

    state = enqueueAuthoritativeInput(state, {
      playerId: "p1",
      sequence: 1,
      moveX: 0,
      moveY: 0,
      guard: true,
      aimAngle: 0,
      clientX: 0,
      clientY: 0,
    });
    state = tickAuthoritativeMatch(state, 50);

    expect(state.players[0]).toMatchObject({
      health: 100,
      lastProcessedInputSequence: 1,
    });
    expect(state.players[0].action.isGuarding).toBe(true);
    expect(state.players[0].action.parryWindowUntilMs).toBe(baseOptions.startedAtMs! + 50 + 150);
    expect(state.enemies[0].health).toBeLessThan(state.enemies[0].maxHealth);
    expect(state.events.some((event) => event.type === "playerParried" && event.playerId === "p1")).toBe(true);

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "light",
      weaponKind: "sword",
      facing: 0,
    });

    expect(state.players[0].lastProcessedAttackSequence).toBe(0);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "attackRejected",
      playerId: "p1",
      sequence: 1,
      reason: "player-guarding",
    });
  });

  it("applies authoritative guard and parry against enemy-player attacks", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        pvpDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" }).state;
    state = {
      ...state,
      serverTimeMs: baseOptions.startedAtMs! + 50,
      players: state.players.map((player) =>
        player.id === "p1"
          ? { ...player, x: 0, y: 0, aimAngle: 0 }
          : {
              ...player,
              x: 70,
              y: 0,
              aimAngle: Math.PI,
              action: {
                ...player.action,
                isGuarding: true,
                guardStartedAtMs: baseOptions.startedAtMs!,
                parryWindowUntilMs: baseOptions.startedAtMs! + 250,
              },
            },
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "saber",
      facing: 0,
    });

    const target = state.players.find((player) => player.id === "p2");
    expect(target?.health).toBe(100);
    expect(target?.action.counterUntilMs).toBeGreaterThan(state.serverTimeMs);
    expect(
      state.events.some(
        (event) => event.type === "playerParried" && event.playerId === "p2" && event.attackerPlayerId === "p1",
      ),
    ).toBe(true);
  });

  it("ticks missing single-player skill specials as server-owned multi-hit effects", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "brute", poiId: "shrine", x: 82, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyDamageScale: 0,
        enemyLootDropChance: 0,
        playerAttackDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              aimAngle: 0,
              skillBar: ["flowerStep", "windPierce", "petalFlurry", "ironWall", "inkBurst", null],
              skillLevels: { ironWall: 2 },
            }
          : player,
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "windPierce",
      skillSlot: 1,
      facing: 0,
    });
    const afterWindCast = state.enemies[0].health;
    state = tickAuthoritativeMatch(state, 120);

    expect(state.activeSkillEffects.some((effect) => effect.skillId === "windPierce" && effect.tickIndex >= 1)).toBe(
      true,
    );
    expect(state.enemies[0].health).toBeLessThan(afterWindCast);
    expect(
      state.events.some(
        (event) => event.type === "enemyControlled" && event.skillId === "windPierce" && event.enemyId === "enemy-a",
      ),
    ).toBe(true);

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 2,
      attackKind: "skill",
      skillId: "ironWall",
      skillSlot: 3,
      facing: 0,
    });

    expect(state.activeSkillEffects.some((effect) => effect.skillId === "ironWall" && effect.attackSpec)).toBe(true);
  });

  it("applies PvP damage to enemy teams while preserving friendly-fire rules", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        pvpDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-c", playerId: "p3", teamId: "blue" }).state;
    state = {
      ...state,
      players: state.players.map((player) => {
        if (player.id === "p1") return { ...player, x: 0, y: 0, aimAngle: 0 };
        if (player.id === "p2") return { ...player, x: 70, y: 0 };
        return { ...player, x: 72, y: 0 };
      }),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "saber",
      facing: 0,
    });

    const attacker = state.players.find((player) => player.id === "p1");
    const red = state.players.find((player) => player.id === "p2");
    const ally = state.players.find((player) => player.id === "p3");
    expect(attacker?.weaponKind).toBe("sword");
    expect(red?.health).toBe(74);
    expect(ally?.health).toBe(100);
    expect(
      state.events.some(
        (event) =>
          event.type === "playerHit" &&
          event.playerId === "p2" &&
          event.attackerPlayerId === "p1" &&
          event.damage === 26,
      ),
    ).toBe(true);
  });

  it("downs enemy players from authoritative PvP damage", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        pvpDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : { ...player, x: 70, y: 0, health: 20 },
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "saber",
      facing: 0,
    });

    expect(state.players.find((player) => player.id === "p2")).toMatchObject({
      health: 0,
      status: "downed",
      downedBy: "player",
    });
    expect(
      state.events.some(
        (event) => event.type === "playerDowned" && event.playerId === "p2" && event.attackerPlayerId === "p1",
      ),
    ).toBe(true);
  });

  it("applies PvP control effects to enemy players and enforces server movement locks", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        pvpDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              aimAngle: 0,
              skillBar: ["swordDash", "swordBreak", "swordRain", "silkBind", null, null],
            }
          : { ...player, x: 60, y: 0 },
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "silkBind",
      skillSlot: 3,
      facing: 0,
    });

    expect(state.players.find((player) => player.id === "p2")?.control).toMatchObject({
      moveSpeedMultiplier: 0.35,
      moveSpeedMultiplierUntilMs: baseOptions.startedAtMs! + 1600,
      immobilizedUntilMs: baseOptions.startedAtMs! + 620,
    });
    expect(
      state.events.some(
        (event) =>
          event.type === "playerControlled" &&
          event.playerId === "p2" &&
          event.attackerPlayerId === "p1" &&
          event.skillId === "silkBind",
      ),
    ).toBe(true);

    state = enqueueAuthoritativeInput(state, {
      playerId: "p2",
      sequence: 1,
      moveX: 1,
      moveY: 0,
      clientX: 60,
      clientY: 0,
    });
    state = tickAuthoritativeMatch(state, 100);

    expect(state.players.find((player) => player.id === "p2")).toMatchObject({
      x: 60,
      lastProcessedInputSequence: 1,
    });
  });

  it("rejects attacks while server-owned player control disables attacking", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              control: {
                ...player.control,
                attackDisabledUntilMs: state.serverTimeMs + 1000,
              },
            }
          : player,
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "light",
      weaponKind: "sword",
      facing: 0,
    });

    expect(state.players[0].lastProcessedAttackSequence).toBe(0);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "attackRejected",
      playerId: "p1",
      sequence: 1,
      cooldownUntilMs: baseOptions.startedAtMs! + 1000,
      reason: "player-controlled",
    });
  });

  it("moves downed players to spectator after the revive window expires", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        pvpDamageScale: 1,
        reviveDelayMs: 0,
        downedSpectateAfterMs: 100,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : { ...player, x: 70, y: 0, health: 20 },
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "saber",
      facing: 0,
    });
    state = tickAuthoritativeMatch(state, 100);

    expect(state.players.find((player) => player.id === "p2")).toMatchObject({
      status: "spectating",
      health: 0,
      downedBy: "player",
      downedAtMs: baseOptions.startedAtMs,
      reviveAvailableAtMs: baseOptions.startedAtMs,
      spectatingAtMs: baseOptions.startedAtMs! + 100,
    });
    expect(state.telemetry.downedCount).toBe(0);
    expect(state.events.some((event) => event.type === "playerSpectating" && event.playerId === "p2")).toBe(true);
  });

  it("revives downed teammates on the authoritative server", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: { ...baseOptions.config, enemySpawnCountPerPoi: 0, reviveDelayMs: 0 },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "blue" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? { ...player, x: 0, y: 0 }
          : {
              ...player,
              x: 40,
              y: 0,
              health: 0,
              poise: 0,
              status: "downed" as const,
              downedBy: "player" as const,
              downedAtMs: state.serverTimeMs,
              reviveAvailableAtMs: state.serverTimeMs,
              spectatingAtMs: state.serverTimeMs + 30000,
            },
      ),
    };

    const targetBeforeRevive = state.players.find((player) => player.id === "p2");
    state = reviveAuthoritativePlayer(state, {
      playerId: "p1",
      targetPlayerId: "p2",
      sequence: 1,
    });

    expect(state.players.find((player) => player.id === "p1")?.lastProcessedReviveSequence).toBe(1);
    expect(state.players.find((player) => player.id === "p2")).toMatchObject({
      status: "alive",
      health: Math.round((targetBeforeRevive?.maxHealth ?? PlayerConfig.health) * state.config.reviveHealthRatio),
      poise: Math.round((targetBeforeRevive?.maxPoise ?? PlayerConfig.maxPoise) * 0.5),
      downedBy: null,
      downedAtMs: null,
      reviveAvailableAtMs: null,
      spectatingAtMs: null,
    });
    expect(
      state.events.some(
        (event) => event.type === "playerRevived" && event.playerId === "p1" && event.targetPlayerId === "p2",
      ),
    ).toBe(true);
  });

  it("summarizes revive pressure for co-op HUDs", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        reviveRadius: 80,
        reviveDelayMs: 1000,
        downedSpectateAfterMs: 30000,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-c", playerId: "p3", teamId: "blue" }).state;
    state = {
      ...state,
      players: state.players.map((player) => {
        if (player.id === "p1") return { ...player, x: 0, y: 0 };
        if (player.id === "p2") {
          return {
            ...player,
            x: 48,
            y: 0,
            health: 0,
            status: "downed" as const,
            downedBy: "enemy" as const,
            downedAtMs: state.serverTimeMs,
            reviveAvailableAtMs: state.serverTimeMs,
            spectatingAtMs: state.serverTimeMs + 20000,
          };
        }
        return {
          ...player,
          x: 220,
          y: 0,
          health: 0,
          status: "downed" as const,
          downedBy: "circle" as const,
          downedAtMs: state.serverTimeMs,
          reviveAvailableAtMs: state.serverTimeMs + 800,
          spectatingAtMs: state.serverTimeMs + 24000,
        };
      }),
    };

    const pressure = createAuthoritativeRevivePressureSummary(state);

    expect(pressure).toMatchObject({
      downedCount: 2,
      readyCount: 1,
      nearestDownedPlayerId: "p2",
      nearestReviverPlayerId: "p1",
      nearestReviveDistance: 48,
      reviveRadius: 80,
      shortestReviveAvailableInMs: 0,
      shortestReviveWindowMs: 20000,
      pressureLevel: "ready",
    });
    expect(createAuthoritativeSnapshot(state).revivePressure).toMatchObject(pressure);
  });

  it("scales Nightlord vitals and attack cadence for a three-player start", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "nightlord", kind: "boss", x: 0, y: -180 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        coopBossHealthPerExtraPlayer: 0.3,
        coopBossPoisePerExtraPlayer: 0.2,
        coopBossAttackDelayReductionPerExtraPlayer: 0.05,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-c", playerId: "p3", teamId: "blue" }).state;
    const baseBoss = state.enemies.find((enemy) => enemy.id === "nightlord");
    for (const player of state.players) {
      state = setAuthoritativePlayerReady(state, { playerId: player.id, ready: true }).state;
    }

    state = startAuthoritativeMatch(state, { playerId: "p1" }).state;
    const scaledBoss = state.enemies.find((enemy) => enemy.id === "nightlord");
    const scaling = createAuthoritativeNightlordCoopScalingSummary(state);

    expect(scaling).toMatchObject({
      playerCount: 3,
      extraPlayers: 2,
      bossHealthMultiplier: 1.6,
      bossPoiseMultiplier: 1.4,
      bossAttackDelayMultiplier: 0.9,
      appliedBossCount: 1,
    });
    expect(scaledBoss?.maxHealth).toBe(Math.round((baseBoss?.maxHealth ?? 0) * 1.6));
    expect(scaledBoss?.maxPoise).toBe(Math.round((baseBoss?.maxPoise ?? 0) * 1.4));
    expect(createAuthoritativeSnapshot(state).nightlordCoopScaling).toMatchObject(scaling);
  });

  it("rejects invalid revive requests with explicit reasons", () => {
    const createDownedPair = () => {
      let state = createAuthoritativeMatch({
        ...baseOptions,
        enemySpawns: [],
        config: { ...baseOptions.config, enemySpawnCountPerPoi: 0, reviveDelayMs: 0 },
      });
      state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
      state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "blue" }).state;
      return {
        ...state,
        players: state.players.map((player) =>
          player.id === "p1"
            ? { ...player, x: 0, y: 0 }
            : {
                ...player,
                x: 40,
                y: 0,
                health: 0,
                status: "downed" as const,
                downedBy: "player" as const,
                downedAtMs: state.serverTimeMs,
                reviveAvailableAtMs: state.serverTimeMs,
                spectatingAtMs: state.serverTimeMs + 30000,
              },
        ),
      };
    };

    const enemyTeam = reviveAuthoritativePlayer(
      {
        ...createDownedPair(),
        players: createDownedPair().players.map((player) =>
          player.id === "p2" ? { ...player, teamId: "red" } : player,
        ),
      },
      { playerId: "p1", targetPlayerId: "p2", sequence: 1 },
    );
    const tooFar = reviveAuthoritativePlayer(
      {
        ...createDownedPair(),
        players: createDownedPair().players.map((player) => (player.id === "p2" ? { ...player, x: 400 } : player)),
      },
      { playerId: "p1", targetPlayerId: "p2", sequence: 1 },
    );
    const tooEarly = reviveAuthoritativePlayer(
      {
        ...createDownedPair(),
        players: createDownedPair().players.map((player) =>
          player.id === "p2" ? { ...player, reviveAvailableAtMs: 99999 } : player,
        ),
      },
      { playerId: "p1", targetPlayerId: "p2", sequence: 1 },
    );
    const stale = reviveAuthoritativePlayer(
      {
        ...createDownedPair(),
        players: createDownedPair().players.map((player) =>
          player.id === "p1" ? { ...player, lastProcessedReviveSequence: 2 } : player,
        ),
      },
      { playerId: "p1", targetPlayerId: "p2", sequence: 2 },
    );
    const notDowned = reviveAuthoritativePlayer(
      {
        ...createDownedPair(),
        players: createDownedPair().players.map((player) =>
          player.id === "p2" ? { ...player, status: "alive" as const, health: 50 } : player,
        ),
      },
      { playerId: "p1", targetPlayerId: "p2", sequence: 1 },
    );

    expect(enemyTeam.events[enemyTeam.events.length - 1]).toMatchObject({
      type: "reviveRejected",
      reason: "not-teammate",
    });
    expect(tooFar.events[tooFar.events.length - 1]).toMatchObject({ type: "reviveRejected", reason: "revive-too-far" });
    expect(tooEarly.events[tooEarly.events.length - 1]).toMatchObject({
      type: "reviveRejected",
      reason: "revive-not-ready",
    });
    expect(stale.events[stale.events.length - 1]).toMatchObject({ type: "reviveRejected", reason: "stale-sequence" });
    expect(notDowned.events[notDowned.events.length - 1]).toMatchObject({
      type: "reviveRejected",
      reason: "target-not-downed",
    });
  });

  it("applies active skill effect ticks to enemy players", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        pvpDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              aimAngle: 0,
              skillBar: ["swordDash", "swordBreak", "swordRain", "bladeStorm", null, null],
            }
          : { ...player, x: 55, y: 0 },
      ),
    };

    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "skill",
      skillId: "bladeStorm",
      skillSlot: 3,
      facing: 0,
    });
    const healthAfterCast = state.players.find((player) => player.id === "p2")?.health ?? 0;
    state = tickAuthoritativeMatch(state, 200);

    expect(healthAfterCast).toBe(90);
    expect(state.players.find((player) => player.id === "p2")?.health).toBeLessThan(healthAfterCast);
    expect(
      state.events.some(
        (event) =>
          event.type === "playerHit" &&
          event.playerId === "p2" &&
          event.attackerPlayerId === "p1" &&
          event.skillId === "bladeStorm" &&
          event.tickIndex === 1,
      ),
    ).toBe(true);
  });

  it("claims nearby loot on the server and records the processed loot sequence", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 40, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 1,
        playerAttackDamageScale: 3,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : player)),
    };
    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "sword",
      facing: 0,
    });

    state = claimAuthoritativeLoot(state, {
      playerId: "p1",
      lootDropId: state.lootDrops[0].id,
      sequence: 1,
    });

    const claimedKind = state.lootDrops[0].kind;
    const snapshot = createAuthoritativeSnapshot(state);
    expect(state.players[0].lastProcessedLootSequence).toBe(1);
    expect(state.players[0].inventory).toEqual(
      expect.arrayContaining([
        { id: claimedKind, count: 1, firstClaimedAtMs: state.serverTimeMs, updatedAtMs: state.serverTimeMs },
      ]),
    );
    expect(snapshot.players[0].inventory).toEqual(state.players[0].inventory);
    expect(state.lootDrops[0]).toMatchObject({
      status: "claimed",
      claimedByPlayerId: "p1",
      claimedAtMs: state.serverTimeMs,
    });
    expect(
      state.events.some((event) => event.type === "lootClaimed" && event.lootDropId === state.lootDrops[0].id),
    ).toBe(true);
  });

  it("uses inventory items on the server and applies resource rewards", () => {
    let state = createAuthoritativeMatch(baseOptions);
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              health: 55,
              qi: 40,
              inventory: [
                { id: "healthPotion", count: 1, firstClaimedAtMs: state.serverTimeMs, updatedAtMs: state.serverTimeMs },
                { id: "qiPotion", count: 1, firstClaimedAtMs: state.serverTimeMs, updatedAtMs: state.serverTimeMs },
              ],
            }
          : player,
      ),
    };

    state = useAuthoritativeItem(state, {
      playerId: "p1",
      itemId: "healthPotion",
      sequence: 1,
    });
    state = useAuthoritativeItem(state, {
      playerId: "p1",
      itemId: "qiPotion",
      sequence: 2,
    });
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "itemUseRejected",
      playerId: "p1",
      itemId: "qiPotion",
      sequence: 2,
      reason: "item-cooldown",
    });

    state = { ...state, serverTimeMs: state.serverTimeMs + ItemUseCooldownMs };
    state = useAuthoritativeItem(state, {
      playerId: "p1",
      itemId: "qiPotion",
      sequence: 3,
    });

    expect(state.players[0]).toMatchObject({
      health: 95,
      qi: 75,
      lastProcessedAttackSequence: 0,
      lastProcessedItemSequence: 3,
      nextItemUseAtMs: state.serverTimeMs + ItemUseCooldownMs,
      inventory: [],
      rewardStats: {
        itemsUsed: 2,
        healthRestored: 40,
        qiRestored: 35,
      },
    });
    expect(state.events.some((event) => event.type === "itemUsed" && event.itemId === "healthPotion")).toBe(true);
    expect(state.events.some((event) => event.type === "itemUsed" && event.itemId === "qiPotion")).toBe(true);
  });

  it("uses the same progression heal bonuses for authoritative item use", () => {
    let state = createAuthoritativeMatch(baseOptions);
    state = joinAuthoritativeMatch(state, {
      clientId: "client-a",
      playerId: "p1",
      progression: {
        sectId: "wanderingSword",
        martialInsights: ["medicineLore"],
        relics: [],
        runTreasures: ["springJade"],
      },
    }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              health: 20,
              inventory: [
                { id: "healthPotion", count: 1, firstClaimedAtMs: state.serverTimeMs, updatedAtMs: state.serverTimeMs },
              ],
            }
          : player,
      ),
    };

    state = useAuthoritativeItem(state, {
      playerId: "p1",
      itemId: "healthPotion",
      sequence: 1,
    });

    expect(state.players[0].health).toBe(75);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "itemUsed",
      healthRestored: 55,
    });
  });

  it("applies server-owned item buffs to movement, damage, and mitigation", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 78, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 0,
        playerAttackDamageScale: 1,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              aimAngle: 0,
              inventory: [
                { id: "attackScroll", count: 1, firstClaimedAtMs: state.serverTimeMs, updatedAtMs: state.serverTimeMs },
                { id: "speedScroll", count: 1, firstClaimedAtMs: state.serverTimeMs, updatedAtMs: state.serverTimeMs },
                { id: "shieldScroll", count: 1, firstClaimedAtMs: state.serverTimeMs, updatedAtMs: state.serverTimeMs },
              ],
            }
          : player,
      ),
    };

    state = useAuthoritativeItem(state, { playerId: "p1", itemId: "attackScroll", sequence: 1 });
    state = { ...state, serverTimeMs: state.serverTimeMs + ItemUseCooldownMs };
    state = useAuthoritativeItem(state, { playerId: "p1", itemId: "speedScroll", sequence: 2 });
    state = { ...state, serverTimeMs: state.serverTimeMs + ItemUseCooldownMs };
    state = useAuthoritativeItem(state, { playerId: "p1", itemId: "shieldScroll", sequence: 3 });
    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "light",
      weaponKind: "sword",
      facing: 0,
    });

    expect(state.enemies[0].health).toBeCloseTo(26.5);

    state = enqueueAuthoritativeInput(state, {
      playerId: "p1",
      sequence: 1,
      moveX: 1,
      moveY: 0,
      clientX: 0,
      clientY: 0,
    });
    state = tickAuthoritativeMatch(state, 100);

    const playerHit = state.events.find((event) => event.type === "playerHit" && event.enemyId === "enemy-a");
    expect(state.players[0].x).toBeGreaterThan(20);
    expect(playerHit?.damage).toBe(7);
    expect(state.players[0].rewardStats.buffsApplied).toBe(3);
  });

  it("applies server-owned tactical item attacks to enemies", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 80, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 0,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1"
          ? {
              ...player,
              x: 0,
              y: 0,
              aimAngle: 0,
              inventory: [
                { id: "poisonDart", count: 1, firstClaimedAtMs: state.serverTimeMs, updatedAtMs: state.serverTimeMs },
              ],
            }
          : player,
      ),
    };

    state = useAuthoritativeItem(state, { playerId: "p1", itemId: "poisonDart", sequence: 1 });

    expect(state.players[0].lastProcessedItemSequence).toBe(1);
    expect(state.players[0].inventory).toEqual([]);
    expect(state.enemies[0].health).toBe(16);
    expect(state.enemies[0].nextAttackAtMs).toBe(state.serverTimeMs + ItemEffects.poisonDart.attackDelayMs);
    expect(
      state.events.some(
        (event) => event.type === "enemyHit" && event.itemId === "poisonDart" && event.enemyId === "enemy-a",
      ),
    ).toBe(true);
  });

  it("rejects unavailable or stale item use on the server", () => {
    let state = createAuthoritativeMatch(baseOptions);
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;

    state = useAuthoritativeItem(state, {
      playerId: "p1",
      itemId: "attackScroll",
      sequence: 1,
    });

    expect(state.players[0].lastProcessedItemSequence).toBe(0);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "itemUseRejected",
      playerId: "p1",
      itemId: "attackScroll",
      sequence: 1,
      reason: "item-not-owned",
    });
  });

  it("rejects loot claims that are too far from the player", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 70, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 1,
        playerAttackDamageScale: 3,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : player)),
    };
    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "sword",
      facing: 0,
    });

    state = claimAuthoritativeLoot(state, {
      playerId: "p1",
      lootDropId: state.lootDrops[0].id,
      sequence: 1,
    });

    expect(state.lootDrops[0].status).toBe("available");
    expect(state.players[0].lastProcessedLootSequence).toBe(0);
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "lootRejected",
      playerId: "p1",
      lootDropId: state.lootDrops[0].id,
      sequence: 1,
      reason: "loot-too-far",
    });
  });

  it("rejects loot claims from other teams while the drop is team-owned", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 40, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyLootDropChance: 1,
        playerAttackDamageScale: 3,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1" ? { ...player, x: 0, y: 0, aimAngle: 0 } : { ...player, x: 40, y: 0 },
      ),
    };
    state = resolveAuthoritativeAttack(state, {
      playerId: "p1",
      sequence: 1,
      attackKind: "heavy",
      weaponKind: "sword",
      facing: 0,
    });

    state = claimAuthoritativeLoot(state, {
      playerId: "p2",
      lootDropId: state.lootDrops[0].id,
      sequence: 1,
    });

    expect(state.lootDrops[0]).toMatchObject({
      ownerTeamId: "blue",
      status: "available",
      claimedByPlayerId: null,
    });
    expect(state.events[state.events.length - 1]).toMatchObject({
      type: "lootRejected",
      playerId: "p2",
      lootDropId: state.lootDrops[0].id,
      sequence: 1,
      reason: "loot-owned-by-other-team",
    });
  });

  it("lets server-owned enemy AI chase and damage players", () => {
    let state = createAuthoritativeMatch({
      ...baseOptions,
      enemySpawns: [{ id: "enemy-a", kind: "raider", poiId: "shrine", x: 55, y: 0 }],
      config: {
        ...baseOptions.config,
        enemySpawnCountPerPoi: 0,
        enemyDamageScale: 10,
      },
    });
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1" }).state;
    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p1" ? { ...player, x: 0, y: 0 } : player)),
    };

    state = tickAuthoritativeMatch(state, 50);

    expect(state.players[0]).toMatchObject({
      status: "downed",
      downedBy: "enemy",
      health: 0,
    });
    expect(state.enemies[0]).toMatchObject({
      status: "recover",
      targetPlayerId: "p1",
    });
    expect(state.events.some((event) => event.type === "playerHit" && event.enemyId === "enemy-a")).toBe(true);
    expect(state.events.some((event) => event.type === "playerDowned" && event.reason === "enemy")).toBe(true);
  });

  it("claims and contests POIs by team ownership", () => {
    let state = createAuthoritativeMatch(baseOptions);
    state = joinAuthoritativeMatch(state, { clientId: "client-a", playerId: "p1", teamId: "blue" }).state;
    state = joinAuthoritativeMatch(state, { clientId: "client-b", playerId: "p2", teamId: "red" }).state;
    state = {
      ...state,
      players: state.players.map((player) =>
        player.id === "p1" ? { ...player, x: 0, y: 0 } : player.id === "p2" ? { ...player, x: 500, y: 0 } : player,
      ),
    };

    state = tickAuthoritativeMatch(state, 50);
    expect(state.poiStates.find((poi) => poi.id === "shrine")).toMatchObject({
      status: "claimed",
      ownerTeamId: "blue",
    });

    state = {
      ...state,
      players: state.players.map((player) => (player.id === "p2" ? { ...player, x: 0, y: 0 } : player)),
    };
    state = tickAuthoritativeMatch(state, 50);

    expect(state.poiStates.find((poi) => poi.id === "shrine")).toMatchObject({
      status: "contested",
      ownerTeamId: "blue",
    });
    expect(state.telemetry.contestedPoiCount).toBe(1);
    expect(state.events.some((event) => event.type === "poiContested" && event.poiId === "shrine")).toBe(true);
  });

  it("keeps protocol messages discriminated for transport adapters", () => {
    const inputMessage: ClientToServerMessage = {
      type: "input",
      requestId: "req-0",
      payload: { playerId: "p1", sequence: 1, moveX: 1, moveY: 0, dash: true, guard: false, aimAngle: 0 },
    };
    const itemMessage: ClientToServerMessage = {
      type: "useItem",
      requestId: "req-1",
      payload: { playerId: "p1", sequence: 1, itemId: "healthPotion" },
    };
    const skillMessage: ClientToServerMessage = {
      type: "attack",
      requestId: "req-2",
      payload: { playerId: "p1", sequence: 2, attackKind: "skill", skillId: "swordDash", skillSlot: 0, facing: 0 },
    };
    const reviveMessage: ClientToServerMessage = {
      type: "revive",
      requestId: "req-3",
      payload: { playerId: "p1", targetPlayerId: "p2", sequence: 3 },
    };

    const decodedInput = decodeClientMessage(JSON.stringify(inputMessage));
    const decodedItem = decodeClientMessage(JSON.stringify(itemMessage));
    const decodedSkill = decodeClientMessage(JSON.stringify(skillMessage));
    const decodedRevive = decodeClientMessage(JSON.stringify(reviveMessage));

    expect(inputMessage.type).toBe("input");
    expect(inputMessage.payload.dash).toBe(true);
    expect(decodedInput).toMatchObject({ ok: true, message: inputMessage });
    expect(itemMessage.type).toBe("useItem");
    expect(itemMessage.payload.sequence).toBe(1);
    expect(decodedItem).toMatchObject({ ok: true, message: itemMessage });
    expect(decodedSkill).toMatchObject({ ok: true, message: skillMessage });
    expect(decodedRevive).toMatchObject({ ok: true, message: reviveMessage });
  });
});
