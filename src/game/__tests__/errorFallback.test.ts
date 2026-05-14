import { describe, expect, it } from "vitest";
import { createErrorFallbackSnapshot } from "../ErrorFallback";

describe("error fallback", () => {
  it("keeps non-debug snapshots player-facing", () => {
    const snapshot = createErrorFallbackSnapshot(
      "runtime",
      new Error("Raw stack should stay hidden"),
      "?player=default",
    );

    expect(snapshot.mode).toBe("error_fallback");
    expect(snapshot.status).toBe("visible");
    expect(snapshot.debugMode).toBe(false);
    expect(snapshot.diagnostic).toBeNull();
    expect(snapshot.message).toBe("远征中断了，请重试，或返回主菜单。");
    expect(snapshot.detail).toBe("本次远征因意外问题中止。");
    expect(snapshot.actionLabels).toEqual(["重试", "主菜单"]);
  });

  it("includes diagnostics only for explicit debug mode", () => {
    const snapshot = createErrorFallbackSnapshot("startup", new Error("Module path detail"), "?debug=1");

    expect(snapshot.debugMode).toBe(true);
    expect(snapshot.diagnostic?.message).toBe("Module path detail");
  });
});
