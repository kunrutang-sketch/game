import { describe, expect, it } from "vitest";
import { createMapPingHudState, formatMapDirection, type MapPingTarget } from "../MapPings";

describe("map pings", () => {
  it("formats world directions using screen-space y down octants", () => {
    expect(formatMapDirection(0, 0, 10, 0)).toBe("E");
    expect(formatMapDirection(0, 0, 0, 10)).toBe("S");
    expect(formatMapDirection(0, 0, -10, -10)).toBe("NW");
  });

  it("sorts pings by priority before distance", () => {
    const targets: MapPingTarget[] = [
      { id: "poi", kind: "poi", label: "Nearby POI", x: 10, y: 0, priority: 1 },
      { id: "boss", kind: "boss", label: "Boss", x: 500, y: 0, priority: 10 },
    ];

    const state = createMapPingHudState(targets, { x: 0, y: 0 });

    expect(state.pings.map((ping) => ping.id)).toEqual(["boss", "poi"]);
  });

  it("supports distance overrides for safe-zone edge pings", () => {
    const state = createMapPingHudState(
      [{ id: "zone", kind: "safeZone", label: "Zone Edge", x: 1000, y: 0, distanceOverride: 120 }],
      { x: 0, y: 0 },
    );

    expect(state.pings[0]).toMatchObject({ id: "zone", distance: 120, direction: "E" });
  });
});
