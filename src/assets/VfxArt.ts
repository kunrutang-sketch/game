import type { EnemyKind, SkillId, WeaponKind } from "../config/GameConfig";
import type { TaskImageConfig, TaskSpritesheetConfig } from "./ArtAudioTaskAssets";

export const VfxRuntimeManifestKey = "vfx-runtime-manifest";
export const VfxRuntimeManifestUrl = "/assets/vfx/vfx_runtime_manifest.json";
export type VfxArtPackMode = "default" | "missing";

export interface VfxRuntimeManifest {
  readonly version?: number;
  readonly profile?: string;
  readonly baseUrl?: string;
  readonly available?: boolean;
  readonly fallbackToPrimitive?: boolean;
  readonly releasePolicy?: string;
}

export interface VfxArtRuntimeState {
  readonly profile: string;
  readonly mode: VfxArtPackMode;
  readonly baseUrl: string;
  readonly fallbackToPrimitive: boolean;
  readonly skippedSpritesheetLoads: number;
  readonly skippedTaskSpritesheetLoads: number;
  readonly skippedTaskImageLoads: number;
  readonly queuedSpritesheetLoads: number;
  readonly queuedTaskSpritesheetLoads: number;
  readonly queuedTaskImageLoads: number;
  readonly createdSpritesheetAnimations: number;
  readonly createdTaskSpritesheetAnimations: number;
  readonly skippedSpritesheetKeys: readonly string[];
  readonly skippedTaskSpritesheetKeys: readonly string[];
  readonly skippedTaskImageKeys: readonly string[];
}

export interface VfxSpritesheetConfig {
  id: string;
  spritesheetKey: string;
  spritesheetUrl: string;
  animationKey: string;
  frameSize: number;
  frameCount: number;
  frameRate: number;
  playbackScale: number;
  offsetDistance: number;
  originX: number;
  originY: number;
  rotationOffset: number;
  rotates: boolean;
  depth: number;
}

const XianqiVfxFrameSize = 256;
const XianqiVfxFrameCount = 16;
const DefaultVfxRuntimeBaseUrl = "/assets/vfx/";

let vfxRuntimeProfile = "builtin-default";
let vfxRuntimeBaseUrl = DefaultVfxRuntimeBaseUrl;
let vfxRuntimeMode: VfxArtPackMode = "default";
let vfxRuntimeFallbackToPrimitive = true;
let vfxQueuedSpritesheetLoads = 0;
let vfxQueuedTaskSpritesheetLoads = 0;
let vfxQueuedTaskImageLoads = 0;
let vfxCreatedSpritesheetAnimations = 0;
let vfxCreatedTaskSpritesheetAnimations = 0;
const skippedVfxSpritesheetKeys = new Set<string>();
const skippedVfxTaskSpritesheetKeys = new Set<string>();
const skippedVfxTaskImageKeys = new Set<string>();

type VfxTuning = Partial<
  Pick<
    VfxSpritesheetConfig,
    "frameRate" | "playbackScale" | "offsetDistance" | "originX" | "originY" | "rotationOffset" | "rotates" | "depth"
  >
>;

const skillVfxUrl = (skillId: SkillId) =>
  `/assets/vfx/xianqi-${skillId.replace(/[A-Z]/g, "-$&").toLowerCase()}-sheet.png`;

const enemyVfxUrl = (slug: string) => `/assets/vfx/enemy-${slug}-sheet.png`;

const createSkillVfx = (skillId: SkillId, tuning: VfxTuning = {}): VfxSpritesheetConfig => ({
  id: skillId,
  spritesheetKey: `vfx_xianqi_${skillId.replace(/[A-Z]/g, "_$&").toLowerCase()}_sheet`,
  spritesheetUrl: skillVfxUrl(skillId),
  animationKey: `vfx_xianqi_${skillId.replace(/[A-Z]/g, "_$&").toLowerCase()}`,
  frameSize: XianqiVfxFrameSize,
  frameCount: XianqiVfxFrameCount,
  frameRate: tuning.frameRate ?? 34,
  playbackScale: tuning.playbackScale ?? 0.62,
  offsetDistance: tuning.offsetDistance ?? 0,
  originX: tuning.originX ?? 0.5,
  originY: tuning.originY ?? 0.5,
  rotationOffset: tuning.rotationOffset ?? 0,
  rotates: tuning.rotates ?? false,
  depth: tuning.depth ?? 36,
});

