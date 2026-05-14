import { describe, expect, it } from "vitest";
import type { MapRouteAnchor, MapSpawnRegion } from "../../arenas/Arena";
import {
  chooseSimulatedPlayerTarget,
  createLocalMultiplayerSimulation,
  stepLocalMultiplayerSimulation,
  type SimulatedPlayerTarget,
} from "../LocalMultiplayerSimulation";
import { createSafeZoneState, getSafeZoneSnapshot, type SafeZoneConfig } from "../SafeZone";
import { SurvivalMapWorldBounds } from "../../config/GameConfig";

const spawnRegions: MapSpawnRegion[] = [
  { id: "solo_start", label: "Solo", x: 0, y: 0, width: 128, height: 128, role: "solo" },
  { id: "player_spawn_nw", label: "NW", x: -2200, y: -2100, width: 256, height: 256, role: "player" },
  { id: "player_spawn_ne", label: "NE", x: 2200, y: -2100, width: 256, height: 256, role: "player" },
  { id: "player_spawn_sw", label: "SW", x: -2100, y: 2100, width: 256, height: 256, role: "player" },
  { id: "player_spawn_se", label: "SE", x: 2100, y: 2100, width: 256, height: 256, role: "player" },
];

const pois: MapRouteAnchor[] = [
  { id: "shrine", label: "Shrine", x: 0, y: 0 },
  { id: "dock", label: "Dock", x: 1600, y: 0 },
];

const arenaBounds = SurvivalMapWorldBounds;

const safeZoneConfig: SafeZoneConfig = {
  center: { x: 0, y: 0 },
  initialRadius: 2400,
  phases: [{ id: "test", label: "Test", durationMs: 1000, radius: 1200, damagePerSecond: 5 }],
};

