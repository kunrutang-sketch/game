import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const publicDir = path.join(rootDir, "public");
const distDir = path.join(rootDir, "dist");
const outputDir = path.join(rootDir, "output", "release-build-round30");
const enemyAnimatedOptionalPackOutputDir = path.join(rootDir, "output", "enemy-animated-art-pack-round36");
const playerArtOptionalPackOutputDir = path.join(rootDir, "output", "player-art-pack-round36");
const vfxOptionalPackOutputDir = path.join(rootDir, "output", "vfx-art-pack-round36");
const backgroundTimeOptionalPackOutputDir = path.join(rootDir, "output", "background-time-optional-pack-round36");
const backgroundNoonOptionalPackOutputDir = path.join(rootDir, "output", "background-noon-optional-pack-round36");
const enemyAnimatedOptionalPackAssetBaseUrl = "/enemy-animated-pack/assets/characters/enemies/";
const enemyAnimatedManifestFileName = "enemy_animated_manifest.json";
const playerArtOptionalPackAssetBaseUrl = "/player-art-pack/assets/characters/player/";
const playerArtOptionalPackWeaponVariantAssetBaseUrl = "/player-art-pack/assets/characters/player/weapon_variants/";
const playerArtRuntimeManifestFileName = "player_art_runtime_manifest.json";
const vfxOptionalPackAssetBaseUrl = "/vfx-pack/assets/vfx/";
const vfxRuntimeManifestFileName = "vfx_runtime_manifest.json";

const releaseAssetDirectories = ["audio", "ui"];
const publicDemoBackgroundIds = [
  "karstRiverbank",
  "desertBorderPass",
  "snowMoonLake",
  "rainyCanalTown",
  "cloudMonastery",
  "ancientTombCavern",
  "poisonMiasmaSwamp",
];
const publicDemoBackgroundIdSet = new Set(publicDemoBackgroundIds);
const playerManifestUrls = [
  "/assets/characters/player/player_manifest.json",
  "/assets/characters/player/player_female_manifest.json",
  "/assets/characters/player/player_monk_manifest.json",
  "/assets/characters/player/player_nun_manifest.json",
  "/assets/characters/player/player_tangmen_manifest.json",
  "/assets/characters/player/player_wudu_manifest.json",
];
const playerPreviewUrls = [
  "/assets/characters/player/player_run_down_artpass_v2.png",
  "/assets/characters/player/player_female_run_down_artpass_v2.png",
  "/assets/characters/player/player_monk_run_down_artpass_v1.png",
  "/assets/characters/player/player_nun_run_down_artpass_v1.png",
  "/assets/characters/player/player_tangmen_run_down_artpass_v1.png",
  "/assets/characters/player/player_wudu_run_down_artpass_v1.png",
];
const playerWeaponVariantManifestUrl = "/assets/characters/player/weapon_variants/player_weapon_variants_manifest.json";
const publicDemoWeaponVariantPairs = [
  { character: "male", weapon: "sword", reason: "default starting weapon" },
  { character: "female", weapon: "spear", reason: "female starting weapon" },
  { character: "monk", weapon: "saber", reason: "monk starting weapon" },
  { character: "nun", weapon: "whisk", reason: "nun starting weapon" },
  { character: "tangmen", weapon: "crossbow", reason: "tangmen starting weapon" },
  { character: "wudu", weapon: "bell", reason: "wudu starting weapon" },
];
const publicDemoWeaponVariantPairIds = new Set(
  publicDemoWeaponVariantPairs.map((pair) => `${pair.character}:${pair.weapon}`),
);
const releaseMapFiles = ["night-reign-prototype.tmj", "night-reign-tiles.png"];
const optionalEnemyNestedPackDirectories = new Set(["attack-sheets", "run-sheets", "sheets"]);
const enemyRuntimeActionDirections = ["down_left", "down_right", "up_left", "up_right", "down", "right", "left", "up"];

await removeGeneratedDirectory(outputDir);
await removeGeneratedDirectory(enemyAnimatedOptionalPackOutputDir);
await removeGeneratedDirectory(playerArtOptionalPackOutputDir);
await removeGeneratedDirectory(vfxOptionalPackOutputDir);
await removeGeneratedDirectory(backgroundTimeOptionalPackOutputDir);
await removeGeneratedDirectory(backgroundNoonOptionalPackOutputDir);
await mkdir(outputDir, { recursive: true });

const copied = [];
const copiedLabels = new Set();
const copyNotes = [];

await copyIfExists(path.join(publicDir, "favicon.svg"), path.join(distDir, "favicon.svg"), "favicon.svg");

for (const dir of releaseAssetDirectories) {
  await copyDirectory(path.join(publicDir, "assets", dir), path.join(distDir, "assets", dir), `assets/${dir}`);
}

const vfxCopyReport = await copyVfxOptionalPack();
await writeReleaseVfxRuntimeManifest();
const backgroundCopyReport = await copyReleaseBackgroundAssets();
const characterCopyReport = await copyRuntimeCharacterAssets();

for (const file of releaseMapFiles) {
  await copyIfExists(
    path.join(publicDir, "assets", "maps", file),
    path.join(distDir, "assets", "maps", file),
    `assets/maps/${file}`,
  );
}

await writeReleaseMapArtManifest();

