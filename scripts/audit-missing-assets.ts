import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ArenaBackgroundEntries, TimeOfDaySequence, getArenaBackgroundTimeFrame } from "../src/assets/BackgroundArt";
import {
  AllTaskImages,
  AllTaskSpritesheets,
  DeferredCombatTaskSpritesheets,
  StartupTaskSpritesheets,
} from "../src/assets/ArtAudioTaskAssets";
import {
  EnemyAnimatedArtManifestUrl,
  EnemyArtKinds,
  EnemyDirections,
  getEnemyAnimatedSpritesheetConfigs,
  getEnemyTextureUrl,
} from "../src/assets/EnemyArt";
import { ItemIconArtConfigs } from "../src/assets/ItemIconArt";
import { LegacyTreasureIconArtConfigs } from "../src/assets/LegacyTreasureIconArt";
import { NightReignArtManifestUrl } from "../src/assets/MapArt";
import {
  PlayerArtVariants,
  PlayerWeaponVariantManifestUrl,
  type PlayerArtManifest,
  type PlayerWeaponVariantManifest,
} from "../src/assets/PlayerArt";
import { RunTreasureIconArtConfigs } from "../src/assets/RunTreasureIconArt";
import { SkillIconArtConfigs } from "../src/assets/SkillIconArt";
import { SurvivalTilemapUrl, SurvivalTilesetImageUrl } from "../src/assets/SurvivalMap";
import { AllVfxSpritesheetConfigs } from "../src/assets/VfxArt";

interface AssetReference {
  url: string;
  source: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const publicDir = path.join(rootDir, "public");
const outputDir = path.join(rootDir, "output", "release-readiness-round10");

const refs: AssetReference[] = [];

add(SurvivalTilemapUrl, "SurvivalTilemapUrl");
add(SurvivalTilesetImageUrl, "SurvivalTilesetImageUrl");
add(NightReignArtManifestUrl, "NightReignArtManifestUrl");
add(EnemyAnimatedArtManifestUrl, "EnemyAnimatedArtManifestUrl");

for (const background of ArenaBackgroundEntries) {
  for (const timeOfDay of TimeOfDaySequence) {
    add(getArenaBackgroundTimeFrame(background.id, timeOfDay).url, `background:${background.id}:${timeOfDay}`);
  }
}

for (const variant of PlayerArtVariants) {
  add(variant.manifestUrl, `player:${variant.id}:manifest`);
  add(variant.previewUrl, `player:${variant.id}:preview`);
  await addPlayerManifestEntries(variant.manifestUrl, `player:${variant.id}`);
}

add(PlayerWeaponVariantManifestUrl, "player:weapon-variant-manifest");
await addPlayerWeaponVariantManifestEntries(PlayerWeaponVariantManifestUrl);

for (const kind of EnemyArtKinds) {
  for (const direction of EnemyDirections) {
    add(getEnemyTextureUrl(kind, direction), `enemy:${kind}:${direction}`);
  }
}
for (const config of getEnemyAnimatedSpritesheetConfigs(EnemyArtKinds)) {
  add(config.url, `enemy-animated:${config.kind}:${config.action}:${config.direction}`);
}

for (const image of AllTaskImages) add(image.url, `task-image:${image.key}`);
for (const sheet of [...AllTaskSpritesheets, ...StartupTaskSpritesheets, ...DeferredCombatTaskSpritesheets]) {
  add(sheet.url, `task-sheet:${sheet.key}`);
}
for (const config of AllVfxSpritesheetConfigs) add(config.spritesheetUrl, `vfx:${config.id}`);
for (const icon of ItemIconArtConfigs) add(icon.url, `item-icon:${icon.itemId}`);
for (const icon of SkillIconArtConfigs) add(icon.url, `skill-icon:${icon.skillId}`);
for (const icon of RunTreasureIconArtConfigs) add(icon.url, `run-treasure-icon:${icon.treasureId}`);
for (const icon of LegacyTreasureIconArtConfigs) add(icon.url, `legacy-treasure-icon:${icon.slot}`);

await addJsonUrlStrings(NightReignArtManifestUrl, "night-reign-art-manifest");
await addSourceLiteralAssetUrls();

const unique = new Map<string, AssetReference[]>();
for (const ref of refs) {
  const normalized = normalizeAssetUrl(ref.url);
  if (!normalized) continue;
  const list = unique.get(normalized) ?? [];
  list.push(ref);
  unique.set(normalized, list);
}

const checked = [...unique.entries()].sort(([a], [b]) => a.localeCompare(b));
const missing = checked
  .filter(([url]) => !existsSync(toPublicPath(url)))
  .map(([url, sources]) => ({ url, sources: sources.slice(0, 8).map((ref) => ref.source) }));

const report = {
  status: missing.length === 0 ? "pass" : "fail",
  checkedCount: checked.length,
  missingCount: missing.length,
  missing,
};

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "missing-assets.json"), `${JSON.stringify(report, null, 2)}\n`);

