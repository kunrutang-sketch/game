import { describe, expect, it } from "vitest";
import { getHitStopRestoreTimerScale, normalizeHitStopTimeScale } from "../HitStop";

describe("hit-stop timing helpers", () => {
  it("uses inverse timer scale so restore timing ignores scene slow motion", () => {
    expect(getHitStopRestoreTimerScale(0.25)).toBe(4);
    expect(getHitStopRestoreTimerScale(0.5)).toBe(2);
    expect(getHitStopRestoreTimerScale(1)).toBe(1);
  });

  it("clamps invalid or zero time scales so restoration can still advance", () => {
    expect(normalizeHitStopTimeScale(0)).toBe(0.001);
    expect(normalizeHitStopTimeScale(-1)).toBe(0.001);
    expect(normalizeHitStopTimeScale(Number.NaN)).toBe(0.001);
    expect(getHitStopRestoreTimerScale(0)).toBe(1000);
  });
});