const publicAssetsSizeMb = toMb(await directorySize(path.join(publicDir, "assets")));
const distAssetsSizeMb = toMb(await directorySize(path.join(distDir, "assets")));
const assetFootprint = await createAssetFootprint(path.join(distDir, "assets"));
const report = {
  status: "pass",
  copiedCount: copied.length,
  copiedBytes: copied.reduce((sum, entry) => sum + entry.bytes, 0),
  copiedMb: toMb(copied.reduce((sum, entry) => sum + entry.bytes, 0)),
  releasePolicy:
    "Runtime release assets copied without public/assets/maps/night-reign-art source/world-master payloads; player base and starting-weapon spritesheets, enemy run/attack sheets, enemy master sheet packs, non-default weapon variants, VFX PNGs, non-public background time directories, and legacy noon PNG backgrounds stay in optional public asset packs; Round 30 default dist keeps player manifests/previews with procedural fallback, keeps a fallback-only VFX runtime manifest, keeps the seven beta background time directories only, aliases noon to lightweight dawn WebP art, disables streamed map art fallback, and publishes a demo-package optional-pack delivery manifest.",
  copiedRoots: releaseAssetDirectories
    .map((dir) => `assets/${dir}`)
    .concat([
      "assets/vfx (fallback-only runtime manifest; VFX PNGs moved to optional pack)",
      "assets/backgrounds (seven beta background time directories only; legacy noon PNG backgrounds optional)",
      "assets/characters/enemies (flat idle/static art plus fallback manifest; run/attack sheets moved to optional pack)",
      "assets/characters/player (manifests, previews, and fallback-only runtime manifest; spritesheets moved to optional pack)",
      ...releaseMapFiles.map((file) => `assets/maps/${file}`),
    ]),
  releaseSubset: {
    profile: "round30-optional-pack-delivery-manifest",
    vfxArt: vfxCopyReport,
    backgroundArt: backgroundCopyReport,
    playerArt: characterCopyReport.playerArt,
    enemyArt: characterCopyReport.enemyArt,
    copyNotes,
    publicAssetsSizeMb,
    distAssetsSizeMb,
    assetReductionFromPublicMb: Number((publicAssetsSizeMb - distAssetsSizeMb).toFixed(2)),
  },
  assetFootprint,
  distSizeMb: toMb(await directorySize(distDir)),
};

await writeFile(path.join(outputDir, "release-build-assets.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(`Release assets copied: ${report.copiedCount} files, ${report.copiedMb} MB, dist ${report.distSizeMb} MB`);

async function copyVfxOptionalPack() {
  const vfxSource = path.join(publicDir, "assets", "vfx");
  const packAssetRoot = path.join(vfxOptionalPackOutputDir, "assets", "vfx");
  await mkdir(packAssetRoot, { recursive: true });
  const packCopied = [];
  const sourceEntries = await readdir(vfxSource, { withFileTypes: true });
  for (const entry of sourceEntries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".png")) continue;
    const sourcePath = path.join(vfxSource, entry.name);
    const targetPath = path.join(packAssetRoot, entry.name);
    const info = await stat(sourcePath);
    await copyFile(sourcePath, targetPath);
    packCopied.push({
      path: toPosix(path.relative(vfxOptionalPackOutputDir, targetPath)),
      bytes: info.size,
      category: classifyVfxFileName(entry.name),
    });
  }

  const runtimeManifest = createVfxRuntimeManifest({
    profile: "round36-optional-vfx-art-pack",
    available: true,
    releasePolicy:
      "Deploy this companion manifest over /assets/vfx/vfx_runtime_manifest.json when the optional VFX pack is available.",
  });
  const runtimeManifestText = `${JSON.stringify(runtimeManifest, null, 2)}\n`;
  const runtimeManifestPath = path.join(packAssetRoot, vfxRuntimeManifestFileName);
  await writeFile(runtimeManifestPath, runtimeManifestText);
  packCopied.push({
    path: toPosix(path.relative(vfxOptionalPackOutputDir, runtimeManifestPath)),
    bytes: Buffer.byteLength(runtimeManifestText),
    category: "manifest",
  });

  const imageRows = packCopied.filter((entry) => entry.category !== "manifest");
  const copiedBytes = packCopied.reduce((sum, entry) => sum + entry.bytes, 0);
  const report = {
    status: imageRows.length === 55 ? "pass" : "fail",
    profile: "round36-vfx-optional-pack",
    outputDir: toPosix(path.relative(rootDir, vfxOptionalPackOutputDir)),
    assetBaseUrl: vfxOptionalPackAssetBaseUrl,
    manifestOverlayPath: toPosix(path.relative(rootDir, runtimeManifestPath)),
    copiedCount: packCopied.length,
    imageCount: imageRows.length,
    copiedBytes,
    copiedMb: toMb(copiedBytes),
    categoryBreakdown: summarizePackActions(packCopied.map((entry) => ({ ...entry, action: entry.category }))),
    releasePolicy:
      "Optional VFX pack contains skill, enemy attack, ultimate, and combat cue PNGs. Default dist excludes these PNGs and uses primitive fallback effects unless this pack and its available manifest overlay are deployed.",
  };
  await writeFile(
    path.join(vfxOptionalPackOutputDir, "vfx-art-pack-manifest.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  if (report.status !== "pass") {
    throw new Error(`VFX optional pack expected 55 PNGs, copied ${imageRows.length}.`);
  }
  copyNotes.push(`VFX PNGs emitted as optional pack: ${report.outputDir} (${report.copiedMb} MB).`);
  return report;
}

async function writeReleaseVfxRuntimeManifest() {
  const target = path.join(distDir, "assets", "vfx", vfxRuntimeManifestFileName);
  const manifest = createVfxRuntimeManifest({
    profile: "round30-default-dist-vfx-fallback-only",
    available: false,
    releasePolicy:
      "Default dist excludes VFX PNGs and falls back to primitive combat effects. Deploy the Round 36 optional VFX pack plus its available manifest overlay to restore painted VFX loading.",
  });
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, text);
  const label = "assets/vfx/vfx_runtime_manifest.json";
  copiedLabels.add(label);
  copied.push({
    path: label,
    bytes: Buffer.byteLength(text),
  });
}