if (missing.length > 0) {
  console.error(`Missing asset audit FAILED: ${missing.length} missing of ${checked.length} checked.`);
  for (const item of missing.slice(0, 20)) {
    console.error(`- ${item.url} from ${item.sources.join(", ")}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Missing asset audit PASS: ${checked.length} runtime/manifest assets exist.`);
}

function add(url: string | undefined, source: string) {
  if (!url) return;
  refs.push({ url, source });
}

async function addPlayerManifestEntries(url: string, source: string) {
  const manifest = await readPublicJson<PlayerArtManifest>(url);
  for (const entry of manifest?.entries ?? []) {
    if (typeof entry.url === "string") add(entry.url, `${source}:${entry.action}:${entry.direction}`);
  }
}

async function addPlayerWeaponVariantManifestEntries(url: string) {
  const manifest = await readPublicJson<PlayerWeaponVariantManifest>(url);
  for (const entry of manifest?.entries ?? []) {
    if (typeof entry.url === "string") {
      add(entry.url, `player-weapon:${entry.character}:${entry.weapon}:${entry.action}:${entry.direction}`);
    }
  }
}

async function addJsonUrlStrings(url: string, source: string) {
  const json = await readPublicJson<unknown>(url);
  for (const assetUrl of collectAssetUrlsFromValue(json)) {
    add(assetUrl, source);
  }
}

async function addSourceLiteralAssetUrls() {
  const srcDir = path.join(rootDir, "src");
  const sourceFiles = await listFiles(srcDir, [".ts", ".css"]);
  const literalUrlPattern = /["'`]((?:\/assets\/)[^"'`]+?\.(?:json|tmj|png|webp|svg|mp3|ogg|wav))(?:\?[^"'`]*)?["'`]/g;
  for (const file of sourceFiles) {
    const text = await readFile(file, "utf8");
    for (const match of text.matchAll(literalUrlPattern)) {
      add(match[1], `source:${path.relative(rootDir, file).split(path.sep).join("/")}`);
    }
  }
}

async function listFiles(dir: string, extensions: readonly string[]): Promise<string[]> {
  const entries = await import("node:fs/promises").then((fs) => fs.readdir(dir, { withFileTypes: true }));
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(fullPath, extensions)));
    } else if (entry.isFile() && extensions.includes(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

function collectAssetUrlsFromValue(value: unknown): string[] {
  if (typeof value === "string") return normalizeAssetUrl(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(collectAssetUrlsFromValue);
  if (!value || typeof value !== "object") return [];
  return Object.values(value).flatMap(collectAssetUrlsFromValue);
}

async function readPublicJson<T>(url: string): Promise<T | null> {
  const filePath = toPublicPath(url);
  try {
    return JSON.parse(await readFile(filePath, "utf8")) as T;
  } catch (error) {
    add(url, `unreadable-json:${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

function normalizeAssetUrl(url: string): string | null {
  const [withoutQuery] = url.trim().split("?");
  if (withoutQuery.includes("${")) return null;
  if (!withoutQuery.startsWith("/assets/") && withoutQuery !== "/favicon.svg") return null;
  if (!/\.(json|tmj|png|webp|svg|mp3|ogg|wav)$/i.test(withoutQuery)) return null;
  return withoutQuery.replace(/\\/g, "/");
}

function toPublicPath(url: string): string {
  const normalized = normalizeAssetUrl(url);
  if (!normalized) return path.join(publicDir, "__invalid__");
  return path.join(publicDir, normalized.replace(/^\//, ""));
}
