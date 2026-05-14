import { BetaPerformanceBudgets, BetaReleaseTarget } from "./ReleaseReadiness";

export type DemoPackageGateStatus = "pass" | "watch" | "pending" | "fail";

export interface DemoPackageMetrics {
  distSizeMb: number | null;
  distFileCount: number | null;
  copiedAssetCount: number | null;
  missingAssetCount: number | null;
  previewSmokeStatus: DemoPackageGateStatus;
  consoleErrors: number | null;
}

export interface DemoPackageCommand {
  id: string;
  label: string;
  command: string;
}

export interface DemoPackageKnownWarning {
  id: string;
  label: string;
  impact: string;
  status: "accepted" | "watch";
}

export interface DemoPackageLicenseInventoryItem {
  id: string;
  category: "dependency" | "generated-art" | "procedural" | "user-owned" | "tooling";
  source: string;
  owner: "codex" | "user" | "third-party";
  status: "inventory-required" | "policy-defined" | "generated-local";
  releasePolicy: string;
}

export interface DemoPackageOptionalPackDelivery {
  id: string;
  label: string;
  outputDir: string;
  mountBaseUrl: string;
  manifestOverlayPath: string | null;
  defaultMissingBehavior: string;
  includeInTesterHandoff: boolean;
  missingSmokeCommand: string | null;
  availableSmokeCommand: string | null;
}

export interface DemoPackageFeedbackIntake {
  id: string;
  status: "placeholder" | "ready";
  placeholder: string;
  owner: "external" | "user" | "codex";
  ownerLabel: string;
  handoffNote: string;
  replacementRequiredBefore: "closed-test" | "public-demo";
  testerReportTemplate: readonly string[];
}

export interface DemoPackageDecision {
  gate: DemoPackageGateStatus;
  distSizeGate: DemoPackageGateStatus;
  distSizeDecision: string;
  publicDistributionNote: string;
  reasons: readonly string[];
}

export interface DemoPackageReadinessSnapshot {
  targetLabel: string;
  dateLabel: string;
  targetBrowsers: readonly string[];
  metrics: DemoPackageMetrics;
  decision: DemoPackageDecision;
  commands: readonly DemoPackageCommand[];
  optionalPacks: readonly DemoPackageOptionalPackDelivery[];
  testerInstructions: readonly string[];
  feedbackIntake: DemoPackageFeedbackIntake;
  knownWarnings: readonly DemoPackageKnownWarning[];
  licenseInventory: readonly DemoPackageLicenseInventoryItem[];
}

export const DemoPackageCommands: readonly DemoPackageCommand[] = [
  {
    id: "build",
    label: "Create release build",
    command: "npm.cmd run build",
  },
  {
    id: "preview",
    label: "Serve built dist locally",
    command: "npm.cmd run preview -- --host 127.0.0.1",
  },
  {
    id: "distPreviewSmoke",
    label: "Smoke built dist through Vite preview into gameplay",
    command: "npm.cmd run smoke:dist-preview",
  },
  {
    id: "distEnemyAnimatedMissingSmoke",
    label: "Smoke built dist enemy animated-art missing-pack fallback",
    command: "npm.cmd run smoke:dist-enemy-animated-missing",
  },
  {
    id: "distEnemyAnimatedAvailableSmoke",
    label: "Smoke built dist enemy animated-art optional-pack loading",
    command: "npm.cmd run smoke:dist-enemy-animated-available",
  },
  {
    id: "distPlayerArtMissingSmoke",
    label: "Smoke built dist player-art missing-pack procedural fallback",
    command: "npm.cmd run smoke:dist-player-art-missing",
  },
  {
    id: "distPlayerArtAvailableSmoke",
    label: "Smoke built dist player-art optional-pack loading",
    command: "npm.cmd run smoke:dist-player-art-available",
  },
  {
    id: "distVfxMissingSmoke",
    label: "Smoke built dist VFX missing-pack primitive fallback",
    command: "npm.cmd run smoke:dist-vfx-missing",
  },
  {
    id: "distVfxAvailableSmoke",
    label: "Smoke built dist VFX optional-pack loading",
    command: "npm.cmd run smoke:dist-vfx-available",
  },
  {
    id: "demoPackageAudit",
    label: "Write external tester package manifest",
    command: "npm.cmd run audit:demo-package",
  },
  {
    id: "releaseFootprintAudit",
    label: "Write release asset footprint report",
    command: "npm.cmd run audit:release-footprint",
  },
];