function createVfxRuntimeManifest({ profile, available, releasePolicy }) {
  return {
    version: 1,
    profile,
    baseUrl: vfxOptionalPackAssetBaseUrl,
    available,
    fallbackToPrimitive: true,
    releasePolicy,
  };
}

function classifyVfxFileName(fileName) {
  if (fileName === "xianqi-slash-sheet.png") return "coreSlashSpritesheet";
  if (/^xianqi-.+-sheet\.png$/u.test(fileName)) return "skillSpritesheet";
  if (/^enemy-.+-sheet\.png$/u.test(fileName)) return "enemyAttackSpritesheet";
  if (
    fileName === "enemy_range_ring.png" ||
    fileName === "attack_arc_slash.png" ||
    fileName === "skill_range_preview.png"
  ) {
    return "combatCueSpritesheet";
  }
  if (/^ultimate_.+\.png$/u.test(fileName)) return "ultimateImage";
  if (fileName === "blood_guard_ring.png" || fileName === "empty_temple_bell.png") return "combatCueImage";
  return "unclassified";
}

async function copyReleaseBackgroundAssets() {
  const backgroundSource = path.join(publicDir, "assets", "backgrounds");
  const backgroundTarget = path.join(distDir, "assets", "backgrounds");
  const sourceSizeMb = toMb(await directorySize(backgroundSource));
  const backgroundTimeOptionalPack = await copyBackgroundTimeOptionalPack(backgroundSource);
  const backgroundNoonOptionalPack = await copyBackgroundNoonOptionalPack(backgroundSource);
  await copyPublicDemoBackgroundTimeDirectories(backgroundSource, backgroundTarget);

  const distSizeMb = toMb(await directorySize(backgroundTarget));
  const excludedSizeMb = Number((sourceSizeMb - distSizeMb).toFixed(2));
  if (excludedSizeMb > 0) {
    copyNotes.push(
      `Excluded ${excludedSizeMb} MB of optional reserve/background time art from the default public-demo dist.`,
    );
  }
  return {
    sourceSizeMb,
    distSizeMb,
    excludedSizeMb,
    copiedTimeBackgroundIds: publicDemoBackgroundIds,
    copiedTimeDirectoryCount: publicDemoBackgroundIds.length,
    copiedReserveBackgrounds: 0,
    backgroundTimeOptionalPack,
    backgroundNoonOptionalPack,
    policy:
      "Round 30 copies only the seven beta background time directories; noon uses the lightweight dawn WebP alias and legacy noon PNGs stay optional.",
  };
}

async function copyPublicDemoBackgroundTimeDirectories(backgroundSource, backgroundTarget) {
  const timeSource = path.join(backgroundSource, "time");
  const timeTarget = path.join(backgroundTarget, "time");
  for (const backgroundId of publicDemoBackgroundIds) {
    await copyDirectory(
      path.join(timeSource, backgroundId),
      path.join(timeTarget, backgroundId),
      `assets/backgrounds/time/${backgroundId}`,
    );
  }
  await copyIfExists(
    path.join(timeSource, "manifest.json"),
    path.join(timeTarget, "manifest.json"),
    "assets/backgrounds/time/manifest.json",
  );
}