describe("local multiplayer simulation", () => {
  it("spawns simulated players away from the human spawn when possible", () => {
    const simulation = createLocalMultiplayerSimulation({
      spawnRegions,
      seed: 0,
      count: 3,
      humanSpawnId: "player_spawn_nw",
    });

    expect(simulation.players).toHaveLength(3);
    expect(simulation.players.map((player) => player.spawnId)).not.toContain("player_spawn_nw");
    expect(new Set(simulation.players.map((player) => player.spawnId)).size).toBe(3);
    expect(simulation.players.map((player) => player.faction)).toEqual(["ally", "rival", "rival"]);
  });

  it("prioritizes the safe zone when a simulated player is under circle pressure", () => {
    const safeZone = getSafeZoneSnapshot(createSafeZoneState(safeZoneConfig, 0), 1000);
    const target = chooseSimulatedPlayerTarget(
      { index: 1, x: 1800, y: 0, reachedPoiCount: 0 },
      safeZone,
      [{ id: "boss", label: "Boss", kind: "boss", x: 2200, y: 0, priority: 200 }],
      pois,
      { safeZonePriorityMargin: 260 },
    );

    expect(target.kind).toBe("safeZone");
    expect(target.x).toBe(0);
    expect(target.y).toBe(0);
  });

  it("routes different simulated players toward active POI targets", () => {
    const simulation = createLocalMultiplayerSimulation({
      spawnRegions,
      seed: 1,
      count: 2,
      humanSpawnId: "solo_start",
    });
    const safeZone = getSafeZoneSnapshot(createSafeZoneState(safeZoneConfig, 0), 0);
    const targets: SimulatedPlayerTarget[] = [
      { id: "route-a", label: "Route A", kind: "route", x: -400, y: 0, priority: 100 },
      { id: "route-b", label: "Route B", kind: "route", x: 400, y: 0, priority: 100 },
    ];

    const next = stepLocalMultiplayerSimulation(simulation, {
      deltaMs: 1000,
      safeZone,
      human: { x: 0, y: 0 },
      targets,
      poiAnchors: pois,
      arenaBounds,
      safeZonePriorityMargin: -1000,
    });

    expect(new Set(next.players.map((player) => player.targetId)).size).toBeGreaterThan(1);
    expect(next.telemetry.averageDistanceToObjective).not.toBeNull();
  });

  it("records circle pressure deaths and late-game convergence telemetry", () => {
    const simulation = createLocalMultiplayerSimulation({
      spawnRegions,
      seed: 0,
      count: 2,
      humanSpawnId: "solo_start",
    });
    const tightZone = getSafeZoneSnapshot(
      createSafeZoneState(
        {
          center: { x: 0, y: 0 },
          initialRadius: 120,
          phases: [{ id: "last", label: "Last", durationMs: 1000, radius: 80, damagePerSecond: 600 }],
        },
        0,
      ),
      1000,
    );

    const next = stepLocalMultiplayerSimulation(simulation, {
      deltaMs: 2500,
      safeZone: tightZone,
      human: { x: 0, y: 0 },
      targets: [],
      poiAnchors: pois,
      arenaBounds,
      safeZonePriorityMargin: 0,
      convergenceRadius: 300,
    });

    expect(next.telemetry.circlePressureDeaths).toBeGreaterThan(0);
    expect(next.telemetry.aliveCount).toBeLessThan(next.telemetry.totalCount);
    expect(next.telemetry.convergedAliveCount).toBeGreaterThanOrEqual(0);
  });

  it("marks ally POI arrivals as support without double-counting repeat frames", () => {
    const simulation = createLocalMultiplayerSimulation({
      spawnRegions,
      seed: 0,
      count: 1,
      humanSpawnId: "solo_start",
    });
    simulation.players[0] = {
      ...simulation.players[0],
      x: 0,
      y: 0,
      speed: 0,
      targetId: "shrine",
      targetLabel: "Shrine",
      targetKind: "poi",
      targetX: 0,
      targetY: 0,
    };
    const safeZone = getSafeZoneSnapshot(createSafeZoneState(safeZoneConfig, 0), 0);

    const first = stepLocalMultiplayerSimulation(simulation, {
      deltaMs: 0,
      safeZone,
      human: { x: 900, y: 900 },
      targets: [],
      poiAnchors: pois,
      arenaBounds,
      safeZonePriorityMargin: -1000,
      arrivalRadius: 80,
      nowMs: 100,
    });
    const second = stepLocalMultiplayerSimulation(first, {
      deltaMs: 0,
      safeZone,
      human: { x: 900, y: 900 },
      targets: [],
      poiAnchors: pois,
      arenaBounds,
      safeZonePriorityMargin: -1000,
      arrivalRadius: 80,
      nowMs: 200,
    });

    expect(first.poiStates.find((poi) => poi.id === "shrine")).toMatchObject({
      status: "allyArrived",
      pressure: "support",
      ownerFaction: "ally",
    });
    expect(second.telemetry.poiArrivals).toBe(1);
    expect(second.telemetry.allyControlledPoiCount).toBe(1);
  });

  it("marks rival-looted POIs as danger", () => {
    const simulation = createLocalMultiplayerSimulation({
      spawnRegions,
      seed: 0,
      count: 2,
      humanSpawnId: "solo_start",
    });
    simulation.players[1] = {
      ...simulation.players[1],
      x: 1600,
      y: 0,
      speed: 0,
      targetId: "dock",
      targetLabel: "Dock",
      targetKind: "poi",
      targetX: 1600,
      targetY: 0,
    };
    const safeZone = getSafeZoneSnapshot(createSafeZoneState(safeZoneConfig, 0), 0);

    const next = stepLocalMultiplayerSimulation(simulation, {
      deltaMs: 0,
      safeZone,
      human: { x: 0, y: 0 },
      targets: [],
      poiAnchors: pois,
      arenaBounds,
      safeZonePriorityMargin: -1000,
      arrivalRadius: 80,
    });

    expect(next.poiStates.find((poi) => poi.id === "dock")).toMatchObject({
      status: "rivalLooted",
      pressure: "danger",
      ownerFaction: "rival",
    });
    expect(next.telemetry.rivalControlledPoiCount).toBe(1);
  });

  it("marks a POI as contested when the human reaches a rival claim", () => {
    const simulation = createLocalMultiplayerSimulation({
      spawnRegions,
      seed: 0,
      count: 2,
      humanSpawnId: "solo_start",
    });
    simulation.players[1] = {
      ...simulation.players[1],
      x: 1600,
      y: 0,
      speed: 0,
      targetId: "dock",
      targetLabel: "Dock",
      targetKind: "poi",
      targetX: 1600,
      targetY: 0,
    };
    const safeZone = getSafeZoneSnapshot(createSafeZoneState(safeZoneConfig, 0), 0);

    const next = stepLocalMultiplayerSimulation(simulation, {
      deltaMs: 0,
      safeZone,
      human: { x: 1600, y: 0 },
      targets: [],
      poiAnchors: pois,
      arenaBounds,
      safeZonePriorityMargin: -1000,
      arrivalRadius: 80,
    });

    expect(next.poiStates.find((poi) => poi.id === "dock")).toMatchObject({
      status: "contested",
      pressure: "contested",
      ownerFaction: null,
      contestedByHuman: true,
    });
    expect(next.telemetry.contestedPoiCount).toBe(1);
    expect(next.telemetry.averageHumanDistanceToContestedPoi).toBe(0);
  });
});
