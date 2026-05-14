import { describe, expect, it } from "vitest";
import {
  createResourceSnapshot,
  createRunDiagnostics,
  recordLoadoutConfirmed,
  recordNightlordStarted,
  recordRouteEnded,
  recordRouteSelected,
  recordRouteStarted,
  recordRunEnded,
  summarizeRunDiagnostics,
} from "../RunDiagnostics";

function makeSnapshot() {
  return createResourceSnapshot({
    health: 60,
    maxHealth: 120,
    qi: 25,
    maxQi: 100,
    poise: 40,
    maxPoise: 80,
    healthPotions: 1,
    qiPotions: 0,
    poisePotions: 2,
  });
}

describe("run diagnostics", () => {
  it("records route timing and summarizes average route duration", () => {
    let diagnostics = createRunDiagnostics(1000);
    diagnostics = recordLoadoutConfirmed(diagnostics, 1500);
    diagnostics = recordRouteSelected(diagnostics, {
      encounterIndex: 0,
      stageLabel: "first watch",
      nodeId: "oldTemple",
      routeLabel: "temple",
      rewardKind: "defense",
      nightTideLabel: "quiet",
      selectedAtMs: 1600,
    });
    diagnostics = recordRouteStarted(diagnostics, 0, 2000);
    diagnostics = recordRouteEnded(diagnostics, 0, 6500, makeSnapshot());

    const summary = summarizeRunDiagnostics(diagnostics, 7000);

    expect(summary.elapsedMs).toBe(6000);
    expect(summary.loadoutConfirmedAtMs).toBe(1500);
    expect(summary.routeDurationsMs).toEqual([4500]);
    expect(summary.averageRouteDurationMs).toBe(4500);
    expect(summary.routes[0].endSnapshot?.healthRatio).toBe(0.5);
    expect(summary.routes[0].endSnapshot?.poisePotions).toBe(2);
  });

  it("keeps the first loadout confirmation and replaces repeated route selections", () => {
    let diagnostics = createRunDiagnostics(0);
    diagnostics = recordLoadoutConfirmed(diagnostics, 100);
    diagnostics = recordLoadoutConfirmed(diagnostics, 200);
    diagnostics = recordRouteSelected(diagnostics, {
      encounterIndex: 1,
      stageLabel: "second watch",
      nodeId: "medicineShop",
      routeLabel: "medicine",
      rewardKind: "supply",
      nightTideLabel: "rising",
      selectedAtMs: 300,
    });
    diagnostics = recordRouteSelected(diagnostics, {
      encounterIndex: 1,
      stageLabel: "second watch",
      nodeId: "oreCave",
      routeLabel: "ore cave",
      rewardKind: "attack",
      nightTideLabel: "rising",
      selectedAtMs: 400,
    });

    expect(diagnostics.loadoutConfirmedAtMs).toBe(100);
    expect(diagnostics.routes).toHaveLength(1);
    expect(diagnostics.routes[0].nodeId).toBe("oreCave");
    expect(diagnostics.routes[0].selectedAtMs).toBe(400);
  });

  it("records nightlord duration and final run outcome", () => {
    let diagnostics = createRunDiagnostics(0);
    diagnostics = recordNightlordStarted(diagnostics, 10_000);
    diagnostics = recordRunEnded(diagnostics, 17_000, "cleared", makeSnapshot());

    const summary = summarizeRunDiagnostics(diagnostics, 99_000);

    expect(summary.elapsedMs).toBe(17_000);
    expect(summary.outcome).toBe("cleared");
    expect(summary.nightlordStartedAtMs).toBe(10_000);
    expect(summary.nightlordEndedAtMs).toBe(17_000);
    expect(summary.nightlordDurationMs).toBe(7000);
    expect(summary.finalSnapshot?.healthPotions).toBe(1);
  });

  it("clamps resource ratios into a stable zero to one range", () => {
    const snapshot = createResourceSnapshot({
      health: 150,
      maxHealth: 100,
      qi: -10,
      maxQi: 50,
      poise: 10,
      maxPoise: 0,
      healthPotions: 0,
      qiPotions: 0,
      poisePotions: 0,
    });

    expect(snapshot.healthRatio).toBe(1);
    expect(snapshot.qiRatio).toBe(0);
    expect(snapshot.poiseRatio).toBe(0);
  });
});
