export const PlayerFrameSize = 128;
export const PlayerSpriteScale = 0.75;
export const PlayerArtManifestKey = "player-art-manifest";
export const PlayerArtRuntimeManifestKey = "player-art-runtime-manifest";
export const PlayerArtRuntimeManifestUrl = "/assets/characters/player/player_art_runtime_manifest.json";
export const PlayerWeaponVariantManifestKey = "player-weapon-variant-manifest";
export const PlayerWeaponVariantManifestUrl =
  "/assets/characters/player/weapon_variants/player_weapon_variants_manifest.json";
export const PlayerArtSelectionStorageKey = "ink-wuxia-player-art-variant";
export const DefaultPlayerArtManifestUrl = "/assets/characters/player/player_manifest.json";
export const FemalePlayerArtManifestUrl = "/assets/characters/player/player_female_manifest.json";
export const MonkPlayerArtManifestUrl = "/assets/characters/player/player_monk_manifest.json";
export const NunPlayerArtManifestUrl = "/assets/characters/player/player_nun_manifest.json";
export const TangmenPlayerArtManifestUrl = "/assets/characters/player/player_tangmen_manifest.json";
export const WuduPlayerArtManifestUrl = "/assets/characters/player/player_wudu_manifest.json";

export interface PlayerArtVariant {
  id: string;
  manifestUrl: string;
  label: string;
  role: string;
  summary: string;
  previewUrl: string;
  accentColor: number;
}

export const PlayerArtVariants = [
  {
    id: "default",
    manifestUrl: DefaultPlayerArtManifestUrl,
    label: "\u58a8\u8863\u6e38\u4fa0",
    role: "\u6e38\u4fa0",
    summary: "\u653b\u5b88\u5747\u8861",
    previewUrl: "/assets/characters/player/player_run_down_artpass_v2.png",
    accentColor: 0xb64638,
  },
  {
    id: "female",
    manifestUrl: FemalePlayerArtManifestUrl,
    label: "\u7c89\u8863\u5973\u4fa0",
    role: "\u8f7b\u7075",
    summary: "\u8eab\u6cd5\u6d41\u7545",
    previewUrl: "/assets/characters/player/player_female_run_down_artpass_v2.png",
    accentColor: 0xd47a96,
  },
  {
    id: "monk",
    manifestUrl: MonkPlayerArtManifestUrl,
    label: "\u94c1\u80a9\u884c\u8005",
    role: "\u521a\u731b",
    summary: "\u7a33\u5065\u63a7\u573a",
    previewUrl: "/assets/characters/player/player_monk_run_down_artpass_v1.png",
    accentColor: 0xb97a34,
  },
  {
    id: "nun",
    manifestUrl: NunPlayerArtManifestUrl,
    label: "\u9759\u5fc3\u884c\u8005",
    role: "\u654f\u5b88",
    summary: "\u8863\u6cd5\u6c89\u9759",
    previewUrl: "/assets/characters/player/player_nun_run_down_artpass_v1.png",
    accentColor: 0x8aa7a1,
  },
  {
    id: "tangmen",
    manifestUrl: TangmenPlayerArtManifestUrl,
    label: "\u673a\u62ec\u6e38\u4fa0",
    role: "\u8fdc\u7a0b",
    summary: "\u8fdc\u7a0b\u63a7\u573a",
    previewUrl: "/assets/characters/player/player_tangmen_run_down_artpass_v1.png",
    accentColor: 0x3f8793,
  },
  {
    id: "wudu",
    manifestUrl: WuduPlayerArtManifestUrl,
    label: "\u767e\u8349\u94c3\u5e08",
    role: "\u5f02\u5e38",
    summary: "\u5f02\u5e38\u7eed\u822a",
    previewUrl: "/assets/characters/player/player_wudu_run_down_artpass_v1.png",
    accentColor: 0x6fa64e,
  },
] as const;
export type PlayerArtVariantId = (typeof PlayerArtVariants)[number]["id"];
export const PlayerArtManifestUrl = DefaultPlayerArtManifestUrl;

