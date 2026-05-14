import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const rootDir = process.cwd();
const playerDir = path.join(rootDir, "public/assets/characters/player");
const weaponVariantDir = path.join(playerDir, "weapon_variants");

const frameSize = 128;
const actions = ["idle", "run", "lightAttack", "heavyAttack", "hurt", "death"];
const runStrikeActions = ["run", "lightAttack", "heavyAttack"];
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const expectedFrameCounts = {
  idle: 4,
  run: 8,
  lightAttack: 6,
  heavyAttack: 8,
  hurt: 3,
  death: 8,
};

const characters = [
  { id: "default", legacyId: "male", manifest: "player_manifest.json", likelyNativeWeapon: "sword" },
  { id: "female", legacyId: "female", manifest: "player_female_manifest.json", likelyNativeWeapon: null },
  { id: "monk", legacyId: "monk", manifest: "player_monk_manifest.json", likelyNativeWeapon: "unarmed" },
  { id: "nun", legacyId: "nun", manifest: "player_nun_manifest.json", likelyNativeWeapon: "unarmed" },
  { id: "tangmen", legacyId: "tangmen", manifest: "player_tangmen_manifest.json", likelyNativeWeapon: "crossbow" },
  { id: "wudu", legacyId: "wudu", manifest: "player_wudu_manifest.json", likelyNativeWeapon: "bell" },
];

const weapons = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];

const legacyWeaponVariantManifestPath = path.join(weaponVariantDir, "player_weapon_variants_manifest.json");
const legacyWeaponVariantManifest = fs.existsSync(legacyWeaponVariantManifestPath)
  ? JSON.parse(fs.readFileSync(legacyWeaponVariantManifestPath, "utf8"))
  : { entries: [] };
const weaponOverlayManifestPath = path.join(playerDir, "weapons", "player_weapon_art_manifest.json");
const weaponOverlayManifest = fs.existsSync(weaponOverlayManifestPath)
  ? JSON.parse(fs.readFileSync(weaponOverlayManifestPath, "utf8"))
  : { entries: [] };
const weaponOverlayEntries = new Map(
  (weaponOverlayManifest.entries ?? [])
    .filter((entry) => typeof entry.weapon === "string" && typeof entry.url === "string")
    .map((entry) => [entry.weapon, entry]),
);

const imageMetaCache = new Map();

const report = {
  generatedAt: new Date().toISOString(),
  expected: {
    frameSize,
    actions,
    directions,
    expectedFrameCounts,
    completeSheetCountPerCharacterWeapon: actions.length * directions.length,
    completeRunStrikeSheetCountPerCharacterWeapon: runStrikeActions.length * directions.length,
    image2IntegratedRunStrikeRequirement:
      "run, lightAttack, and heavyAttack sheets should use gpt-image-2 integrated character+weapon art.",
  },
  summary: {},
  characters: [],
};

for (const character of characters) {
  const manifestPath = path.join(playerDir, character.manifest);
  const manifest = readJsonIfExists(manifestPath);
  const baseEntries = Array.isArray(manifest?.entries) ? manifest.entries : [];
  const characterRows = [];

  for (const weapon of weapons) {
    const weaponSpecificRows = await getWeaponSpecificRows(character, weapon);
    const baseRows = await getBaseRows(baseEntries);
    const overlay = await getWeaponOverlayRow(weapon);
    const weaponSpecificCoverage = summarizeCoverage(weaponSpecificRows);
    const runStrikeCoverage = summarizeCoverage(
      weaponSpecificRows.filter((row) => runStrikeActions.includes(row.action)),
      runStrikeActions,
    );
    const image2RunStrikeCoverage = summarizeCoverage(
      weaponSpecificRows.filter((row) => runStrikeActions.includes(row.action) && isImage2IntegratedRow(row)),
      runStrikeActions,
    );
    const baseManifestCoverage = summarizeCoverage(baseRows);
    characterRows.push({
      weapon,
      likelyNativeForCharacter: weapon === character.likelyNativeWeapon,
      overlayStatus: overlay?.valid ? "available" : "missing",
      overlayUrl: overlay?.url ?? null,
      weaponSpecificStatus: getCoverageStatus(weaponSpecificCoverage),
      weaponSpecificCompleteSheets: weaponSpecificCoverage.completeSheets,
      expectedSheets: actions.length * directions.length,
      runStrikeStatus: getCoverageStatus(runStrikeCoverage, runStrikeActions),
      runStrikeCompleteSheets: runStrikeCoverage.completeSheets,
      expectedRunStrikeSheets: runStrikeActions.length * directions.length,
      runStrikeAvailableActions: runStrikeCoverage.availableActions,
      runStrikeMissingActions: runStrikeCoverage.missingActions,
      runStrikeMissingSheets: runStrikeCoverage.missingSheets,
      image2RunStrikeStatus: getCoverageStatus(image2RunStrikeCoverage, runStrikeActions),
      image2RunStrikeCompleteSheets: image2RunStrikeCoverage.completeSheets,
      image2RunStrikeAvailableActions: image2RunStrikeCoverage.availableActions,
      image2RunStrikeMissingActions: image2RunStrikeCoverage.missingActions,
      image2RunStrikeMissingSheets: image2RunStrikeCoverage.missingSheets,
      weaponSpecificAvailableActions: weaponSpecificCoverage.availableActions,
      weaponSpecificMissingActions: weaponSpecificCoverage.missingActions,
      weaponSpecificMissingSheets: weaponSpecificCoverage.missingSheets,
      roleManifestStatus: getCoverageStatus(baseManifestCoverage),
      roleManifestCompleteSheets: baseManifestCoverage.completeSheets,
      runtimeUsesWeaponOverlayArt: Boolean(overlay?.valid),
      runtimeUsesFrameSpecificWeaponArt: weaponSpecificCoverage.completeSheets === actions.length * directions.length,
      runtimeHasCompleteRunStrikeWeaponArt:
        runStrikeCoverage.completeSheets === runStrikeActions.length * directions.length,
      image2HasCompleteRunStrikeWeaponArt:
        image2RunStrikeCoverage.completeSheets === runStrikeActions.length * directions.length,
      artSourceBreakdown: summarizeArtSources(weaponSpecificRows),
      notes: getNotes(
        character,
        weapon,
        weaponSpecificRows,
        baseRows,
        weaponSpecificCoverage,
        overlay,
        runStrikeCoverage,
        image2RunStrikeCoverage,
      ),
      sources: [...new Set([...weaponSpecificRows.map((row) => row.source), overlay?.source].filter(Boolean))],
    });
  }

  report.characters.push({
    id: character.id,
    legacyId: character.legacyId,
    manifest: character.manifest,
    likelyNativeWeapon: character.likelyNativeWeapon,
    weapons: characterRows,
  });
}