export const DemoPackageKnownWarnings: readonly DemoPackageKnownWarning[] = [
  {
    id: "lightweight-loading-background-url",
    label: "Loading fallback background uses a lightweight time-of-day WebP URL.",
    impact:
      "Round 30 keeps Round 15 lightweight time-of-day WebP loading fallbacks, trims non-public background time directories and legacy noon PNG backgrounds from default dist, moves player gameplay spritesheets to an optional pack with procedural fallback, moves VFX PNGs to an optional pack with primitive fallback, and publishes optional-pack delivery paths in the demo manifest.",
    status: "watch",
  },
  {
    id: "large-runtime-art-pack",
    label: "The public-demo release still ships hundreds of MB of runtime art/audio.",
    impact:
      "Round 30 keeps enemy master sheet packs out of the default dist, keeps flat enemy run/attack sheets in a separate optional pack, moves player gameplay spritesheets to a separate optional pack, moves VFX PNGs to a separate optional pack, and keeps background optional packs for non-public time directories plus legacy noon PNGs.",
    status: "watch",
  },
];

export const DemoPackageOptionalPacks: readonly DemoPackageOptionalPackDelivery[] = [
  {
    id: "enemyAnimated",
    label: "Enemy animated run/attack art",
    outputDir: "output/enemy-animated-art-pack-round36",
    mountBaseUrl: "/enemy-animated-pack/assets/characters/enemies/",
    manifestOverlayPath:
      "output/enemy-animated-art-pack-round36/assets/characters/enemies/enemy_animated_manifest.json",
    defaultMissingBehavior: "Default dist skips enemy run/attack sheets and falls back to idle enemy art.",
    includeInTesterHandoff: true,
    missingSmokeCommand: "npm.cmd run smoke:dist-enemy-animated-missing",
    availableSmokeCommand: "npm.cmd run smoke:dist-enemy-animated-available",
  },
  {
    id: "playerArt",
    label: "Player selected-role gameplay art",
    outputDir: "output/player-art-pack-round36",
    mountBaseUrl: "/player-art-pack/assets/characters/player/",
    manifestOverlayPath: "output/player-art-pack-round36/assets/characters/player/player_art_runtime_manifest.json",
    defaultMissingBehavior:
      "Default dist skips selected-role gameplay spritesheets and uses procedural player fallback frames.",
    includeInTesterHandoff: true,
    missingSmokeCommand: "npm.cmd run smoke:dist-player-art-missing",
    availableSmokeCommand: "npm.cmd run smoke:dist-player-art-available",
  },
  {
    id: "vfxArt",
    label: "Painted combat VFX art",
    outputDir: "output/vfx-art-pack-round36",
    mountBaseUrl: "/vfx-pack/assets/vfx/",
    manifestOverlayPath: "output/vfx-art-pack-round36/assets/vfx/vfx_runtime_manifest.json",
    defaultMissingBehavior: "Default dist skips VFX PNG loads and uses primitive fallback combat effects.",
    includeInTesterHandoff: true,
    missingSmokeCommand: "npm.cmd run smoke:dist-vfx-missing",
    availableSmokeCommand: "npm.cmd run smoke:dist-vfx-available",
  },
  {
    id: "backgroundTime",
    label: "Non-beta background time-of-day art",
    outputDir: "output/background-time-optional-pack-round36",
    mountBaseUrl: "/assets/backgrounds/time/",
    manifestOverlayPath: null,
    defaultMissingBehavior: "Default dist ships only the seven beta background time directories.",
    includeInTesterHandoff: false,
    missingSmokeCommand: null,
    availableSmokeCommand: null,
  },
  {
    id: "backgroundNoon",
    label: "Legacy noon PNG background art",
    outputDir: "output/background-noon-optional-pack-round36",
    mountBaseUrl: "/assets/backgrounds/",
    manifestOverlayPath: null,
    defaultMissingBehavior: "Default dist aliases noon to lightweight dawn WebP backgrounds.",
    includeInTesterHandoff: false,
    missingSmokeCommand: null,
    availableSmokeCommand: null,
  },
];

export const DemoPackageFeedbackIntake: DemoPackageFeedbackIntake = {
  id: "tester-feedback-intake-placeholder",
  status: "placeholder",
  placeholder: "REPLACE_WITH_TESTER_FEEDBACK_FORM_OR_ISSUE_LINK",
  owner: "external",
  ownerLabel: "外部反馈负责人（链接待补）",
  handoffNote: "当前没有收到反馈表或 issue 链接；保留占位符，等待外部负责人补齐后再切换为 ready。",
  replacementRequiredBefore: "public-demo",
  testerReportTemplate: [
    "构建标识 / 清单路径:",
    "操作系统 + 浏览器版本:",
    "启动结果：进入主菜单 / 进入远征 / 崩溃或卡住:",
    "角色、路线种子、路线等级，以及已知夜主:",
    "哪些文字、反馈、缺失美术、音频或机制让你觉得不清楚、太难、缺失或出错:",
    "截图、视频、控制台报错和复现步骤:",
  ],
};