export const PlayerActions = ["idle", "run", "lightAttack", "heavyAttack", "hurt", "death"] as const;
export type PlayerAction = (typeof PlayerActions)[number];

export const PlayerDirections = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"] as const;
export type PlayerDirection = (typeof PlayerDirections)[number];

export const PlayerActionFrameCounts: Record<PlayerAction, number> = {
  idle: 4,
  run: 8,
  lightAttack: 6,
  heavyAttack: 8,
  hurt: 3,
  death: 8,
};

export const PlayerActionFrameRates: Record<PlayerAction, number> = {
  idle: 6,
  run: 12,
  lightAttack: 16,
  heavyAttack: 14,
  hurt: 12,
  death: 10,
};

export interface PlayerArtManifestEntry {
  action: PlayerAction;
  direction: PlayerDirection;
  url?: string;
  artPass?: string;
}

export interface PlayerWeaponVariantManifestEntry extends PlayerArtManifestEntry {
  character: string;
  weapon: string;
}

export interface PlayerWeaponVariantManifest {
  frameSize?: number;
  frameCount?: number;
  frameCounts?: Partial<Record<PlayerAction, number>>;
  artPass?: string;
  entries?: PlayerWeaponVariantManifestEntry[];
}

export type PlayerArtPackMode = "default" | "missing";

export interface PlayerArtRuntimeManifest {
  version?: number;
  profile?: string;
  baseUrl?: string;
  weaponVariantBaseUrl?: string;
  available?: boolean;
  fallbackToProcedural?: boolean;
  releasePolicy?: string;
}

export interface PlayerArtRuntimeState {
  readonly profile: string;
  readonly mode: PlayerArtPackMode;
  readonly baseUrl: string;
  readonly weaponVariantBaseUrl: string;
  readonly fallbackToProcedural: boolean;
  readonly skippedBaseLoads: number;
  readonly skippedWeaponVariantLoads: number;
  readonly queuedBaseLoads: number;
  readonly queuedWeaponVariantLoads: number;
  readonly createdBaseAnimations: number;
  readonly createdWeaponVariantAnimations: number;
}

export interface PlayerWeaponVariantPoseScale {
  readonly scaleX: number;
  readonly scaleY: number;
}

export interface PlayerWeaponVariantPoseMotion {
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
}

export type PlayerArtRotationMode = "none" | "rotateFromDown";

export interface PlayerArtManifest {
  frameSize?: number;
  rotationMode?: PlayerArtRotationMode;
  variant?: string;
  artPass?: string;
  paintedRunDirections?: PlayerDirection[];
  paintedAttackDirections?: PlayerDirection[];
  entries?: PlayerArtManifestEntry[];
}

const DirectionAngles: Record<PlayerDirection, number> = {
  right: 0,
  downRight: Math.PI / 4,
  down: Math.PI / 2,
  downLeft: (Math.PI * 3) / 4,
  left: Math.PI,
  upLeft: (-Math.PI * 3) / 4,
  up: -Math.PI / 2,
  upRight: -Math.PI / 4,
};

const AngleDirectionOrder: PlayerDirection[] = [
  "right",
  "downRight",
  "down",
  "downLeft",
  "left",
  "upLeft",
  "up",
  "upRight",
];

const PlayerActionSet = new Set<string>(PlayerActions);
const PlayerDirectionSet = new Set<string>(PlayerDirections);
const PlayerArtVariantIdSet = new Set<string>(PlayerArtVariants.map((variant) => variant.id));
const paintedPlayerRunDirections = new Set<PlayerDirection>();
const paintedPlayerAttackActions = new Set<string>();
const integratedPlayerWeaponVariantAnimationKeys = new Set<string>();
const DefaultPlayerArtBaseUrl = "/assets/characters/player/";
const DefaultPlayerWeaponVariantBaseUrl = "/assets/characters/player/weapon_variants/";

