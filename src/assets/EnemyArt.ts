import type { EnemyKind } from "../config/GameConfig";
import { isSceneLoaderBusy } from "../utils/SceneLoaderState";

export const EnemyFrameSize = 128;
export const EnemyRunFrameCount = 4;
export const EnemyRunFrameRate = 10;
export const EnemyAttackFrameCount = 4;
export const EnemyAttackFrameRate = 8;
export const EnemyAnimatedArtManifestKey = "enemy_animated_manifest";
export const EnemyAnimatedArtManifestUrl = "/assets/characters/enemies/enemy_animated_manifest.json";
export const EnemyArtKinds: readonly EnemyKind[] = [
  "raider",
  "brute",
  "archer",
  "assassin",
  "fallenMonk",
  "rogueSwordsman",
  "flowerThief",
  "wuxingAcolyte",
  "tombTraitor",
  "shaolinTraitor",
  "wudangOutcast",
  "emeiRenegade",
  "tangmenDefector",
  "beggarGangRogue",
  "ironUmbrellaGuest",
  "operaMaskAssassin",
  "miaoBellGushi",
  "boatHookRogue",
  "escortBoxBrute",
  "whiteLotusEnvoy",
  "jinyiGuard",
  "xiyuBladeNomad",
  "mechanismBoxAgent",
  "qinStringKiller",
  "saltPoleFighter",
  "talismanDaoist",
  "inkBladeNightlord",
  "bloodMoonGeneral",
  "emptyTempleAbbot",
  "boss",
];
export const EnemyProceduralFallbackKinds: readonly EnemyKind[] = [
  "eliteIronGuard",
  "eliteRedArcher",
  "eliteShadowAssassin",
  "eliteBellCultist",
  "elitePoisonHermit",
  "eliteBannerCaptain",
];
export const EnemyDirectionalArtKinds: readonly EnemyKind[] = EnemyArtKinds;
export const EnemyStartupAnimatedArtKinds: readonly EnemyKind[] = EnemyArtKinds;
export const EnemyDirections = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"] as const;
export type EnemyDirection = (typeof EnemyDirections)[number];
export type EnemyAnimatedAction = "run" | "attack";
export type EnemyAnimatedArtPackMode = "default" | "missing";

export interface EnemyAnimatedSpritesheetConfig {
  readonly kind: EnemyKind;
  readonly direction: EnemyDirection;
  readonly action: EnemyAnimatedAction;
  readonly textureKey: string;
  readonly url: string;
  readonly animationKey: string;
  readonly frameCount: number;
  readonly frameRate: number;
}

export interface EnemyAnimatedArtManifest {
  readonly version?: number;
  readonly profile?: string;
  readonly animatedBaseUrl?: string;
  readonly available?: boolean;
  readonly fallbackToIdle?: boolean;
  readonly releasePolicy?: string;
}

export interface EnemyAnimatedArtRuntimeState {
  readonly profile: string;
  readonly mode: EnemyAnimatedArtPackMode;
  readonly baseUrl: string;
  readonly fallbackToIdle: boolean;
  readonly skippedLoads: number;
  readonly skippedByAction: Record<EnemyAnimatedAction, number>;
  readonly skippedKinds: readonly EnemyKind[];
  readonly queuedLoads: number;
  readonly createdAnimations: number;
}

const EnemySpriteScales: Record<EnemyKind, number> = {
  raider: 0.79,
  brute: 0.9,
  archer: 0.76,
  assassin: 0.79,
  fallenMonk: 0.87,
  rogueSwordsman: 0.79,
  flowerThief: 0.76,
  wuxingAcolyte: 0.76,
  tombTraitor: 0.76,
  shaolinTraitor: 0.87,
  wudangOutcast: 0.79,
  emeiRenegade: 0.76,
  tangmenDefector: 0.76,
  beggarGangRogue: 0.85,
  ironUmbrellaGuest: 0.79,
  operaMaskAssassin: 0.76,
  miaoBellGushi: 0.76,
  boatHookRogue: 0.79,
  escortBoxBrute: 0.9,
  whiteLotusEnvoy: 0.76,
  jinyiGuard: 0.79,
  xiyuBladeNomad: 0.79,
  mechanismBoxAgent: 0.79,
  qinStringKiller: 0.76,
  saltPoleFighter: 0.85,
  talismanDaoist: 0.76,
  eliteIronGuard: 0.92,
  eliteRedArcher: 0.82,
  eliteShadowAssassin: 0.84,
  eliteBellCultist: 0.86,
  elitePoisonHermit: 0.84,
  eliteBannerCaptain: 0.9,
  inkBladeNightlord: 1.12,
  bloodMoonGeneral: 1.15,
  emptyTempleAbbot: 1.12,
  boss: 1.06,
};

