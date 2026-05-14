export type ReleaseGateStatus = "required" | "recommended" | "deferred";

export interface ReleaseTargetSpec {
  minPc: {
    os: string;
    cpu: string;
    memoryGb: number;
    gpu: string;
    input: readonly string[];
  };
  browsers: readonly string[];
  packaging: {
    type: string;
    serveRequirement: string;
    assetPolicy: string;
    fullPublicBuildEscapeHatch: string;
  };
}

export interface PerformanceBudgetSpec {
  firstMenuReadyMs: number;
  firstCombatReadyMs: number;
  repeatedLocalRuns: number;
  deterministicStepP95Ms: number;
  startupResourceCount: number;
  startupTransferMb: number;
  usedJsHeapMb: number;
  releaseDistMb: number;
  consoleErrors: number;
}

export interface NetworkBudgetSpec {
  targetPlayers: number;
  tickRateHz: number;
  snapshotRateHz: number;
  playerDownKbps: number;
  playerUpKbps: number;
  reconnectRecoveryMs: number;
  warningLatencyMs: number;
  poorLatencyMs: number;
}

export interface ReleaseChecklistItem {
  id: string;
  label: string;
  status: ReleaseGateStatus;
  owner: "codex" | "user" | "external";
}

export interface ReleaseReadinessSnapshot {
  target: ReleaseTargetSpec;
  performanceBudgets: PerformanceBudgetSpec;
  networkBudgets: NetworkBudgetSpec;
  localization: {
    primaryLocale: string;
    futureLocales: readonly string[];
    textPolicy: string;
  };
  legalIpChecklist: readonly ReleaseChecklistItem[];
  publicDemoChecklist: readonly ReleaseChecklistItem[];
}

export const BetaReleaseTarget: ReleaseTargetSpec = {
  minPc: {
    os: "Windows 10/11 64-bit",
    cpu: "4-core desktop CPU from 2018 or newer",
    memoryGb: 8,
    gpu: "WebGL2-capable integrated or discrete GPU",
    input: ["keyboard + mouse", "standard XInput-style gamepad"],
  },
  browsers: ["Chrome 124+", "Edge 124+"],
  packaging: {
    type: "Vite static web build",
    serveRequirement: "Serve dist/ over local or hosted HTTP(S); opening index.html directly is not a target.",
    assetPolicy:
      "Release build copies only runtime assets and writes a lightweight disabled map-art manifest; source/world-master art stays in public/ for IMAGE2 handoff and future packaging.",
    fullPublicBuildEscapeHatch:
      "Set INK_WUXIA_FULL_PUBLIC_BUILD=1 or run build:full-public to copy the entire public/ tree.",
  },
};

export const BetaPerformanceBudgets: PerformanceBudgetSpec = {
  firstMenuReadyMs: 4_500,
  firstCombatReadyMs: 18_000,
  repeatedLocalRuns: 10,
  deterministicStepP95Ms: 35,
  startupResourceCount: 720,
  startupTransferMb: 900,
  usedJsHeapMb: 750,
  releaseDistMb: 1_200,
  consoleErrors: 0,
};

export const BetaNetworkBudgets: NetworkBudgetSpec = {
  targetPlayers: 3,
  tickRateHz: 20,
  snapshotRateHz: 10,
  playerDownKbps: 256,
  playerUpKbps: 96,
  reconnectRecoveryMs: 5_000,
  warningLatencyMs: 160,
  poorLatencyMs: 260,
};

export const BetaLegalIpChecklist: readonly ReleaseChecklistItem[] = [
  {
    id: "originalNames",
    label: "Use original wuxia names in player-facing UI and avoid third-party title terms.",
    status: "required",
    owner: "codex",
  },
  {
    id: "originalArt",
    label: "IMAGE2 and procedural assets must avoid copied silhouettes, logos, text, and watermarks.",
    status: "required",
    owner: "user",
  },
  {
    id: "licenseInventory",
    label: "Before public distribution, list every non-generated third-party asset and license.",
    status: "required",
    owner: "external",
  },
  {
    id: "debugCopy",
    label: "Normal mode must not expose stack traces, module paths, or dev panels.",
    status: "required",
    owner: "codex",
  },
];

export const PublicDemoChecklist: readonly ReleaseChecklistItem[] = [
  {
    id: "releaseBuild",
    label: "npm.cmd run build completes and produces dist/ without copying the full 5GB public tree.",
    status: "required",
    owner: "codex",
  },
  {
    id: "assetAudit",
    label: "Manifest and runtime asset references pass missing-file audit.",
    status: "required",
    owner: "codex",
  },
  {
    id: "soak",
    label: "Ten repeated local run restarts pass with no console/page errors.",
    status: "required",
    owner: "codex",
  },
  {
    id: "normalMode",
    label: "Default launch hides raw debug text and dev tooling.",
    status: "required",
    owner: "codex",
  },
  {
    id: "storePage",
    label: "Demo page needs final key art, capsule, controls summary, and content warning copy.",
    status: "recommended",
    owner: "user",
  },
  {
    id: "feedbackChannel",
    label: "External tester build needs a feedback form or issue intake link.",
    status: "recommended",
    owner: "external",
  },
];

export function createReleaseReadinessSnapshot(): ReleaseReadinessSnapshot {
  return {
    target: BetaReleaseTarget,
    performanceBudgets: BetaPerformanceBudgets,
    networkBudgets: BetaNetworkBudgets,
    localization: {
      primaryLocale: "zh-Hans",
      futureLocales: ["en-US"],
      textPolicy:
        "Round 10 keeps Simplified Chinese as the playable demo locale and requires new visible strings to be centralized or checklist-tracked before English localization.",
    },
    legalIpChecklist: BetaLegalIpChecklist,
    publicDemoChecklist: PublicDemoChecklist,
  };
}

export function validateReleaseReadinessSnapshot(snapshot = createReleaseReadinessSnapshot()): string[] {
  const failures: string[] = [];
  if (snapshot.target.minPc.memoryGb < 8) failures.push("minimum PC memory target must be at least 8GB");
  if (snapshot.target.browsers.length < 2) failures.push("at least two target browsers should be named");
  if (snapshot.performanceBudgets.repeatedLocalRuns < 10) failures.push("soak budget must cover at least 10 runs");
  if (snapshot.performanceBudgets.consoleErrors !== 0) failures.push("console error budget must be zero");
  if (snapshot.networkBudgets.targetPlayers < 3) failures.push("network target must cover 3-player sessions");
  if (snapshot.localization.primaryLocale !== "zh-Hans") failures.push("primary beta locale must be zh-Hans");
  if (!snapshot.localization.futureLocales.includes("en-US")) failures.push("future English locale must be tracked");
  if (!snapshot.legalIpChecklist.some((item) => item.id === "licenseInventory")) {
    failures.push("legal/IP checklist must track license inventory");
  }
  if (!snapshot.publicDemoChecklist.some((item) => item.id === "releaseBuild")) {
    failures.push("public demo checklist must track release build");
  }
  return failures;
}