async function copyBackgroundTimeOptionalPack(backgroundSource) {
  const timeSource = path.join(backgroundSource, "time");
  const timeTarget = path.join(backgroundTimeOptionalPackOutputDir, "assets", "backgrounds", "time");
  await mkdir(timeTarget, { recursive: true });
  const sourceEntries = await readdir(timeSource, { withFileTypes: true });
  const optionalDirectories = sourceEntries
    .filter((entry) => entry.isDirectory() && !publicDemoBackgroundIdSet.has(entry.name))
    .map((entry) => entry.name)
    .sort();
  const copiedFiles = [];
  for (const directoryName of optionalDirectories) {
    await copyDirectoryToOptionalPack(
      path.join(timeSource, directoryName),
      path.join(timeTarget, directoryName),
      copiedFiles,
      backgroundTimeOptionalPackOutputDir,
    );
  }

  const copiedBytes = copiedFiles.reduce((sum, entry) => sum + entry.bytes, 0);
  const report = {
    status: optionalDirectories.length > 0 && copiedFiles.length > 0 ? "pass" : "fail",
    profile: "round36-background-time-optional-pack",
    outputDir: toPosix(path.relative(rootDir, backgroundTimeOptionalPackOutputDir)),
    copiedDirectoryCount: optionalDirectories.length,
    copiedBackgroundIds: optionalDirectories,
    copiedFileCount: copiedFiles.length,
    copiedBytes,
    copiedMb: toMb(copiedBytes),
    releasePolicy:
      "Optional background time pack contains time-of-day WebP directories for background ids not used by the current seven beta level configs. Default dist keeps only beta background time directories.",
  };
  await writeFile(
    path.join(backgroundTimeOptionalPackOutputDir, "background-time-optional-pack-manifest.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  if (report.status !== "pass") {
    throw new Error("Background time optional pack did not copy any non-public background time directories.");
  }
  copyNotes.push(
    `Background time directories excluded from default dist: ${optionalDirectories.length} directory/directories (${report.copiedMb} MB).`,
  );
  return report;
}

async function copyBackgroundNoonOptionalPack(backgroundSource) {
  const packTarget = path.join(backgroundNoonOptionalPackOutputDir, "assets", "backgrounds");
  await mkdir(packTarget, { recursive: true });
  const copiedFiles = [];
  const rootEntries = await readdir(backgroundSource, { withFileTypes: true });
  for (const entry of rootEntries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".png")) continue;
    await copyFileToOptionalPack(
      path.join(backgroundSource, entry.name),
      path.join(packTarget, entry.name),
      copiedFiles,
      backgroundNoonOptionalPackOutputDir,
    );
  }
  await copyDirectoryToOptionalPack(
    path.join(backgroundSource, "reserve"),
    path.join(packTarget, "reserve"),
    copiedFiles,
    backgroundNoonOptionalPackOutputDir,
  );

  const copiedBytes = copiedFiles.reduce((sum, entry) => sum + entry.bytes, 0);
  const pngRows = copiedFiles.filter((entry) => entry.path.toLowerCase().endsWith(".png"));
  const report = {
    status: pngRows.length > 0 ? "pass" : "fail",
    profile: "round36-background-noon-optional-pack",
    outputDir: toPosix(path.relative(rootDir, backgroundNoonOptionalPackOutputDir)),
    copiedFileCount: copiedFiles.length,
    copiedPngCount: pngRows.length,
    copiedBytes,
    copiedMb: toMb(copiedBytes),
    releasePolicy:
      "Optional background noon pack contains legacy PNG backgrounds formerly used by the noon slot. The default dist aliases noon to the lightweight dawn WebP for the same background id.",
  };
  await writeFile(
    path.join(backgroundNoonOptionalPackOutputDir, "background-noon-optional-pack-manifest.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  if (report.status !== "pass") {
    throw new Error("Background noon optional pack did not copy any legacy PNG backgrounds.");
  }
  copyNotes.push(`Legacy noon PNG backgrounds emitted as optional pack: ${report.outputDir} (${report.copiedMb} MB).`);
  return report;
}

async function copyRuntimeCharacterAssets() {
  const enemiesSource = path.join(publicDir, "assets", "characters", "enemies");
  const enemiesTarget = path.join(distDir, "assets", "characters", "enemies");
  const enemySourceSizeMb = toMb(await directorySize(enemiesSource));
  const enemyAnimatedOptionalPack = await copyEnemyAnimatedOptionalPack(enemiesSource);
  const optionalEnemyPackReports = [];
  for (const directoryName of optionalEnemyNestedPackDirectories) {
    const packSource = path.join(enemiesSource, directoryName);
    const sizeMb = toMb(await directorySize(packSource));
    optionalEnemyPackReports.push({
      directory: directoryName,
      sourceSizeMb: sizeMb,
      releasePolicy: "Optional master sheet pack; excluded from the default public-demo dist.",
    });
  }
  await copyDirectory(enemiesSource, enemiesTarget, "assets/characters/enemies", {
    skipDirectory: (entry) =>
      entry.name === "source" || entry.name.startsWith("_") || optionalEnemyNestedPackDirectories.has(entry.name),
    skipFile: (entry) => entry.name === enemyAnimatedManifestFileName || isEnemyAnimatedRuntimeSheetFile(entry.name),
  });
  await writeReleaseEnemyAnimatedManifest();
  const enemyDistSizeMb = toMb(await directorySize(enemiesTarget));
  if (enemySourceSizeMb > enemyDistSizeMb) {
    copyNotes.push(
      `Excluded ${Number((enemySourceSizeMb - enemyDistSizeMb).toFixed(2))} MB of enemy source/staging art from dist.`,
    );
  }
  const optionalEnemyPackSizeMb = toMb(
    optionalEnemyPackReports.reduce((sum, pack) => sum + pack.sourceSizeMb, 0) * 1024 * 1024,
  );
  copyNotes.push(
    `Enemy master sheet packs excluded from default dist: ${[...optionalEnemyNestedPackDirectories].join(", ")} (${optionalEnemyPackSizeMb} MB).`,
  );
  copyNotes.push(
    `Enemy animated run/attack sheets emitted as optional pack: ${enemyAnimatedOptionalPack.outputDir} (${enemyAnimatedOptionalPack.copiedMb} MB).`,
  );

  const playerReport = await copyRuntimePlayerAssets();
  return {
    enemyArt: {
      sourceSizeMb: enemySourceSizeMb,
      distSizeMb: enemyDistSizeMb,
      excludedSizeMb: Number((enemySourceSizeMb - enemyDistSizeMb).toFixed(2)),
      optionalPackDirectories: optionalEnemyPackReports,
      optionalPackSizeMb: optionalEnemyPackSizeMb,
      enemyAnimatedOptionalPack,
      releasePolicy:
        "Default public-demo release ships flat idle/static enemy art plus a fallback-only enemy_animated_manifest.json; flat run/attack sheets are emitted to a separate optional pack and nested master sheet packs remain in public/ as optional source packs.",
    },
    playerArt: playerReport,
  };
}