const createEnemyVfx = (id: EnemyAttackVfxId, slug: string, tuning: VfxTuning = {}): VfxSpritesheetConfig => ({
  id,
  spritesheetKey: `vfx_${id.replace(/[A-Z]/g, "_$&").toLowerCase()}_sheet`,
  spritesheetUrl: enemyVfxUrl(slug),
  animationKey: `vfx_${id.replace(/[A-Z]/g, "_$&").toLowerCase()}`,
  frameSize: XianqiVfxFrameSize,
  frameCount: XianqiVfxFrameCount,
  frameRate: tuning.frameRate ?? 34,
  playbackScale: tuning.playbackScale ?? 0.62,
  offsetDistance: tuning.offsetDistance ?? 0,
  originX: tuning.originX ?? 0.5,
  originY: tuning.originY ?? 0.5,
  rotationOffset: tuning.rotationOffset ?? 0,
  rotates: tuning.rotates ?? false,
  depth: tuning.depth ?? 38,
});

const convexSlashVfx = (skillId: SkillId, tuning: VfxTuning = {}) =>
  createSkillVfx(skillId, {
    frameRate: 36,
    playbackScale: 0.58,
    offsetDistance: 58,
    originX: 0.1,
    originY: 0.5,
    rotationOffset: 0,
    rotates: true,
    depth: 37,
    ...tuning,
  });

const projectileVfx = (skillId: SkillId, tuning: VfxTuning = {}) =>
  createSkillVfx(skillId, {
    frameRate: 38,
    playbackScale: 0.52,
    offsetDistance: 68,
    originX: 0.08,
    originY: 0.5,
    rotationOffset: 0,
    rotates: true,
    depth: 38,
    ...tuning,
  });

const auraVfx = (skillId: SkillId, tuning: VfxTuning = {}) =>
  createSkillVfx(skillId, {
    frameRate: 32,
    playbackScale: 0.76,
    offsetDistance: 0,
    originX: 0.5,
    originY: 0.5,
    rotationOffset: 0,
    rotates: false,
    depth: 36,
    ...tuning,
  });

export const XianqiSlashVfx: VfxSpritesheetConfig = {
  id: "slash",
  spritesheetKey: "vfx_xianqi_slash_sheet",
  spritesheetUrl: "/assets/vfx/xianqi-slash-sheet.png",
  animationKey: "vfx_xianqi_slash",
  frameSize: XianqiVfxFrameSize,
  frameCount: XianqiVfxFrameCount,
  frameRate: 36,
  playbackScale: 0.46,
  offsetDistance: 34,
  originX: 0.92,
  originY: 0.5,
  rotationOffset: Math.PI,
  rotates: true,
  depth: 35,
};

export const XianqiSlashSpritesheetKey = "vfx_xianqi_slash_sheet";
export const XianqiSlashSpritesheetUrl = "/assets/vfx/xianqi-slash-sheet.png";
export const XianqiSlashAnimationKey = "vfx_xianqi_slash";
export const XianqiSlashFrameSize = XianqiVfxFrameSize;
export const XianqiSlashFrameCount = XianqiVfxFrameCount;
export const XianqiSlashFrameRate = XianqiSlashVfx.frameRate;

