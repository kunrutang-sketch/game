import { afterEach, describe, expect, it, vi } from "vitest";
import { getPresetRouteOptions } from "../RunPresets";
import type { SafeZoneConfig } from "../SafeZone";
import {
  applyDailyChallengeRouteFocus,
  applyDailyChallengeSafeZoneModifier,
  createDailyChallengeForDate,
  createDailyChallengeHudState,
  createSeededChallenge,
  getSelectedDailyChallenge,
  recordDailyChallengeAttempt,
} from "../DailyChallenge";

const DailyAttemptKey = "ink-wuxia-daily-challenge-attempts-v1";

function createStorage(seed: Record<string, string> = {}) {
  const values = new Map(Object.entries(seed));
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      values.delete(key);
    }),
    values,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("daily challenge", () => {
  it("creates a stable daily challenge seed from a date key", () => {
    const first = createDailyChallengeForDate("2026-05-10");
    const second = createDailyChallengeForDate("2026-05-10");

    expect(first.kind).toBe("daily");
    expect(first.dateKey).toBe("2026-05-10");
    expect(first.routeSeed).toBe(second.routeSeed);
    expect(first.label).toContain("每日挑战");
    expect(createDailyChallengeHudState(first).summaryLine).toContain("路线种子");
    expect(first.modifierLabel.length).toBeGreaterThan(0);
    expect(first.rewardPreviewLabel.length).toBeGreaterThan(0);
    expect(first.routeFocusLabels.length).toBeGreaterThanOrEqual(3);
  });

  it("supports seeded challenge URLs without colliding with debug routeSeed flows", () => {
    const daily = getSelectedDailyChallenge("?challenge=daily&challengeDate=2026-05-10");
    const seeded = getSelectedDailyChallenge("?challenge=seeded&challengeSeed=iron-contract");
    const debugRoute = getSelectedDailyChallenge("?routeSeed=3");

    expect(daily?.kind).toBe("daily");
    expect(daily?.routeSeed).toBe(createDailyChallengeForDate("2026-05-10").routeSeed);
    expect(seeded?.kind).toBe("seeded");
    expect(seeded?.seedInput).toBe("iron-contract");
    expect(seeded?.routeSeed).toBe(createSeededChallenge("iron-contract").routeSeed);
    expect(debugRoute).toBeNull();
  });

  it("puts the featured challenge route into the next route choice set", () => {
    const challenge = createSeededChallenge("rain-bridge-smoke");
    const baseOptions = getPresetRouteOptions("standard", 0, challenge.routeSeed, []);
    const focused = applyDailyChallengeRouteFocus(baseOptions, challenge, 0, []);

    expect(focused).toHaveLength(baseOptions.length);
    expect(focused[0].node.id).toBe(challenge.routeFocusNodeIds[0]);
    expect(new Set(focused.map((option) => option.node.id)).size).toBe(baseOptions.length);
  });

  it("falls forward to the next featured route after one focus node is selected", () => {
    const challenge = createSeededChallenge("rain-bridge-smoke");
    const selected = [challenge.routeFocusNodeIds[0]];
    const baseOptions = getPresetRouteOptions("standard", 1, challenge.routeSeed, selected);
    const focused = applyDailyChallengeRouteFocus(baseOptions, challenge, 1, selected);

    expect(focused[0].node.id).toBe(challenge.routeFocusNodeIds[1]);
  });

  it("applies a real night fog modifier, not just a renamed seed", () => {
    const challenge = createDailyChallengeForDate("2026-05-10");
    const baseConfig: SafeZoneConfig = {
      center: { x: 0, y: 0 },
      initialRadius: 1000,
      phases: [{ id: "test", label: "Test", durationMs: 100_000, radius: 700, damagePerSecond: 10 }],
    };
    const modified = applyDailyChallengeSafeZoneModifier(baseConfig, challenge);

    expect(modified.phases[0].durationMs).toBeLessThan(baseConfig.phases[0].durationMs);
    expect(modified.phases[0].damagePerSecond).toBeGreaterThan(baseConfig.phases[0].damagePerSecond);
    expect(baseConfig.phases[0].durationMs).toBe(100_000);
  });

  it("migrates bad local attempt data and keeps recording attempts", () => {
    const storage = createStorage({
      [DailyAttemptKey]: JSON.stringify({
        "daily-2026-05-10-rain-bridge-smoke": {
          attempts: -5,
          completed: false,
          bestGrade: "Z",
          lastPlayedAt: 42,
        },
      }),
    });
    vi.stubGlobal("localStorage", storage);
    const challenge = createDailyChallengeForDate("2026-05-10");

    const initial = createDailyChallengeHudState(challenge);
    expect(initial.status?.attempts).toBe(0);
    expect(initial.status?.bestGrade).toBeNull();
    expect(initial.status?.statusLine).toContain("路线种子");

    const recorded = recordDailyChallengeAttempt(challenge, true, "A", new Date("2026-05-10T12:00:00Z"));
    expect(recorded?.attempts).toBe(1);
    expect(recorded?.completed).toBe(true);
    expect(recorded?.bestGrade).toBe("A");
    expect(storage.setItem).toHaveBeenCalledWith(DailyAttemptKey, expect.stringContaining(challenge.id));
  });
});