async function copyRuntimePlayerAssets() {
  const playerRoot = path.join(publicDir, "assets", "characters", "player");
  const playerDistRoot = path.join(distDir, "assets", "characters", "player");
  const sourceSizeMb = toMb(await directorySize(playerRoot));
  const defaultDistPlayerUrls = new Set([...playerManifestUrls, ...playerPreviewUrls]);
  const optionalBasePlayerUrls = new Set();
  let manifestEntryCount = 0;

  for (const manifestUrl of playerManifestUrls) {
    const manifest = await readPublicJson(manifestUrl);
    const entries = Array.isArray(manifest?.entries) ? manifest.entries : [];
    for (const entry of entries) {
      if (typeof entry.url === "string") {
        optionalBasePlayerUrls.add(entry.url);
        manifestEntryCount++;
      }
    }
  }

  for (const url of defaultDistPlayerUrls) {
    await copyPublicAssetUrl(url);
  }

  const weaponVariantManifest = await readPublicJson(playerWeaponVariantManifestUrl);
  const weaponVariantEntries = Array.isArray(weaponVariantManifest?.entries) ? weaponVariantManifest.entries : [];
  const releaseWeaponVariantEntries = weaponVariantEntries.filter(isReleaseWeaponVariantEntry);
  await writeReleaseWeaponVariantManifest(weaponVariantManifest, releaseWeaponVariantEntries);
  await writeReleasePlayerArtRuntimeManifest();
  const playerArtOptionalPack = await copyPlayerArtOptionalPack(optionalBasePlayerUrls, releaseWeaponVariantEntries);

  const distSizeMb = toMb(await directorySize(playerDistRoot));
  copyNotes.push(
    `Player art default dist keeps ${playerManifestUrls.length} character manifest(s), ${playerPreviewUrls.length} preview sheet(s), and a fallback-only runtime manifest; ${playerArtOptionalPack.spritesheetCount} gameplay spritesheet(s) were emitted as an optional pack.`,
  );

  return {
    sourceSizeMb,
    distSizeMb,
    excludedSizeMb: Number((sourceSizeMb - distSizeMb).toFixed(2)),
    manifestCount: playerManifestUrls.length,
    manifestEntryCount,
    previewCount: playerPreviewUrls.length,
    sourceWeaponVariantManifestEntries: weaponVariantEntries.length,
    weaponVariantManifestEntries: releaseWeaponVariantEntries.length,
    excludedWeaponVariantManifestEntries: weaponVariantEntries.length - releaseWeaponVariantEntries.length,
    weaponVariantPairs: publicDemoWeaponVariantPairs,
    playerArtOptionalPack,
    weaponVariantPolicy:
      "Default public-demo release ships role previews and manifests only; selected-role base art and starting weapon integrated idle/run/light/heavy sheets are restored by the optional player art pack or fall back to procedural player frames.",
  };
}

async function writeReleaseWeaponVariantManifest(sourceManifest, entries) {
  const normalized = normalizeAssetUrl(playerWeaponVariantManifestUrl);
  if (!normalized) throw new Error(`Unsupported weapon variant manifest URL: ${playerWeaponVariantManifestUrl}`);
  const target = path.join(distDir, normalized.replace(/^\//, ""));
  const manifest = {
    frameSize: sourceManifest?.frameSize ?? 128,
    frameCounts: sourceManifest?.frameCounts,
    artPass: sourceManifest?.artPass,
    generatedAt: new Date().toISOString(),
    releaseSubset: {
      profile: "round30-public-demo-starting-weapon-variants",
      sourceEntries: Array.isArray(sourceManifest?.entries) ? sourceManifest.entries.length : 0,
      copiedEntries: entries.length,
      weaponVariantPairs: publicDemoWeaponVariantPairs,
      policy:
        "Non-starting role+weapon integrated variants are intentionally omitted from the default dist and can be shipped as optional packs.",
    },
    entries,
  };
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, text);
  const label = normalized.slice(1);
  copiedLabels.add(label);
  copied.push({
    path: label,
    bytes: Buffer.byteLength(text),
  });
}

async function writeReleasePlayerArtRuntimeManifest() {
  const target = path.join(distDir, "assets", "characters", "player", playerArtRuntimeManifestFileName);
  const manifest = createPlayerArtRuntimeManifest({
    profile: "round30-default-dist-player-art-fallback-only",
    available: false,
    releasePolicy:
      "Default dist excludes selected-role player gameplay spritesheets and falls back to procedural player frames. Deploy the Round 36 optional player-art pack plus its available manifest overlay to restore painted player animation loading.",
  });
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, text);
  const label = "assets/characters/player/player_art_runtime_manifest.json";
  copiedLabels.add(label);
  copied.push({
    path: label,
    bytes: Buffer.byteLength(text),
  });
}