let playerArtRuntimeProfile = "builtin-default";
let playerArtRuntimeBaseUrl = DefaultPlayerArtBaseUrl;
let playerArtRuntimeWeaponVariantBaseUrl = DefaultPlayerWeaponVariantBaseUrl;
let playerArtRuntimeMode: PlayerArtPackMode = "default";
let playerArtRuntimeFallbackToProcedural = true;
let playerArtSkippedBaseLoads = 0;
let playerArtSkippedWeaponVariantLoads = 0;
let playerArtQueuedBaseLoads = 0;
let playerArtQueuedWeaponVariantLoads = 0;
let playerArtCreatedBaseAnimations = 0;
let playerArtCreatedWeaponVariantAnimations = 0;
const skippedPlayerBaseLoadKeys = new Set<string>();
const skippedPlayerWeaponVariantLoadKeys = new Set<string>();

export function getPlayerArtManifestUrl(
  search = getCurrentSearch(),
  storedVariantId = getStoredPlayerArtVariantId(),
): string {
  return getPlayerArtVariant(getSelectedPlayerArtVariantId(search, storedVariantId)).manifestUrl;
}

export function getSelectedPlayerArtVariantId(
  search = getCurrentSearch(),
  storedVariantId = getStoredPlayerArtVariantId(),
): PlayerArtVariantId {
  return getExplicitPlayerArtVariantId(search) ?? storedVariantId ?? PlayerArtVariants[0].id;
}

export function getExplicitPlayerArtVariantId(search = getCurrentSearch()): PlayerArtVariantId | null {
  const normalizedSearch = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(normalizedSearch);
  const id = params.get("player");
  return isPlayerArtVariantId(id) ? id : null;
}

export function getPlayerArtVariant(id: string | null | undefined) {
  return PlayerArtVariants.find((variant) => variant.id === id) ?? PlayerArtVariants[0];
}

export function isPlayerArtVariantId(value: string | null | undefined): value is PlayerArtVariantId {
  return typeof value === "string" && PlayerArtVariantIdSet.has(value);
}

export function configurePlayerArtRuntimeManifest(
  manifest: unknown,
  options: { readonly packMode?: "missing" | null } = {},
) {
  const record = isPlainRecord(manifest) ? manifest : {};
  const available = record.available !== false;
  playerArtRuntimeProfile = stringProp(record, "profile") ?? "round30-default-player-art";
  playerArtRuntimeBaseUrl = normalizePlayerArtBaseUrl(stringProp(record, "baseUrl") ?? DefaultPlayerArtBaseUrl);
  playerArtRuntimeWeaponVariantBaseUrl = normalizePlayerArtBaseUrl(
    stringProp(record, "weaponVariantBaseUrl") ?? DefaultPlayerWeaponVariantBaseUrl,
  );
  playerArtRuntimeMode = options.packMode === "missing" || !available ? "missing" : "default";
  playerArtRuntimeFallbackToProcedural = record.fallbackToProcedural !== false;
  resetPlayerArtRuntimeCounters();
}

export function resetPlayerArtRuntimeManifestForTest() {
  playerArtRuntimeProfile = "builtin-default";
  playerArtRuntimeBaseUrl = DefaultPlayerArtBaseUrl;
  playerArtRuntimeWeaponVariantBaseUrl = DefaultPlayerWeaponVariantBaseUrl;
  playerArtRuntimeMode = "default";
  playerArtRuntimeFallbackToProcedural = true;
  resetPlayerArtRuntimeCounters();
}

