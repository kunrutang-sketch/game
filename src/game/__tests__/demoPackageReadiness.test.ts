import { describe, expect, it } from "vitest";
import { createDemoPackageReadinessSnapshot, validateDemoPackageReadinessSnapshot } from "../DemoPackageReadiness";

describe("demo package readiness", () => {
  it("classifies the slim public-demo package as comfortable for the beta release budget", () => {
    const snapshot = createDemoPackageReadinessSnapshot({
      distSizeMb: 193.29,
      distFileCount: 1591,
      copiedAssetCount: 1586,
      missingAssetCount: 0,
      previewSmokeStatus: "pass",
      consoleErrors: 0,
    });

    expect(snapshot.targetLabel).toContain("Round 30");
    expect(snapshot.targetLabel).toContain("external tester");
    expect(snapshot.decision.gate).toBe("pass");
    expect(snapshot.decision.distSizeGate).toBe("pass");
    expect(snapshot.decision.distSizeDecision).toContain("beta release budget");
    expect(snapshot.decision.publicDistributionNote).toContain("player-art optional pack");
    expect(snapshot.decision.publicDistributionNote).toContain("starting weapon integrated");
    expect(snapshot.decision.publicDistributionNote).toContain("VFX");
    expect(snapshot.decision.publicDistributionNote).toContain("optional-pack delivery paths");
    expect(snapshot.decision.publicDistributionNote).toContain("background time directories");
    expect(snapshot.decision.publicDistributionNote).toContain("legacy noon PNG");
    expect(snapshot.commands.map((command) => command.id)).toEqual(
      expect.arrayContaining([
        "build",
        "preview",
        "distPreviewSmoke",
        "distEnemyAnimatedMissingSmoke",
        "distEnemyAnimatedAvailableSmoke",
        "distPlayerArtMissingSmoke",
        "distPlayerArtAvailableSmoke",
        "distVfxMissingSmoke",
        "distVfxAvailableSmoke",
        "demoPackageAudit",
      ]),
    );
    expect(snapshot.commands.find((command) => command.id === "distPreviewSmoke")?.label).toContain("gameplay");
    expect(snapshot.optionalPacks.map((pack) => pack.id)).toEqual(
      expect.arrayContaining(["enemyAnimated", "playerArt", "vfxArt", "backgroundTime", "backgroundNoon"]),
    );
    expect(snapshot.optionalPacks.find((pack) => pack.id === "enemyAnimated")?.outputDir).toContain("round36");
    expect(snapshot.optionalPacks.find((pack) => pack.id === "playerArt")?.outputDir).toContain("round36");
    expect(snapshot.optionalPacks.find((pack) => pack.id === "vfxArt")?.outputDir).toContain("round36");
    expect(snapshot.optionalPacks.find((pack) => pack.id === "backgroundTime")?.outputDir).toContain("round36");
    expect(snapshot.optionalPacks.find((pack) => pack.id === "backgroundNoon")?.outputDir).toContain("round36");
    expect(snapshot.optionalPacks.find((pack) => pack.id === "playerArt")?.availableSmokeCommand).toBe(
      "npm.cmd run smoke:dist-player-art-available",
    );
    expect(snapshot.optionalPacks.find((pack) => pack.id === "vfxArt")?.defaultMissingBehavior).toContain(
      "primitive fallback",
    );
    expect(snapshot.optionalPacks.filter((pack) => pack.includeInTesterHandoff)).toHaveLength(3);
    expect(snapshot.knownWarnings.map((warning) => warning.id)).toContain("lightweight-loading-background-url");
    expect(snapshot.knownWarnings.map((warning) => warning.impact).join("\n")).toContain(
      "optional-pack delivery paths",
    );
    expect(snapshot.knownWarnings.map((warning) => warning.impact).join("\n")).toContain("background optional pack");
    expect(snapshot.knownWarnings.map((warning) => warning.impact).join("\n")).toContain(
      "player gameplay spritesheets",
    );
    expect(snapshot.knownWarnings.map((warning) => warning.impact).join("\n")).toContain("VFX PNGs");
    expect(snapshot.feedbackIntake.placeholder).toContain("REPLACE_WITH");
    expect(snapshot.feedbackIntake.owner).toBe("external");
    expect(snapshot.feedbackIntake.ownerLabel).toContain("外部反馈负责人");
    expect(snapshot.feedbackIntake.handoffNote).toContain("占位符");
    expect(snapshot.feedbackIntake.testerReportTemplate.join("\n")).toContain("操作系统 + 浏览器版本");
    expect(snapshot.feedbackIntake.testerReportTemplate.join("\n")).toContain("路线种子");
    expect(
      [
        snapshot.feedbackIntake.ownerLabel,
        snapshot.feedbackIntake.handoffNote,
        ...snapshot.feedbackIntake.testerReportTemplate,
        ...snapshot.testerInstructions,
        snapshot.decision.distSizeDecision,
      ].join("\n"),
    ).not.toMatch(/澶栭儴|鍗犱綅|鎿嶄綔|娴忚|璇烽|绛夊緟|銆|锛/);
    expect(snapshot.licenseInventory.map((item) => item.id)).toEqual(
      expect.arrayContaining(["npm-runtime-dependencies", "image2-user-art", "codex-procedural-assets"]),
    );
    expect(validateDemoPackageReadinessSnapshot(snapshot)).toEqual([]);
  });

  it("blocks packages that exceed the release budget or ship missing assets/errors", () => {
    const snapshot = createDemoPackageReadinessSnapshot({
      distSizeMb: 1300,
      missingAssetCount: 2,
      previewSmokeStatus: "fail",
      consoleErrors: 1,
    });

    expect(snapshot.decision.gate).toBe("fail");
    expect(validateDemoPackageReadinessSnapshot(snapshot)).toEqual(
      expect.arrayContaining([
        "dist size 1300 MB exceeds release budget",
        "missing asset count must be zero",
        "dist preview smoke must not fail",
        "preview console error count must be zero",
      ]),
    );
  });
});
