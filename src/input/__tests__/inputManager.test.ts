import { beforeAll, describe, expect, it, vi } from "vitest";

let input: typeof import("../InputManager");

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
  };
}

describe("input binding migration", () => {
  beforeAll(async () => {
    vi.doMock("phaser", () => ({
      default: {
        Input: {
          Keyboard: {
            JustDown: () => false,
            KeyCodes: {
              A: 65,
              B: 66,
              C: 67,
              D: 68,
              F: 70,
              Q: 81,
              R: 82,
              S: 83,
              W: 87,
              ONE: 49,
              TWO: 50,
              THREE: 51,
              FOUR: 52,
              FIVE: 53,
              SIX: 54,
              SPACE: 32,
              SHIFT: 16,
              UP: 38,
              DOWN: 40,
              LEFT: 37,
              RIGHT: 39,
              ESC: 27,
              TAB: 9,
              ENTER: 13,
              BACKSPACE: 8,
            },
          },
        },
      },
    }));
    const context = {
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      getImageData: vi.fn(() => ({ data: new Uint8ClampedArray([255, 0, 0, 255]) })),
      putImageData: vi.fn(),
      globalCompositeOperation: "source-over",
      fillStyle: "",
    };
    class TestCanvasElement {}
    vi.stubGlobal("window", { cordova: undefined, ejecta: undefined, devicePixelRatio: 1 });
    vi.stubGlobal("HTMLCanvasElement", TestCanvasElement);
    vi.stubGlobal("document", {
      createElement: () =>
        Object.assign(new TestCanvasElement(), {
          getContext: () => context,
          style: {},
          width: 1,
          height: 1,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }),
      pointerLockElement: null,
      mozPointerLockElement: null,
      webkitPointerLockElement: null,
      documentElement: {},
    });
    vi.stubGlobal("navigator", {
      userAgent: "Windows",
      appVersion: "Windows",
      maxTouchPoints: 0,
      standalone: false,
    });
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        set src(_value: string) {
          this.onload?.();
        }
      },
    );
    input = await import("../InputManager");
  });

  it("falls back to defaults when stored keybind data is old or corrupt", () => {
    const storage = createStorage({
      [input.InputBindingStorageKey]: JSON.stringify({
        dash: 67,
        heavyAttack: -1,
        guard: 999,
        item1: 65,
        unknownAction: 70,
      }),
    });

    const bindings = input.getStoredInputBindings(storage);

    expect(bindings.dash).toBe(67);
    expect(bindings.heavyAttack).toBe(input.DefaultKeyBindings.heavyAttack);
    expect(bindings.guard).toBe(input.DefaultKeyBindings.guard);
    expect(bindings.item1).toBe(65);
    expect(bindings.moveUp).toBe(input.DefaultKeyBindings.moveUp);
  });

  it("normalizes settings rows and can reset stale stored mappings", () => {
    const storage = createStorage();
    input.setStoredInputBinding("dash", 67, storage);
    expect(input.getInputBindingRows(["dash"], storage)[0].keyLabel).toBe("C");

    const reset = input.resetStoredInputBindings(storage);
    expect(reset.dash).toBe(input.DefaultKeyBindings.dash);
    expect(storage.removeItem).toHaveBeenCalledWith(input.InputBindingStorageKey);
  });

  it("ignores non-object input binding payloads", () => {
    expect(input.normalizeInputBindings(null)).toEqual(input.DefaultKeyBindings);
    expect(input.normalizeInputBindings(["bad"])).toEqual(input.DefaultKeyBindings);
  });
});
