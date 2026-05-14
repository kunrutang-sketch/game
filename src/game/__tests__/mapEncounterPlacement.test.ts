import { describe, expect, it } from "vitest";
import {
  FirstRouteBeaconDistance,
  FirstRouteBeaconMaxTravelDistance,
  FirstRouteBeaconMinTravelDistance,
  InsightBeaconDistance,
  createLocalChoiceAnchors,
  createLocalEncounterSpawns,
  estimateWalkablePathDistance,
} from "../MapEncounterPlacement";

describe("map encounter placement", () => {
  it("places first route beacons near the player instead of distant POIs", () => {
    const anchors = createLocalChoiceAnchors({
      count: 3,
      player: { x: 2_272, y: -2_080 },
      landmarks: [{ label: "Riverside Dock", x: 1_024, y: -1_536 }],
      bounds: { x: -3_072, y: -3_072, width: 6_144, height: 6_144 },
      distance: FirstRouteBeaconDistance,
      idPrefix: "route",
      labelPrefix: "Route Marker",
    });

    expect(anchors).toHaveLength(3);
    for (const anchor of anchors) {
      const distance = Math.hypot(anchor.x - 2_272, anchor.y + 2_080);
      expect(distance).toBeGreaterThan(1_850);
      expect(distance).toBeLessThan(2_060);
    }
  });

  it("uses Chinese nearby landmark labels for route-choice text state", () => {
    const anchors = createLocalChoiceAnchors({
      count: 1,
      player: { x: 0, y: 0 },
      center: { x: 100, y: 0 },
      landmarks: [{ label: "北岭瀑布", x: 100, y: 0 }],
      distance: 100,
      idPrefix: "route",
      labelPrefix: "Route Marker",
    });

    expect(anchors[0].label).toBe("靠近 北岭瀑布");
  });

  it("keeps insight beacons close enough for a post-combat pickup", () => {
    const anchors = createLocalChoiceAnchors({
      count: 2,
      player: { x: 900, y: -1_500 },
      distance: InsightBeaconDistance,
      idPrefix: "insight",
      labelPrefix: "Insight Marker",
    });

    expect(anchors).toHaveLength(2);
    expect(Math.hypot(anchors[0].x - 900, anchors[0].y + 1_500)).toBeLessThan(760);
  });

  it("avoids straight-line blocked route beacon candidates", () => {
    const anchors = createLocalChoiceAnchors({
      count: 1,
      player: { x: 0, y: 0 },
      center: { x: 100, y: 0 },
      distance: 100,
      idPrefix: "route",
      labelPrefix: "Route Marker",
      isPointWalkable: (x, y) => !(x > 32 && Math.abs(y) < 24),
    });

    expect(anchors[0].y).not.toBe(0);
  });

  it("fine-searches narrow exits around the first route angle", () => {
    const desiredAngle = (-187.5 * Math.PI) / 180;
    const anchors = createLocalChoiceAnchors({
      count: 1,
      player: { x: 0, y: 0 },
      center: { x: -100, y: -100 },
      distance: 1_000,
      idPrefix: "route",
      labelPrefix: "Route Marker",
      minimumDistanceScale: 0.94,
      isPointWalkable: (x, y) => Math.abs(normalizeAngle(Math.atan2(y, x) - desiredAngle)) < 0.05,
    });

    expect(Math.abs(normalizeAngle(Math.atan2(anchors[0].y, anchors[0].x) - desiredAngle))).toBeLessThan(0.05);
  });

  it("estimates detours when a direct target line is blocked", () => {
    const estimate = estimateWalkablePathDistance(
      { x: 0, y: 0 },
      { x: 360, y: 0 },
      {
        gridSize: 80,
        isPointWalkable: (x, y) => !(x > 140 && x < 220 && Math.abs(y) < 180),
      },
    );

    expect(estimate.reachable).toBe(true);
    expect(estimate.direct).toBe(false);
    expect(estimate.distance).toBeGreaterThan(360);
  });

  it("marks targets unreachable when the local walkable search cannot cross a wall", () => {
    const estimate = estimateWalkablePathDistance(
      { x: 0, y: 0 },
      { x: 360, y: 0 },
      {
        gridSize: 80,
        isPointWalkable: (x) => x < 140 || x > 220,
      },
    );

    expect(estimate.reachable).toBe(false);
  });

  it("keeps first route travel distance inside the 8-12 second target band when detouring", () => {
    const anchors = createLocalChoiceAnchors({
      count: 1,
      player: { x: 0, y: 0 },
      center: { x: FirstRouteBeaconDistance, y: 0 },
      distance: FirstRouteBeaconDistance,
      idPrefix: "route",
      labelPrefix: "Route Marker",
      travelDistanceRange: {
        min: FirstRouteBeaconMinTravelDistance,
        max: FirstRouteBeaconMaxTravelDistance,
      },
      isPointWalkable: (x, y) => !(x > 820 && x < 980 && Math.abs(y) < 220),
    });

    const estimate = estimateWalkablePathDistance({ x: 0, y: 0 }, anchors[0], {
      gridSize: 96,
      isPointWalkable: (x, y) => !(x > 820 && x < 980 && Math.abs(y) < 220),
    });

    expect(estimate.reachable).toBe(true);
    expect(estimate.distance).toBeGreaterThanOrEqual(FirstRouteBeaconMinTravelDistance);
    expect(estimate.distance).toBeLessThanOrEqual(FirstRouteBeaconMaxTravelDistance);
  });

  it("skips boundary-clamped candidates that would make the first route too close", () => {
    const anchors = createLocalChoiceAnchors({
      count: 1,
      player: { x: 2_208, y: 2_080 },
      center: { x: 2_208, y: 4_000 },
      bounds: { x: -3_072, y: -3_072, width: 6_144, height: 6_144 },
      distance: FirstRouteBeaconDistance,
      idPrefix: "route",
      labelPrefix: "Route Marker",
      minimumDistanceScale: 0.94,
    });

    const distance = Math.hypot(anchors[0].x - 2_208, anchors[0].y - 2_080);
    expect(distance).toBeGreaterThan(1_850);
  });

  it("projects encounter enemies into one local combat pocket", () => {
    const spawns = createLocalEncounterSpawns(
      [
        ["raider", -310, -120],
        ["raider", 290, -90],
        ["brute", 0, -260],
      ],
      { x: 1_000, y: -1_600 },
      { x: 0, y: 0 },
    );

    expect(spawns).toHaveLength(3);
    for (const [, x, y] of spawns) {
      const distance = Math.hypot(x - 1_000, y + 1_600);
      expect(distance).toBeGreaterThan(140);
      expect(distance).toBeLessThan(250);
    }
  });

  it("nudges encounter enemies out of blocked local pockets", () => {
    const spawns = createLocalEncounterSpawns(
      [["raider", 0, 0]],
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { isPointWalkable: (x, y) => !(x > 120 && Math.abs(y) < 120) },
    );

    const [, x, y] = spawns[0];
    expect(x > 120 && Math.abs(y) < 120).toBe(false);
    expect(Math.hypot(x, y)).toBeLessThan(260);
  });
});

function normalizeAngle(angle: number): number {
  let normalized = angle;
  while (normalized <= -Math.PI) normalized += Math.PI * 2;
  while (normalized > Math.PI) normalized -= Math.PI * 2;
  return normalized;
}