const AngleDirectionOrder: EnemyDirection[] = [
  "right",
  "downRight",
  "down",
  "downLeft",
  "left",
  "upLeft",
  "up",
  "upRight",
];
const DefaultEnemyAnimatedArtBaseUrl = "/assets/characters/enemies/";

let enemyAnimatedArtProfile = "builtin-default";
let enemyAnimatedArtBaseUrl = DefaultEnemyAnimatedArtBaseUrl;
let enemyAnimatedArtMode: EnemyAnimatedArtPackMode = "default";
let enemyAnimatedArtFallbackToIdle = true;
let enemyAnimatedArtSkippedLoads = 0;
let enemyAnimatedArtQueuedLoads = 0;
let enemyAnimatedArtCreatedAnimations = 0;
const enemyAnimatedArtSkippedByAction: Record<EnemyAnimatedAction, number> = { run: 0, attack: 0 };
const enemyAnimatedArtSkippedKinds = new Set<EnemyKind>();

export function getEnemyTextureKey(kind: EnemyKind, direction: EnemyDirection): string {
  return `enemy_${toSnake(kind)}_${toSnake(direction)}_art`;
}

export function getEnemyTextureUrl(kind: EnemyKind, direction: EnemyDirection): string {
  return `/assets/characters/enemies/enemy_${toSnake(kind)}_${toSnake(direction)}.png`;
}

export function getEnemyRunSpritesheetKey(kind: EnemyKind, direction: EnemyDirection): string {
  return `enemy_${toSnake(kind)}_run_${toSnake(direction)}`;
}

export function getEnemyRunSpritesheetUrl(kind: EnemyKind, direction: EnemyDirection): string {
  return getEnemyAnimatedSpritesheetUrl(getEnemyRunSpritesheetKey(kind, direction));
}

export function getEnemyRunAnimationKey(kind: EnemyKind, direction: EnemyDirection): string {
  return `${getEnemyRunSpritesheetKey(kind, direction)}_anim`;
}

export function getEnemyAttackSpritesheetKey(kind: EnemyKind, direction: EnemyDirection): string {
  return `enemy_${toSnake(kind)}_attack_${toSnake(direction)}`;
}

export function getEnemyAttackSpritesheetUrl(kind: EnemyKind, direction: EnemyDirection): string {
  return getEnemyAnimatedSpritesheetUrl(getEnemyAttackSpritesheetKey(kind, direction));
}

export function getEnemyAttackAnimationKey(kind: EnemyKind, direction: EnemyDirection): string {
  return `${getEnemyAttackSpritesheetKey(kind, direction)}_anim`;
}

export function getEnemyAnimatedSpritesheetConfigs(
  kinds: readonly EnemyKind[] = EnemyArtKinds,
): EnemyAnimatedSpritesheetConfig[] {
  const artReadyKinds = new Set<EnemyKind>(EnemyArtKinds);
  const uniqueKinds = [...new Set(kinds)].filter((kind) => artReadyKinds.has(kind));
  return uniqueKinds.flatMap((kind) =>
    EnemyDirections.flatMap((direction) => [
      {
        kind,
        direction,
        action: "run" as const,
        textureKey: getEnemyRunSpritesheetKey(kind, direction),
        url: getEnemyRunSpritesheetUrl(kind, direction),
        animationKey: getEnemyRunAnimationKey(kind, direction),
        frameCount: EnemyRunFrameCount,
        frameRate: EnemyRunFrameRate,
      },
      {
        kind,
        direction,
        action: "attack" as const,
        textureKey: getEnemyAttackSpritesheetKey(kind, direction),
        url: getEnemyAttackSpritesheetUrl(kind, direction),
        animationKey: getEnemyAttackAnimationKey(kind, direction),
        frameCount: EnemyAttackFrameCount,
        frameRate: EnemyAttackFrameRate,
      },
    ]),
  );
}

