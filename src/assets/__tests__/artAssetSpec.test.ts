import { describe, expect, it } from "vitest";
import { createArtAssetSpecReport, formatArtAssetSpecSummary, serializeArtAssetSpecReport } from "../ArtAssetSpec";

describe("art asset spec", () => {
  it("locks the player art production contract", () => {
    const report = createArtAssetSpecReport(42);

    expect(report.player.frameSize).toBe(128);
    expect(report.player.directionCount).toBe(8);
    expect(report.player.actionCount).toBe(6);
    expect(report.player.expectedSpritesheetCount).toBe(48);
    expect(report.player.variants).toHaveLength(6);
    expect(report.checks.every((check) => check.status === "pass")).toBe(true);
  });

  it("formats and serializes a copyable art brief", () => {
    const report = createArtAssetSpecReport(84);
    const summary = formatArtAssetSpecSummary(report);

    expect(serializeArtAssetSpecReport(report)).toContain('"generatedAtMs": 84');
    expect(summary).toContain("美术资源规范");
    expect(summary).toContain("128x128");
    expect(summary).toContain("命名");
  });
});
