import { describe, expect, it } from "vitest";
import {
  getAuthoritativeMatchReadySummary,
  joinAuthoritativeMatch,
  setAuthoritativePlayerReady,
  startAuthoritativeMatch,
  createAuthoritativeMatch,
} from "../AuthoritativeMatch";
import {
  ThreePlayerNetplayRoomPreset,
  createGeneratedLocalRoomMatchOptions,
  createThreePlayerVerticalSliceRoomMatchOptions,
} from "../LocalRoomDefaults";

describe("local room defaults", () => {
  it("defines a three-player vertical-slice room preset", () => {
    const options = createThreePlayerVerticalSliceRoomMatchOptions("round7-room", 11);

    expect(options.matchId).toBe("round7-room");
    expect(options.config?.maxPlayers).toBe(ThreePlayerNetplayRoomPreset.maxPlayers);
    expect(options.config?.maxPlayers).toBe(3);
    expect(options.config?.reviveRadius).toBeGreaterThan(72);
    expect(options.config?.reviveDelayMs).toBeLessThan(1200);
    expect(options.selectedNodeIds).toEqual([...ThreePlayerNetplayRoomPreset.selectedNodeIds]);
    expect(options.nightlordId).toBe("inkBlade");
    expect(options.calamityTier).toBe(ThreePlayerNetplayRoomPreset.calamityTier);
  });

  it("generates four unique route nodes for dynamic lobby rooms", () => {
    const options = createGeneratedLocalRoomMatchOptions("lobby-alpha", 0);

    expect(options.selectedNodeIds).toHaveLength(4);
    expect(new Set(options.selectedNodeIds).size).toBe(4);
    expect(options.poiAnchors?.map((poi) => poi.id)).toEqual(options.selectedNodeIds);
  });

  it("lets exactly three players ready and start the slice", () => {
    let state = createAuthoritativeMatch(createThreePlayerVerticalSliceRoomMatchOptions("round7-ready", 22));

    for (const playerId of ["p1", "p2", "p3"]) {
      state = joinAuthoritativeMatch(state, {
        clientId: `client-${playerId}`,
        playerId,
        teamId: "blue",
      }).state;
    }

    const rejected = joinAuthoritativeMatch(state, {
      clientId: "client-p4",
      playerId: "p4",
      teamId: "blue",
    });
    expect(rejected.event).toMatchObject({ type: "joinRejected", reason: "match-full" });
    expect(rejected.state.players).toHaveLength(3);

    for (const player of state.players) {
      state = setAuthoritativePlayerReady(state, { playerId: player.id, ready: true }).state;
    }

    expect(getAuthoritativeMatchReadySummary(state)).toMatchObject({
      readyCount: 3,
      playerCount: 3,
      canStart: true,
    });

    state = startAuthoritativeMatch(state, { playerId: "p1" }).state;
    expect(state.status).toBe("running");
  });
});