export const SkillVfxConfigs: Record<SkillId, VfxSpritesheetConfig> = {
  swordDash: convexSlashVfx("swordDash", { playbackScale: 0.54, offsetDistance: 64 }),
  swordBreak: convexSlashVfx("swordBreak", { playbackScale: 0.66, offsetDistance: 30, originX: 0.5, depth: 39 }),
  swordRain: auraVfx("swordRain", { playbackScale: 0.86, frameRate: 38, depth: 38 }),
  flowerStep: auraVfx("flowerStep", { playbackScale: 0.66, frameRate: 38, depth: 38 }),
  windPierce: projectileVfx("windPierce", { playbackScale: 0.5, offsetDistance: 74 }),
  petalFlurry: auraVfx("petalFlurry", { playbackScale: 0.78, frameRate: 38, depth: 39 }),
  vajraStep: auraVfx("vajraStep", { playbackScale: 0.7, frameRate: 34, depth: 39 }),
  arhatQuake: auraVfx("arhatQuake", { playbackScale: 0.86, frameRate: 30, depth: 38 }),
  demonSubdue: auraVfx("demonSubdue", { playbackScale: 0.88, frameRate: 30, depth: 39 }),
  lotusStep: auraVfx("lotusStep", { playbackScale: 0.62, frameRate: 38, depth: 38 }),
  meridianSeal: projectileVfx("meridianSeal", { playbackScale: 0.54, offsetDistance: 76, depth: 39 }),
  lotusSanctuary: auraVfx("lotusSanctuary", { playbackScale: 0.92, frameRate: 30, depth: 34 }),
  boltVolley: projectileVfx("boltVolley", { playbackScale: 0.48, offsetDistance: 84 }),
  smokeTrap: auraVfx("smokeTrap", { playbackScale: 0.74, frameRate: 28, depth: 35 }),
  pearBlossom: projectileVfx("pearBlossom", { playbackScale: 0.62, offsetDistance: 78, depth: 39 }),
  guBell: auraVfx("guBell", { playbackScale: 0.72, frameRate: 34, depth: 38 }),
  poisonMistStep: auraVfx("poisonMistStep", { playbackScale: 0.7, frameRate: 34, depth: 35 }),
  guSwarm: auraVfx("guSwarm", { playbackScale: 0.84, frameRate: 36, depth: 38 }),
  rejuvenation: auraVfx("rejuvenation", { playbackScale: 0.72, frameRate: 30, depth: 34 }),
  soulDart: projectileVfx("soulDart", { playbackScale: 0.5, offsetDistance: 78, depth: 39 }),
  silkBind: auraVfx("silkBind", { playbackScale: 0.78, frameRate: 34, depth: 37 }),
  bloodBlade: convexSlashVfx("bloodBlade", { playbackScale: 0.62, offsetDistance: 62, depth: 39 }),
  windStep: auraVfx("windStep", { playbackScale: 0.74, frameRate: 38, depth: 37 }),
  shockPalm: projectileVfx("shockPalm", { playbackScale: 0.68, offsetDistance: 50, depth: 39 }),
  inkBurst: auraVfx("inkBurst", { playbackScale: 0.78, frameRate: 32, depth: 36 }),
  shadowStep: auraVfx("shadowStep", { playbackScale: 0.58, frameRate: 38, rotates: true, depth: 38 }),
  inkRain: auraVfx("inkRain", { playbackScale: 0.74, frameRate: 34, depth: 36 }),
  ironWall: auraVfx("ironWall", { playbackScale: 0.82, frameRate: 30, depth: 33 }),
  bladeStorm: auraVfx("bladeStorm", { playbackScale: 0.86, frameRate: 34, depth: 37 }),
  phantomBlade: convexSlashVfx("phantomBlade", { playbackScale: 0.56, offsetDistance: 62, depth: 37 }),
};

export const WeaponAttackVfxConfigs: Record<WeaponKind, VfxSpritesheetConfig> = {
  sword: XianqiSlashVfx,
  saber: SkillVfxConfigs.bloodBlade,
  spear: SkillVfxConfigs.windPierce,
  crossbow: SkillVfxConfigs.boltVolley,
  bell: SkillVfxConfigs.guBell,
  whisk: SkillVfxConfigs.silkBind,
};

export type EnemyAttackVfxId =
  | "enemyRaiderSlash"
  | "enemyBruteSmash"
  | "enemyProjectileShot"
  | "enemyShadowStab"
  | "enemyTaoistPalm"
  | "enemyPoisonCurse"
  | "enemyUmbrellaHook"
  | "enemyBossBloodMoon";

export const EnemyAttackVfxConfigs: Record<EnemyAttackVfxId, VfxSpritesheetConfig> = {
  enemyRaiderSlash: createEnemyVfx("enemyRaiderSlash", "raider-slash", {
    frameRate: 36,
    playbackScale: 0.58,
    offsetDistance: 58,
    originX: 0.1,
    originY: 0.5,
    rotates: true,
    depth: 40,
  }),
  enemyBruteSmash: createEnemyVfx("enemyBruteSmash", "brute-smash", {
    frameRate: 30,
    playbackScale: 0.82,
    offsetDistance: 40,
    depth: 39,
  }),
  enemyProjectileShot: createEnemyVfx("enemyProjectileShot", "projectile-shot", {
    frameRate: 38,
    playbackScale: 0.52,
    offsetDistance: 76,
    originX: 0.08,
    originY: 0.5,
    rotates: true,
    depth: 40,
  }),
  enemyShadowStab: createEnemyVfx("enemyShadowStab", "shadow-stab", {
    frameRate: 40,
    playbackScale: 0.54,
    offsetDistance: 52,
    originX: 0.1,
    originY: 0.5,
    rotates: true,
    depth: 40,
  }),
  enemyTaoistPalm: createEnemyVfx("enemyTaoistPalm", "taoist-palm", {
    frameRate: 34,
    playbackScale: 0.66,
    offsetDistance: 58,
    originX: 0.12,
    originY: 0.5,
    rotates: true,
    depth: 40,
  }),
  enemyPoisonCurse: createEnemyVfx("enemyPoisonCurse", "poison-curse", {
    frameRate: 32,
    playbackScale: 0.74,
    depth: 38,
  }),
  enemyUmbrellaHook: createEnemyVfx("enemyUmbrellaHook", "umbrella-hook", {
    frameRate: 36,
    playbackScale: 0.58,
    offsetDistance: 60,
    originX: 0.1,
    originY: 0.5,
    rotates: true,
    depth: 40,
  }),
  enemyBossBloodMoon: createEnemyVfx("enemyBossBloodMoon", "boss-blood-moon", {
    frameRate: 30,
    playbackScale: 1.02,
    depth: 41,
  }),
};