export function createLoadedEnemyAnimations(scene: Phaser.Scene, kinds: readonly EnemyKind[] = EnemyArtKinds): number {
  let created = 0;
  for (const config of getEnemyAnimatedSpritesheetConfigs(kinds)) {
    if (scene.anims.exists(config.animationKey) || !scene.textures.exists(config.textureKey)) continue;
    const frameCount = getLoadedEnemyAnimationFrameCount(scene, config.textureKey, config.frameCount);
    scene.anims.create({
      key: config.animationKey,
      frames: scene.anims.generateFrameNumbers(config.textureKey, {
        start: 0,
        end: frameCount - 1,
      }),
      frameRate: config.frameRate,
      repeat: -1,
    });
    created++;
  }
  enemyAnimatedArtCreatedAnimations += created;
  return created;
}

export function loadEnemyAnimatedArt(scene: Phaser.Scene, kinds: readonly EnemyKind[] = EnemyArtKinds): number {
  let queued = 0;
  for (const config of getEnemyAnimatedSpritesheetConfigs(kinds)) {
    if (!shouldLoadEnemyAnimatedArt(config)) {
      recordSkippedEnemyAnimatedArtLoad(config);
      continue;
    }
    if (scene.textures.exists(config.textureKey) || pendingEnemyAnimatedConfigs.has(config.textureKey)) continue;
    pendingEnemyAnimatedConfigs.set(config.textureKey, config);
    queued++;
  }

  enemyAnimatedArtQueuedLoads += queued;
  if (queued > 0) {
    startEnemyAnimatedArtLoad(scene);
  } else {
    createLoadedEnemyAnimations(scene, kinds);
  }

  return queued;
}

export function configureEnemyAnimatedArtManifest(
  manifest: unknown,
  options: { readonly packMode?: "missing" | null } = {},
) {
  const record = isRecord(manifest) ? manifest : {};
  const available = record.available !== false;
  enemyAnimatedArtProfile = stringProp(record, "profile") ?? "round30-default-enemy-animated-art";
  enemyAnimatedArtBaseUrl = normalizeEnemyAnimatedArtBaseUrl(
    stringProp(record, "animatedBaseUrl") ?? DefaultEnemyAnimatedArtBaseUrl,
  );
  enemyAnimatedArtMode = options.packMode === "missing" || !available ? "missing" : "default";
  enemyAnimatedArtFallbackToIdle = record.fallbackToIdle !== false;
  resetEnemyAnimatedArtRuntimeCounters();
}

export function resetEnemyAnimatedArtManifestForTest() {
  enemyAnimatedArtProfile = "builtin-default";
  enemyAnimatedArtBaseUrl = DefaultEnemyAnimatedArtBaseUrl;
  enemyAnimatedArtMode = "default";
  enemyAnimatedArtFallbackToIdle = true;
  resetEnemyAnimatedArtRuntimeCounters();
  pendingEnemyAnimatedTextureKeys.clear();
  pendingEnemyAnimatedConfigs.clear();
}

export function getEnemyAnimatedArtRuntimeState(): EnemyAnimatedArtRuntimeState {
  return {
    profile: enemyAnimatedArtProfile,
    mode: enemyAnimatedArtMode,
    baseUrl: enemyAnimatedArtBaseUrl,
    fallbackToIdle: enemyAnimatedArtFallbackToIdle,
    skippedLoads: enemyAnimatedArtSkippedLoads,
    skippedByAction: { ...enemyAnimatedArtSkippedByAction },
    skippedKinds: [...enemyAnimatedArtSkippedKinds].sort(),
    queuedLoads: enemyAnimatedArtQueuedLoads,
    createdAnimations: enemyAnimatedArtCreatedAnimations,
  };
}

export function getEnemySpriteScale(kind: EnemyKind): number {
  return EnemySpriteScales[kind];
}

export function getEnemyDirectionFromAngle(angle: number): EnemyDirection {
  const wrapped = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const index = Math.round(wrapped / (Math.PI / 4)) % AngleDirectionOrder.length;
  return AngleDirectionOrder[index];
}

