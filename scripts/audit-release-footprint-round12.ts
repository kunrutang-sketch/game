import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

interface DirectoryStats {
  exists: boolean;
  fileCount: number;
  bytes: number;
  sizeMb: number;
}

interface FootprintRow {
  path: string;
  fileCount?: number;
  sizeMb: number;
}

interface FileFootprint {
  path: string;
  size: number;
}

interface VfxArtFileClassification {
  path: string;
  fileName: string;
  category:
    | "skillSpritesheet"
    | "enemyAttackSpritesheet"
    | "coreSlashSpritesheet"
    | "ultimateImage"
    | "combatCueSpritesheet"
    | "combatCueImage"
    | "manifest"
    | "unclassified";
  family: "skill" | "enemyAttack" | "core" | "ultimate" | "combatCue" | "manifest" | "unknown";
  action: string | null;
  loadingModel: "deferredVfxSpritesheet" | "deferredTaskSpritesheet" | "startupTaskImage" | "manifest" | "unknown";
  sizeMb: number;
}

interface VfxOptionalPackAudit {
  exists: boolean;
  path: string;
  fileCount: number;
  imageFileCount: number;
  bytes: number;
  sizeMb: number;
  categories: EnemyArtGroupBreakdown[];
  manifestPresent: boolean;
  manifestAvailable: boolean | null;
  manifestBaseUrl: string | null;
  failures: string[];
}

interface VfxOptionalPackReadinessAudit {
  status: "planning-only" | "optional-pack-split";
  candidateFileCount: number;
  candidateSizeMb: number;
  estimatedDistIfMovedMb: number;
  defaultDistVfxFiles: {
    fileCount: number;
    sizeMb: number;
  };
  deferredVfxSpritesheetCandidates: {
    fileCount: number;
    sizeMb: number;
  };
  deferredTaskSpritesheetCandidates: {
    fileCount: number;
    sizeMb: number;
  };
  startupTaskImageCandidates: {
    fileCount: number;
    sizeMb: number;
  };
  keepInDefaultDist: {
    fileCount: number;
    sizeMb: number;
    releasePolicy: string;
  };
  currentLoadingModel: readonly string[];
  blockersBeforeExclusion: readonly string[];
  requiredBeforeExclusion: readonly string[];
}

interface VfxArtFootprintAudit {
  exists: boolean;
  fileCount: number;
  sizeMb: number;
  categories: EnemyArtGroupBreakdown[];
  families: EnemyArtGroupBreakdown[];
  loadingModels: EnemyArtGroupBreakdown[];
  actions: EnemyArtGroupBreakdown[];
  largestFiles: VfxArtFileClassification[];
  unclassifiedFiles: VfxArtFileClassification[];
  optionalPackReadiness: VfxOptionalPackReadinessAudit;
  vfxOptionalPack: VfxOptionalPackAudit;
}

interface WeaponVariantAudit {
  manifestEntries: number;
  copiedFiles: number;
  unreferencedFiles: string[];
  optionalDirectoriesPresent: string[];
}

interface PlayerArtFileClassification {
  path: string;
  fileName: string;
  topLevelRoot: string;
  category:
    | "manifest"
    | "preview"
    | "baseSpritesheet"
    | "weaponVariantManifest"
    | "weaponVariantSpritesheet"
    | "sourceOrStaging"
    | "unclassified";
  variant: string;
  character: string | null;
  weapon: string | null;
  action: string | null;
  direction: string | null;
  sizeMb: number;
}

interface PlayerArtVariantBreakdown {
  variant: string;
  fileCount: number;
  sizeMb: number;
  actions: EnemyArtGroupBreakdown[];
  directions: EnemyArtGroupBreakdown[];
}

interface PlayerWeaponVariantPairBreakdown {
  pair: string;
  character: string;
  weapon: string;
  fileCount: number;
  sizeMb: number;
  actions: EnemyArtGroupBreakdown[];
}

interface PlayerArtOptionalPackAudit {
  exists: boolean;
  path: string;
  fileCount: number;
  spritesheetFileCount: number;
  baseSpritesheetCount: number;
  weaponVariantSpritesheetCount: number;
  bytes: number;
  sizeMb: number;
  manifestPresent: boolean;
  manifestAvailable: boolean | null;
  manifestBaseUrl: string | null;
  manifestWeaponVariantBaseUrl: string | null;
  failures: string[];
}

interface PlayerArtRoleSelectionFeasibilityAudit {
  status: "planning-only" | "optional-pack-split";
  candidateFileCount: number;
  candidateSizeMb: number;
  hypotheticalFullSplitDistMb: number;
  defaultDistSpritesheetLeaks: {
    fileCount: number;
    sizeMb: number;
  };
  optionalPack: {
    path: string;
    fileCount: number;
    sizeMb: number;
    manifestAvailable: boolean | null;
  };
  keepInDefaultDist: {
    fileCount: number;
    sizeMb: number;
    releasePolicy: string;
  };
  currentLoadingModel: readonly string[];
  blockersBeforeExclusion: readonly string[];
  requiredBeforeExclusion: readonly string[];
  candidateCategories: EnemyArtGroupBreakdown[];
  largestCandidateVariants: PlayerArtVariantBreakdown[];
  largestWeaponVariantPairs: PlayerWeaponVariantPairBreakdown[];
}

interface PlayerArtFootprintAudit {
  exists: boolean;
  fileCount: number;
  sizeMb: number;
  rootFiles: {
    fileCount: number;
    sizeMb: number;
  };
  weaponVariantFiles: {
    fileCount: number;
    sizeMb: number;
  };
  manifestsAndPreviews: {
    fileCount: number;
    sizeMb: number;
  };
  categories: EnemyArtGroupBreakdown[];
  actions: EnemyArtGroupBreakdown[];
  variants: PlayerArtVariantBreakdown[];
  weaponVariantPairs: PlayerWeaponVariantPairBreakdown[];
  largestFiles: PlayerArtFileClassification[];
  unclassifiedFiles: PlayerArtFileClassification[];
  playerArtOptionalPack: PlayerArtOptionalPackAudit;
  roleSelectionLazyLoadFeasibility: PlayerArtRoleSelectionFeasibilityAudit;
}

interface BackgroundAudit {
  rootPngFiles: string[];
  rootPngSizeMb: number;
  reserveFiles: string[];
  reserveSizeMb: number;
  reserveManifestPresent: boolean;
  timeFiles: number;
  timeSizeMb: number;
  timeDirectories: string[];
  missingTimeDirectories: string[];
  unexpectedTimeDirectories: string[];
  backgroundTimeOptionalPack: {
    exists: boolean;
    path: string;
    copiedDirectoryCount: number;
    copiedFileCount: number;
    copiedMb: number;
    failures: string[];
  };
  backgroundNoonOptionalPack: {
    exists: boolean;
    path: string;
    copiedFileCount: number;
    copiedPngCount: number;
    copiedMb: number;
    failures: string[];
  };
}

interface EnemyArtFileClassification {
  path: string;
  fileName: string;
  topLevelRoot: string;
  kind: string;
  action:
    | "idle"
    | "run"
    | "attack"
    | "directionSheet"
    | "runSheet"
    | "attackSheet"
    | "packedSheet"
    | "manifest"
    | "legacyStatic"
    | "unclassified";
  direction: string | null;
  sizeMb: number;
}

interface EnemyArtGroupBreakdown {
  id: string;
  fileCount: number;
  sizeMb: number;
}

interface EnemyArtKindBreakdown {
  kind: string;
  fileCount: number;
  sizeMb: number;
  actions: EnemyArtGroupBreakdown[];
  directions: EnemyArtGroupBreakdown[];
}

interface EnemyRuntimeLazyLoadKindBreakdown {
  kind: string;
  fileCount: number;
  sizeMb: number;
  actions: EnemyArtGroupBreakdown[];
}

interface EnemyRuntimeLazyLoadFeasibilityAudit {
  status: "optional-pack-split";
  candidateActions: readonly string[];
  candidateFileCount: number;
  candidateSizeMb: number;
  distRuntimeAnimatedFiles: {
    fileCount: number;
    sizeMb: number;
  };
  optionalPack: {
    path: string;
    fileCount: number;
    sizeMb: number;
    manifestAvailable: boolean | null;
  };
  estimatedDistIfMovedMb: number;
  idleBaseline: {
    fileCount: number;
    sizeMb: number;
    releasePolicy: string;
  };
  currentLoadingModel: readonly string[];
  blockersBeforeExclusion: readonly string[];
  requiredBeforeExclusion: readonly string[];
  actionBreakdown: EnemyArtGroupBreakdown[];
  largestCandidateKinds: EnemyRuntimeLazyLoadKindBreakdown[];
}

interface EnemyAnimatedOptionalPackAudit {
  exists: boolean;
  path: string;
  fileCount: number;
  spritesheetFileCount: number;
  bytes: number;
  sizeMb: number;
  actions: EnemyArtGroupBreakdown[];
  manifestPresent: boolean;
  manifestAvailable: boolean | null;
  manifestBaseUrl: string | null;
  failures: string[];
}