async function copyPlayerArtOptionalPack(basePlayerUrls, releaseWeaponVariantEntries) {
  const packAssetRoot = path.join(playerArtOptionalPackOutputDir, "assets", "characters", "player");
  await mkdir(packAssetRoot, { recursive: true });
  const packCopied = [];
  const copiedPackLabels = new Set();

  for (const url of [...basePlayerUrls].sort()) {
    await copyPublicAssetUrlToOptionalPack(url, packCopied, playerArtOptionalPackOutputDir, copiedPackLabels, "base");
  }
  for (const entry of releaseWeaponVariantEntries) {
    if (typeof entry.url === "string") {
      await copyPublicAssetUrlToOptionalPack(
        entry.url,
        packCopied,
        playerArtOptionalPackOutputDir,
        copiedPackLabels,
        "weaponVariant",
      );
    }
  }

  const runtimeManifest = createPlayerArtRuntimeManifest({
    profile: "round36-optional-player-art-pack",
    available: true,
    releasePolicy:
      "Deploy this companion manifest over /assets/characters/player/player_art_runtime_manifest.json when the optional player-art pack is available.",
  });
  const runtimeManifestText = `${JSON.stringify(runtimeManifest, null, 2)}\n`;
  const runtimeManifestPath = path.join(packAssetRoot, playerArtRuntimeManifestFileName);
  await writeFile(runtimeManifestPath, runtimeManifestText);
  packCopied.push({
    path: toPosix(path.relative(playerArtOptionalPackOutputDir, runtimeManifestPath)),
    bytes: Buffer.byteLength(runtimeManifestText),
    category: "manifest",
  });

  const baseRows = packCopied.filter((entry) => entry.category === "base");
  const weaponRows = packCopied.filter((entry) => entry.category === "weaponVariant");
  const copiedBytes = packCopied.reduce((sum, entry) => sum + entry.bytes, 0);
  const report = {
    status: baseRows.length === 288 && weaponRows.length === 192 ? "pass" : "fail",
    profile: "round36-player-art-optional-pack",
    outputDir: toPosix(path.relative(rootDir, playerArtOptionalPackOutputDir)),
    assetBaseUrl: playerArtOptionalPackAssetBaseUrl,
    weaponVariantBaseUrl: playerArtOptionalPackWeaponVariantAssetBaseUrl,
    manifestOverlayPath: toPosix(path.relative(rootDir, runtimeManifestPath)),
    copiedCount: packCopied.length,
    spritesheetCount: baseRows.length + weaponRows.length,
    baseSpritesheetCount: baseRows.length,
    weaponVariantSpritesheetCount: weaponRows.length,
    copiedBytes,
    copiedMb: toMb(copiedBytes),
    categoryBreakdown: summarizePackActions(packCopied.map((entry) => ({ ...entry, action: entry.category }))),
    releasePolicy:
      "Optional player art pack contains selected-role base spritesheets for all public roles plus the six public starting weapon integrated sheet sets. Default dist excludes these gameplay sheets and uses procedural fallback frames until the pack is available.",
  };
  await writeFile(
    path.join(playerArtOptionalPackOutputDir, "player-art-pack-manifest.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  if (report.status !== "pass") {
    throw new Error(
      `Player art optional pack expected 288 base and 192 weapon spritesheets, copied ${baseRows.length} base and ${weaponRows.length} weapon.`,
    );
  }
  copyNotes.push(`Player gameplay spritesheets emitted as optional pack: ${report.outputDir} (${report.copiedMb} MB).`);
  return report;
}

async function copyPublicAssetUrlToOptionalPack(url, copiedFiles, packRoot, copiedPackLabels, category) {
  const normalized = normalizeAssetUrl(url);
  if (!normalized) {
    throw new Error(`Unsupported optional pack asset URL: ${url}`);
  }
  const relativePath = normalized.replace(/^\//, "");
  if (copiedPackLabels.has(relativePath)) return;
  const source = toPublicPath(normalized);
  const target = path.join(packRoot, relativePath);
  const info = await stat(source);
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(source, target);
  copiedPackLabels.add(relativePath);
  copiedFiles.push({
    path: toPosix(path.relative(packRoot, target)),
    bytes: info.size,
    category,
  });
}

function isReleaseWeaponVariantEntry(entry) {
  if (!entry || typeof entry !== "object") return false;
  if (
    typeof entry.character !== "string" ||
    typeof entry.weapon !== "string" ||
    typeof entry.action !== "string" ||
    typeof entry.direction !== "string" ||
    typeof entry.url !== "string"
  ) {
    return false;
  }
  if (!publicDemoWeaponVariantPairIds.has(`${entry.character}:${entry.weapon}`)) return false;
  return isIntegratedWeaponVariantEntry(entry);
}

function isIntegratedWeaponVariantEntry(entry) {
  const artPass = typeof entry.artPass === "string" ? entry.artPass.toLowerCase() : "";
  const url = typeof entry.url === "string" ? entry.url.toLowerCase() : "";
  if (artPass.includes("baked") || url.includes("_baked_")) return false;
  return artPass.includes("integrated") || url.includes("_integrated_");
}

async function copyPublicAssetUrl(url) {
  const normalized = normalizeAssetUrl(url);
  if (!normalized) {
    throw new Error(`Unsupported release asset URL: ${url}`);
  }
  await copyIfExists(toPublicPath(normalized), path.join(distDir, normalized.replace(/^\//, "")), normalized.slice(1));
}

async function readPublicJson(url) {
  const normalized = normalizeAssetUrl(url);
  if (!normalized) throw new Error(`Unsupported JSON asset URL: ${url}`);
  const raw = await readFile(toPublicPath(normalized), "utf8");
  return JSON.parse(raw);
}

async function copyDirectory(source, target, labelRoot, options = {}) {
  await mkdir(target, { recursive: true });
  const entries = await readdir(source, { withFileTypes: true });
  for (const entry of entries) {
    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);
    const label = `${labelRoot}/${entry.name}`;
    if (entry.isDirectory()) {
      if (options.skipDirectory?.(entry, sourcePath, label)) {
        copyNotes.push(`Excluded optional release directory: ${label}`);
        continue;
      }
      await copyDirectory(sourcePath, targetPath, label, options);
    } else if (entry.isFile()) {
      if (options.skipFile?.(entry, sourcePath, label)) {
        continue;
      }
      await copyIfExists(sourcePath, targetPath, label);
    }
  }
}

async function copyDirectoryToOptionalPack(source, target, copiedFiles, packRoot) {
  await mkdir(target, { recursive: true });
  const entries = await readdir(source, { withFileTypes: true });
  for (const entry of entries) {
    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);
    if (entry.isDirectory()) {
      await copyDirectoryToOptionalPack(sourcePath, targetPath, copiedFiles, packRoot);
    } else if (entry.isFile()) {
      await copyFileToOptionalPack(sourcePath, targetPath, copiedFiles, packRoot);
    }
  }
}

async function copyFileToOptionalPack(source, target, copiedFiles, packRoot) {
  const info = await stat(source);
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(source, target);
  copiedFiles.push({
    path: toPosix(path.relative(packRoot, target)),
    bytes: info.size,
  });
}

async function copyEnemyAnimatedOptionalPack(enemiesSource) {
  const packAssetRoot = path.join(enemyAnimatedOptionalPackOutputDir, "assets", "characters", "enemies");
  await mkdir(packAssetRoot, { recursive: true });
  const packCopied = [];
  const entries = await readdir(enemiesSource, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !isEnemyAnimatedRuntimeSheetFile(entry.name)) continue;
    const sourcePath = path.join(enemiesSource, entry.name);
    const targetPath = path.join(packAssetRoot, entry.name);
    const info = await stat(sourcePath);
    await copyFile(sourcePath, targetPath);
    packCopied.push({
      path: toPosix(path.relative(enemyAnimatedOptionalPackOutputDir, targetPath)),
      bytes: info.size,
      action: getEnemyAnimatedRuntimeSheetAction(entry.name),
    });
  }

  const runtimeManifest = createEnemyAnimatedManifest({
    profile: "round36-optional-enemy-animated-art-pack",
    available: true,
    releasePolicy:
      "Deploy this companion manifest over /assets/characters/enemies/enemy_animated_manifest.json when the optional enemy animated-art pack is available.",
  });
  const runtimeManifestText = `${JSON.stringify(runtimeManifest, null, 2)}\n`;
  const runtimeManifestPath = path.join(packAssetRoot, enemyAnimatedManifestFileName);
  await writeFile(runtimeManifestPath, runtimeManifestText);
  packCopied.push({
    path: toPosix(path.relative(enemyAnimatedOptionalPackOutputDir, runtimeManifestPath)),
    bytes: Buffer.byteLength(runtimeManifestText),
    action: "manifest",
  });

  const imageRows = packCopied.filter((entry) => entry.action === "run" || entry.action === "attack");
  const report = {
    status: imageRows.length === 480 ? "pass" : "fail",
    profile: "round36-enemy-animated-optional-pack",
    outputDir: toPosix(path.relative(rootDir, enemyAnimatedOptionalPackOutputDir)),
    assetBaseUrl: enemyAnimatedOptionalPackAssetBaseUrl,
    manifestOverlayPath: toPosix(path.relative(rootDir, runtimeManifestPath)),
    copiedCount: packCopied.length,
    spritesheetCount: imageRows.length,
    copiedBytes: packCopied.reduce((sum, entry) => sum + entry.bytes, 0),
    copiedMb: toMb(packCopied.reduce((sum, entry) => sum + entry.bytes, 0)),
    actionBreakdown: summarizePackActions(packCopied),
    releasePolicy:
      "Optional enemy animated-art pack contains flat runtime run/attack sheets. Default dist excludes these files and falls back to idle art unless this pack and its available manifest overlay are deployed.",
  };
  await writeFile(
    path.join(enemyAnimatedOptionalPackOutputDir, "enemy-animated-art-pack-manifest.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  if (report.status !== "pass") {
    throw new Error(`Enemy animated optional pack expected 480 spritesheets, copied ${imageRows.length}.`);
  }
  return report;
}

async function writeReleaseEnemyAnimatedManifest() {
  const target = path.join(distDir, "assets", "characters", "enemies", enemyAnimatedManifestFileName);
  const manifest = createEnemyAnimatedManifest({
    profile: "round30-default-dist-enemy-animated-fallback-only",
    available: false,
    releasePolicy:
      "Default dist excludes flat enemy run/attack sheets and falls back to idle enemy art. Deploy the Round 36 optional enemy animated-art pack plus its available manifest overlay to restore run/attack animation loading.",
  });
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, text);
  const label = "assets/characters/enemies/enemy_animated_manifest.json";
  copiedLabels.add(label);
  copied.push({
    path: label,
    bytes: Buffer.byteLength(text),
  });
}

function createEnemyAnimatedManifest({ profile, available, releasePolicy }) {
  return {
    version: 2,
    profile,
    animatedBaseUrl: enemyAnimatedOptionalPackAssetBaseUrl,
    available,
    fallbackToIdle: true,
    actions: ["run", "attack"],
    releasePolicy,
  };
}

function createPlayerArtRuntimeManifest({ profile, available, releasePolicy }) {
  return {
    version: 1,
    profile,
    baseUrl: playerArtOptionalPackAssetBaseUrl,
    weaponVariantBaseUrl: playerArtOptionalPackWeaponVariantAssetBaseUrl,
    available,
    fallbackToProcedural: true,
    releasePolicy,
  };
}

async function copyIfExists(source, target, label) {
  const normalizedLabel = toPosix(label);
  if (copiedLabels.has(normalizedLabel)) return;
  const info = await stat(source).catch(() => null);
  if (!info?.isFile()) {
    throw new Error(`Missing release asset source: ${source}`);
  }
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(source, target);
  copiedLabels.add(normalizedLabel);
  copied.push({ path: normalizedLabel, bytes: info.size });
}

async function writeReleaseMapArtManifest() {
  const target = path.join(distDir, "assets", "maps", "night-reign-art", "manifest.json");
  await rm(path.dirname(target), { recursive: true, force: true });
  await mkdir(path.dirname(target), { recursive: true });
  const manifest = {
    version: 2,
    assetRevision: "release-lightweight-round10",
    enabled: false,
    surfaceMode: "single-master-sliced",
    defaultSurfaceTheme: "grass",
    surfaceThemes: [],
    baseChunks: [],
    chunks: [],
    poiPlates: [],
    props: [],
    releaseNote:
      "Streamed map-art sources are intentionally disabled in the beta release build to avoid copying multi-GB IMAGE2/world-master work files. The game falls back to tile/procedural map rendering.",
  };
  await writeFile(target, `${JSON.stringify(manifest, null, 2)}\n`);
  copied.push({
    path: "assets/maps/night-reign-art/manifest.json",
    bytes: Buffer.byteLength(JSON.stringify(manifest)),
  });
}

async function directorySize(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  let total = 0;
  for (const entry of entries) {
    const filePath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += await directorySize(filePath);
    } else if (entry.isFile()) {
      total += (await stat(filePath)).size;
    }
  }
  return total;
}

async function createAssetFootprint(assetsDir) {
  const largestDirectories = await collectLargestDirectories(assetsDir);
  const largestFiles = await collectLargestFiles(assetsDir);
  return {
    assetsSizeMb: toMb(await directorySize(assetsDir)),
    largestDirectories: largestDirectories.slice(0, 15),
    largestFiles: largestFiles.slice(0, 25),
  };
}

async function collectLargestDirectories(root) {
  const rows = [];
  await visitDirectory(root);
  return rows.sort((a, b) => b.sizeMb - a.sizeMb);

  async function visitDirectory(dir) {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    let fileCount = 0;
    let bytes = 0;
    for (const entry of entries) {
      const childPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const child = await visitDirectory(childPath);
        fileCount += child.fileCount;
        bytes += child.bytes;
      } else if (entry.isFile()) {
        fileCount++;
        bytes += (await stat(childPath)).size;
      }
    }
    if (dir !== root) {
      rows.push({
        path: toPosix(path.relative(distDir, dir)),
        fileCount,
        sizeMb: toMb(bytes),
      });
    }
    return { fileCount, bytes };
  }
}

