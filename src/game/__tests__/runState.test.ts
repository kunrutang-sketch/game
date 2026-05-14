import { describe, expect, it } from "vitest";
import { EncounterNodeList, NightlordWaveNumber, RunEncounterCount } from "../EncounterConfig";
import {
  completeCurrentEncounter,
  completeRun,
  createRunState,
  getRunProgress,
  getRunWaveNumber,
  selectRouteNode,
} from "../RunState";

describe("roguelite run state", () => {
  it("starts at the first route choice", () => {
    const state = createRunState(12);
    const progress = getRunProgress(state);

    expect(state.seed).toBe(12);
    expect(state.phase).toBe("routeChoice");
    expect(state.encounterIndex).toBe(0);
    expect(progress.stageLabel).toBe("初更");
    expect(progress.waveNumber).toBe(1);
  });

  it("selects a route and records the current node", () => {
    const nodeId = EncounterNodeList[0].id;
    const state = selectRouteNode(createRunState(), nodeId);

    expect(state.phase).toBe("combat");
    expect(state.currentNodeId).toBe(nodeId);
    expect(state.selectedNodeIds).toEqual([nodeId]);
  });

  it("advances through all route encounters into the nightlord phase", () => {
    let state = createRunState();
    for (let i = 0; i < RunEncounterCount; i++) {
      state = selectRouteNode(state, EncounterNodeList[i].id);
      state = completeCurrentEncounter(state);
    }

    expect(state.phase).toBe("nightlord");
    expect(getRunWaveNumber(state)).toBe(NightlordWaveNumber);
    expect(getRunProgress(state).stageLabel).toBe("夜主");
  });

  it("marks the run completed with a completion time", () => {
    const state = completeRun(createRunState(), 12345);

    expect(state.phase).toBe("completed");
    expect(state.completedAtMs).toBe(12345);
  });
});
