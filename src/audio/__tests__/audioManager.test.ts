import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioManager } from "../AudioManager";

function createStorage(seed: Record<string, string> = {}) {
  const values = new Map(Object.entries(seed));
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("audio settings migration", () => {
  it("clamps old stored volume values and ignores corrupt settings", () => {
    vi.stubGlobal(
      "localStorage",
      createStorage({
        "ink-wuxia-audio-settings": JSON.stringify({
          muted: true,
          masterVolume: 2,
          sfxVolume: -1,
          musicVolume: 0.42,
        }),
      }),
    );
    const settings = new AudioManager().getSettings();

    expect(settings).toEqual({
      muted: true,
      masterVolume: 1,
      sfxVolume: 0,
      musicVolume: 0.42,
    });

    vi.stubGlobal("localStorage", createStorage({ "ink-wuxia-audio-settings": "{bad json" }));
    expect(new AudioManager().getSettings()).toEqual({
      muted: false,
      masterVolume: 1,
      sfxVolume: 0.78,
      musicVolume: 0.25,
    });
  });
});