async function collectLargestFiles(root) {
  const files = [];
  await visitDirectory(root);
  return files.sort((a, b) => b.sizeMb - a.sizeMb);

  async function visitDirectory(dir) {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const filePath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await visitDirectory(filePath);
      } else if (entry.isFile()) {
        const info = await stat(filePath);
        files.push({
          path: toPosix(path.relative(distDir, filePath)),
          sizeMb: toMb(info.size),
        });
      }
    }
  }
}

async function removeGeneratedDirectory(dir) {
  const retryableCodes = new Set(["EBUSY", "ENOTEMPTY", "EPERM"]);
  const attempts = 5;
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      if (!(await pathExists(dir))) return;
      throw Object.assign(new Error(`Generated directory still exists after rm: ${dir}`), { code: "ENOTEMPTY" });
    } catch (error) {
      lastError = error;
      const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
      if (!retryableCodes.has(code) || attempt === attempts) break;
      await delay(150 * attempt);
    }
  }

  const staleDir = `${dir}.stale-${Date.now()}`;
  try {
    await rename(dir, staleDir);
    await rm(staleDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }).catch(() => undefined);
    return;
  } catch {
    throw lastError ?? new Error(`Unable to remove generated directory: ${dir}`);
  }
}

async function pathExists(value) {
  try {
    await stat(value);
    return true;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") return false;
    return true;
  }
}

