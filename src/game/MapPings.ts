export type MapPingKind = "safeZone" | "poi" | "boss" | "route" | "reward" | "opportunity";

export interface MapPingTarget {
  id: string;
  kind: MapPingKind;
  label: string;
  x: number;
  y: number;
  priority?: number;
  status?: string;
  distanceOverride?: number;
}

export interface MapPing {
  id: string;
  kind: MapPingKind;
  label: string;
  distance: number;
  direction: string;
  priority: number;
  status: string;
}

export interface MapPingHudState {
  active: boolean;
  pings: MapPing[];
}

export function createMapPingHudState(
  targets: readonly MapPingTarget[],
  player: { x: number; y: number },
  maxCount = 6,
): MapPingHudState {
  const seen = new Set<string>();
  const pings: MapPing[] = [];

  for (const target of targets) {
    if (seen.has(target.id) || !isFinitePoint(target) || !isFinitePoint(player)) continue;
    seen.add(target.id);
    const distance =
      typeof target.distanceOverride === "number" && Number.isFinite(target.distanceOverride)
        ? Math.max(0, target.distanceOverride)
        : getDistance(player.x, player.y, target.x, target.y);
    pings.push({
      id: target.id,
      kind: target.kind,
      label: target.label,
      distance,
      direction: formatMapDirection(player.x, player.y, target.x, target.y),
      priority: target.priority ?? 0,
      status: target.status ?? "",
    });
  }

  pings.sort((a, b) => b.priority - a.priority || a.distance - b.distance || a.label.localeCompare(b.label));
  return {
    active: pings.length > 0,
    pings: pings.slice(0, Math.max(0, Math.floor(maxCount))),
  };
}

export function formatMapDirection(fromX: number, fromY: number, toX: number, toY: number): string {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const octant = Math.round(angle / (Math.PI / 4));
  const directions = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  return directions[(octant + 8) % 8];
}

function getDistance(fromX: number, fromY: number, toX: number, toY: number): number {
  return Math.hypot(toX - fromX, toY - fromY);
}

function isFinitePoint(point: { x: number; y: number }): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}