export function getPlayerArtRuntimeState(): PlayerArtRuntimeState {
  return {
    profile: playerArtRuntimeProfile,
    mode: playerArtRuntimeMode,
    baseUrl: playerArtRuntimeBaseUrl,
    weaponVariantBaseUrl: playerArtRuntimeWeaponVariantBaseUrl,
    fallbackToProcedural: playerArtRuntimeFallbackToProcedural,
    skippedBaseLoads: playerArtSkippedBaseLoads,
    skippedWeaponVariantLoads: playerArtSkippedWeaponVariantLoads,
    queuedBaseLoads: playerArtQueuedBaseLoads,
    queuedWeaponVariantLoads: playerArtQueuedWeaponVariantLoads,
    createdBaseAnimations: playerArtCreatedBaseAnimations,
    createdWeaponVariantAnimations: playerArtCreatedWeaponVariantAnimations,
  };
}

export function shouldLoadPlayerBaseArt(entry: PlayerArtManifestEntry): boolean {
  if (playerArtRuntimeMode !== "missing") return true;
  if (!playerArtRuntimeFallbackToProcedural) return true;
  recordSkippedPlayerBaseArtLoad(entry);
  return false;
}

export function shouldLoadPlayerWeaponVariantArt(entry: PlayerWeaponVariantManifestEntry): boolean {
  if (playerArtRuntimeMode !== "missing") return true;
  if (!playerArtRuntimeFallbackToProcedural) return true;
  recordSkippedPlayerWeaponVariantArtLoad(entry);
  return false;
}

export function resolvePlayerArtEntryUrl(entry: PlayerArtManifestEntry): string {
  return rewriteAssetUrlToBase(
    entry.url ?? getPlayerSpritesheetUrl(entry.action, entry.direction),
    playerArtRuntimeBaseUrl,
  );
}

export function resolvePlayerWeaponVariantEntryUrl(entry: PlayerWeaponVariantManifestEntry): string {
  return rewriteAssetUrlToBase(entry.url ?? "", playerArtRuntimeWeaponVariantBaseUrl);
}

export function recordQueuedPlayerBaseArtLoads(count: number) {
  if (count > 0) playerArtQueuedBaseLoads += count;
}

export function recordQueuedPlayerWeaponVariantArtLoads(count: number) {
  if (count > 0) playerArtQueuedWeaponVariantLoads += count;
}

export function recordCreatedPlayerBaseAnimations(count: number) {
  if (count > 0) playerArtCreatedBaseAnimations += count;
}

export function recordCreatedPlayerWeaponVariantAnimations(count: number) {
  if (count > 0) playerArtCreatedWeaponVariantAnimations += count;
}

export function getStoredPlayerArtVariantId(storage = getCurrentStorage()): PlayerArtVariantId | null {
  try {
    const id = storage?.getItem(PlayerArtSelectionStorageKey);
    return isPlayerArtVariantId(id) ? id : null;
  } catch {
    return null;
  }
}

export function setStoredPlayerArtVariantId(id: PlayerArtVariantId, storage = getCurrentStorage()) {
  try {
    storage?.setItem(PlayerArtSelectionStorageKey, id);
  } catch {
    // Storage can be unavailable in hardened browser contexts.
  }
}

export function isPlayerAction(value: string): value is PlayerAction {
  return PlayerActionSet.has(value);
}

export function isPlayerDirection(value: string): value is PlayerDirection {
  return PlayerDirectionSet.has(value);
}

export function getPlayerDirectionAngle(direction: PlayerDirection): number {
  return DirectionAngles[direction];
}

export function getPlayerDirectionFromAngle(angle: number): PlayerDirection {
  const wrapped = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const index = Math.round(wrapped / (Math.PI / 4)) % AngleDirectionOrder.length;
  return AngleDirectionOrder[index];
}

export function getPlayerVisualAssetDirection(action: PlayerAction, direction: PlayerDirection): PlayerDirection {
  if (action !== "run") return direction;

  switch (direction) {
    case "downLeft":
      return "downRight";
    case "downRight":
      return "downLeft";
    case "upLeft":
      return "upRight";
    case "upRight":
      return "upLeft";
    default:
      return direction;
  }
}

