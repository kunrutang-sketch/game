import { describe, expect, it } from "vitest";
import {
  ArenaBackgroundEntries,
  TimeOfDaySequence,
  getDeferredArenaBackgroundTimeFrames,
  getArenaBackground,
  getArenaBackgroundTimeFrames,
  getPublicDemoLoadingBackgrounds,
  getStartupArenaBackgroundTimeFrames,
} from "../BackgroundArt";

describe("BackgroundArt", () => {
  it("uses unique ids and texture keys", () => {
    const ids = new Set(ArenaBackgroundEntries.map((entry) => entry.id));
    const keys = new Set(ArenaBackgroundEntries.map((entry) => entry.key));

    expect(ids.size).toBe(ArenaBackgroundEntries.length);
    expect(keys.size).toBe(ArenaBackgroundEntries.length);
  });

  it("describes usable project asset paths and dimensions", () => {
    for (const entry of ArenaBackgroundEntries) {
      expect(entry.url).toMatch(/^\/assets\/backgrounds\/.+\.png$/);
      expect(entry.width).toBeGreaterThan(0);
      expect(entry.height).toBeGreaterThan(0);
    }
  });

  it("can look up registered backgrounds by id", () => {
    expect(getArenaBackground("karstRiverbank").key).toBe("arena_background_karst_riverbank");
    expect(getArenaBackground("snowMoonLake").key).toBe("arena_background_snow_moon_lake");
  });

  it("builds a complete time-of-day frame set for a background", () => {
    const frames = getArenaBackgroundTimeFrames("karstRiverbank");
    const dawnFrame = frames.find((frame) => frame.timeOfDay === "dawn");
    const noonFrame = frames.find((frame) => frame.timeOfDay === "noon");

    expect(frames.map((frame) => frame.timeOfDay)).toEqual([...TimeOfDaySequence]);
    expect(noonFrame?.url).toBe("/assets/backgrounds/time/karstRiverbank/karstRiverbank-dawn.webp");
    expect(noonFrame?.key).toBe(dawnFrame?.key);
    expect(frames.find((frame) => frame.timeOfDay === "deepNight")?.url).toBe(
      "/assets/backgrounds/time/karstRiverbank/karstRiverbank-deepNight.webp",
    );
  });

  it("keeps startup background frames lean and defers later time-of-day art", () => {
    const startupFrames = getStartupArenaBackgroundTimeFrames("karstRiverbank");
    const deferredFrames = getDeferredArenaBackgroundTimeFrames("karstRiverbank");

    expect(startupFrames.map((frame) => frame.timeOfDay)).toEqual(["dawn"]);
    expect(deferredFrames.map((frame) => frame.timeOfDay)).toEqual(["dusk", "night", "deepNight"]);
    expect(new Set([...startupFrames, ...deferredFrames].map((frame) => frame.key)).size).toBe(
      TimeOfDaySequence.length - 1,
    );
  });

  it("uses lightweight core route art for public demo loading backgrounds", () => {
    const loadingBackgrounds = getPublicDemoLoadingBackgrounds();

    expect(loadingBackgrounds).toHaveLength(7);
    expect(loadingBackgrounds.every((frame) => frame.timeOfDay === "dawn")).toBe(true);
    expect(loadingBackgrounds.every((frame) => frame.url.includes("/assets/backgrounds/time/"))).toBe(true);
    expect(loadingBackgrounds.map((frame) => frame.id)).toEqual(
      expect.arrayContaining(["karstRiverbank", "rainyCanalTown", "cloudMonastery"]),
    );
  });
});
