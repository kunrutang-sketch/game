import { describe, expect, it } from "vitest";
import { createMapDensityTelemetry, type MapDensitySignal } from "../MapDensityTelemetry";
import { RunBalance } from "../RunBalance";

describe("map density telemetry", () => {
  it("passes the Round 5 cadence target when decisions, rewards, and threats are active", () => {
    const opportunitySignals: MapDensitySignal[] = [
      {
        id: "poi",
        kind: "poiEvent",
        label: "Wounded scout",
        expiresInMs: null,
        ambushCount: 1,
        distance: 420,
      },
      {
        id: "objective",
        kind: "routeObjective",
        label: "路线目标",
        expiresInMs: 55_000,
        ambushCount: 2,
        distance: 610,
      },
      {
        id: "pressure",
        kind: "pressureDetour",
        label: "限时支线",
        expiresInMs: 44_000,
        ambushCount: 2,
        distance: 760,
      },
    ];

    const telemetry = createMapDensityTelemetry({
      routeDepth: 2,
      routeChoiceCount: 2,
      rewardChoiceCount: 0,
      opportunitySignals,
      nightlordObjectiveActive: false,
      safeZoneSeverity: "edge",
    });

    expect(telemetry.activeSignalCount).toBeGreaterThanOrEqual(RunBalance.contentDensity.minActiveMapSignals);
    expect(telemetry.decisionSignalCount).toBeGreaterThanOrEqual(4);
    expect(telemetry.rewardSignalCount).toBe(2);
    expect(telemetry.threatSignalCount).toBe(3);
    expect(telemetry.nextTimedSignalMs).toBe(44_000);
    expect(telemetry.targetCadencePassed).toBe(true);
    expect(telemetry.emptyStretchRisk).toBe("low");
  });

  it("flags an empty travel stretch when the map has no active signals", () => {
    const telemetry = createMapDensityTelemetry({
      routeDepth: 1,
      routeChoiceCount: 0,
      rewardChoiceCount: 0,
      opportunitySignals: [],
      nightlordObjectiveActive: false,
      safeZoneSeverity: "safe",
    });

    expect(telemetry.activeSignalCount).toBe(0);
    expect(telemetry.targetCadencePassed).toBe(false);
    expect(telemetry.emptyStretchRisk).toBe("high");
  });

  it("counts critical safe-zone pressure as an active threat signal", () => {
    const telemetry = createMapDensityTelemetry({
      routeDepth: 4,
      routeChoiceCount: 2,
      rewardChoiceCount: 0,
      opportunitySignals: [],
      nightlordObjectiveActive: false,
      safeZoneSeverity: "critical",
    });

    expect(telemetry.activeSignalCount).toBe(3);
    expect(telemetry.threatSignalCount).toBe(1);
    expect(telemetry.targetCadencePassed).toBe(true);
  });
});