export function setPaintedPlayerRunDirections(directions: PlayerDirection[]) {
  paintedPlayerRunDirections.clear();
  for (const direction of directions) {
    paintedPlayerRunDirections.add(direction);
  }
}

export function hasPaintedPlayerRunCycle(direction: PlayerDirection): boolean {
  return paintedPlayerRunDirections.has(direction);
}

export function setPaintedPlayerAttackActions(actions: Array<{ action: PlayerAction; direction: PlayerDirection }>) {
  paintedPlayerAttackActions.clear();
  for (const item of actions) {
    paintedPlayerAttackActions.add(getPaintedActionKey(item.action, item.direction));
  }
}

export function hasPaintedPlayerAttackAction(action: PlayerAction, direction: PlayerDirection): boolean {
  return paintedPlayerAttackActions.has(getPaintedActionKey(action, direction));
}

export function setIntegratedPlayerWeaponVariantAnimationKeys(keys: string[]) {
  integratedPlayerWeaponVariantAnimationKeys.clear();
  for (const key of keys) {
    integratedPlayerWeaponVariantAnimationKeys.add(key);
  }
}

export function hasIntegratedPlayerWeaponVariantAnimationKey(key: string): boolean {
  return integratedPlayerWeaponVariantAnimationKeys.has(key);
}

export function isIntegratedPlayerWeaponVariantEntry(entry: PlayerWeaponVariantManifestEntry): boolean {
  const artPass = typeof entry.artPass === "string" ? entry.artPass.toLowerCase() : "";
  const url = typeof entry.url === "string" ? entry.url.toLowerCase() : "";
  if (artPass.includes("baked") || url.includes("_baked_")) return false;
  return artPass.includes("integrated") || url.includes("_integrated_");
}

export function getPlayerSpritesheetKey(action: PlayerAction, direction: PlayerDirection): string {
  return `player_${toSnake(action)}_${toSnake(direction)}`;
}

export function getPlayerAnimationKey(action: PlayerAction, direction: PlayerDirection): string {
  return `${getPlayerSpritesheetKey(action, direction)}_anim`;
}

export function getPlayerWeaponVariantCharacterId(variantId: PlayerArtVariantId): string {
  return variantId === "default" ? "male" : variantId;
}

export function getPlayerWeaponVariantTextureKey(
  character: string,
  weapon: string,
  action: PlayerAction,
  direction: PlayerDirection,
): string {
  return `player_${character}_${weapon}_${toSnake(action)}_${toSnake(direction)}_weapon_variant`;
}

export function getPlayerWeaponVariantAnimationKey(
  character: string,
  weapon: string,
  action: PlayerAction,
  direction: PlayerDirection,
): string {
  return `${getPlayerWeaponVariantTextureKey(character, weapon, action, direction)}_anim`;
}

export function getPlayerWeaponVariantForWeapon(weapon: string): string | null {
  if (
    weapon === "sword" ||
    weapon === "saber" ||
    weapon === "spear" ||
    weapon === "crossbow" ||
    weapon === "bell" ||
    weapon === "whisk"
  ) {
    return weapon;
  }
  return null;
}

export function getPlayerWeaponVariantPoseScale(
  character: string,
  weapon: string,
  action: PlayerAction,
  direction: PlayerDirection,
): PlayerWeaponVariantPoseScale {
  if (character === "male" && weapon === "sword" && action === "run") {
    if (direction === "left" || direction === "right") return { scaleX: 0.82, scaleY: 0.9 };
    return { scaleX: 0.88, scaleY: 0.96 };
  }

  return { scaleX: 1, scaleY: 1 };
}

export function getPlayerWeaponVariantFrameRate(
  character: string,
  weapon: string,
  action: PlayerAction,
  direction: PlayerDirection,
): number {
  return PlayerActionFrameRates[action];
}

