import { describe, expect, it } from "vitest";
import { getMatchSpawnRegions, selectSpawnRegion, type SpawnRegion } from "../SpawnSelection";

const regions: SpawnRegion[] = [
  { id: "solo_start", label: "Solo", x: 0, y: 0, width: 128, height: 128, role: "solo" },
  { id: "player_spawn_northwest", label: "Northwest", x: -2200, y: -2100, width: 320, height: 320, role: "player" },
  { id: "player_spawn_northeast", label: "Northeast", x: 2200, y: -2100, width: 320, height: 320, role: "player" },
  { id: "player_spawn_southwest", label: "Southwest", x: -2100, y: 2100, width: 320, height: 320, role: "player" },
];

describe("spawn selection", () => {
  it("uses multiplayer-ready player regions before solo fallback regions", () => {
    expect(getMatchSpawnRegions(regions).map((region) => region.id)).toEqual([
      "player_spawn_northwest",
      "player_spawn_northeast",
      "player_spawn_southwest",
    ]);
  });

  it("assigns different player indexes to different regions for the same seed", () => {
    const first = selectSpawnRegion(regions, { seed: 4, playerIndex: 0 });
    const second = selectSpawnRegion(regions, { seed: 4, playerIndex: 1 });

    expect(first?.region.id).toBe("player_spawn_northeast");
    expect(second?.region.id).toBe("player_spawn_southwest");
  });

  it("honors a preferred spawn id for debug and reconnect flows", () => {
    const selected = selectSpawnRegion(regions, { seed: 4, playerIndex: 0, preferredId: "solo_start" });

    expect(selected?.region.id).toBe("solo_start");
    expect(selected?.position).toEqual({ x: 0, y: 0 });
  });

  it("honors a preferred player spawn index for playtesting", () => {
    const selected = selectSpawnRegion(regions, { seed: 4, preferredIndex: 0 });

    expect(selected?.region.id).toBe("player_spawn_northwest");
    expect(selected?.poolIndex).toBe(0);
  });
});