interface EnemyArtFootprintAudit {
  exists: boolean;
  fileCount: number;
  sizeMb: number;
  flatRuntime: {
    fileCount: number;
    sizeMb: number;
  };
  nestedPacks: EnemyArtGroupBreakdown[];
  actions: EnemyArtGroupBreakdown[];
  largestKinds: EnemyArtKindBreakdown[];
  largestFiles: EnemyArtFileClassification[];
  optionalPackCandidates: EnemyArtGroupBreakdown[];
  unclassifiedFiles: EnemyArtFileClassification[];
  runtimeLazyLoadFeasibility: EnemyRuntimeLazyLoadFeasibilityAudit;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const publicAssetsDir = path.join(rootDir, "public", "assets");
const distDir = path.join(rootDir, "dist");
const distAssetsDir = path.join(distDir, "assets");
const outputDir = path.join(rootDir, "output", "release-footprint-round30");
const releaseBuildReportPath = path.join(rootDir, "output", "release-build-round30", "release-build-assets.json");
const enemyAnimatedOptionalPackDir = path.join(rootDir, "output", "enemy-animated-art-pack-round36");
const playerArtOptionalPackDir = path.join(rootDir, "output", "player-art-pack-round36");
const vfxOptionalPackDir = path.join(rootDir, "output", "vfx-art-pack-round36");
const backgroundTimeOptionalPackDir = path.join(rootDir, "output", "background-time-optional-pack-round36");
const backgroundNoonOptionalPackDir = path.join(rootDir, "output", "background-noon-optional-pack-round36");
const enemyAnimatedOptionalPackAssetDir = path.join(enemyAnimatedOptionalPackDir, "assets", "characters", "enemies");
const playerArtOptionalPackAssetDir = path.join(playerArtOptionalPackDir, "assets", "characters", "player");
const vfxOptionalPackAssetDir = path.join(vfxOptionalPackDir, "assets", "vfx");

const round11BaselineDistMb = 815.58;
const publicDemoDistTargetMb = 400;
const minimumRound15ReductionMb = 400;
const maximumRootBackgroundPngFiles = 0;
const maximumReserveBackgroundFiles = 0;
const minimumBackgroundNoonOptionalPackPngCount = 27;
const expectedBackgroundTimeDirectories = [
  "ancientTombCavern",
  "cloudMonastery",
  "desertBorderPass",
  "karstRiverbank",
  "poisonMiasmaSwamp",
  "rainyCanalTown",
  "snowMoonLake",
];
const expectedExcludedEnemyNestedPacks = new Set(["attack-sheets", "run-sheets", "sheets"]);
const EnemyArtDirections = ["down_left", "down_right", "up_left", "up_right", "down", "right", "left", "up"] as const;
const PlayerVariantPrefixes = ["female", "monk", "nun", "tangmen", "wudu"] as const;
const PlayerWeaponIds = ["sword", "saber", "spear", "crossbow", "bell", "whisk"] as const;
const PlayerActionPatterns = [
  { id: "lightAttack", snake: "light_attack" },
  { id: "heavyAttack", snake: "heavy_attack" },
  { id: "idle", snake: "idle" },
  { id: "run", snake: "run" },
  { id: "hurt", snake: "hurt" },
  { id: "death", snake: "death" },
] as const;
const PlayerDirectionPatterns = [
  { id: "downRight", snake: "down_right" },
  { id: "upRight", snake: "up_right" },
  { id: "upLeft", snake: "up_left" },
  { id: "downLeft", snake: "down_left" },
  { id: "down", snake: "down" },
  { id: "right", snake: "right" },
  { id: "left", snake: "left" },
  { id: "up", snake: "up" },
] as const;
const PlayerPreviewFileNames = new Set([
  "player_run_down_artpass_v2.png",
  "player_female_run_down_artpass_v2.png",
  "player_monk_run_down_artpass_v1.png",
  "player_nun_run_down_artpass_v1.png",
  "player_tangmen_run_down_artpass_v1.png",
  "player_wudu_run_down_artpass_v1.png",
]);
const VfxCombatCueSpritesheetFileNames = new Set([
  "enemy_range_ring.png",
  "attack_arc_slash.png",
  "skill_range_preview.png",
]);
const VfxCombatCueImageFileNames = new Set(["blood_guard_ring.png", "empty_temple_bell.png"]);

const publicAssets = await directoryStats(publicAssetsDir);
const dist = await directoryStats(distDir);
const distAssets = await directoryStats(distAssetsDir);
const largestDirectories = (await collectLargestDirectories(distAssetsDir)).slice(0, 20);
const largestFiles = (await collectLargestFiles(distAssetsDir)).slice(0, 30);
const weaponVariants = await auditWeaponVariantDist();
const playerArt = await auditPlayerArtFootprint();
const backgrounds = await auditBackgroundDist();
const vfxArt = await auditVfxArtFootprint();
const enemyAnimatedOptionalPack = await auditEnemyAnimatedOptionalPack();
const enemyArt = await auditEnemyArtFootprint(enemyAnimatedOptionalPack);
const releaseBuildReport = await readJsonIfExists<unknown>(releaseBuildReportPath);

const reductionFromRound11Mb = Number((round11BaselineDistMb - dist.sizeMb).toFixed(2));
const reductionFromPublicAssetsMb = Number((publicAssets.sizeMb - distAssets.sizeMb).toFixed(2));
const failures = [
  dist.exists ? null : "dist/ does not exist; run npm.cmd run build first",
  distAssets.exists ? null : "dist/assets does not exist; run npm.cmd run build first",
  dist.sizeMb > publicDemoDistTargetMb
    ? `dist ${dist.sizeMb} MB exceeds public demo target ${publicDemoDistTargetMb} MB`
    : null,
  reductionFromRound11Mb < minimumRound15ReductionMb
    ? `dist reduction ${reductionFromRound11Mb} MB is below public demo minimum ${minimumRound15ReductionMb} MB`
    : null,
  weaponVariants.unreferencedFiles.length > 0
    ? `weapon variant dist includes ${weaponVariants.unreferencedFiles.length} file(s) not referenced by the release manifest`
    : null,
  weaponVariants.optionalDirectoriesPresent.length > 0
    ? `optional weapon source/staging directories leaked into dist: ${weaponVariants.optionalDirectoriesPresent.join(", ")}`
    : null,
  playerArt.roleSelectionLazyLoadFeasibility.defaultDistSpritesheetLeaks.fileCount > 0
    ? `player gameplay spritesheets leaked into default dist: ${playerArt.roleSelectionLazyLoadFeasibility.defaultDistSpritesheetLeaks.fileCount} files`
    : null,
  ...playerArt.playerArtOptionalPack.failures,
  vfxArt.optionalPackReadiness.defaultDistVfxFiles.fileCount > 0
    ? `VFX PNG files leaked into default dist: ${vfxArt.optionalPackReadiness.defaultDistVfxFiles.fileCount} files`
    : null,
  ...vfxArt.vfxOptionalPack.failures,
  weaponVariants.manifestEntries > 192
    ? `weapon variant release manifest has ${weaponVariants.manifestEntries} entries; expected the public-demo starting-weapon subset`
    : null,
  backgrounds.rootPngFiles.length > maximumRootBackgroundPngFiles
    ? `top-level legacy background PNGs leaked into dist: ${backgrounds.rootPngFiles.join(", ")}`
    : null,
  backgrounds.reserveFiles.length > maximumReserveBackgroundFiles
    ? `legacy reserve background PNGs leaked into dist: ${backgrounds.reserveFiles.join(", ")}`
    : null,
  backgrounds.reserveManifestPresent ? "reserve background manifest leaked into dist" : null,
  backgrounds.unexpectedTimeDirectories.length > 0
    ? `non-public background time directories leaked into dist: ${backgrounds.unexpectedTimeDirectories.join(", ")}`
    : null,
  backgrounds.missingTimeDirectories.length > 0
    ? `required beta background time directories missing from dist: ${backgrounds.missingTimeDirectories.join(", ")}`
    : null,
  backgrounds.backgroundTimeOptionalPack.failures.length > 0
    ? backgrounds.backgroundTimeOptionalPack.failures.join(" | ")
    : null,
  backgrounds.backgroundNoonOptionalPack.failures.length > 0
    ? backgrounds.backgroundNoonOptionalPack.failures.join(" | ")
    : null,
  enemyArt.nestedPacks.some((pack) => expectedExcludedEnemyNestedPacks.has(pack.id))
    ? `enemy optional master sheet pack(s) leaked into dist: ${enemyArt.nestedPacks
        .filter((pack) => expectedExcludedEnemyNestedPacks.has(pack.id))
        .map((pack) => pack.id)
        .join(", ")}`
    : null,
  enemyArt.actions.some((action) => action.id === "run" || action.id === "attack")
    ? `flat enemy runtime run/attack files leaked into default dist: ${enemyArt.actions
        .filter((action) => action.id === "run" || action.id === "attack")
        .map((action) => `${action.id} ${action.fileCount}`)
        .join(", ")}`
    : null,
  ...enemyAnimatedOptionalPack.failures,
].filter((failure): failure is string => Boolean(failure));

const report = {
  status: failures.length === 0 ? "pass" : "fail",
  generatedAt: new Date().toISOString(),
  budgets: {
    round11BaselineDistMb,
    publicDemoDistTargetMb,
    minimumRound15ReductionMb,
  },
  totals: {
    publicAssets,
    dist,
    distAssets,
    reductionFromRound11Mb,
    reductionFromPublicAssetsMb,
  },
  copiedReleaseReport: releaseBuildReport ? toRelative(releaseBuildReportPath) : null,
  largestDirectories,
  largestFiles,
  weaponVariants,
  playerArt,
  backgrounds,
  vfxArt,
  enemyAnimatedOptionalPack,
  enemyArt,
  failures,
};

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "release-footprint.json"), `${JSON.stringify(report, null, 2)}\n`);
await writeFile(path.join(outputDir, "release-footprint.md"), formatMarkdown(report));

if (failures.length > 0) {
  console.error(`Release footprint audit FAILED: ${failures.join(" | ")}`);
  process.exitCode = 1;
} else {
  console.log(
    `Release footprint audit PASS | dist ${dist.sizeMb} MB | Round 11 reduction ${reductionFromRound11Mb} MB`,
  );
}