function toSnake(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function getEnemyAnimatedSpritesheetUrl(textureKey: string): string {
  return `${enemyAnimatedArtBaseUrl}${textureKey}.png`;
}

function shouldLoadEnemyAnimatedArt(config: EnemyAnimatedSpritesheetConfig): boolean {
  if (enemyAnimatedArtMode !== "missing") return true;
  return !enemyAnimatedArtFallbackToIdle && Boolean(config.url);
}

function recordSkippedEnemyAnimatedArtLoad(config: EnemyAnimatedSpritesheetConfig) {
  enemyAnimatedArtSkippedLoads++;
  enemyAnimatedArtSkippedByAction[config.action]++;
  enemyAnimatedArtSkippedKinds.add(config.kind);
}

function resetEnemyAnimatedArtRuntimeCounters() {
  enemyAnimatedArtSkippedLoads = 0;
  enemyAnimatedArtQueuedLoads = 0;
  enemyAnimatedArtCreatedAnimations = 0;
  enemyAnimatedArtSkippedByAction.run = 0;
  enemyAnimatedArtSkippedByAction.attack = 0;
  enemyAnimatedArtSkippedKinds.clear();
}

function normalizeEnemyAnimatedArtBaseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return DefaultEnemyAnimatedArtBaseUrl;
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringProp(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

const pendingEnemyAnimatedTextureKeys = new Set<string>();
const pendingEnemyAnimatedConfigs = new Map<string, EnemyAnimatedSpritesheetConfig>();
const loadingEnemyAnimatedScenes = new WeakSet<Phaser.Scene>();
const retryingEnemyAnimatedScenes = new WeakSet<Phaser.Scene>();

function startEnemyAnimatedArtLoad(scene: Phaser.Scene) {
  if (loadingEnemyAnimatedScenes.has(scene)) return;
  if (isSceneLoaderBusy(scene)) {
    if (retryingEnemyAnimatedScenes.has(scene)) return;
    retryingEnemyAnimatedScenes.add(scene);
    scene.time.delayedCall(120, () => {
      retryingEnemyAnimatedScenes.delete(scene);
      startEnemyAnimatedArtLoad(scene);
    });
    return;
  }

  const configs = [...pendingEnemyAnimatedConfigs.values()].filter(
    (config) => !scene.textures.exists(config.textureKey),
  );
  if (configs.length === 0) {
    createLoadedEnemyAnimations(scene);
    return;
  }

  loadingEnemyAnimatedScenes.add(scene);
  for (const config of configs) {
    pendingEnemyAnimatedTextureKeys.add(config.textureKey);
    scene.load.spritesheet(config.textureKey, config.url, {
      frameWidth: EnemyFrameSize,
      frameHeight: EnemyFrameSize,
    });
  }
  scene.load.once("complete", () => {
    for (const key of [...pendingEnemyAnimatedTextureKeys]) {
      if (scene.textures.exists(key)) {
        pendingEnemyAnimatedTextureKeys.delete(key);
        pendingEnemyAnimatedConfigs.delete(key);
      }
    }
    createLoadedEnemyAnimations(scene);
    loadingEnemyAnimatedScenes.delete(scene);
    if ([...pendingEnemyAnimatedConfigs.values()].some((config) => !scene.textures.exists(config.textureKey))) {
      startEnemyAnimatedArtLoad(scene);
    }
  });
  scene.load.start();
}

function getLoadedEnemyAnimationFrameCount(
  scene: Phaser.Scene,
  textureKey: string,
  fallbackFrameCount: number,
): number {
  const textures = scene.textures as unknown as {
    get?: (
      key: string,
    ) => { getFrameNames?: (includeBase?: boolean) => Array<string | number>; frameTotal?: number } | undefined;
  };
  const texture = textures.get?.(textureKey);
  const frameNames = texture?.getFrameNames?.(false);
  if (Array.isArray(frameNames) && frameNames.length > 0) return frameNames.length;

  const frameTotal = texture?.frameTotal;
  if (typeof frameTotal === "number" && frameTotal > 1) return Math.max(1, frameTotal - 1);

  return fallbackFrameCount;
}
