import { describe, expect, it } from "vitest";
import {
  getEnemyAnimatedArtPackMode,
  getPlayerArtPackMode,
  getSimulatedErrorFallbackMode,
  getVfxArtPackMode,
  isExplicitDebugMode,
  isTruthyFlag,
} from "../RuntimeFlags";

describe("runtime flags", () => {
  it("requires an explicit debug or dev flag for player-facing debug UI", () => {
    expect(isExplicitDebugMode("")).toBe(false);
    expect(isExplicitDebugMode("?player=default")).toBe(false);
    expect(isExplicitDebugMode("?debug=1")).toBe(true);
    expect(isExplicitDebugMode("?dev=true")).toBe(true);
    expect(isExplicitDebugMode("?tools=on")).toBe(true);
  });

  it("parses only intentional truthy flag values", () => {
    expect(isTruthyFlag("1")).toBe(true);
    expect(isTruthyFlag("yes")).toBe(true);
    expect(isTruthyFlag("0")).toBe(false);
    expect(isTruthyFlag(null)).toBe(false);
  });

  it("parses explicit smoke-only error fallback modes", () => {
    expect(getSimulatedErrorFallbackMode("")).toBeNull();
    expect(getSimulatedErrorFallbackMode("?player=default")).toBeNull();
    expect(getSimulatedErrorFallbackMode("?errorFallback=startup")).toBe("startup");
    expect(getSimulatedErrorFallbackMode("?simulateErrorFallback=boot-load")).toBe("bootLoad");
    expect(getSimulatedErrorFallbackMode("?simulateError=runtime")).toBe("runtime");
    expect(getSimulatedErrorFallbackMode("?errorFallback=stacktrace")).toBeNull();
  });

  it("parses enemy animated-art optional pack smoke modes", () => {
    expect(getEnemyAnimatedArtPackMode("")).toBeNull();
    expect(getEnemyAnimatedArtPackMode("?player=default")).toBeNull();
    expect(getEnemyAnimatedArtPackMode("?enemyAnimatedPack=missing")).toBe("missing");
    expect(getEnemyAnimatedArtPackMode("?simulateEnemyAnimatedPack=off")).toBe("missing");
    expect(getEnemyAnimatedArtPackMode("?enemyAnimatedPack=default")).toBeNull();
  });

  it("parses player-art optional pack smoke modes", () => {
    expect(getPlayerArtPackMode("")).toBeNull();
    expect(getPlayerArtPackMode("?player=female")).toBeNull();
    expect(getPlayerArtPackMode("?playerArtPack=missing")).toBe("missing");
    expect(getPlayerArtPackMode("?simulatePlayerArtPack=off")).toBe("missing");
    expect(getPlayerArtPackMode("?playerArtPack=default")).toBeNull();
  });

  it("parses VFX optional pack smoke modes", () => {
    expect(getVfxArtPackMode("")).toBeNull();
    expect(getVfxArtPackMode("?player=female")).toBeNull();
    expect(getVfxArtPackMode("?vfxPack=missing")).toBe("missing");
    expect(getVfxArtPackMode("?simulateVfxPack=off")).toBe("missing");
    expect(getVfxArtPackMode("?vfxArtPack=default")).toBeNull();
  });
});
