import { describe, expect, it } from "vitest";
import {
  createFirstRunOnboardingState,
  getFirstRunOnboardingSnapshot,
  recordFirstRunOnboardingSignal,
  serializeFirstRunOnboardingState,
} from "../FirstRunOnboarding";

describe("first-run onboarding", () => {
  it("guides movement, attack, dodge, skill, route choice, and Nightlord objective in order", () => {
    let state = createFirstRunOnboardingState(null);

    expect(getFirstRunOnboardingSnapshot(state).stepId).toBe("movement");
    state = recordFirstRunOnboardingSignal(state, "movement");
    expect(getFirstRunOnboardingSnapshot(state).stepId).toBe("attack");
    state = recordFirstRunOnboardingSignal(state, "attack");
    expect(getFirstRunOnboardingSnapshot(state).stepId).toBe("dodge");
    state = recordFirstRunOnboardingSignal(state, "dodge");
    expect(getFirstRunOnboardingSnapshot(state).stepId).toBe("skill");
    state = recordFirstRunOnboardingSignal(state, "skill");
    expect(getFirstRunOnboardingSnapshot(state, { routeChoiceActive: true }).stepId).toBe("routeChoice");
    state = recordFirstRunOnboardingSignal(state, "routeChoice");
    expect(getFirstRunOnboardingSnapshot(state, { nightlordObjectiveActive: true }).stepId).toBe("nightlordObjective");
    state = recordFirstRunOnboardingSignal(state, "nightlordObjective");
    expect(getFirstRunOnboardingSnapshot(state).active).toBe(false);
    expect(getFirstRunOnboardingSnapshot(state).completed).toBe(true);
  });

  it("persists completed steps and supports an explicit reset query", () => {
    const stored = serializeFirstRunOnboardingState({
      skipped: false,
      completedStepIds: ["movement", "attack"],
    });

    expect(createFirstRunOnboardingState(stored).completedStepIds).toEqual(["movement", "attack"]);
    expect(createFirstRunOnboardingState(stored, "?onboarding=1").completedStepIds).toEqual([]);
  });

  it("ignores future signals so context hints do not skip visible steps", () => {
    let state = createFirstRunOnboardingState(null);
    state = recordFirstRunOnboardingSignal(state, "routeChoice");

    expect(getFirstRunOnboardingSnapshot(state).stepId).toBe("movement");

    state = recordFirstRunOnboardingSignal(state, "movement");
    state = recordFirstRunOnboardingSignal(state, "attack");
    state = recordFirstRunOnboardingSignal(state, "nightlordObjective");

    expect(getFirstRunOnboardingSnapshot(state).stepId).toBe("dodge");
  });

  it("can be skipped without blocking gameplay", () => {
    const state = recordFirstRunOnboardingSignal(createFirstRunOnboardingState(null), "skip");
    const snapshot = getFirstRunOnboardingSnapshot(state);

    expect(snapshot.active).toBe(false);
    expect(snapshot.skipped).toBe(true);
  });
});