function normalizeAssetUrl(url) {
  const [withoutQuery] = String(url).trim().split("?");
  if (!withoutQuery.startsWith("/assets/") && withoutQuery !== "/favicon.svg") return null;
  if (!/\.(json|tmj|png|webp|svg|mp3|ogg|wav)$/i.test(withoutQuery)) return null;
  return withoutQuery.replace(/\\/g, "/");
}

function toPublicPath(url) {
  return path.join(publicDir, url.replace(/^\//, ""));
}

function isEnemyAnimatedRuntimeSheetFile(fileName) {
  const lower = fileName.toLowerCase();
  if (!lower.startsWith("enemy_") || !lower.endsWith(".png")) return false;
  return enemyRuntimeActionDirections.some(
    (direction) => lower.endsWith(`_run_${direction}.png`) || lower.endsWith(`_attack_${direction}.png`),
  );
}

function getEnemyAnimatedRuntimeSheetAction(fileName) {
  const lower = fileName.toLowerCase();
  if (enemyRuntimeActionDirections.some((direction) => lower.endsWith(`_run_${direction}.png`))) return "run";
  if (enemyRuntimeActionDirections.some((direction) => lower.endsWith(`_attack_${direction}.png`))) return "attack";
  return "manifest";
}

function summarizePackActions(entries) {
  const byAction = new Map();
  for (const entry of entries) {
    const id = entry.action ?? "unknown";
    const bucket = byAction.get(id) ?? [];
    bucket.push(entry);
    byAction.set(id, bucket);
  }
  return [...byAction.entries()]
    .map(([id, bucket]) => ({
      id,
      fileCount: bucket.length,
      sizeMb: toMb(bucket.reduce((sum, item) => sum + item.bytes, 0)),
    }))
    .sort((a, b) => b.sizeMb - a.sizeMb);
}

function toPosix(value) {
  return value.split(path.sep).join("/");
}

function toMb(bytes) {
  return Number((bytes / 1024 / 1024).toFixed(2));
}
