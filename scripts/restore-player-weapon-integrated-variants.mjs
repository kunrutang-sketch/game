#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const variantDir = path.join(rootDir, "public", "assets", "characters", "player", "weapon_variants");
const manifestPath = path.join(variantDir, "player_weapon_variants_manifest.json");
const filePattern =
  /^player_(?<character>[^_]+)_(?<weapon>[^_]+)_(?<action>idle|run|light_attack|heavy_attack|hurt|death)_(?<direction>down|down_right|right|up_right|up|up_left|left|down_left)_(?<kind>artpass|integrated)_v(?<version>\d+)\.png$/;

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const candidates = new Map();

for (const fileName of fs.readdirSync(variantDir)) {
  const match = filePattern.exec(fileName);
  if (!match?.groups) continue;
  const entryKey = [
    match.groups.character,
    match.groups.weapon,
    fromSnake(match.groups.action),
    fromSnake(match.groups.direction),
  ].join(":");
  const candidate = {
    fileName,
    url: `/assets/characters/player/weapon_variants/${fileName}`,
    kind: match.groups.kind,
    version: Number(match.groups.version),
  };
  const current = candidates.get(entryKey);
  if (!current || compareCandidate(candidate, current) > 0) {
    candidates.set(entryKey, candidate);
  }
}

let restored = 0;
for (const entry of manifest.entries ?? []) {
  const entryKey = [entry.character, entry.weapon, entry.action, entry.direction].join(":");
  const candidate = candidates.get(entryKey);
  if (!candidate || entry.url === candidate.url) continue;
  entry.url = candidate.url;
  entry.artPass = `${candidate.kind}-weapon-variant-v${candidate.version}`;
  restored++;
}

if (restored > 0) {
  manifest.artPass = appendArtPassSuffix(manifest.artPass, "restored-existing-integrated");
  manifest.generatedAt = new Date().toISOString();
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

console.log(
  JSON.stringify(
    {
      candidates: candidates.size,
      restored,
      manifest: path.relative(rootDir, manifestPath),
    },
    null,
    2,
  ),
);

function compareCandidate(left, right) {
  const kindScore = (candidate) => (candidate.kind === "integrated" ? 2 : 1);
  return kindScore(left) - kindScore(right) || left.version - right.version;
}

function appendArtPassSuffix(value, suffix) {
  const text = typeof value === "string" && value.length > 0 ? value : "player-weapon-variants";
  return text.includes(suffix) ? text : `${text}+${suffix}`;
}

function fromSnake(value) {
  return value.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}