export const InitialDemoPackageLicenseInventory: readonly DemoPackageLicenseInventoryItem[] = [
  {
    id: "npm-runtime-dependencies",
    category: "dependency",
    source: "package.json dependencies plus node_modules license fields",
    owner: "third-party",
    status: "inventory-required",
    releasePolicy: "Audit script lists installed package versions and license fields before every external handoff.",
  },
  {
    id: "npm-dev-tooling",
    category: "tooling",
    source: "package.json devDependencies",
    owner: "third-party",
    status: "inventory-required",
    releasePolicy:
      "Tooling is not bundled into dist, but license fields are listed for project inventory completeness.",
  },
  {
    id: "image2-user-art",
    category: "user-owned",
    source: "public/assets/inbox/image2 and production assets derived from user IMAGE2 delivery",
    owner: "user",
    status: "policy-defined",
    releasePolicy:
      "User-owned IMAGE2 assets must remain original wuxia art with no copied IP, logo, watermark, readable text, or protected silhouettes.",
  },
  {
    id: "codex-procedural-assets",
    category: "procedural",
    source: "procedural UI, map fallback, VFX fallback, and locally generated wiring assets",
    owner: "codex",
    status: "generated-local",
    releasePolicy:
      "Procedural/generated fallback assets are project-owned implementation outputs and should be replaced by final art only by explicit path.",
  },
  {
    id: "runtime-generated-image-assets",
    category: "generated-art",
    source: "processed/generated player, enemy, VFX, icon, and background files under public/assets",
    owner: "user",
    status: "policy-defined",
    releasePolicy:
      "Generated bitmap assets follow the global IMAGE2 policy: original wuxia survival fantasy, no text/watermark/logo, no direct third-party imitation.",
  },
];

export function createDemoPackageReadinessSnapshot(
  metrics: Partial<DemoPackageMetrics> = {},
): DemoPackageReadinessSnapshot {
  const resolvedMetrics: DemoPackageMetrics = {
    distSizeMb: metrics.distSizeMb ?? null,
    distFileCount: metrics.distFileCount ?? null,
    copiedAssetCount: metrics.copiedAssetCount ?? null,
    missingAssetCount: metrics.missingAssetCount ?? null,
    previewSmokeStatus: metrics.previewSmokeStatus ?? "pending",
    consoleErrors: metrics.consoleErrors ?? null,
  };

  return {
    targetLabel: "Round 30 optional-pack delivery manifest public demo / external tester handoff package",
    dateLabel: "2026-05-12",
    targetBrowsers: BetaReleaseTarget.browsers,
    metrics: resolvedMetrics,
    decision: evaluateDemoPackageDecision(resolvedMetrics),
    commands: DemoPackageCommands,
    optionalPacks: DemoPackageOptionalPacks,
    testerInstructions: [
      "请通过 HTTP(S) 提供 dist/；直接打开 index.html 不在 beta 目标内。",
      "请优先使用 Windows 10/11 上的 Chrome 124+ 或 Edge 124+，先键鼠后手柄。",
      "请从默认主菜单开始，选择新远征，然后反馈启动阻塞、不可读文字、缺失美术、音频问题和崩溃。",
      "分享构建给测试时，请附上生成的 demo-package 清单和 dist-preview 截图。",
      "Share the generated demo-package manifest, dist-preview screenshots, and optionalPacks delivery list with each tester build.",
    ],
    feedbackIntake: DemoPackageFeedbackIntake,
    knownWarnings: DemoPackageKnownWarnings,
    licenseInventory: InitialDemoPackageLicenseInventory,
  };
}

