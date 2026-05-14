export interface SafeZonePoint {
  x: number;
  y: number;
}

export interface SafeZonePhaseConfig {
  id: string;
  label: string;
  durationMs: number;
  radius: number;
  damagePerSecond: number;
}

export interface SafeZoneConfig {
  center: SafeZonePoint;
  initialRadius: number;
  phases: readonly SafeZonePhaseConfig[];
}

export interface SafeZoneBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SafeZoneState {
  config: SafeZoneConfig;
  startedAtMs: number;
}

export interface SafeZoneSnapshot {
  center: SafeZonePoint;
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
}

export type SafeZonePressureSeverity = "safe" | "edge" | "outside" | "critical";

export interface SafeZonePressureReadability {
  severity: SafeZonePressureSeverity;
  label: string;
  detailLabel: string;
  pingStatus: string;
  edgeDistance: number;
  damagePerSecond: number;
  urgency: number;
}

export const DefaultSafeZoneConfig: SafeZoneConfig = {
  center: { x: 0, y: 0 },
  initialRadius: 3500,
  phases: [
    { id: "watch1", label: "初更", durationMs: 180_000, radius: 3100, damagePerSecond: 0 },
    { id: "watch2", label: "二更", durationMs: 180_000, radius: 1750, damagePerSecond: 3 },
    { id: "watch3", label: "三更", durationMs: 180_000, radius: 1050, damagePerSecond: 6 },
    { id: "nightlord", label: "夜主降临", durationMs: 180_000, radius: 540, damagePerSecond: 11 },
    { id: "lastLight", label: "残灯", durationMs: 180_000, radius: 280, damagePerSecond: 18 },
  ],
};

const ReferenceMapSize = 6144;
const FullMapStartPadding = 64;

export function createSafeZoneConfigForBounds(
  bounds: SafeZoneBounds,
  baseConfig: SafeZoneConfig = DefaultSafeZoneConfig,
): SafeZoneConfig {
  const halfWidth = Math.max(1, bounds.width / 2);
  const halfHeight = Math.max(1, bounds.height / 2);
  const worldScale = Math.max(1, Math.min(bounds.width, bounds.height) / ReferenceMapSize);
  const fullMapRadius = Math.hypot(halfWidth, halfHeight) + FullMapStartPadding;
  const edgeRadius = Math.max(halfWidth, halfHeight);

  return {
    center: {
      x: bounds.x + halfWidth,
      y: bounds.y + halfHeight,
    },
    initialRadius: Math.max(baseConfig.initialRadius * worldScale, fullMapRadius),
    phases: baseConfig.phases.map((phase, index) => ({
      ...phase,
      radius: Math.max(phase.radius * worldScale, index === 0 ? edgeRadius : 0),
    })),
  };
}

export function createSafeZoneState(config: SafeZoneConfig = DefaultSafeZoneConfig, startedAtMs = 0): SafeZoneState {
  return {
    config,
    startedAtMs,
  };
}

export function getSafeZoneSnapshot(state: SafeZoneState, nowMs: number): SafeZoneSnapshot {
  const elapsedMs = Math.max(0, nowMs - state.startedAtMs);
  const phases = state.config.phases;
  let phaseStartedAtMs = 0;
  let previousRadius = state.config.initialRadius;

  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    const phaseEndsAtMs = phaseStartedAtMs + phase.durationMs;
    const isFinalPhase = i === phases.length - 1;

    if (elapsedMs <= phaseEndsAtMs || isFinalPhase) {
      const phaseElapsedMs = Math.max(0, elapsedMs - phaseStartedAtMs);
      const progress = clamp01(phaseElapsedMs / Math.max(1, phase.durationMs));
      return {
        center: state.config.center,
        radius: lerp(previousRadius, phase.radius, progress),
        previousRadius,
        targetRadius: phase.radius,
        phaseIndex: i,
        phaseId: phase.id,
        phaseLabel: phase.label,
        phaseElapsedMs,
        phaseDurationMs: phase.durationMs,
        phaseRemainingMs: Math.max(0, phase.durationMs - phaseElapsedMs),
        progress,
        damagePerSecond: phase.damagePerSecond,
        isFinalPhase,
      };
    }

    phaseStartedAtMs = phaseEndsAtMs;
    previousRadius = phase.radius;
  }

  const fallback = phases[phases.length - 1];
  return {
    center: state.config.center,
    radius: fallback?.radius ?? state.config.initialRadius,
    previousRadius: fallback?.radius ?? state.config.initialRadius,
    targetRadius: fallback?.radius ?? state.config.initialRadius,
    phaseIndex: Math.max(0, phases.length - 1),
    phaseId: fallback?.id ?? "none",
    phaseLabel: fallback?.label ?? "安全区",
    phaseElapsedMs: 0,
    phaseDurationMs: fallback?.durationMs ?? 1,
    phaseRemainingMs: 0,
    progress: 1,
    damagePerSecond: fallback?.damagePerSecond ?? 0,
    isFinalPhase: true,
  };
}

