import { describe, expect, it } from "vitest";
import {
  DefaultSafeZoneConfig,
  createSafeZoneConfigForBounds,
  createSafeZoneState,
  getDistanceFromSafeZoneEdge,
  getSafeZoneDamagePerSecond,
  getSafeZonePressureReadability,
  getSafeZoneSnapshot,
  isPointInsideSafeZone,
  type SafeZoneConfig,
} from "../SafeZone";

const config: SafeZoneConfig = {
  center: { x: 10, y: -10 },
  initialRadius: 1000,
  phases: [
    { id: "one", label: "One", durationMs: 1000, radius: 600, damagePerSecond: 1 },
    { id: "two", label: "Two", durationMs: 1000, radius: 200, damagePerSecond: 4 },
  ],
};

describe("safe zone timeline", () => {
  it("starts at the configured initial radius", () => {
    const state = createSafeZoneState(config, 500);
    const snapshot = getSafeZoneSnapshot(state, 500);

    expect(snapshot.radius).toBe(1000);
    expect(snapshot.phaseId).toBe("one");
  });

  it("interpolates radius inside the active phase", () => {
    const state = createSafeZoneState(config, 0);
    const snapshot = getSafeZoneSnapshot(state, 500);

    expect(snapshot.radius).toBe(800);
    expect(snapshot.progress).toBe(0.5);
  });

  it("advances phases after their duration", () => {
    const state = createSafeZoneState(config, 0);
    const snapshot = getSafeZoneSnapshot(state, 1500);

    expect(snapshot.phaseId).toBe("two");
    expect(snapshot.radius).toBe(400);
    expect(snapshot.damagePerSecond).toBe(4);
  });

  it("reports inside and outside points relative to the ring", () => {
    const state = createSafeZoneState(config, 0);
    const snapshot = getSafeZoneSnapshot(state, 1000);

    expect(isPointInsideSafeZone(snapshot, 10, -10)).toBe(true);
    expect(getDistanceFromSafeZoneEdge(snapshot, 610, -10)).toBe(0);
    expect(isPointInsideSafeZone(snapshot, 611, -10)).toBe(false);
  });

  it("only deals damage outside the safe zone", () => {
    const state = createSafeZoneState(config, 0);
    const snapshot = getSafeZoneSnapshot(state, 1500);

    expect(getSafeZoneDamagePerSecond(snapshot, 10, -10)).toBe(0);
    expect(getSafeZoneDamagePerSecond(snapshot, 800, -10)).toBe(4);
  });

  it("labels safe-zone pressure for safe, edge, outside, and critical positions", () => {
    const state = createSafeZoneState(config, 0);
    const snapshot = getSafeZoneSnapshot(state, 1000);

    expect(getSafeZonePressureReadability(snapshot, 10, -10)).toMatchObject({
      severity: "safe",
      pingStatus: "圈内",
    });
    expect(getSafeZonePressureReadability(snapshot, 510, -10)).toMatchObject({
      severity: "edge",
      label: "雾沿",
    });
    expect(getSafeZonePressureReadability(snapshot, 720, -10)).toMatchObject({
      severity: "outside",
      pingStatus: "圈外 -1/s",
    });
    expect(getSafeZonePressureReadability({ ...snapshot, damagePerSecond: 12 }, 720, -10)).toMatchObject({
      severity: "critical",
      pingStatus: "危急 -12/s",
    });
  });

  it("gives the first route choice a no-damage grace window", () => {
    const state = createSafeZoneState(DefaultSafeZoneConfig, 0);
    const snapshot = getSafeZoneSnapshot(state, 60_000);

    expect(snapshot.phaseId).toBe("watch1");
    expect(snapshot.damagePerSecond).toBe(0);
    expect(isPointInsideSafeZone(snapshot, 2_272, -2_080)).toBe(true);
  });

  it("keeps the default circle collapse at fifteen minutes", () => {
    const totalDurationMs = DefaultSafeZoneConfig.phases.reduce((total, phase) => total + phase.durationMs, 0);

    expect(totalDurationMs).toBe(15 * 60_000);
    expect(DefaultSafeZoneConfig.phases.map((phase) => phase.durationMs)).toEqual([
      180_000, 180_000, 180_000, 180_000, 180_000,
    ]);
  });

  it("scales the opening circle to the large survival map bounds", () => {
    const scaledConfig = createSafeZoneConfigForBounds({
      x: -6144,
      y: -6144,
      width: 12288,
      height: 12288,
    });

    expect(scaledConfig.center).toEqual({ x: 0, y: 0 });
    expect(scaledConfig.initialRadius).toBeCloseTo(Math.hypot(6144, 6144) + 64, 5);
    expect(scaledConfig.phases[0].radius).toBe(6200);
    expect(scaledConfig.phases[1].radius).toBe(3500);
    expect(scaledConfig.phases.at(-1)?.radius).toBe(560);
  });
});