export function evaluateDemoPackageDecision(metrics: DemoPackageMetrics): DemoPackageDecision {
  const reasons: string[] = [];
  let gate: DemoPackageGateStatus = "pass";
  let distSizeGate: DemoPackageGateStatus = "pending";

  if (metrics.distSizeMb === null) {
    gate = "pending";
    reasons.push("dist size has not been measured");
  } else if (metrics.distSizeMb > BetaPerformanceBudgets.releaseDistMb) {
    gate = "fail";
    distSizeGate = "fail";
    reasons.push(`dist ${metrics.distSizeMb} MB exceeds beta budget ${BetaPerformanceBudgets.releaseDistMb} MB`);
  } else {
    distSizeGate = metrics.distSizeMb > 600 ? "watch" : "pass";
    if (distSizeGate === "watch") {
      reasons.push(`dist ${metrics.distSizeMb} MB is acceptable for closed testing but large for a public web demo`);
    }
  }

  if (metrics.missingAssetCount === null) {
    if (gate === "pass") gate = "pending";
    reasons.push("missing-asset audit result has not been attached");
  } else if (metrics.missingAssetCount > 0) {
    gate = "fail";
    reasons.push(`${metrics.missingAssetCount} missing runtime/manifest assets`);
  }

  if (metrics.previewSmokeStatus !== "pass") {
    if (gate === "pass") gate = metrics.previewSmokeStatus === "fail" ? "fail" : "pending";
    reasons.push(`dist preview smoke is ${metrics.previewSmokeStatus}`);
  }

  if (metrics.consoleErrors === null) {
    if (gate === "pass") gate = "pending";
    reasons.push("preview console error count has not been attached");
  } else if (metrics.consoleErrors > 0) {
    gate = "fail";
    reasons.push(`${metrics.consoleErrors} preview console/page errors`);
  }

  return {
    gate,
    distSizeGate,
    distSizeDecision:
      distSizeGate === "fail"
        ? "Not acceptable until the release asset pack is reduced."
        : distSizeGate === "watch"
          ? "Acceptable for the closed external tester build; keep optional-pack trimming on the public-demo backlog."
          : distSizeGate === "pass"
            ? "Comfortable for the beta release budget."
            : "等待 dist 测量。",
    publicDistributionNote:
      "Round 30 keeps role previews and player manifests in default dist, moves player gameplay spritesheets plus starting weapon integrated sheets into a player-art optional pack with missing/available smoke coverage, preserves the enemy animated-art optional pack and missing/available smoke, moves VFX PNGs into a VFX optional pack with primitive fallback and missing/available smoke coverage, keeps the seven beta background time directories in default dist, keeps non-public background time directories plus legacy noon PNG backgrounds in optional packs, and publishes optional-pack delivery paths in the demo manifest.",
    reasons,
  };
}

export function validateDemoPackageReadinessSnapshot(snapshot: DemoPackageReadinessSnapshot): string[] {
  const failures: string[] = [];
  if (!snapshot.targetBrowsers.includes("Chrome 124+") || !snapshot.targetBrowsers.includes("Edge 124+")) {
    failures.push("external tester package must name the Chrome and Edge beta browser targets");
  }
  if (!snapshot.commands.some((command) => command.id === "distPreviewSmoke")) {
    failures.push("demo package commands must include a dist preview smoke command");
  }
  if (!snapshot.commands.some((command) => command.command.includes("npm.cmd run build"))) {
    failures.push("demo package commands must include the Windows npm.cmd build command");
  }
  const optionalPackIds = snapshot.optionalPacks.map((pack) => pack.id);
  for (const requiredPackId of ["enemyAnimated", "playerArt", "vfxArt"]) {
    if (!optionalPackIds.includes(requiredPackId)) {
      failures.push(`demo package optional-pack delivery must include ${requiredPackId}`);
    }
  }
  for (const pack of snapshot.optionalPacks.filter((entry) => entry.includeInTesterHandoff)) {
    if (!pack.outputDir.trim() || !pack.mountBaseUrl.trim()) {
      failures.push(`optional pack ${pack.id} must include outputDir and mountBaseUrl`);
    }
    if (!pack.defaultMissingBehavior.trim()) {
      failures.push(`optional pack ${pack.id} must describe missing-pack behavior`);
    }
    if (!pack.missingSmokeCommand || !pack.availableSmokeCommand) {
      failures.push(`optional pack ${pack.id} must include missing and available smoke commands`);
    }
  }
  if (!snapshot.licenseInventory.some((item) => item.id === "npm-runtime-dependencies")) {
    failures.push("license inventory must cover npm runtime dependencies");
  }
  if (!snapshot.licenseInventory.some((item) => item.id === "image2-user-art")) {
    failures.push("license inventory must cover user-owned IMAGE2 art policy");
  }
  if (!snapshot.feedbackIntake.placeholder || snapshot.feedbackIntake.testerReportTemplate.length < 5) {
    failures.push("demo package must include feedback intake placeholder and tester report template");
  }
  if (snapshot.feedbackIntake.owner !== "external") {
    failures.push("feedback intake owner must be external");
  }
  if (!snapshot.feedbackIntake.ownerLabel.trim()) {
    failures.push("feedback intake owner label must be present");
  }
  if (!snapshot.feedbackIntake.handoffNote.trim()) {
    failures.push("feedback intake handoff note must be present");
  }
  if (snapshot.metrics.distSizeMb !== null && snapshot.metrics.distSizeMb > BetaPerformanceBudgets.releaseDistMb) {
    failures.push(`dist size ${snapshot.metrics.distSizeMb} MB exceeds release budget`);
  }
  if (snapshot.metrics.missingAssetCount !== null && snapshot.metrics.missingAssetCount > 0) {
    failures.push("missing asset count must be zero");
  }
  if (snapshot.metrics.previewSmokeStatus === "fail") {
    failures.push("dist preview smoke must not fail");
  }
  if (snapshot.metrics.consoleErrors !== null && snapshot.metrics.consoleErrors > 0) {
    failures.push("preview console error count must be zero");
  }
  return failures;
}
