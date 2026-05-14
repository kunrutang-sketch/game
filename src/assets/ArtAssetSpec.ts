import {
  PlayerActionFrameCounts,
  PlayerActions,
  PlayerArtVariants,
  PlayerDirections,
  PlayerFrameSize,
  PlayerSpriteScale,
  getExpectedPlayerArtEntries,
  type PlayerAction,
} from "./PlayerArt";

export type ArtAssetSpecCheckStatus = "pass" | "fail";

export interface ArtAssetSpecCheck {
  id: string;
  status: ArtAssetSpecCheckStatus;
  message: string;
}

export interface PlayerArtAssetSpec {
  frameSize: number;
  spriteScale: number;
  directionCount: number;
  actionCount: number;
  expectedSpritesheetCount: number;
  actions: Array<{
    action: PlayerAction;
    frames: number;
  }>;
  variants: Array<{
    id: string;
    label: string;
    manifestUrl: string;
    previewUrl: string;
  }>;
  fileRules: string[];
}

export interface ArtAssetSpecReport {
  version: 1;
  generatedAtMs: number;
  player: PlayerArtAssetSpec;
  checks: ArtAssetSpecCheck[];
}

export function createArtAssetSpecReport(generatedAtMs: number = Date.now()): ArtAssetSpecReport {
  const player = createPlayerArtAssetSpec();
  return {
    version: 1,
    generatedAtMs,
    player,
    checks: validatePlayerArtAssetSpec(player),
  };
}

export function serializeArtAssetSpecReport(report: ArtAssetSpecReport): string {
  return JSON.stringify(report, null, 2);
}

export function formatArtAssetSpecSummary(report: ArtAssetSpecReport): string {
  const failed = report.checks.filter((check) => check.status === "fail");
  return [
    `美术资源规范 | 角色 ${report.player.variants.length} 个 | 动作 ${report.player.actionCount} 个 | 方向 ${report.player.directionCount} 个`,
    `帧尺寸 ${report.player.frameSize}x${report.player.frameSize} | 预计角色序列图 ${report.player.expectedSpritesheetCount} 张`,
    `动作帧数: ${report.player.actions.map((entry) => `${entry.action}:${entry.frames}`).join(" / ")}`,
    failed.length === 0 ? "校验: OK" : `校验: ${failed.map((check) => check.message).join(" / ")}`,
    "命名:",
    ...report.player.fileRules.map((rule) => `- ${rule}`),
  ].join("\n");
}

function createPlayerArtAssetSpec(): PlayerArtAssetSpec {
  return {
    frameSize: PlayerFrameSize,
    spriteScale: PlayerSpriteScale,
    directionCount: PlayerDirections.length,
    actionCount: PlayerActions.length,
    expectedSpritesheetCount: getExpectedPlayerArtEntries().length,
    actions: PlayerActions.map((action) => ({
      action,
      frames: PlayerActionFrameCounts[action],
    })),
    variants: PlayerArtVariants.map((variant) => ({
      id: variant.id,
      label: variant.label,
      manifestUrl: variant.manifestUrl,
      previewUrl: variant.previewUrl,
    })),
    fileRules: [
      "角色序列图目录固定为 public/assets/characters/player/。",
      "单帧固定 128x128，透明背景，角色脚底中心保持在画面下中轴附近。",
      "文件名使用 player_<action>_<direction>.png，例如 player_light_attack_down_right.png。",
      "每个角色需要独立 manifest，variant 字段必须等于角色 id。",
      "动作必须覆盖 idle/run/lightAttack/heavyAttack/hurt/death，方向必须覆盖 8 向。",
      "预览图使用对应角色 run_down 图，进入选角页前即可识别角色差异。",
    ],
  };
}

function validatePlayerArtAssetSpec(spec: PlayerArtAssetSpec): ArtAssetSpecCheck[] {
  return [
    createCheck("frameSize", spec.frameSize === 128, "角色单帧必须固定 128x128。"),
    createCheck("directionCount", spec.directionCount === 8, "角色方向必须固定 8 向。"),
    createCheck("actionCount", spec.actionCount === 6, "角色动作必须固定 6 组。"),
    createCheck("spritesheetCount", spec.expectedSpritesheetCount === 48, "每个角色基础序列图应为 48 张。"),
    createCheck("variantCount", spec.variants.length === 6, "当前应固定 6 个可选角色。"),
    createCheck("uniqueVariantIds", hasUniqueValues(spec.variants.map((variant) => variant.id)), "角色 id 不能重复。"),
    createCheck(
      "manifestUrls",
      spec.variants.every((variant) => variant.manifestUrl.startsWith("/assets/characters/player/")),
      "角色 manifest 必须放在角色资源目录。",
    ),
    createCheck(
      "previewUrls",
      spec.variants.every((variant) => variant.previewUrl.startsWith("/assets/characters/player/")),
      "角色预览图必须放在角色资源目录。",
    ),
  ];
}

function createCheck(id: string, passed: boolean, message: string): ArtAssetSpecCheck {
  return {
    id,
    status: passed ? "pass" : "fail",
    message,
  };
}

function hasUniqueValues(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}