export function getDistanceFromSafeZoneCenter(snapshot: SafeZoneSnapshot, x: number, y: number): number {
  const dx = x - snapshot.center.x;
  const dy = y - snapshot.center.y;
  return Math.hypot(dx, dy);
}

export function getDistanceFromSafeZoneEdge(snapshot: SafeZoneSnapshot, x: number, y: number): number {
  return snapshot.radius - getDistanceFromSafeZoneCenter(snapshot, x, y);
}

export function isPointInsideSafeZone(snapshot: SafeZoneSnapshot, x: number, y: number): boolean {
  return getDistanceFromSafeZoneEdge(snapshot, x, y) >= 0;
}

export function getSafeZoneDamagePerSecond(snapshot: SafeZoneSnapshot, x: number, y: number): number {
  return isPointInsideSafeZone(snapshot, x, y) ? 0 : snapshot.damagePerSecond;
}

export function getSafeZonePressureReadability(
  snapshot: SafeZoneSnapshot,
  x: number,
  y: number,
): SafeZonePressureReadability {
  const edgeDistance = getDistanceFromSafeZoneEdge(snapshot, x, y);
  const absDistance = Math.round(Math.abs(edgeDistance));
  const remainingSeconds = Math.ceil(snapshot.phaseRemainingMs / 1000);
  const outside = edgeDistance < 0;
  const edgeBand = edgeDistance >= 0 && edgeDistance <= 360;
  const critical = outside && snapshot.damagePerSecond >= 10;
  const severity: SafeZonePressureSeverity = critical ? "critical" : outside ? "outside" : edgeBand ? "edge" : "safe";

  switch (severity) {
    case "critical":
      return {
        severity,
        label: "夜雾危急",
        detailLabel: `圈外 ${absDistance}m / -${Math.round(snapshot.damagePerSecond)}/s / ${remainingSeconds}s`,
        pingStatus: `危急 -${Math.round(snapshot.damagePerSecond)}/s`,
        edgeDistance,
        damagePerSecond: snapshot.damagePerSecond,
        urgency: 1,
      };
    case "outside":
      return {
        severity,
        label: "夜雾圈外",
        detailLabel: `圈外 ${absDistance}m / -${Math.round(snapshot.damagePerSecond)}/s / ${remainingSeconds}s`,
        pingStatus: `圈外 -${Math.round(snapshot.damagePerSecond)}/s`,
        edgeDistance,
        damagePerSecond: snapshot.damagePerSecond,
        urgency: 0.85,
      };
    case "edge":
      return {
        severity,
        label: "雾沿",
        detailLabel: `雾沿 ${absDistance}m / 收束 ${remainingSeconds}s`,
        pingStatus: `雾沿 ${absDistance}m`,
        edgeDistance,
        damagePerSecond: 0,
        urgency: 0.55,
      };
    case "safe":
    default:
      return {
        severity,
        label: "圈内",
        detailLabel: `圈内 ${Math.round(edgeDistance)}m / 收束 ${remainingSeconds}s`,
        pingStatus: "圈内",
        edgeDistance,
        damagePerSecond: 0,
        urgency: 0.2,
      };
  }
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}