report.summary = summarizeReport(report.characters);

const json = JSON.stringify(report, null, 2);
const outPath = getOutPath();
if (outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${json}\n`, "utf8");
} else {
  console.log(json);
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

async function getBaseRows(entries) {
  const rows = [];
  for (const entry of entries) {
    if (!isExpectedEntry(entry)) continue;
    const meta = await getImageMeta(entry.url);
    rows.push({
      action: entry.action,
      direction: entry.direction,
      url: entry.url,
      source: "character-manifest",
      artPass: entry.artPass ?? null,
      valid: isValidSheet(entry.action, meta),
      meta,
    });
  }
  return rows;
}

async function getWeaponSpecificRows(character, weapon) {
  const rows = [];
  for (const entry of legacyWeaponVariantManifest.entries ?? []) {
    if (
      entry.character !== character.legacyId ||
      entry.weapon !== weapon ||
      !isExpectedEntry(entry) ||
      typeof entry.url !== "string"
    ) {
      continue;
    }
    const meta = await getImageMeta(entry.url);
    rows.push({
      action: entry.action,
      direction: entry.direction,
      url: entry.url,
      source: "weapon-variants-manifest",
      artPass: entry.artPass ?? legacyWeaponVariantManifest.artPass ?? null,
      valid: isValidSheet(entry.action, meta),
      meta,
    });
  }
  return rows;
}

async function getWeaponOverlayRow(weapon) {
  const entry = weaponOverlayEntries.get(weapon);
  if (!entry) return null;
  const meta = await getImageMeta(entry.url);
  return {
    weapon,
    url: entry.url,
    source: "weapon-overlay-manifest",
    valid: meta.exists && meta.width === frameSize && meta.height === frameSize,
    meta,
  };
}

function isExpectedEntry(entry) {
  return actions.includes(entry?.action) && directions.includes(entry?.direction);
}

async function getImageMeta(url) {
  if (imageMetaCache.has(url)) return imageMetaCache.get(url);
  const filePath = path.join(rootDir, "public", url.replace(/^\//, ""));
  if (!fs.existsSync(filePath)) {
    const missing = { exists: false, width: 0, height: 0, frames: 0 };
    imageMetaCache.set(url, missing);
    return missing;
  }
  const meta = await sharp(filePath).metadata();
  const result = {
    exists: true,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    frames: (meta.width ?? 0) / frameSize,
  };
  imageMetaCache.set(url, result);
  return result;
}

function isValidSheet(action, meta) {
  return (
    meta.exists &&
    meta.height === frameSize &&
    meta.width === frameSize * expectedFrameCounts[action] &&
    meta.frames === expectedFrameCounts[action]
  );
}

function summarizeCoverage(rows, coverageActions = actions) {
  const validKeys = new Set(rows.filter((row) => row.valid).map((row) => `${row.action}:${row.direction}`));
  const missingSheets = [];
  const availableActions = [];
  const missingActions = [];

  for (const action of coverageActions) {
    const actionKeys = directions.map((direction) => `${action}:${direction}`);
    const complete = actionKeys.every((key) => validKeys.has(key));
    if (complete) {
      availableActions.push(action);
    } else {
      missingActions.push(action);
      for (const direction of directions) {
        const key = `${action}:${direction}`;
        if (!validKeys.has(key)) missingSheets.push({ action, direction });
      }
    }
  }

  return {
    completeSheets: validKeys.size,
    availableActions,
    missingActions,
    missingSheets,
  };
}

function getCoverageStatus(coverage, coverageActions = actions) {
  if (coverage.completeSheets === coverageActions.length * directions.length) return "complete";
  if (coverage.completeSheets > 0) return "partial";
  return "missing";
}

function summarizeArtSources(rows) {
  const summary = {};
  for (const row of rows) {
    const source = getArtSourceKind(row);
    summary[source] ??= { sheets: 0, validSheets: 0, actions: {} };
    summary[source].sheets += 1;
    if (row.valid) summary[source].validSheets += 1;
    summary[source].actions[row.action] = (summary[source].actions[row.action] ?? 0) + 1;
  }
  return summary;
}

function getArtSourceKind(row) {
  const artPass = typeof row.artPass === "string" ? row.artPass.toLowerCase() : "";
  if (isImage2IntegratedRow(row)) return "gpt-image-2-integrated";
  if (artPass.includes("local-frame-baked") || row.url.includes("_baked_")) return "local-baked";
  if (artPass.includes("restored")) return "restored-integrated";
  if (artPass.length > 0) return "other-artpass";
  return "unlabeled";
}

function isImage2IntegratedRow(row) {
  const artPass = typeof row.artPass === "string" ? row.artPass.toLowerCase() : "";
  return artPass.includes("gpt-image-2") && artPass.includes("integrated");
}

function getNotes(
  character,
  weapon,
  weaponSpecificRows,
  baseRows,
  coverage,
  overlay,
  runStrikeCoverage,
  image2Coverage,
) {
  const notes = [];
  if (overlay?.valid) {
    notes.push("Runtime weapon overlay art is available for this weapon and applies to every character.");
  }
  if (weaponSpecificRows.length > 0) {
    notes.push("Has frame-specific weapon spritesheet entries.");
  }
  if (baseRows.length > 0) {
    notes.push(
      "A generic character manifest exists and is used only as fallback when no matching weapon-specific sheet exists.",
    );
  }
  if (coverage.completeSheets > 0 && coverage.completeSheets < actions.length * directions.length) {
    notes.push("Partial coverage is not enough for runtime weapon-specific switching.");
  }
  if (runStrikeCoverage.completeSheets === runStrikeActions.length * directions.length) {
    notes.push("Runtime run/lightAttack/heavyAttack sheets have valid frame counts for all 8 directions.");
  }
  if (image2Coverage.completeSheets === runStrikeActions.length * directions.length) {
    notes.push("Run/lightAttack/heavyAttack are backed by gpt-image-2 integrated character+weapon sheets.");
  } else if (runStrikeCoverage.completeSheets === runStrikeActions.length * directions.length) {
    notes.push("Run/lightAttack/heavyAttack are runtime-complete, but gpt-image-2 integrated art is incomplete.");
  }
  if (character.likelyNativeWeapon === weapon) {
    notes.push(
      "This weapon appears to match the character's native/generic fantasy and now also has an explicit weapon-specific asset set.",
    );
  }
  return notes;
}

function summarizeReport(characters) {
  const rows = characters.flatMap((character) =>
    character.weapons.map((weapon) => ({
      character: character.id,
      weapon: weapon.weapon,
      likelyNativeForCharacter: weapon.likelyNativeForCharacter,
      status: weapon.weaponSpecificStatus,
      overlayStatus: weapon.overlayStatus,
      completeSheets: weapon.weaponSpecificCompleteSheets,
      runtimeRunStrikeStatus: weapon.runStrikeStatus,
      image2RunStrikeStatus: weapon.image2RunStrikeStatus,
      image2RunStrikeCompleteSheets: weapon.image2RunStrikeCompleteSheets,
    })),
  );
  return {
    totalCharacterWeaponPairs: rows.length,
    overlayCoveredPairs: rows.filter((row) => row.overlayStatus === "available").length,
    completePairs: rows.filter((row) => row.status === "complete").length,
    partialPairs: rows.filter((row) => row.status === "partial").length,
    missingPairs: rows.filter((row) => row.status === "missing").length,
    likelyNativePairsComplete: rows.filter((row) => row.likelyNativeForCharacter && row.status === "complete").length,
    likelyNativePairsPartial: rows.filter((row) => row.likelyNativeForCharacter && row.status === "partial").length,
    likelyNativePairsMissing: rows.filter((row) => row.likelyNativeForCharacter && row.status === "missing").length,
    runtimeRunStrikeCompletePairs: rows.filter((row) => row.runtimeRunStrikeStatus === "complete").length,
    image2RunStrikeCompletePairs: rows.filter((row) => row.image2RunStrikeStatus === "complete").length,
    image2RunStrikePartialPairs: rows.filter((row) => row.image2RunStrikeStatus === "partial").length,
    image2RunStrikeMissingPairs: rows.filter((row) => row.image2RunStrikeStatus === "missing").length,
  };
}

function getOutPath() {
  const index = process.argv.indexOf("--out");
  if (index < 0) return null;
  const value = process.argv[index + 1];
  return value ? path.resolve(rootDir, value) : null;
}