export const EnemyAttackVfxByKind: Record<EnemyKind, EnemyAttackVfxId> = {
  raider: "enemyRaiderSlash",
  brute: "enemyBruteSmash",
  archer: "enemyProjectileShot",
  assassin: "enemyShadowStab",
  fallenMonk: "enemyBruteSmash",
  rogueSwordsman: "enemyRaiderSlash",
  flowerThief: "enemyShadowStab",
  wuxingAcolyte: "enemyTaoistPalm",
  tombTraitor: "enemyShadowStab",
  shaolinTraitor: "enemyBruteSmash",
  wudangOutcast: "enemyTaoistPalm",
  emeiRenegade: "enemyTaoistPalm",
  tangmenDefector: "enemyProjectileShot",
  beggarGangRogue: "enemyBruteSmash",
  ironUmbrellaGuest: "enemyUmbrellaHook",
  operaMaskAssassin: "enemyShadowStab",
  miaoBellGushi: "enemyPoisonCurse",
  boatHookRogue: "enemyUmbrellaHook",
  escortBoxBrute: "enemyBruteSmash",
  whiteLotusEnvoy: "enemyTaoistPalm",
  jinyiGuard: "enemyRaiderSlash",
  xiyuBladeNomad: "enemyRaiderSlash",
  mechanismBoxAgent: "enemyProjectileShot",
  qinStringKiller: "enemyTaoistPalm",
  saltPoleFighter: "enemyBruteSmash",
  talismanDaoist: "enemyTaoistPalm",
  eliteIronGuard: "enemyBruteSmash",
  eliteRedArcher: "enemyProjectileShot",
  eliteShadowAssassin: "enemyShadowStab",
  eliteBellCultist: "enemyPoisonCurse",
  elitePoisonHermit: "enemyPoisonCurse",
  eliteBannerCaptain: "enemyRaiderSlash",
  inkBladeNightlord: "enemyShadowStab",
  bloodMoonGeneral: "enemyBossBloodMoon",
  emptyTempleAbbot: "enemyTaoistPalm",
  boss: "enemyBossBloodMoon",
};

export const AllVfxSpritesheetConfigs: VfxSpritesheetConfig[] = [
  XianqiSlashVfx,
  ...Object.values(SkillVfxConfigs).filter((vfx): vfx is VfxSpritesheetConfig => Boolean(vfx)),
  ...Object.values(EnemyAttackVfxConfigs),
];

export function configureVfxRuntimeManifest(manifest: unknown, options: { readonly packMode?: "missing" | null } = {}) {
  const record = isPlainRecord(manifest) ? manifest : {};
  const available = record.available !== false;
  vfxRuntimeProfile = stringProp(record, "profile") ?? "round30-default-vfx-art";
  vfxRuntimeBaseUrl = normalizeVfxRuntimeBaseUrl(stringProp(record, "baseUrl") ?? DefaultVfxRuntimeBaseUrl);
  vfxRuntimeMode = options.packMode === "missing" || !available ? "missing" : "default";
  vfxRuntimeFallbackToPrimitive = record.fallbackToPrimitive !== false;
  resetVfxRuntimeCounters();
}

export function resetVfxRuntimeManifestForTest() {
  vfxRuntimeProfile = "builtin-default";
  vfxRuntimeBaseUrl = DefaultVfxRuntimeBaseUrl;
  vfxRuntimeMode = "default";
  vfxRuntimeFallbackToPrimitive = true;
  resetVfxRuntimeCounters();
}