export function hasPlayerWeaponVariantSideRunAccents(
  character: string,
  weapon: string,
  action: PlayerAction,
  direction: PlayerDirection,
): boolean {
  return (
    character === "male" && weapon === "sword" && action === "run" && (direction === "left" || direction === "right")
  );
}

export function getPlayerWeaponVariantPoseMotion(
  character: string,
  weapon: string,
  action: PlayerAction,
  direction: PlayerDirection,
  runPhase: number,
): PlayerWeaponVariantPoseMotion {
  if (hasPlayerWeaponVariantSideRunAccents(character, weapon, action, direction)) {
    const stride = Math.sin(runPhase);
    const lift = Math.abs(Math.cos(runPhase));
    const facingSign = direction === "right" ? 1 : -1;
    return {
      x: facingSign * stride * 1.8,
      y: -lift * 2.2,
      rotation: facingSign * stride * 0.018,
    };
  }

  return { x: 0, y: 0, rotation: 0 };
}

export function getPlayerFallbackFrameKey(action: PlayerAction, direction: PlayerDirection, frame: number): string {
  return `${getPlayerSpritesheetKey(action, direction)}_fallback_${frame}`;
}

export function getPlayerSpritesheetUrl(action: PlayerAction, direction: PlayerDirection): string {
  return `/assets/characters/player/${getPlayerSpritesheetKey(action, direction)}.png`;
}

export function getPlayerAnimationRepeat(action: PlayerAction): number {
  return action === "idle" || action === "run" ? -1 : 0;
}

export function getExpectedPlayerArtEntries(): PlayerArtManifestEntry[] {
  return PlayerActions.flatMap((action) =>
    PlayerDirections.map((direction) => ({
      action,
      direction,
      url: getPlayerSpritesheetUrl(action, direction),
    })),
  );
}

function toSnake(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function recordSkippedPlayerBaseArtLoad(entry: PlayerArtManifestEntry) {
  const key = `${entry.action}:${entry.direction}`;
  if (skippedPlayerBaseLoadKeys.has(key)) return;
  skippedPlayerBaseLoadKeys.add(key);
  playerArtSkippedBaseLoads++;
}

function recordSkippedPlayerWeaponVariantArtLoad(entry: PlayerWeaponVariantManifestEntry) {
  const key = getPlayerWeaponVariantEntryKey(entry);
  if (skippedPlayerWeaponVariantLoadKeys.has(key)) return;
  skippedPlayerWeaponVariantLoadKeys.add(key);
  playerArtSkippedWeaponVariantLoads++;
}

function resetPlayerArtRuntimeCounters() {
  playerArtSkippedBaseLoads = 0;
  playerArtSkippedWeaponVariantLoads = 0;
  playerArtQueuedBaseLoads = 0;
  playerArtQueuedWeaponVariantLoads = 0;
  playerArtCreatedBaseAnimations = 0;
  playerArtCreatedWeaponVariantAnimations = 0;
  skippedPlayerBaseLoadKeys.clear();
  skippedPlayerWeaponVariantLoadKeys.clear();
}

function normalizePlayerArtBaseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return DefaultPlayerArtBaseUrl;
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

function rewriteAssetUrlToBase(url: string, baseUrl: string): string {
  const fileName = getUrlFileName(url);
  return fileName ? `${baseUrl}${fileName}` : url;
}

function getUrlFileName(url: string): string {
  const [withoutQuery] = url.trim().split("?");
  return withoutQuery.split("/").filter(Boolean).pop() ?? "";
}

function getPlayerWeaponVariantEntryKey(entry: PlayerWeaponVariantManifestEntry): string {
  return `${entry.character}:${entry.weapon}:${entry.action}:${entry.direction}`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringProp(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function getCurrentSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getCurrentStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function getPaintedActionKey(action: PlayerAction, direction: PlayerDirection): string {
  return `${action}:${direction}`;
}