async function auditWeaponVariantDist(): Promise<WeaponVariantAudit> {
  const manifestPath = path.join(
    distDir,
    "assets",
    "characters",
    "player",
    "weapon_variants",
    "player_weapon_variants_manifest.json",
  );
  const weaponVariantDir = path.dirname(manifestPath);
  const manifest = await readJsonIfExists<{ entries?: Array<{ url?: string }> }>(manifestPath);
  const manifestEntries = Array.isArray(manifest?.entries) ? manifest.entries : [];
  const expectedFiles = new Set<string>([
    "assets/characters/player/weapon_variants/player_weapon_variants_manifest.json",
  ]);
  for (const entry of manifestEntries) {
    if (typeof entry.url === "string") {
      const normalized = normalizeAssetUrl(entry.url);
      if (normalized) expectedFiles.add(normalized.replace(/^\//, ""));
    }
  }

  const copiedFiles = existsSync(weaponVariantDir) ? await listFiles(weaponVariantDir) : [];
  const relativeFiles = copiedFiles.map((file) => toPosix(path.relative(distDir, file.path))).sort();
  const unreferencedFiles = relativeFiles.filter((file) => !expectedFiles.has(file));
  const optionalDirectoriesPresent = existsSync(weaponVariantDir)
    ? (await readdir(weaponVariantDir, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() && entry.name.startsWith("_"))
        .map((entry) => toPosix(path.relative(rootDir, path.join(weaponVariantDir, entry.name))))
    : [];

  return {
    manifestEntries: manifestEntries.length,
    copiedFiles: relativeFiles.length,
    unreferencedFiles: unreferencedFiles.slice(0, 40),
    optionalDirectoriesPresent,
  };
}

async function auditPlayerArtFootprint(): Promise<PlayerArtFootprintAudit> {
  const playerDir = path.join(distDir, "assets", "characters", "player");
  const playerArtOptionalPack = await auditPlayerArtOptionalPack();
  if (!existsSync(playerDir)) {
    return {
      exists: false,
      fileCount: 0,
      sizeMb: 0,
      rootFiles: { fileCount: 0, sizeMb: 0 },
      weaponVariantFiles: { fileCount: 0, sizeMb: 0 },
      manifestsAndPreviews: { fileCount: 0, sizeMb: 0 },
      categories: [],
      actions: [],
      variants: [],
      weaponVariantPairs: [],
      largestFiles: [],
      unclassifiedFiles: [],
      playerArtOptionalPack,
      roleSelectionLazyLoadFeasibility: createPlayerArtRoleSelectionFeasibility([], 0, playerArtOptionalPack),
    };
  }

  const files = await listFiles(playerDir);
  const classifications = files.map((file) => classifyPlayerArtFile(playerDir, file));
  const rootFiles = classifications.filter((entry) => entry.topLevelRoot === ".");
  const weaponVariantFiles = classifications.filter((entry) => entry.topLevelRoot === "weapon_variants");
  const manifestsAndPreviews = classifications.filter(
    (entry) =>
      entry.category === "manifest" || entry.category === "weaponVariantManifest" || entry.category === "preview",
  );

  return {
    exists: true,
    fileCount: classifications.length,
    sizeMb: toMb(files.reduce((sum, file) => sum + file.size, 0)),
    rootFiles: {
      fileCount: rootFiles.length,
      sizeMb: toMbFromRows(rootFiles),
    },
    weaponVariantFiles: {
      fileCount: weaponVariantFiles.length,
      sizeMb: toMbFromRows(weaponVariantFiles),
    },
    manifestsAndPreviews: {
      fileCount: manifestsAndPreviews.length,
      sizeMb: toMbFromRows(manifestsAndPreviews),
    },
    categories: summarizeGroup(classifications, (entry) => entry.category),
    actions: summarizeGroup(
      classifications.filter((entry) => entry.action !== null),
      (entry) => entry.action ?? "none",
    ),
    variants: summarizePlayerVariants(classifications),
    weaponVariantPairs: summarizePlayerWeaponVariantPairs(
      classifications.filter((entry) => entry.category === "weaponVariantSpritesheet"),
    ),
    largestFiles: classifications.sort((a, b) => b.sizeMb - a.sizeMb).slice(0, 30),
    unclassifiedFiles: classifications.filter((entry) => entry.category === "unclassified").slice(0, 40),
    playerArtOptionalPack,
    roleSelectionLazyLoadFeasibility: createPlayerArtRoleSelectionFeasibility(
      classifications,
      dist.sizeMb,
      playerArtOptionalPack,
    ),
  };
}

async function auditPlayerArtOptionalPack(): Promise<PlayerArtOptionalPackAudit> {
  const relativePackPath = toRelative(playerArtOptionalPackDir);
  if (!existsSync(playerArtOptionalPackAssetDir)) {
    return {
      exists: false,
      path: relativePackPath,
      fileCount: 0,
      spritesheetFileCount: 0,
      baseSpritesheetCount: 0,
      weaponVariantSpritesheetCount: 0,
      bytes: 0,
      sizeMb: 0,
      manifestPresent: false,
      manifestAvailable: null,
      manifestBaseUrl: null,
      manifestWeaponVariantBaseUrl: null,
      failures: [`missing player art optional pack: ${relativePackPath}`],
    };
  }

  const files = await listFiles(playerArtOptionalPackAssetDir);
  const manifestPath = path.join(playerArtOptionalPackAssetDir, "player_art_runtime_manifest.json");
  const manifest = await readJsonIfExists<{
    available?: unknown;
    baseUrl?: unknown;
    weaponVariantBaseUrl?: unknown;
  }>(manifestPath);
  const manifestPresent = Boolean(manifest);
  const classifications = files.map((file) => classifyPlayerArtFile(playerArtOptionalPackAssetDir, file));
  const baseRows = classifications.filter(
    (entry) => entry.category === "baseSpritesheet" || entry.category === "preview",
  );
  const weaponRows = classifications.filter((entry) => entry.category === "weaponVariantSpritesheet");
  const bytes = files.reduce((sum, file) => sum + file.size, 0);
  const failures = [
    baseRows.length !== 288 ? `player art optional pack has ${baseRows.length} base spritesheets; expected 288` : null,
    weaponRows.length !== 192
      ? `player art optional pack has ${weaponRows.length} starting weapon spritesheets; expected 192`
      : null,
    !manifestPresent ? "player art optional pack is missing player_art_runtime_manifest.json" : null,
    manifest?.available !== true ? "player art optional pack manifest must set available true" : null,
    manifest?.baseUrl !== "/player-art-pack/assets/characters/player/"
      ? "player art optional pack manifest must point at /player-art-pack/assets/characters/player/"
      : null,
    manifest?.weaponVariantBaseUrl !== "/player-art-pack/assets/characters/player/weapon_variants/"
      ? "player art optional pack manifest must point weapon variants at /player-art-pack/assets/characters/player/weapon_variants/"
      : null,
  ].filter((failure): failure is string => Boolean(failure));

  return {
    exists: true,
    path: relativePackPath,
    fileCount: files.length,
    spritesheetFileCount: baseRows.length + weaponRows.length,
    baseSpritesheetCount: baseRows.length,
    weaponVariantSpritesheetCount: weaponRows.length,
    bytes,
    sizeMb: toMb(bytes),
    manifestPresent,
    manifestAvailable: typeof manifest?.available === "boolean" ? manifest.available : null,
    manifestBaseUrl: typeof manifest?.baseUrl === "string" ? manifest.baseUrl : null,
    manifestWeaponVariantBaseUrl:
      typeof manifest?.weaponVariantBaseUrl === "string" ? manifest.weaponVariantBaseUrl : null,
    failures,
  };
}

function classifyPlayerArtFile(playerDir: string, file: FileFootprint): PlayerArtFileClassification {
  const relativePath = toPosix(path.relative(playerDir, file.path));
  const parts = relativePath.split("/");
  const fileName = parts[parts.length - 1] ?? relativePath;
  const topLevelRoot = parts.length > 1 ? parts[0] : ".";
  const sizeMb = toMb(file.size);

  if (topLevelRoot.startsWith("_") || topLevelRoot === "source" || topLevelRoot === "staging") {
    return createPlayerArtClassification(file, fileName, topLevelRoot, "sourceOrStaging", "sourceOrStaging");
  }

  if (topLevelRoot === "weapon_variants") {
    if (fileName === "player_weapon_variants_manifest.json") {
      return {
        path: toPosix(path.relative(distDir, file.path)),
        fileName,
        topLevelRoot,
        category: "weaponVariantManifest",
        variant: "weaponVariants",
        character: null,
        weapon: null,
        action: null,
        direction: null,
        sizeMb,
      };
    }
    const parsedWeaponVariant = parsePlayerWeaponVariantStem(fileName.replace(/\.[^.]+$/, ""));
    return {
      path: toPosix(path.relative(distDir, file.path)),
      fileName,
      topLevelRoot,
      category: parsedWeaponVariant ? "weaponVariantSpritesheet" : "unclassified",
      variant: parsedWeaponVariant?.character === "male" ? "default" : (parsedWeaponVariant?.character ?? "unknown"),
      character: parsedWeaponVariant?.character ?? null,
      weapon: parsedWeaponVariant?.weapon ?? null,
      action: parsedWeaponVariant?.action ?? null,
      direction: parsedWeaponVariant?.direction ?? null,
      sizeMb,
    };
  }

  if (fileName.endsWith("_manifest.json") || fileName === "player_manifest.json") {
    return {
      path: toPosix(path.relative(distDir, file.path)),
      fileName,
      topLevelRoot,
      category: "manifest",
      variant: parsePlayerManifestVariant(fileName),
      character: null,
      weapon: null,
      action: null,
      direction: null,
      sizeMb,
    };
  }

  if (fileName.toLowerCase().endsWith(".png")) {
    const parsedBase = parsePlayerBaseStem(fileName.replace(/\.[^.]+$/, ""));
    return {
      path: toPosix(path.relative(distDir, file.path)),
      fileName,
      topLevelRoot,
      category: PlayerPreviewFileNames.has(fileName) ? "preview" : parsedBase ? "baseSpritesheet" : "unclassified",
      variant: parsedBase?.variant ?? "unknown",
      character: parsedBase?.variant === "default" ? "male" : (parsedBase?.variant ?? null),
      weapon: null,
      action: parsedBase?.action ?? null,
      direction: parsedBase?.direction ?? null,
      sizeMb,
    };
  }

  return createPlayerArtClassification(file, fileName, topLevelRoot, "unclassified", "unknown");
}

function createPlayerArtClassification(
  file: FileFootprint,
  fileName: string,
  topLevelRoot: string,
  category: PlayerArtFileClassification["category"],
  variant: string,
): PlayerArtFileClassification {
  return {
    path: toPosix(path.relative(distDir, file.path)),
    fileName,
    topLevelRoot,
    category,
    variant,
    character: null,
    weapon: null,
    action: null,
    direction: null,
    sizeMb: toMb(file.size),
  };
}

function parsePlayerManifestVariant(fileName: string): string {
  if (fileName === "player_manifest.json") return "default";
  const match = /^player_(female|monk|nun|tangmen|wudu)_manifest\.json$/u.exec(fileName);
  return match?.[1] ?? "unknown";
}

function parsePlayerBaseStem(stem: string): { variant: string; action: string; direction: string } | null {
  if (!stem.startsWith("player_")) return null;
  let body = stem.slice("player_".length);
  let variant = "default";
  for (const prefix of PlayerVariantPrefixes) {
    const marker = `${prefix}_`;
    if (body.startsWith(marker)) {
      variant = prefix;
      body = body.slice(marker.length);
      break;
    }
  }
  const parsed = parsePlayerActionDirection(body);
  return parsed ? { variant, ...parsed } : null;
}

function parsePlayerWeaponVariantStem(
  stem: string,
): { character: string; weapon: string; action: string; direction: string } | null {
  if (!stem.startsWith("player_")) return null;
  const body = stem.slice("player_".length);
  for (const weapon of PlayerWeaponIds) {
    const marker = `_${weapon}_`;
    const index = body.indexOf(marker);
    if (index <= 0) continue;
    const character = body.slice(0, index);
    const tail = body.slice(index + marker.length);
    const parsed = parsePlayerActionDirection(tail);
    if (parsed) return { character, weapon, ...parsed };
  }
  return null;
}

function parsePlayerActionDirection(body: string): { action: string; direction: string } | null {
  for (const action of PlayerActionPatterns) {
    for (const direction of PlayerDirectionPatterns) {
      const prefix = `${action.snake}_${direction.snake}`;
      if (body === prefix || body.startsWith(`${prefix}_`)) {
        return { action: action.id, direction: direction.id };
      }
    }
  }
  return null;
}

function summarizePlayerVariants(entries: PlayerArtFileClassification[]): PlayerArtVariantBreakdown[] {
  const byVariant = new Map<string, PlayerArtFileClassification[]>();
  for (const entry of entries.filter(
    (item) => item.variant !== "unknown" && item.category !== "weaponVariantManifest",
  )) {
    const rows = byVariant.get(entry.variant) ?? [];
    rows.push(entry);
    byVariant.set(entry.variant, rows);
  }

  return [...byVariant.entries()]
    .map(([variant, rows]) => ({
      variant,
      fileCount: rows.length,
      sizeMb: toMbFromRows(rows),
      actions: summarizeGroup(
        rows.filter((entry) => entry.action !== null),
        (entry) => entry.action ?? "none",
      ),
      directions: summarizeGroup(
        rows.filter((entry) => entry.direction !== null),
        (entry) => entry.direction ?? "none",
      ),
    }))
    .sort((a, b) => b.sizeMb - a.sizeMb);
}

function summarizePlayerWeaponVariantPairs(entries: PlayerArtFileClassification[]): PlayerWeaponVariantPairBreakdown[] {
  const byPair = new Map<string, PlayerArtFileClassification[]>();
  for (const entry of entries) {
    if (!entry.character || !entry.weapon) continue;
    const pair = `${entry.character}:${entry.weapon}`;
    const rows = byPair.get(pair) ?? [];
    rows.push(entry);
    byPair.set(pair, rows);
  }

  return [...byPair.entries()]
    .map(([pair, rows]) => ({
      pair,
      character: rows[0]?.character ?? "unknown",
      weapon: rows[0]?.weapon ?? "unknown",
      fileCount: rows.length,
      sizeMb: toMbFromRows(rows),
      actions: summarizeGroup(
        rows.filter((entry) => entry.action !== null),
        (entry) => entry.action ?? "none",
      ),
    }))
    .sort((a, b) => b.sizeMb - a.sizeMb);
}

function createPlayerArtRoleSelectionFeasibility(
  classifications: PlayerArtFileClassification[],
  currentDistSizeMb: number,
  playerArtOptionalPack: PlayerArtOptionalPackAudit,
): PlayerArtRoleSelectionFeasibilityAudit {
  const leakRows = classifications.filter(
    (entry) => entry.category === "baseSpritesheet" || entry.category === "weaponVariantSpritesheet",
  );
  const keepRows = classifications.filter(
    (entry) =>
      entry.category === "manifest" || entry.category === "weaponVariantManifest" || entry.category === "preview",
  );
  const optionalPackSpritesheetSizeMb = playerArtOptionalPack.sizeMb;
  const status =
    playerArtOptionalPack.exists && playerArtOptionalPack.failures.length === 0 && leakRows.length === 0
      ? "optional-pack-split"
      : "planning-only";
  const candidateSizeMb = status === "optional-pack-split" ? optionalPackSpritesheetSizeMb : toMbFromRows(leakRows);
  return {
    status,
    candidateFileCount: status === "optional-pack-split" ? playerArtOptionalPack.spritesheetFileCount : leakRows.length,
    candidateSizeMb,
    hypotheticalFullSplitDistMb:
      status === "optional-pack-split"
        ? currentDistSizeMb
        : Math.max(0, Number((currentDistSizeMb - candidateSizeMb).toFixed(2))),
    defaultDistSpritesheetLeaks: {
      fileCount: leakRows.length,
      sizeMb: toMbFromRows(leakRows),
    },
    optionalPack: {
      path: playerArtOptionalPack.path,
      fileCount: playerArtOptionalPack.fileCount,
      sizeMb: playerArtOptionalPack.sizeMb,
      manifestAvailable: playerArtOptionalPack.manifestAvailable,
    },
    keepInDefaultDist: {
      fileCount: keepRows.length,
      sizeMb: toMbFromRows(keepRows),
      releasePolicy:
        "Character-select previews and JSON manifests stay in the default dist; selected-role gameplay spritesheets are restored from the optional pack or procedural fallback.",
    },
    currentLoadingModel: [
      "CharacterSelectScene can show any of the six PlayerArtVariants immediately through previewUrl art.",
      "BootScene loads player_art_runtime_manifest.json, resolves selected-role sheet URLs through its base URL, and skips gameplay spritesheets when the pack is unavailable.",
      "GameScene uses the same runtime manifest state for lazy starting-weapon variant loads after weapon changes.",
      "Round 30 default dist keeps all role previews and manifests, but excludes selected-role base sheets and public starting-weapon integrated sheets.",
      "Round 36 optional-pack smoke overlays an available manifest and serves output/player-art-pack-round36 to restore painted player animation loading.",
    ],
    blockersBeforeExclusion: status === "optional-pack-split" ? [] : playerArtOptionalPack.failures,
    requiredBeforeExclusion:
      status === "optional-pack-split"
        ? [
            "Completed in Round 30: player_art_runtime_manifest.json controls base and weapon-variant sheet URL resolution.",
            "Completed in Round 30: default dist marks player art unavailable and skips selected-role gameplay sheet loads.",
            "Completed in Round 36: player gameplay spritesheets are emitted to output/player-art-pack-round36 and excluded from default dist.",
            "Keep built-dist missing/available player-art smoke coverage before wider handoff.",
          ]
        : [
            "Add selected-role lazy loading with an explicit player art pack manifest and base URL.",
            "Keep previews and metadata in default dist while moving gameplay sheets into optional packs.",
            "Add a missing selected-role pack fallback path that preserves playable combat with procedural/base art.",
            "Add built-dist missing-pack and available-pack smokes for at least the default role plus one non-default role.",
            "Only then exclude player gameplay sheets from default dist.",
          ],
    candidateCategories:
      status === "optional-pack-split"
        ? [
            {
              id: "baseSpritesheet",
              fileCount: playerArtOptionalPack.baseSpritesheetCount,
              sizeMb: 0,
            },
            {
              id: "weaponVariantSpritesheet",
              fileCount: playerArtOptionalPack.weaponVariantSpritesheetCount,
              sizeMb: 0,
            },
          ]
        : summarizeGroup(leakRows, (entry) => entry.category),
    largestCandidateVariants: summarizePlayerVariants(leakRows).slice(0, 8),
    largestWeaponVariantPairs: summarizePlayerWeaponVariantPairs(
      leakRows.filter((entry) => entry.category === "weaponVariantSpritesheet"),
    ).slice(0, 8),
  };
}

async function auditVfxArtFootprint(): Promise<VfxArtFootprintAudit> {
  const vfxDir = path.join(distDir, "assets", "vfx");
  const vfxOptionalPack = await auditVfxOptionalPack();
  if (!existsSync(vfxDir)) {
    return {
      exists: false,
      fileCount: 0,
      sizeMb: 0,
      categories: [],
      families: [],
      loadingModels: [],
      actions: [],
      largestFiles: [],
      unclassifiedFiles: [],
      optionalPackReadiness: createVfxOptionalPackReadiness([], 0, vfxOptionalPack),
      vfxOptionalPack,
    };
  }

  const files = await listFiles(vfxDir);
  const classifications = files.map((file) => classifyVfxArtFile(vfxDir, file));

  return {
    exists: true,
    fileCount: classifications.length,
    sizeMb: toMb(files.reduce((sum, file) => sum + file.size, 0)),
    categories: summarizeGroup(classifications, (entry) => entry.category),
    families: summarizeGroup(classifications, (entry) => entry.family),
    loadingModels: summarizeGroup(classifications, (entry) => entry.loadingModel),
    actions: summarizeGroup(
      classifications.filter((entry) => entry.action !== null),
      (entry) => entry.action ?? "none",
    ),
    largestFiles: classifications.sort((a, b) => b.sizeMb - a.sizeMb).slice(0, 30),
    unclassifiedFiles: classifications.filter((entry) => entry.category === "unclassified").slice(0, 40),
    optionalPackReadiness: createVfxOptionalPackReadiness(classifications, dist.sizeMb, vfxOptionalPack),
    vfxOptionalPack,
  };
}

async function auditVfxOptionalPack(): Promise<VfxOptionalPackAudit> {
  const relativePackPath = toRelative(vfxOptionalPackDir);
  if (!existsSync(vfxOptionalPackAssetDir)) {
    return {
      exists: false,
      path: relativePackPath,
      fileCount: 0,
      imageFileCount: 0,
      bytes: 0,
      sizeMb: 0,
      categories: [],
      manifestPresent: false,
      manifestAvailable: null,
      manifestBaseUrl: null,
      failures: [`missing VFX optional pack: ${relativePackPath}`],
    };
  }

  const files = await listFiles(vfxOptionalPackAssetDir);
  const manifestPath = path.join(vfxOptionalPackAssetDir, "vfx_runtime_manifest.json");
  const manifest = await readJsonIfExists<{ available?: unknown; baseUrl?: unknown }>(manifestPath);
  const classifications = files.map((file) => classifyVfxArtFile(vfxOptionalPackAssetDir, file));
  const imageRows = classifications.filter((entry) => entry.category !== "manifest");
  const bytes = files.reduce((sum, file) => sum + file.size, 0);
  const failures = [
    imageRows.length !== 55 ? `VFX optional pack has ${imageRows.length} PNG files; expected 55` : null,
    !manifest ? "VFX optional pack is missing vfx_runtime_manifest.json" : null,
    manifest?.available !== true ? "VFX optional pack manifest must set available true" : null,
    manifest?.baseUrl !== "/vfx-pack/assets/vfx/"
      ? "VFX optional pack manifest must point at /vfx-pack/assets/vfx/"
      : null,
  ].filter((failure): failure is string => Boolean(failure));

  return {
    exists: true,
    path: relativePackPath,
    fileCount: files.length,
    imageFileCount: imageRows.length,
    bytes,
    sizeMb: toMb(bytes),
    categories: summarizeGroup(classifications, (entry) => entry.category),
    manifestPresent: Boolean(manifest),
    manifestAvailable: typeof manifest?.available === "boolean" ? manifest.available : null,
    manifestBaseUrl: typeof manifest?.baseUrl === "string" ? manifest.baseUrl : null,
    failures,
  };
}

function classifyVfxArtFile(vfxDir: string, file: FileFootprint): VfxArtFileClassification {
  const relativePath = toPosix(path.relative(vfxDir, file.path));
  const fileName = relativePath.split("/").pop() ?? relativePath;

  if (fileName === "vfx_runtime_manifest.json") {
    return createVfxClassification(file, fileName, "manifest", "manifest", "manifest", "manifest");
  }

  if (fileName === "xianqi-slash-sheet.png") {
    return createVfxClassification(file, fileName, "coreSlashSpritesheet", "core", "slash", "deferredVfxSpritesheet");
  }

  const skillMatch = /^xianqi-(.+)-sheet\.png$/u.exec(fileName);
  if (skillMatch) {
    return createVfxClassification(
      file,
      fileName,
      "skillSpritesheet",
      "skill",
      skillMatch[1] ?? null,
      "deferredVfxSpritesheet",
    );
  }

  const enemyMatch = /^enemy-(.+)-sheet\.png$/u.exec(fileName);
  if (enemyMatch) {
    return createVfxClassification(
      file,
      fileName,
      "enemyAttackSpritesheet",
      "enemyAttack",
      enemyMatch[1] ?? null,
      "deferredVfxSpritesheet",
    );
  }

  if (VfxCombatCueSpritesheetFileNames.has(fileName)) {
    return createVfxClassification(
      file,
      fileName,
      "combatCueSpritesheet",
      "combatCue",
      fileName.replace(/\.[^.]+$/u, ""),
      "deferredTaskSpritesheet",
    );
  }

  if (/^ultimate_.+\.png$/u.test(fileName)) {
    return createVfxClassification(
      file,
      fileName,
      "ultimateImage",
      "ultimate",
      fileName.replace(/^ultimate_/u, "").replace(/\.[^.]+$/u, ""),
      "startupTaskImage",
    );
  }

  if (VfxCombatCueImageFileNames.has(fileName)) {
    return createVfxClassification(
      file,
      fileName,
      "combatCueImage",
      "combatCue",
      fileName.replace(/\.[^.]+$/u, ""),
      "startupTaskImage",
    );
  }

  return createVfxClassification(file, fileName, "unclassified", "unknown", null, "unknown");
}

function createVfxClassification(
  file: FileFootprint,
  fileName: string,
  category: VfxArtFileClassification["category"],
  family: VfxArtFileClassification["family"],
  action: string | null,
  loadingModel: VfxArtFileClassification["loadingModel"],
): VfxArtFileClassification {
  return {
    path: toPosix(path.relative(distDir, file.path)),
    fileName,
    category,
    family,
    action,
    loadingModel,
    sizeMb: toMb(file.size),
  };
}

function createVfxOptionalPackReadiness(
  classifications: VfxArtFileClassification[],
  currentDistSizeMb: number,
  vfxOptionalPack: VfxOptionalPackAudit,
): VfxOptionalPackReadinessAudit {
  const deferredVfxSpritesheetCandidates = classifications.filter(
    (entry) => entry.loadingModel === "deferredVfxSpritesheet",
  );
  const deferredTaskSpritesheetCandidates = classifications.filter(
    (entry) => entry.loadingModel === "deferredTaskSpritesheet",
  );
  const startupTaskImageCandidates = classifications.filter((entry) => entry.loadingModel === "startupTaskImage");
  const keepRows = classifications.filter((entry) => entry.category === "manifest");
  const candidateRows = classifications.filter((entry) => entry.category !== "manifest");
  const status =
    vfxOptionalPack.exists && vfxOptionalPack.failures.length === 0 && candidateRows.length === 0
      ? "optional-pack-split"
      : "planning-only";
  const candidateSizeMb = status === "optional-pack-split" ? vfxOptionalPack.sizeMb : toMbFromRows(candidateRows);

  return {
    status,
    candidateFileCount: status === "optional-pack-split" ? vfxOptionalPack.imageFileCount : candidateRows.length,
    candidateSizeMb,
    estimatedDistIfMovedMb:
      status === "optional-pack-split"
        ? currentDistSizeMb
        : Math.max(0, Number((currentDistSizeMb - candidateSizeMb).toFixed(2))),
    defaultDistVfxFiles: {
      fileCount: candidateRows.length,
      sizeMb: toMbFromRows(candidateRows),
    },
    deferredVfxSpritesheetCandidates: {
      fileCount: deferredVfxSpritesheetCandidates.length,
      sizeMb: toMbFromRows(deferredVfxSpritesheetCandidates),
    },
    deferredTaskSpritesheetCandidates: {
      fileCount: deferredTaskSpritesheetCandidates.length,
      sizeMb: toMbFromRows(deferredTaskSpritesheetCandidates),
    },
    startupTaskImageCandidates: {
      fileCount: startupTaskImageCandidates.length,
      sizeMb: toMbFromRows(startupTaskImageCandidates),
    },
    keepInDefaultDist: {
      fileCount: keepRows.length,
      sizeMb: toMbFromRows(keepRows),
      releasePolicy:
        "Round 30 keeps only vfx_runtime_manifest.json in the default dist; VFX PNGs are restored from the optional pack or skipped for primitive fallback effects.",
    },
    currentLoadingModel: [
      "BootScene loads vfx_runtime_manifest.json and skips VFX startup task images when the pack is unavailable.",
      "VFXManager resolves AllVfxSpritesheetConfigs and DeferredCombatTaskSpritesheets through the manifest base URL.",
      "Missing-pack mode skips deferred VFX spritesheet/task-spritesheet loads and keeps primitive combat readability fallbacks.",
      "Round 30 built-dist VFX smokes cover both missing optional pack fallback and optional pack available loading.",
    ],
    blockersBeforeExclusion: status === "optional-pack-split" ? [] : vfxOptionalPack.failures,
    requiredBeforeExclusion: [
      "Completed in Round 30: vfx_runtime_manifest.json controls VFX PNG URL resolution and missing-pack state.",
      "Completed in Round 30: default dist excludes VFX PNGs and skips VFX loads when the pack is unavailable.",
      "Completed in Round 36: VFX PNGs are emitted to output/vfx-art-pack-round36 with an available manifest overlay.",
      "Keep built-dist missing/available VFX smoke coverage before wider handoff.",
    ],
  };
}

async function auditBackgroundDist(): Promise<BackgroundAudit> {
  const backgroundDir = path.join(distDir, "assets", "backgrounds");
  const reserveDir = path.join(backgroundDir, "reserve");
  const timeDir = path.join(backgroundDir, "time");
  const rootPngFiles = existsSync(backgroundDir)
    ? (await readdir(backgroundDir, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".png"))
        .map((entry) => entry.name)
        .sort()
    : [];
  const reserveFiles = existsSync(reserveDir)
    ? (await listFiles(reserveDir)).map((file) => toPosix(path.relative(reserveDir, file.path))).sort()
    : [];
  const timeFiles = existsSync(timeDir) ? await listFiles(timeDir) : [];
  const timeDirectories = existsSync(timeDir)
    ? (await readdir(timeDir, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort()
    : [];
  const missingTimeDirectories = expectedBackgroundTimeDirectories.filter((id) => !timeDirectories.includes(id));
  const unexpectedTimeDirectories = timeDirectories.filter((id) => !expectedBackgroundTimeDirectories.includes(id));
  const backgroundTimeOptionalPack = await auditBackgroundTimeOptionalPack();
  const backgroundNoonOptionalPack = await auditBackgroundNoonOptionalPack();
  let rootPngBytes = 0;
  for (const fileName of rootPngFiles) {
    rootPngBytes += (await stat(path.join(backgroundDir, fileName))).size;
  }
  return {
    rootPngFiles,
    rootPngSizeMb: toMb(rootPngBytes),
    reserveFiles,
    reserveSizeMb: toMb(reserveFiles.length > 0 ? await directoryBytes(reserveDir) : 0),
    reserveManifestPresent: reserveFiles.includes("manifest.json"),
    timeFiles: timeFiles.length,
    timeSizeMb: toMb(timeFiles.reduce((sum, file) => sum + file.size, 0)),
    timeDirectories,
    missingTimeDirectories,
    unexpectedTimeDirectories,
    backgroundTimeOptionalPack,
    backgroundNoonOptionalPack,
  };
}

async function auditBackgroundTimeOptionalPack(): Promise<BackgroundAudit["backgroundTimeOptionalPack"]> {
  const manifestPath = path.join(backgroundTimeOptionalPackDir, "background-time-optional-pack-manifest.json");
  const manifest = await readJsonIfExists<{
    status?: string;
    copiedDirectoryCount?: number;
    copiedFileCount?: number;
    copiedMb?: number;
  }>(manifestPath);
  const exists = Boolean(manifest);
  const failures = [
    !exists ? `missing background time optional pack manifest: ${toRelative(manifestPath)}` : null,
    manifest?.status && manifest.status !== "pass" ? `background time optional pack is ${manifest.status}` : null,
    typeof manifest?.copiedDirectoryCount === "number" && manifest.copiedDirectoryCount < 1
      ? "background time optional pack must include at least one directory"
      : null,
  ].filter((failure): failure is string => Boolean(failure));
  return {
    exists,
    path: toRelative(backgroundTimeOptionalPackDir),
    copiedDirectoryCount: manifest?.copiedDirectoryCount ?? 0,
    copiedFileCount: manifest?.copiedFileCount ?? 0,
    copiedMb: manifest?.copiedMb ?? 0,
    failures,
  };
}

async function auditBackgroundNoonOptionalPack(): Promise<BackgroundAudit["backgroundNoonOptionalPack"]> {
  const manifestPath = path.join(backgroundNoonOptionalPackDir, "background-noon-optional-pack-manifest.json");
  const manifest = await readJsonIfExists<{
    status?: string;
    copiedFileCount?: number;
    copiedPngCount?: number;
    copiedMb?: number;
  }>(manifestPath);
  const exists = Boolean(manifest);
  const failures = [
    !exists ? `missing background noon optional pack manifest: ${toRelative(manifestPath)}` : null,
    manifest?.status && manifest.status !== "pass" ? `background noon optional pack is ${manifest.status}` : null,
    typeof manifest?.copiedPngCount === "number" && manifest.copiedPngCount < minimumBackgroundNoonOptionalPackPngCount
      ? `background noon optional pack has ${manifest.copiedPngCount} PNGs; expected at least ${minimumBackgroundNoonOptionalPackPngCount}`
      : null,
  ].filter((failure): failure is string => Boolean(failure));
  return {
    exists,
    path: toRelative(backgroundNoonOptionalPackDir),
    copiedFileCount: manifest?.copiedFileCount ?? 0,
    copiedPngCount: manifest?.copiedPngCount ?? 0,
    copiedMb: manifest?.copiedMb ?? 0,
    failures,
  };
}

async function auditEnemyAnimatedOptionalPack(): Promise<EnemyAnimatedOptionalPackAudit> {
  const relativePackPath = toRelative(enemyAnimatedOptionalPackDir);
  if (!existsSync(enemyAnimatedOptionalPackAssetDir)) {
    return {
      exists: false,
      path: relativePackPath,
      fileCount: 0,
      spritesheetFileCount: 0,
      bytes: 0,
      sizeMb: 0,
      actions: [],
      manifestPresent: false,
      manifestAvailable: null,
      manifestBaseUrl: null,
      failures: [`missing enemy animated optional pack: ${relativePackPath}`],
    };
  }

  const files = await listFiles(enemyAnimatedOptionalPackAssetDir);
  const manifestPath = path.join(enemyAnimatedOptionalPackAssetDir, "enemy_animated_manifest.json");
  const manifest = await readJsonIfExists<{ available?: unknown; animatedBaseUrl?: unknown }>(manifestPath);
  const manifestPresent = Boolean(manifest);
  const classifications = files.map((file) => classifyEnemyArtFile(enemyAnimatedOptionalPackAssetDir, file));
  const spritesheetRows = classifications.filter((entry) => entry.action === "run" || entry.action === "attack");
  const actions = summarizeGroup(classifications, (entry) => entry.action);
  const bytes = files.reduce((sum, file) => sum + file.size, 0);
  const failures = [
    spritesheetRows.length !== 480
      ? `enemy animated optional pack has ${spritesheetRows.length} run/attack spritesheets; expected 480`
      : null,
    !manifestPresent ? "enemy animated optional pack is missing enemy_animated_manifest.json" : null,
    manifest?.available !== true ? "enemy animated optional pack manifest must set available true" : null,
    manifest?.animatedBaseUrl !== "/enemy-animated-pack/assets/characters/enemies/"
      ? "enemy animated optional pack manifest must point at /enemy-animated-pack/assets/characters/enemies/"
      : null,
  ].filter((failure): failure is string => Boolean(failure));

  return {
    exists: true,
    path: relativePackPath,
    fileCount: files.length,
    spritesheetFileCount: spritesheetRows.length,
    bytes,
    sizeMb: toMb(bytes),
    actions,
    manifestPresent,
    manifestAvailable: typeof manifest?.available === "boolean" ? manifest.available : null,
    manifestBaseUrl: typeof manifest?.animatedBaseUrl === "string" ? manifest.animatedBaseUrl : null,
    failures,
  };
}

async function auditEnemyArtFootprint(
  enemyAnimatedOptionalPack: EnemyAnimatedOptionalPackAudit,
): Promise<EnemyArtFootprintAudit> {
  const enemyDir = path.join(distDir, "assets", "characters", "enemies");
  if (!existsSync(enemyDir)) {
    return {
      exists: false,
      fileCount: 0,
      sizeMb: 0,
      flatRuntime: { fileCount: 0, sizeMb: 0 },
      nestedPacks: [],
      actions: [],
      largestKinds: [],
      largestFiles: [],
      optionalPackCandidates: [],
      unclassifiedFiles: [],
      runtimeLazyLoadFeasibility: createEnemyRuntimeLazyLoadFeasibility([], 0, enemyAnimatedOptionalPack),
    };
  }

  const files = await listFiles(enemyDir);
  const classifications = files.map((file) => classifyEnemyArtFile(enemyDir, file));
  const flatRuntime = classifications.filter((entry) => entry.topLevelRoot === ".");
  const nestedPacks = summarizeGroup(
    classifications.filter((entry) => entry.topLevelRoot !== "."),
    (entry) => entry.topLevelRoot,
  );
  const actions = summarizeGroup(classifications, (entry) => entry.action);
  const largestKinds = summarizeEnemyKinds(classifications.filter((entry) => entry.kind !== "unknown")).slice(0, 20);
  const largestFiles = classifications.sort((a, b) => b.sizeMb - a.sizeMb).slice(0, 30);
  const flatActionOptionalCandidates = actions.filter((entry) => entry.id === "attack" || entry.id === "run");
  const optionalPackCandidates = [...nestedPacks, ...flatActionOptionalCandidates]
    .sort((a, b) => b.sizeMb - a.sizeMb)
    .slice(0, 12);
  const unclassifiedFiles = classifications.filter((entry) => entry.action === "unclassified").slice(0, 40);

  return {
    exists: true,
    fileCount: classifications.length,
    sizeMb: toMb(files.reduce((sum, file) => sum + file.size, 0)),
    flatRuntime: {
      fileCount: flatRuntime.length,
      sizeMb: toMb(flatRuntime.reduce((sum, entry) => sum + entry.sizeMb * 1024 * 1024, 0)),
    },
    nestedPacks,
    actions,
    largestKinds,
    largestFiles,
    optionalPackCandidates,
    unclassifiedFiles,
    runtimeLazyLoadFeasibility: createEnemyRuntimeLazyLoadFeasibility(
      classifications,
      dist.sizeMb,
      enemyAnimatedOptionalPack,
    ),
  };
}

function createEnemyRuntimeLazyLoadFeasibility(
  classifications: EnemyArtFileClassification[],
  currentDistSizeMb: number,
  enemyAnimatedOptionalPack: EnemyAnimatedOptionalPackAudit,
): EnemyRuntimeLazyLoadFeasibilityAudit {
  const flatRuntime = classifications.filter((entry) => entry.topLevelRoot === ".");
  const idleRows = flatRuntime.filter((entry) => entry.action === "idle");
  const distRuntimeAnimatedRows = flatRuntime.filter((entry) => entry.action === "run" || entry.action === "attack");
  const optionalPackActionRows = enemyAnimatedOptionalPack.actions.filter(
    (entry) => entry.id === "run" || entry.id === "attack",
  );
  const optionalPackSpritesheetSizeMb = toMb(
    optionalPackActionRows.reduce((sum, entry) => sum + entry.sizeMb * 1024 * 1024, 0),
  );
  return {
    status: "optional-pack-split",
    candidateActions: ["run", "attack"],
    candidateFileCount: enemyAnimatedOptionalPack.spritesheetFileCount,
    candidateSizeMb: optionalPackSpritesheetSizeMb,
    distRuntimeAnimatedFiles: {
      fileCount: distRuntimeAnimatedRows.length,
      sizeMb: toMbFromRows(distRuntimeAnimatedRows),
    },
    optionalPack: {
      path: enemyAnimatedOptionalPack.path,
      fileCount: enemyAnimatedOptionalPack.fileCount,
      sizeMb: enemyAnimatedOptionalPack.sizeMb,
      manifestAvailable: enemyAnimatedOptionalPack.manifestAvailable,
    },
    estimatedDistIfMovedMb: currentDistSizeMb,
    idleBaseline: {
      fileCount: idleRows.length,
      sizeMb: toMbFromRows(idleRows),
      releasePolicy:
        "Idle directional enemy frames stay in the default dist because BootScene preloads startup enemy identity art and procedural fallback should remain a last resort.",
    },
    currentLoadingModel: [
      "BootScene preloads flat idle directional enemy images for startup level enemy kinds.",
      "BootScene loads enemy_animated_manifest.json before creating enemy animations.",
      "EnemyArt.loadEnemyAnimatedArt resolves run/attack spritesheet URLs through the manifest base URL and queues sheets at route preview, route start, Nightlord start, and individual spawn time.",
      "Round 30 default dist marks the enemy animated-art pack unavailable, so runtime skips run/attack loads and falls back to idle enemy art without hard load errors.",
      "Round 36 optional-pack smoke can overlay an available manifest and serve the optional pack to restore run/attack animation loading.",
    ],
    blockersBeforeExclusion: [],
    requiredBeforeExclusion: [
      "Completed in Round 36: flat run/attack sheets are emitted to output/enemy-animated-art-pack-round36 and excluded from default dist.",
      "Completed in Round 30: default dist enemy_animated_manifest.json points at the optional-pack base URL and marks the pack unavailable for fallback-only demos.",
      "Keep built-dist smoke coverage for both missing optional pack fallback and optional pack available before wider handoff.",
    ],
    actionBreakdown: optionalPackActionRows,
    largestCandidateKinds: [],
  };
}

function classifyEnemyArtFile(enemyDir: string, file: FileFootprint): EnemyArtFileClassification {
  const relativePath = toPosix(path.relative(enemyDir, file.path));
  const parts = relativePath.split("/");
  const fileName = parts[parts.length - 1] ?? relativePath;
  const topLevelRoot = parts.length > 1 ? parts[0] : ".";
  const stem = fileName.replace(/\.[^.]+$/, "");
  const parsed = parseEnemyArtStem(stem);
  return {
    path: toPosix(path.relative(distDir, file.path)),
    fileName,
    topLevelRoot,
    kind: parsed.kind,
    action: parsed.action,
    direction: parsed.direction,
    sizeMb: toMb(file.size),
  };
}

function parseEnemyArtStem(stem: string): Pick<EnemyArtFileClassification, "kind" | "action" | "direction"> {
  if (stem === "enemy_animated_manifest") {
    return { kind: "manifest", action: "manifest", direction: null };
  }
  if (!stem.startsWith("enemy_")) {
    return { kind: "unknown", action: "unclassified", direction: null };
  }

  const body = stem.slice("enemy_".length);
  const packedSheetSuffixes = [
    { suffix: "_attack_sheet", action: "attackSheet" },
    { suffix: "_run_sheet", action: "runSheet" },
    { suffix: "_directions_sheet", action: "directionSheet" },
    { suffix: "_sheet", action: "packedSheet" },
  ] as const satisfies Array<{
    suffix: string;
    action: EnemyArtFileClassification["action"];
  }>;

  for (const { suffix, action } of packedSheetSuffixes) {
    if (body.endsWith(suffix)) {
      return { kind: body.slice(0, -suffix.length), action, direction: null };
    }
  }

  for (const direction of EnemyArtDirections) {
    const suffix = `_${direction}`;
    const runSuffix = `_run_${direction}`;
    const attackSuffix = `_attack_${direction}`;
    if (body.endsWith(runSuffix)) {
      return { kind: body.slice(0, -runSuffix.length), action: "run", direction };
    }
    if (body.endsWith(attackSuffix)) {
      return { kind: body.slice(0, -attackSuffix.length), action: "attack", direction };
    }
    if (body.endsWith(suffix)) {
      return { kind: body.slice(0, -suffix.length), action: "idle", direction };
    }
  }

  return { kind: body || "unknown", action: "legacyStatic", direction: null };
}

function summarizeEnemyKinds(entries: EnemyArtFileClassification[]): EnemyArtKindBreakdown[] {
  const byKind = new Map<string, EnemyArtFileClassification[]>();
  for (const entry of entries) {
    const rows = byKind.get(entry.kind) ?? [];
    rows.push(entry);
    byKind.set(entry.kind, rows);
  }

  return [...byKind.entries()]
    .map(([kind, rows]) => ({
      kind,
      fileCount: rows.length,
      sizeMb: toMbFromRows(rows),
      actions: summarizeGroup(rows, (entry) => entry.action),
      directions: summarizeGroup(
        rows.filter((entry) => entry.direction !== null),
        (entry) => entry.direction ?? "none",
      ),
    }))
    .sort((a, b) => b.sizeMb - a.sizeMb);
}

function summarizeGroup<T extends { sizeMb: number }>(
  entries: T[],
  getId: (entry: T) => string,
): EnemyArtGroupBreakdown[] {
  const rows = new Map<string, T[]>();
  for (const entry of entries) {
    const id = getId(entry);
    const bucket = rows.get(id) ?? [];
    bucket.push(entry);
    rows.set(id, bucket);
  }
  return [...rows.entries()]
    .map(([id, bucket]) => ({
      id,
      fileCount: bucket.length,
      sizeMb: toMbFromRows(bucket),
    }))
    .sort((a, b) => b.sizeMb - a.sizeMb);
}

function toMbFromRows<T extends { sizeMb: number }>(rows: T[]): number {
  return toMb(rows.reduce((sum, entry) => sum + entry.sizeMb * 1024 * 1024, 0));
}

async function directoryStats(dir: string): Promise<DirectoryStats> {
  if (!existsSync(dir)) {
    return { exists: false, fileCount: 0, bytes: 0, sizeMb: 0 };
  }
  const files = await listFiles(dir);
  const bytes = files.reduce((sum, file) => sum + file.size, 0);
  return {
    exists: true,
    fileCount: files.length,
    bytes,
    sizeMb: toMb(bytes),
  };
}

async function collectLargestDirectories(root: string): Promise<FootprintRow[]> {
  if (!existsSync(root)) return [];
  const rows: FootprintRow[] = [];
  await visit(root);
  return rows.sort((a, b) => b.sizeMb - a.sizeMb);

  async function visit(dir: string): Promise<{ bytes: number; fileCount: number }> {
    const entries = await readdir(dir, { withFileTypes: true });
    let bytes = 0;
    let fileCount = 0;
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const child = await visit(fullPath);
        bytes += child.bytes;
        fileCount += child.fileCount;
      } else if (entry.isFile()) {
        const info = await stat(fullPath);
        bytes += info.size;
        fileCount++;
      }
    }
    if (dir !== root) {
      rows.push({
        path: toRelative(dir),
        fileCount,
        sizeMb: toMb(bytes),
      });
    }
    return { bytes, fileCount };
  }
}

async function collectLargestFiles(root: string): Promise<FootprintRow[]> {
  if (!existsSync(root)) return [];
  const files = await listFiles(root);
  return files
    .map((file) => ({
      path: toRelative(file.path),
      sizeMb: toMb(file.size),
    }))
    .sort((a, b) => b.sizeMb - a.sizeMb);
}

async function listFiles(dir: string): Promise<FileFootprint[]> {
  const files: FileFootprint[] = [];
  await visit(dir);
  return files;

  async function visit(current: string) {
    const entries = await readdir(current, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await visit(fullPath);
      } else if (entry.isFile()) {
        const info = await stat(fullPath);
        files.push({ path: fullPath, size: info.size });
      }
    }
  }
}

async function directoryBytes(dir: string): Promise<number> {
  if (!existsSync(dir)) return 0;
  const files = await listFiles(dir);
  return files.reduce((sum, file) => sum + file.size, 0);
}

async function readJsonIfExists<T>(filePath: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

function formatMarkdown(reportData: typeof report): string {
  const lines = [
    "# Round 30 Release Footprint",
    "",
    `Status: ${reportData.status}`,
    `Generated: ${reportData.generatedAt}`,
    "",
    "## Totals",
    "",
    `- Dist: ${reportData.totals.dist.sizeMb} MB (${reportData.totals.dist.fileCount} files)`,
    `- Dist assets: ${reportData.totals.distAssets.sizeMb} MB (${reportData.totals.distAssets.fileCount} files)`,
    `- Public assets source tree: ${reportData.totals.publicAssets.sizeMb} MB`,
    `- Reduction from Round 11 dist: ${reportData.totals.reductionFromRound11Mb} MB`,
    "",
    "## Largest Directories",
    "",
    ...reportData.largestDirectories.map((row) => `- ${row.path}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "## Largest Files",
    "",
    ...reportData.largestFiles.map((row) => `- ${row.path}: ${row.sizeMb} MB`),
    "",
    "## Player Weapon Variant Pack",
    "",
    `- Manifest entries: ${reportData.weaponVariants.manifestEntries}`,
    `- Copied files: ${reportData.weaponVariants.copiedFiles}`,
    `- Unreferenced copied files: ${reportData.weaponVariants.unreferencedFiles.length}`,
    `- Optional source/staging directories in dist: ${reportData.weaponVariants.optionalDirectoriesPresent.length}`,
    "",
    "## Player Art Footprint",
    "",
    `- Total: ${reportData.playerArt.sizeMb} MB (${reportData.playerArt.fileCount} files)`,
    `- Root player files: ${reportData.playerArt.rootFiles.sizeMb} MB (${reportData.playerArt.rootFiles.fileCount} files)`,
    `- Starting weapon variant files: ${reportData.playerArt.weaponVariantFiles.sizeMb} MB (${reportData.playerArt.weaponVariantFiles.fileCount} files)`,
    `- Manifests and previews: ${reportData.playerArt.manifestsAndPreviews.sizeMb} MB (${reportData.playerArt.manifestsAndPreviews.fileCount} files)`,
    "",
    "### Player Art Categories",
    "",
    ...reportData.playerArt.categories.map((row) => `- ${row.id}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### Largest Player Variants",
    "",
    ...reportData.playerArt.variants
      .slice(0, 8)
      .map((row) => `- ${row.variant}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### Largest Starting Weapon Variant Pairs",
    "",
    ...reportData.playerArt.weaponVariantPairs
      .slice(0, 8)
      .map((row) => `- ${row.pair}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### Player Role Lazy-Load Feasibility",
    "",
    `- Status: ${reportData.playerArt.roleSelectionLazyLoadFeasibility.status}`,
    `- Candidate size: ${reportData.playerArt.roleSelectionLazyLoadFeasibility.candidateSizeMb} MB (${reportData.playerArt.roleSelectionLazyLoadFeasibility.candidateFileCount} files)`,
    `- Hypothetical full-split dist: ${reportData.playerArt.roleSelectionLazyLoadFeasibility.hypotheticalFullSplitDistMb} MB`,
    `- Keep in default dist: ${reportData.playerArt.roleSelectionLazyLoadFeasibility.keepInDefaultDist.sizeMb} MB (${reportData.playerArt.roleSelectionLazyLoadFeasibility.keepInDefaultDist.fileCount} files)`,
    `- Default-dist gameplay sheet leaks: ${reportData.playerArt.roleSelectionLazyLoadFeasibility.defaultDistSpritesheetLeaks.fileCount}`,
    `- Optional pack: ${reportData.playerArt.playerArtOptionalPack.path}; ${reportData.playerArt.playerArtOptionalPack.sizeMb} MB (${reportData.playerArt.playerArtOptionalPack.spritesheetFileCount} spritesheets)`,
    `- Optional manifest available: ${reportData.playerArt.playerArtOptionalPack.manifestAvailable === true ? "yes" : "no"}`,
    "",
    "#### Player Current Loading Model",
    "",
    ...reportData.playerArt.roleSelectionLazyLoadFeasibility.currentLoadingModel.map((line) => `- ${line}`),
    "",
    "#### Player Blockers Before Exclusion",
    "",
    ...reportData.playerArt.roleSelectionLazyLoadFeasibility.blockersBeforeExclusion.map((line) => `- ${line}`),
    "",
    "#### Player Required Before Exclusion",
    "",
    ...reportData.playerArt.roleSelectionLazyLoadFeasibility.requiredBeforeExclusion.map((line) => `- ${line}`),
    "",
    "## Background Pack",
    "",
    `- Top-level legacy PNG files: ${reportData.backgrounds.rootPngFiles.length} (${reportData.backgrounds.rootPngSizeMb} MB)`,
    `- Reserve PNG files: ${reportData.backgrounds.reserveFiles.length} (${reportData.backgrounds.reserveSizeMb} MB)`,
    `- Time-of-day WebP files: ${reportData.backgrounds.timeFiles} (${reportData.backgrounds.timeSizeMb} MB)`,
    `- Time-of-day directories in dist: ${reportData.backgrounds.timeDirectories.join(", ")}`,
    `- Missing beta time directories: ${reportData.backgrounds.missingTimeDirectories.length}`,
    `- Unexpected time directories in dist: ${reportData.backgrounds.unexpectedTimeDirectories.length}`,
    `- Reserve manifest present: ${reportData.backgrounds.reserveManifestPresent ? "yes" : "no"}`,
    `- Background time optional pack: ${reportData.backgrounds.backgroundTimeOptionalPack.exists ? "present" : "missing"}; ${reportData.backgrounds.backgroundTimeOptionalPack.copiedMb} MB (${reportData.backgrounds.backgroundTimeOptionalPack.copiedDirectoryCount} directories, ${reportData.backgrounds.backgroundTimeOptionalPack.copiedFileCount} files)`,
    `- Background noon optional pack: ${reportData.backgrounds.backgroundNoonOptionalPack.exists ? "present" : "missing"}; ${reportData.backgrounds.backgroundNoonOptionalPack.copiedMb} MB (${reportData.backgrounds.backgroundNoonOptionalPack.copiedPngCount} PNGs, ${reportData.backgrounds.backgroundNoonOptionalPack.copiedFileCount} files)`,
    "",
    "## VFX Art Footprint",
    "",
    `- Total: ${reportData.vfxArt.sizeMb} MB (${reportData.vfxArt.fileCount} files)`,
    `- Optional-pack readiness: ${reportData.vfxArt.optionalPackReadiness.status}`,
    `- Candidate size: ${reportData.vfxArt.optionalPackReadiness.candidateSizeMb} MB (${reportData.vfxArt.optionalPackReadiness.candidateFileCount} files)`,
    `- Estimated dist if moved later: ${reportData.vfxArt.optionalPackReadiness.estimatedDistIfMovedMb} MB`,
    `- Optional pack: ${reportData.vfxArt.vfxOptionalPack.path}; ${reportData.vfxArt.vfxOptionalPack.sizeMb} MB (${reportData.vfxArt.vfxOptionalPack.imageFileCount} PNGs)`,
    `- Optional manifest available: ${reportData.vfxArt.vfxOptionalPack.manifestAvailable === true ? "yes" : "no"}`,
    `- Default-dist VFX PNG leaks: ${reportData.vfxArt.optionalPackReadiness.defaultDistVfxFiles.fileCount}`,
    `- Deferred VFX spritesheets: ${reportData.vfxArt.optionalPackReadiness.deferredVfxSpritesheetCandidates.sizeMb} MB (${reportData.vfxArt.optionalPackReadiness.deferredVfxSpritesheetCandidates.fileCount} files)`,
    `- Deferred task spritesheets: ${reportData.vfxArt.optionalPackReadiness.deferredTaskSpritesheetCandidates.sizeMb} MB (${reportData.vfxArt.optionalPackReadiness.deferredTaskSpritesheetCandidates.fileCount} files)`,
    `- Startup task images: ${reportData.vfxArt.optionalPackReadiness.startupTaskImageCandidates.sizeMb} MB (${reportData.vfxArt.optionalPackReadiness.startupTaskImageCandidates.fileCount} files)`,
    "",
    "### VFX Categories",
    "",
    ...reportData.vfxArt.categories.map((row) => `- ${row.id}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### VFX Loading Models",
    "",
    ...reportData.vfxArt.loadingModels.map((row) => `- ${row.id}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### Largest VFX Files",
    "",
    ...reportData.vfxArt.largestFiles
      .slice(0, 12)
      .map((row) => `- ${row.path}: ${row.sizeMb} MB (${row.category}/${row.action ?? "none"}/${row.loadingModel})`),
    "",
    "#### VFX Current Loading Model",
    "",
    ...reportData.vfxArt.optionalPackReadiness.currentLoadingModel.map((line) => `- ${line}`),
    "",
    "#### VFX Blockers Before Exclusion",
    "",
    ...reportData.vfxArt.optionalPackReadiness.blockersBeforeExclusion.map((line) => `- ${line}`),
    "",
    "#### VFX Required Before Exclusion",
    "",
    ...reportData.vfxArt.optionalPackReadiness.requiredBeforeExclusion.map((line) => `- ${line}`),
    "",
    "## Enemy Art Footprint",
    "",
    `- Total: ${reportData.enemyArt.sizeMb} MB (${reportData.enemyArt.fileCount} files)`,
    `- Flat runtime root: ${reportData.enemyArt.flatRuntime.sizeMb} MB (${reportData.enemyArt.flatRuntime.fileCount} files)`,
    "",
    "### Enemy Animated Optional Pack",
    "",
    `- Path: ${reportData.enemyAnimatedOptionalPack.path}`,
    `- Status: ${reportData.enemyAnimatedOptionalPack.exists ? "present" : "missing"}`,
    `- Run/attack spritesheets: ${reportData.enemyAnimatedOptionalPack.spritesheetFileCount}`,
    `- Size: ${reportData.enemyAnimatedOptionalPack.sizeMb} MB (${reportData.enemyAnimatedOptionalPack.fileCount} files)`,
    `- Manifest available: ${reportData.enemyAnimatedOptionalPack.manifestAvailable === true ? "yes" : "no"}`,
    "",
    "### Enemy Nested Packs",
    "",
    ...reportData.enemyArt.nestedPacks.map((row) => `- ${row.id}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### Enemy Actions",
    "",
    ...reportData.enemyArt.actions.map((row) => `- ${row.id}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### Largest Enemy Kinds",
    "",
    ...reportData.enemyArt.largestKinds
      .slice(0, 12)
      .map((row) => `- ${row.kind}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### Optional-Pack Candidates",
    "",
    ...reportData.enemyArt.optionalPackCandidates.map(
      (row) => `- ${row.id}: ${row.sizeMb} MB (${row.fileCount} files)`,
    ),
    "",
    "### Runtime Lazy-Load Feasibility",
    "",
    `- Status: ${reportData.enemyArt.runtimeLazyLoadFeasibility.status}`,
    `- Candidate actions: ${reportData.enemyArt.runtimeLazyLoadFeasibility.candidateActions.join(", ")}`,
    `- Candidate size: ${reportData.enemyArt.runtimeLazyLoadFeasibility.candidateSizeMb} MB (${reportData.enemyArt.runtimeLazyLoadFeasibility.candidateFileCount} files)`,
    `- Dist runtime animated files: ${reportData.enemyArt.runtimeLazyLoadFeasibility.distRuntimeAnimatedFiles.sizeMb} MB (${reportData.enemyArt.runtimeLazyLoadFeasibility.distRuntimeAnimatedFiles.fileCount} files)`,
    `- Optional pack file count: ${reportData.enemyArt.runtimeLazyLoadFeasibility.optionalPack.fileCount}`,
    `- Optional pack size: ${reportData.enemyArt.runtimeLazyLoadFeasibility.optionalPack.sizeMb} MB`,
    `- Estimated dist if moved later: ${reportData.enemyArt.runtimeLazyLoadFeasibility.estimatedDistIfMovedMb} MB`,
    `- Idle baseline: ${reportData.enemyArt.runtimeLazyLoadFeasibility.idleBaseline.sizeMb} MB (${reportData.enemyArt.runtimeLazyLoadFeasibility.idleBaseline.fileCount} files)`,
    "",
    "#### Current Loading Model",
    "",
    ...reportData.enemyArt.runtimeLazyLoadFeasibility.currentLoadingModel.map((line) => `- ${line}`),
    "",
    "#### Blockers Before Exclusion",
    "",
    ...reportData.enemyArt.runtimeLazyLoadFeasibility.blockersBeforeExclusion.map((line) => `- ${line}`),
    "",
    "#### Required Before Exclusion",
    "",
    ...reportData.enemyArt.runtimeLazyLoadFeasibility.requiredBeforeExclusion.map((line) => `- ${line}`),
    "",
    "#### Largest Lazy-Load Candidate Kinds",
    "",
    ...reportData.enemyArt.runtimeLazyLoadFeasibility.largestCandidateKinds
      .slice(0, 12)
      .map((row) => `- ${row.kind}: ${row.sizeMb} MB (${row.fileCount} files)`),
    "",
    "### Largest Enemy Files",
    "",
    ...reportData.enemyArt.largestFiles
      .slice(0, 12)
      .map((row) => `- ${row.path}: ${row.sizeMb} MB (${row.kind}/${row.action}/${row.direction ?? "none"})`),
    "",
    reportData.failures.length > 0 ? `Failures: ${reportData.failures.join("; ")}` : "Failures: none",
    "",
  ];
  return `${lines.join("\n")}\n`;
}

function normalizeAssetUrl(url: string): string | null {
  const [withoutQuery] = url.trim().split("?");
  if (!withoutQuery.startsWith("/assets/")) return null;
  if (!/\.(json|tmj|png|webp|svg|mp3|ogg|wav)$/i.test(withoutQuery)) return null;
  return withoutQuery.replace(/\\/g, "/");
}

function toRelative(filePath: string): string {
  return toPosix(path.relative(rootDir, filePath));
}

function toPosix(value: string): string {
  return value.split(path.sep).join("/");
}

function toMb(bytes: number): number {
  return Number((bytes / 1024 / 1024).toFixed(2));
}