export function getVfxArtRuntimeState(): VfxArtRuntimeState {
  return {
    profile: vfxRuntimeProfile,
    mode: vfxRuntimeMode,
    baseUrl: vfxRuntimeBaseUrl,
    fallbackToPrimitive: vfxRuntimeFallbackToPrimitive,
    skippedSpritesheetLoads: skippedVfxSpritesheetKeys.size,
    skippedTaskSpritesheetLoads: skippedVfxTaskSpritesheetKeys.size,
    skippedTaskImageLoads: skippedVfxTaskImageKeys.size,
    queuedSpritesheetLoads: vfxQueuedSpritesheetLoads,
    queuedTaskSpritesheetLoads: vfxQueuedTaskSpritesheetLoads,
    queuedTaskImageLoads: vfxQueuedTaskImageLoads,
    createdSpritesheetAnimations: vfxCreatedSpritesheetAnimations,
    createdTaskSpritesheetAnimations: vfxCreatedTaskSpritesheetAnimations,
    skippedSpritesheetKeys: [...skippedVfxSpritesheetKeys].sort(),
    skippedTaskSpritesheetKeys: [...skippedVfxTaskSpritesheetKeys].sort(),
    skippedTaskImageKeys: [...skippedVfxTaskImageKeys].sort(),
  };
}

export function shouldLoadVfxSpritesheet(vfx: VfxSpritesheetConfig): boolean {
  if (vfxRuntimeMode !== "missing") return true;
  if (!vfxRuntimeFallbackToPrimitive) return true;
  skippedVfxSpritesheetKeys.add(vfx.spritesheetKey);
  return false;
}

export function shouldLoadVfxTaskSpritesheet(sheet: TaskSpritesheetConfig): boolean {
  if (!isVfxRuntimeAssetUrl(sheet.url)) return true;
  if (vfxRuntimeMode !== "missing") return true;
  if (!vfxRuntimeFallbackToPrimitive) return true;
  skippedVfxTaskSpritesheetKeys.add(sheet.key);
  return false;
}

export function shouldLoadVfxTaskImage(image: TaskImageConfig): boolean {
  if (!isVfxRuntimeAssetUrl(image.url)) return true;
  if (vfxRuntimeMode !== "missing") return true;
  if (!vfxRuntimeFallbackToPrimitive) return true;
  skippedVfxTaskImageKeys.add(image.key);
  return false;
}

export function resolveVfxSpritesheetUrl(vfx: VfxSpritesheetConfig): string {
  return rewriteVfxAssetUrlToRuntimeBase(vfx.spritesheetUrl);
}

export function resolveVfxTaskSpritesheetUrl(sheet: TaskSpritesheetConfig): string {
  return rewriteVfxAssetUrlToRuntimeBase(sheet.url);
}

export function resolveVfxTaskImageUrl(image: TaskImageConfig): string {
  return rewriteVfxAssetUrlToRuntimeBase(image.url);
}

export function isVfxRuntimeAssetUrl(url: string): boolean {
  const normalized = normalizeVfxAssetUrl(url);
  return normalized.startsWith("/assets/vfx/");
}

export function recordQueuedVfxSpritesheetLoads(count: number) {
  if (count > 0) vfxQueuedSpritesheetLoads += count;
}

export function recordQueuedVfxTaskSpritesheetLoads(count: number) {
  if (count > 0) vfxQueuedTaskSpritesheetLoads += count;
}

export function recordQueuedVfxTaskImageLoads(count: number) {
  if (count > 0) vfxQueuedTaskImageLoads += count;
}

export function recordCreatedVfxSpritesheetAnimations(count: number) {
  if (count > 0) vfxCreatedSpritesheetAnimations += count;
}

export function recordCreatedVfxTaskSpritesheetAnimations(count: number) {
  if (count > 0) vfxCreatedTaskSpritesheetAnimations += count;
}

function rewriteVfxAssetUrlToRuntimeBase(url: string): string {
  if (!isVfxRuntimeAssetUrl(url)) return url;
  const normalized = normalizeVfxAssetUrl(url);
  const fileName = normalized.split("/").pop();
  return fileName ? `${vfxRuntimeBaseUrl}${fileName}` : normalized;
}

function normalizeVfxAssetUrl(url: string): string {
  return url.trim().split("?")[0]?.replace(/\\/g, "/") ?? "";
}

function resetVfxRuntimeCounters() {
  vfxQueuedSpritesheetLoads = 0;
  vfxQueuedTaskSpritesheetLoads = 0;
  vfxQueuedTaskImageLoads = 0;
  vfxCreatedSpritesheetAnimations = 0;
  vfxCreatedTaskSpritesheetAnimations = 0;
  skippedVfxSpritesheetKeys.clear();
  skippedVfxTaskSpritesheetKeys.clear();
  skippedVfxTaskImageKeys.clear();
}

function normalizeVfxRuntimeBaseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return DefaultVfxRuntimeBaseUrl;
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringProp(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}
