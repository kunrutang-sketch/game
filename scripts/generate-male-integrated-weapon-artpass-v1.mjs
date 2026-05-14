#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const playerDir = path.join(rootDir, "public", "assets", "characters", "player");
const variantDir = path.join(playerDir, "weapon_variants");
const manifestPath = path.join(variantDir, "player_weapon_variants_manifest.json");
const playerManifestPath = path.join(playerDir, "player_manifest.json");
const reviewDir = path.join(rootDir, "output", "ai-art", "player", "review");

const frameSize = 128;
const character = "male";
const weapons = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];
const actions = ["idle", "run", "lightAttack", "heavyAttack"];
const directions = ["down", "downRight", "right", "upRight", "up", "upLeft", "left", "downLeft"];
const frameCounts = {
  idle: 4,
  run: 8,
  lightAttack: 6,
  heavyAttack: 8,
};
const allFrameCounts = {
  idle: 4,
  run: 8,
  lightAttack: 6,
  heavyAttack: 8,
  hurt: 3,
  death: 8,
};

const angleByDirection = {
  right: 0,
  downRight: Math.PI / 4,
  down: Math.PI / 2,
  downLeft: (Math.PI * 3) / 4,
  left: Math.PI,
  upLeft: (-Math.PI * 3) / 4,
  up: -Math.PI / 2,
  upRight: -Math.PI / 4,
};

const colors = {
  outline: "#0c0b0b",
  robeDark: "#171313",
  robe: "#2b2523",
  robeLight: "#5d5651",
  skin: "#d4b08e",
  skinShade: "#8d6850",
  red: "#8f2020",
  redDark: "#4e1113",
  silverDark: "#667079",
  silver: "#cdd5d5",
  silverLight: "#f3f6eb",
  iron: "#6f7375",
  brassDark: "#5a3f1b",
  brass: "#c99b3e",
  brassLight: "#f1d373",
  woodDark: "#33251b",
  wood: "#6a482c",
  woodLight: "#9b6e42",
  whisk: "#e2ece7",
  whiskShade: "#aebeb9",
};

await main();

async function main() {
  await fs.mkdir(variantDir, { recursive: true });
  await fs.mkdir(reviewDir, { recursive: true });

  const playerManifest = JSON.parse(await fs.readFile(playerManifestPath, "utf8"));
  const sourceEntries = new Map(
    playerManifest.entries
      .filter((entry) => actions.includes(entry.action) && directions.includes(entry.direction))
      .map((entry) => [entryKey(entry.action, entry.direction), entry]),
  );
  const sourceFrames = new Map();
  const generatedEntries = [];

  for (const weapon of weapons) {
    for (const action of actions) {
      for (const direction of directions) {
        const frames = await getSourceFrames(sourceFrames, sourceEntries, action, direction);
        const renderedFrames = [];
        for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
          renderedFrames.push(await renderIntegratedFrame(frames[frameIndex], weapon, action, direction, frameIndex));
        }

        const fileName = `player_male_${weapon}_${toSnake(action)}_${toSnake(direction)}_artpass_v1.png`;
        await writeSpritesheet(path.join(variantDir, fileName), renderedFrames);
        generatedEntries.push({
          character,
          weapon,
          action,
          direction,
          url: `/assets/characters/player/weapon_variants/${fileName}`,
          artPass: `gpt-image-2-male-${weapon}-integrated-${action}-v1`,
        });
      }
    }
  }

  await updateWeaponManifest(generatedEntries);
  const coverage = await writeCoverageReport(generatedEntries);
  const previewPath = await writePreviewSheet(generatedEntries);

  console.log(
    JSON.stringify(
      {
        generatedSheets: generatedEntries.length,
        generatedFrames: generatedEntries.reduce((sum, entry) => sum + frameCounts[entry.action], 0),
        manifest: path.relative(rootDir, manifestPath),
        coverage,
        previewPath: path.relative(rootDir, previewPath),
      },
      null,
      2,
    ),
  );
}

async function getSourceFrames(cache, sourceEntries, action, direction) {
  const key = entryKey(action, direction);
  if (cache.has(key)) return cache.get(key);

  const entry = sourceEntries.get(key);
  if (!entry?.url) throw new Error(`Missing player source sheet for ${action}/${direction}`);

  const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
  const expectedFrames = frameCounts[action];
  const meta = await sharp(filePath).metadata();
  if (meta.width !== frameSize * expectedFrames || meta.height !== frameSize) {
    throw new Error(
      `Invalid source sheet ${entry.url}: expected ${frameSize * expectedFrames}x${frameSize}, got ${meta.width}x${
        meta.height
      }`,
    );
  }

  const frames = [];
  for (let frameIndex = 0; frameIndex < expectedFrames; frameIndex += 1) {
    frames.push(
      await sharp(filePath)
        .extract({ left: frameIndex * frameSize, top: 0, width: frameSize, height: frameSize })
        .ensureAlpha()
        .png()
        .toBuffer(),
    );
  }
  cache.set(key, frames);
  return frames;
}

async function renderIntegratedFrame(frame, weapon, action, direction, frameIndex) {
  const cleanedFrame =
    weapon === "sword" ? frame : await removeLegacySwordMetal(frame, action, direction, frameIndex);
  const svg = createIntegratedPoseSvg({ weapon, action, direction, frameIndex });
  return sharp(cleanedFrame)
    .composite([{ input: Buffer.from(svg), left: 0, top: 0 }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function removeLegacySwordMetal(frame, action, direction, frameIndex) {
  const { data, info } = await sharp(frame).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixels = Buffer.from(data);
  const { width, height } = info;
  const progress = frameProgress(action, frameIndex);
  const forward = directionVector(direction);
  const side = leftHandSide(forward);
  const body = getBodyPose(action, direction, progress);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const alpha = pixels[offset + 3];
      if (alpha < 8) continue;

      const red = pixels[offset];
      const green = pixels[offset + 1];
      const blue = pixels[offset + 2];
      const max = Math.max(red, green, blue);
      const min = Math.min(red, green, blue);
      const sat = max - min;
      const brightness = (red + green + blue) / 3;
      const dx = x - body.core.x;
      const dy = y - body.core.y;
      const inBodyCore = dx * dx / 29 ** 2 + dy * dy / 42 ** 2 < 1 || (x > 45 && x < 83 && y > 22 && y < 102);
      const awayFromBody = !inBodyCore || x < 34 || x > 96 || y < 17 || y > 107;
      const likelyBlade = (max > 176 && sat < 64) || (brightness > 145 && sat < 31);
      const likelyAttackSlash = max > 208 && sat < 92;
      const inNativeSwordLane = isNearNativeSwordLane(x, y, body, forward, side, action, progress);

      if (
        (inNativeSwordLane && !inBodyCore) ||
        (likelyBlade && awayFromBody) ||
        (likelyAttackSlash && !inBodyCore) ||
        (likelyBlade && inNativeSwordLane)
      ) {
        pixels[offset + 3] = 0;
      }
    }
  }

  return sharp(pixels, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

function isNearNativeSwordLane(x, y, body, forward, side, action, progress) {
  const hand = add(body.core, add(scale(forward, 4 + 10 * strikeCurve(progress)), scale(side, 13)));
  const strike = strikeCurve(progress);
  const aims =
    action === "idle" || action === "run"
      ? [
          normalize(add(scale(forward, 1.18), scale(side, 0.58))),
          normalize(add(scale(forward, 0.78), scale(side, 1.05))),
          normalize(add(scale(forward, 1.08), scale(side, 0.16))),
        ]
      : [
          normalize(add(scale(forward, 0.65 + strike), scale(side, 1.1 - strike * 1.8))),
          normalize(add(scale(forward, 0.85 + strike * 0.5), scale(side, 0.6 - strike * 1.25))),
        ];
  const length = action === "idle" ? 86 : action === "run" ? 78 : 88;
  const distance = Math.min(...aims.map((aim) => distanceToSegment({ x, y }, hand, add(hand, scale(aim, length)))));
  return distance < (action === "idle" ? 13 : action === "run" ? 14 : 18);
}

function createIntegratedPoseSvg({ weapon, action, direction, frameIndex }) {
  const progress = frameProgress(action, frameIndex);
  const forward = directionVector(direction);
  const side = leftHandSide(forward);
  const body = getBodyPose(action, direction, progress);
  const pose = getWeaponPose(weapon, action, direction, progress, body, forward, side);
  const parts = [];

  if (weapon !== "bell") {
    parts.push(drawBodyLeanAccent(body, forward, side, weapon, action, progress));
  }
  if (weapon === "spear") {
    parts.push(drawSpear(pose, action, progress));
    parts.push(drawTwoHandArms(body, pose.rearGrip, pose.frontGrip, forward, side, "spear"));
  } else if (weapon === "crossbow") {
    parts.push(drawCrossbow(pose, action, progress));
    parts.push(drawTwoHandArms(body, pose.rearGrip, pose.frontGrip, forward, side, "crossbow"));
  } else if (weapon === "bell") {
    parts.push(drawOneHandArm(body, pose.grip, forward, side, "bell", progress));
    parts.push(drawBell(pose, action, progress));
  } else if (weapon === "whisk") {
    parts.push(drawOneHandArm(body, pose.grip, forward, side, "whisk", progress));
    parts.push(drawWhisk(pose, action, progress));
  } else {
    parts.push(drawOneHandArm(body, pose.grip, forward, side, weapon, progress));
    parts.push(weapon === "saber" ? drawSaber(pose, action, progress) : drawSwordTassel(pose, action, progress));
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${frameSize}" height="${frameSize}" viewBox="0 0 ${frameSize} ${frameSize}" shape-rendering="crispEdges">${parts.join("")}</svg>`;
}

function getBodyPose(action, direction, progress) {
  const forward = directionVector(direction);
  const side = leftHandSide(forward);
  const runBob = action === "run" ? Math.sin(progress * Math.PI * 2) * 1.8 : 0;
  const attackPush = action === "lightAttack" ? strikeCurve(progress) * 5 : action === "heavyAttack" ? strikeCurve(progress) * 8 : 0;
  const recovery = action === "heavyAttack" ? Math.max(0, progress - 0.68) * -5 : 0;
  const core = {
    x: 64 + side.x * (action === "run" ? Math.sin(progress * Math.PI * 2) * 1.2 : 0) + forward.x * (attackPush + recovery),
    y: 66 + runBob + forward.y * (attackPush + recovery),
  };
  return {
    core,
    chest: add(core, scale(forward, -8)),
    rightShoulder: add(add(core, scale(forward, -9)), scale(side, 9)),
    leftShoulder: add(add(core, scale(forward, -9)), scale(side, -9)),
  };
}

function getWeaponPose(weapon, action, direction, progress, body, forward, side) {
  const runSwing = action === "run" ? Math.sin(progress * Math.PI * 2) : 0;
  const strike = strikeCurve(progress);

  if (weapon === "sword") {
    const grip = add(body.core, add(scale(forward, 3 + strike * 9), scale(side, 13 + runSwing * 1.2)));
    const dir =
      action === "idle"
        ? normalize(add(scale(forward, 0.74), scale(side, 1.0)))
        : action === "run"
          ? normalize(add(scale(forward, 0.72), scale(side, 0.88 + runSwing * 0.12)))
          : action === "lightAttack"
            ? normalize(add(scale(forward, 0.55 + strike * 0.75), scale(side, 1.08 - strike * 1.75)))
            : normalize(add(scale(forward, 0.35 + strike * 1.1), scale(side, 1.24 - strike * 2.35)));
    return { grip, dir, side, length: action === "heavyAttack" ? 51 : action === "lightAttack" ? 45 : 38 };
  }

  if (weapon === "saber") {
    const grip = add(body.core, add(scale(forward, 3 + strike * 11), scale(side, 17 + runSwing * 2)));
    const dir =
      action === "idle"
        ? normalize(add(scale(forward, 0.72), scale(side, 1.18)))
        : action === "run"
          ? normalize(add(scale(forward, 0.66), scale(side, 1.02 + runSwing * 0.18)))
          : action === "lightAttack"
            ? normalize(add(scale(forward, 0.5 + strike * 0.95), scale(side, 1.28 - strike * 2.05)))
            : normalize(add(scale(forward, 0.18 + strike * 1.2), scale(side, 1.45 - strike * 2.65)));
    return { grip, dir, side, length: action === "heavyAttack" ? 52 : action === "lightAttack" ? 46 : 40 };
  }

  if (weapon === "spear") {
    const shaftDir =
      action === "idle"
        ? normalize(add(scale(forward, 0.82), scale(side, 0.23)))
        : action === "run"
          ? normalize(add(scale(forward, 0.88), scale(side, 0.18 + runSwing * 0.12)))
          : action === "lightAttack"
            ? normalize(add(scale(forward, 1.0), scale(side, 0.06 - strike * 0.12)))
            : normalize(add(scale(forward, 0.25 + strike * 0.22), scale(side, 1.0 - strike * 2.0)));
    const center = add(body.core, add(scale(forward, 9 + strike * 14), scale(side, 1.5 + runSwing * 1.2)));
    const rearGrip = add(center, scale(shaftDir, -9));
    const frontGrip = add(center, scale(shaftDir, 10));
    return {
      center,
      dir: shaftDir,
      rearGrip,
      frontGrip,
      back: add(center, scale(shaftDir, -43)),
      tip: add(center, scale(shaftDir, action === "heavyAttack" ? 66 : 58)),
      side,
    };
  }

  if (weapon === "crossbow") {
    const dir =
      action === "idle"
        ? normalize(add(scale(forward, 0.78), scale(side, 0.18)))
        : action === "run"
          ? normalize(add(scale(forward, 0.72), scale(side, 0.28 + runSwing * 0.12)))
          : normalize(add(scale(forward, 1.0), scale(side, action === "heavyAttack" ? 0.02 : 0.08)));
    const center = add(body.core, add(scale(forward, action === "heavyAttack" ? 18 + strike * 9 : 12 + strike * 5), scale(side, 5)));
    return {
      center,
      dir,
      side: perpendicular(dir),
      rearGrip: add(center, scale(dir, -8)),
      frontGrip: add(center, add(scale(dir, 6), scale(perpendicular(dir), -5))),
    };
  }

  if (weapon === "bell") {
    const raised = action === "heavyAttack";
    const pushed = action === "lightAttack";
    const baseGrip = raised
      ? add(body.chest, add(scale(forward, -11 + strike * 4), scale(side, 14)))
      : pushed
        ? add(body.core, add(scale(forward, 18 + strike * 7), scale(side, 7)))
        : add(body.core, add(scale(forward, 11), scale(side, 14 + runSwing * 1.4)));
    const bellDir = raised ? normalize(add(scale(forward, -0.3), scale(side, 0.2))) : normalize(add(scale(forward, 0.85), scale(side, 0.15)));
    return {
      grip: baseGrip,
      dir: bellDir,
      side,
      bellCenter: add(baseGrip, add(scale(bellDir, raised ? -12 : 14 + Math.sin(progress * Math.PI * 2) * 2), scale(side, raised ? 1 : 3))),
    };
  }

  const dir =
    action === "idle"
      ? normalize(add(scale(forward, 0.74), scale(side, 0.92)))
      : action === "run"
        ? normalize(add(scale(forward, 0.55), scale(side, 0.98 + runSwing * 0.15)))
        : action === "lightAttack"
          ? normalize(add(scale(forward, 0.35 + strike * 0.9), scale(side, 1.1 - strike * 1.9)))
          : normalize(add(scale(forward, 0.12 + strike * 1.1), scale(side, 1.35 - strike * 2.4)));
  const grip = add(body.core, add(scale(forward, 4 + strike * 10), scale(side, 15 + runSwing * 1.2)));
  return { grip, dir, side, length: action === "heavyAttack" ? 46 : action === "lightAttack" ? 39 : 35 };
}

function drawBodyLeanAccent(body, forward, side, weapon, action, progress) {
  const push = action === "heavyAttack" ? 4 : action === "lightAttack" ? 3 : weapon === "spear" ? 2 : 1;
  const p1 = add(body.chest, add(scale(forward, 1), scale(side, 10 + push)));
  const p2 = add(body.core, add(scale(forward, 13), scale(side, 5 + push)));
  const p3 = add(body.core, add(scale(forward, 15), scale(side, -8)));
  const p4 = add(body.chest, add(scale(forward, 0), scale(side, -8)));
  const opacity = weapon === "sword" ? 0.22 : 0.44;
  const sway = action === "run" ? Math.abs(Math.sin(progress * Math.PI * 2)) * 0.12 : 0;
  return `<polygon points="${points([p1, p2, p3, p4])}" fill="${colors.robeDark}" opacity="${(opacity + sway).toFixed(2)}"/>`;
}

function drawOneHandArm(body, grip, forward, side, weapon, progress) {
  const shoulder = weapon === "bell" ? body.rightShoulder : add(body.rightShoulder, scale(side, weapon === "saber" ? 3 : 1));
  const elbowBias = weapon === "crossbow" ? 0 : weapon === "saber" ? 10 : weapon === "bell" ? 7 : 5;
  const elbow = add(mid(shoulder, grip), add(scale(forward, 2), scale(side, elbowBias + Math.sin(progress * Math.PI * 2) * 0.8)));
  return [
    polyline([shoulder, elbow, grip], colors.outline, weapon === "bell" ? 8.5 : 9.5, "round"),
    polyline([shoulder, elbow, grip], colors.robe, weapon === "bell" ? 6.2 : 7.2, "round"),
    polyline([add(shoulder, scale(forward, 1)), add(elbow, scale(forward, 1)), grip], colors.robeLight, 2.1, "round", 0.75),
    circle(grip, 4.2, colors.outline),
    circle(add(grip, scale(forward, 0.5)), 3.0, colors.skin),
    circle(add(grip, scale(side, 2.5)), 1.3, colors.skinShade),
  ].join("");
}

function drawTwoHandArms(body, rearGrip, frontGrip, forward, side, weapon) {
  const rearShoulder = add(body.rightShoulder, scale(side, weapon === "spear" ? 2 : 0));
  const frontShoulder = add(body.leftShoulder, scale(side, weapon === "spear" ? -2 : 0));
  const rearElbow = add(mid(rearShoulder, rearGrip), add(scale(forward, -1), scale(side, weapon === "spear" ? 8 : 5)));
  const frontElbow = add(mid(frontShoulder, frontGrip), add(scale(forward, 3), scale(side, weapon === "spear" ? -8 : -4)));
  return [
    polyline([rearShoulder, rearElbow, rearGrip], colors.outline, 8.8, "round"),
    polyline([frontShoulder, frontElbow, frontGrip], colors.outline, 8.8, "round"),
    polyline([rearShoulder, rearElbow, rearGrip], colors.robe, 6.3, "round"),
    polyline([frontShoulder, frontElbow, frontGrip], colors.robe, 6.3, "round"),
    polyline([rearShoulder, rearElbow, rearGrip], colors.robeLight, 1.9, "round", 0.7),
    polyline([frontShoulder, frontElbow, frontGrip], colors.robeLight, 1.9, "round", 0.7),
    circle(rearGrip, 3.9, colors.outline),
    circle(frontGrip, 3.9, colors.outline),
    circle(rearGrip, 2.8, colors.skin),
    circle(frontGrip, 2.8, colors.skin),
    weapon === "spear" ? redWristCord(frontGrip, side) : "",
  ].join("");
}

function drawSwordTassel(pose, action, progress) {
  const guardA = add(pose.grip, scale(pose.side, -5));
  const guardB = add(pose.grip, scale(pose.side, 5));
  const tasselRoot = add(pose.grip, scale(pose.dir, -4));
  const tasselA = add(tasselRoot, add(scale(pose.dir, -8), scale(pose.side, 5 + Math.sin(progress * Math.PI * 2) * 1.5)));
  const tasselB = add(tasselRoot, add(scale(pose.dir, -11), scale(pose.side, 1)));
  const bladeTip = add(pose.grip, scale(pose.dir, pose.length));
  const bladeBase = add(pose.grip, scale(pose.dir, 4));
  return [
    line(add(pose.grip, scale(pose.dir, -7)), add(pose.grip, scale(pose.dir, 5)), colors.woodDark, 3.2),
    line(guardA, guardB, colors.brassDark, 3.1),
    action === "idle" || action === "run" ? line(bladeBase, bladeTip, colors.silverLight, 2.6) : "",
    line(bladeBase, bladeTip, colors.silverDark, 1.1, "butt", 0.8),
    line(tasselRoot, tasselA, colors.red, 2.2),
    line(tasselRoot, tasselB, colors.redDark, 1.6),
  ].join("");
}

function drawSaber(pose, action, progress) {
  const bladeTip = add(pose.grip, add(scale(pose.dir, pose.length), scale(pose.side, 5)));
  const bladeMid = add(pose.grip, add(scale(pose.dir, pose.length * 0.56), scale(pose.side, 8 + strikeCurve(progress) * 2)));
  const bladeBase = add(pose.grip, scale(pose.dir, 5));
  const backTip = add(bladeTip, scale(pose.side, -5.2));
  const guardA = add(pose.grip, scale(pose.side, -5));
  const guardB = add(pose.grip, scale(pose.side, 5));
  const arc = action === "heavyAttack" ? drawAttackArc(pose.grip, pose.dir, pose.side, 56, progress, colors.silverLight, 0.38) : "";
  return [
    arc,
    `<path d="M ${fmt(bladeBase)} Q ${fmt(bladeMid)} ${fmt(bladeTip)} L ${fmt(backTip)} Q ${fmt(add(pose.grip, add(scale(pose.dir, pose.length * 0.45), scale(pose.side, 2))))} ${fmt(bladeBase)} Z" fill="${colors.iron}" stroke="${colors.outline}" stroke-width="1.2"/>`,
    `<path d="M ${fmt(add(bladeBase, scale(pose.side, 1.6)))} Q ${fmt(add(bladeMid, scale(pose.side, 0.8)))} ${fmt(add(bladeTip, scale(pose.side, -1.5)))}" fill="none" stroke="${colors.silver}" stroke-width="1.6" stroke-linecap="round"/>`,
    line(add(pose.grip, scale(pose.dir, -8)), add(pose.grip, scale(pose.dir, 5)), colors.woodDark, 3.7),
    line(guardA, guardB, colors.brassDark, 3.2),
  ].join("");
}

function drawSpear(pose, action, progress) {
  const tipBase = add(pose.tip, scale(pose.dir, -9));
  const bladeA = add(tipBase, scale(pose.side, 5.4));
  const bladeB = add(tipBase, scale(pose.side, -5.4));
  const tasselRoot = add(tipBase, scale(pose.dir, -2));
  const tassel1 = add(tasselRoot, add(scale(pose.dir, -8), scale(pose.side, 7)));
  const tassel2 = add(tasselRoot, add(scale(pose.dir, -10), scale(pose.side, -6)));
  const arc = action === "heavyAttack" ? drawAttackArc(pose.center, pose.dir, pose.side, 67, progress, colors.red, 0.24) : "";
  return [
    arc,
    line(pose.back, pose.tip, colors.woodDark, 4.2),
    line(pose.back, pose.tip, colors.woodLight, 1.4, "round", 0.95),
    `<polygon points="${points([pose.tip, bladeA, bladeB])}" fill="${colors.silver}" stroke="${colors.silverDark}" stroke-width="1.1"/>`,
    line(tasselRoot, tassel1, colors.red, 2.3),
    line(tasselRoot, tassel2, colors.redDark, 2.1),
  ].join("");
}

function drawCrossbow(pose, action, progress) {
  const bowSide = pose.side;
  const back = add(pose.center, scale(pose.dir, -15));
  const nose = add(pose.center, scale(pose.dir, 28 + (action === "heavyAttack" ? strikeCurve(progress) * 4 : 0)));
  const bowCenter = add(pose.center, scale(pose.dir, 7));
  const bowA = add(bowCenter, scale(bowSide, -19));
  const bowB = add(bowCenter, scale(bowSide, 19));
  const bodyA = add(back, scale(bowSide, -5));
  const bodyB = add(add(pose.center, scale(pose.dir, 12)), scale(bowSide, -6));
  const bodyC = add(add(pose.center, scale(pose.dir, 17)), scale(bowSide, 0));
  const bodyD = add(add(pose.center, scale(pose.dir, 12)), scale(bowSide, 6));
  const bodyE = add(back, scale(bowSide, 5));
  const muzzleFlash =
    action === "lightAttack" && progress > 0.32 && progress < 0.55
      ? `<polygon points="${points([
          add(nose, scale(pose.dir, 3)),
          add(nose, add(scale(pose.dir, 12), scale(bowSide, 4))),
          add(nose, add(scale(pose.dir, 7), scale(bowSide, 0))),
          add(nose, add(scale(pose.dir, 12), scale(bowSide, -4))),
        ])}" fill="${colors.silverLight}" opacity="0.72"/>`
      : "";
  return [
    line(back, nose, colors.outline, 7.2),
    line(back, nose, colors.wood, 5.2),
    `<polygon points="${points([bodyA, bodyB, bodyC, bodyD, bodyE])}" fill="${colors.woodLight}" stroke="${colors.outline}" stroke-width="1.2"/>`,
    line(bowA, bowB, colors.outline, 5.6),
    line(bowA, bowB, colors.woodDark, 3.6),
    line(bowA, nose, colors.silver, 1.3),
    line(bowB, nose, colors.silver, 1.3),
    line(add(pose.center, scale(pose.dir, -1)), add(nose, scale(pose.dir, 7)), colors.silverLight, 1.5),
    muzzleFlash,
  ].join("");
}

function drawBell(pose, action, progress) {
  const wobble = Math.sin(progress * Math.PI * 2) * (action === "run" ? 2.4 : 1.4);
  const center = add(pose.bellCenter, scale(pose.side, wobble));
  const ringTop = add(center, scale(pose.dir, -8));
  const clapper = add(center, scale(pose.dir, 6));
  const burst =
    action === "heavyAttack" && progress > 0.35 && progress < 0.76
      ? [
          line(add(center, scale(pose.side, -16)), add(center, scale(pose.side, -25)), colors.brassLight, 1.4, "round", 0.65),
          line(add(center, scale(pose.side, 16)), add(center, scale(pose.side, 25)), colors.brassLight, 1.4, "round", 0.65),
          line(add(center, scale(pose.dir, -16)), add(center, scale(pose.dir, -25)), colors.brassLight, 1.4, "round", 0.65),
        ].join("")
      : "";
  return [
    line(pose.grip, ringTop, colors.brassDark, 2.6),
    `<ellipse cx="${center.x.toFixed(1)}" cy="${center.y.toFixed(1)}" rx="7.2" ry="8.4" fill="${colors.brass}" stroke="${colors.outline}" stroke-width="1.1"/>`,
    `<path d="M ${(center.x - 6).toFixed(1)} ${(center.y + 2).toFixed(1)} Q ${center.x.toFixed(1)} ${(center.y + 8).toFixed(1)} ${(center.x + 6).toFixed(1)} ${(center.y + 2).toFixed(1)}" fill="none" stroke="${colors.brassLight}" stroke-width="1.4"/>`,
    circle(clapper, 2.0, colors.brassLight),
    burst,
  ].join("");
}

function drawWhisk(pose, action, progress) {
  const handleBack = add(pose.grip, scale(pose.dir, -8));
  const handleEnd = add(pose.grip, scale(pose.dir, 24));
  const brushRoot = add(pose.grip, scale(pose.dir, 27));
  const flow = action === "run" ? Math.sin(progress * Math.PI * 2) * 5 : strikeCurve(progress) * 7;
  const spread = action === "heavyAttack" ? 18 : action === "lightAttack" ? 15 : 11;
  const strands = [];
  for (let index = -4; index <= 4; index += 1) {
    const localSide = index * (spread / 4);
    const tip = add(brushRoot, add(scale(pose.dir, 21 + Math.abs(index) * 1.2 + flow), scale(pose.side, localSide)));
    const control = add(brushRoot, add(scale(pose.dir, 11 + flow * 0.45), scale(pose.side, localSide * 0.52)));
    strands.push(
      `<path d="M ${fmt(brushRoot)} Q ${fmt(control)} ${fmt(tip)}" fill="none" stroke="${
        index % 2 === 0 ? colors.whisk : colors.whiskShade
      }" stroke-width="${index === 0 ? 2.0 : 1.4}" stroke-linecap="round" opacity="0.95"/>`,
    );
  }
  const arc = action === "heavyAttack" ? drawAttackArc(brushRoot, pose.dir, pose.side, 47, progress, colors.whisk, 0.35) : "";
  return [
    arc,
    line(handleBack, handleEnd, colors.outline, 5.0),
    line(handleBack, handleEnd, colors.wood, 3.4),
    line(pose.grip, handleEnd, colors.woodLight, 1.1, "round", 0.9),
    ...strands,
  ].join("");
}

function drawAttackArc(origin, dir, side, radius, progress, color, opacity) {
  const strike = strikeCurve(progress);
  if (strike <= 0.05 || strike >= 0.98) return "";
  const a = add(origin, add(scale(dir, radius * 0.18), scale(side, radius * 0.6)));
  const b = add(origin, add(scale(dir, radius * 0.78), scale(side, radius * (0.46 - strike * 0.72))));
  const c = add(origin, add(scale(dir, radius * 0.88), scale(side, -radius * 0.62)));
  return `<path d="M ${fmt(a)} Q ${fmt(b)} ${fmt(c)}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" opacity="${opacity}"/>`;
}

function redWristCord(point, side) {
  return line(add(point, scale(side, -4)), add(point, scale(side, 4)), colors.red, 1.8);
}

async function writeSpritesheet(outPath, frames) {
  await sharp({
    create: {
      width: frameSize * frames.length,
      height: frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(frames.map((input, index) => ({ input, left: index * frameSize, top: 0 })))
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

async function updateWeaponManifest(generatedEntries) {
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  const generatedByKey = new Map(generatedEntries.map((entry) => [manifestKey(entry), entry]));
  const kept = [];
  const seen = new Set();

  for (const entry of manifest.entries ?? []) {
    const key = manifestKey(entry);
    const replacement = generatedByKey.get(key);
    if (replacement) {
      if (!seen.has(key)) kept.push(replacement);
      seen.add(key);
      continue;
    }
    kept.push(entry);
  }

  for (const entry of generatedEntries) {
    const key = manifestKey(entry);
    if (!seen.has(key)) kept.push(entry);
    seen.add(key);
  }

  const suffix = "gpt-image-2-male-6weapon-integrated-4action-v1";
  manifest.frameSize = frameSize;
  manifest.frameCounts = { ...(manifest.frameCounts ?? allFrameCounts), ...allFrameCounts };
  manifest.artPass = appendArtPass(manifest.artPass, suffix);
  manifest.generatedAt = new Date().toISOString();
  manifest.entries = sortManifestEntries(kept);
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function writeCoverageReport(entries) {
  const invalid = [];
  for (const entry of entries) {
    const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
    const meta = await sharp(filePath).metadata();
    const expectedWidth = frameCounts[entry.action] * frameSize;
    if (meta.width !== expectedWidth || meta.height !== frameSize || meta.channels !== 4) {
      invalid.push({ url: entry.url, expected: `${expectedWidth}x${frameSize}`, got: `${meta.width}x${meta.height}` });
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    character,
    expectedSheets: weapons.length * actions.length * directions.length,
    validSheets: entries.length - invalid.length,
    invalid,
  };
  const reportPath = path.join(reviewDir, "player_male_weapon_integrated_artpass_v1_coverage.json");
  await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  return report;
}

async function writePreviewSheet(entries) {
  const sampleDirections = ["down", "right", "up"];
  const cell = 132;
  const header = 26;
  const width = weapons.length * cell;
  const height = actions.length * sampleDirections.length * cell + header;
  const composites = [
    {
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${header}">${weapons
          .map((weapon, index) => `<text x="${index * cell + 8}" y="18" font-family="Arial" font-size="15" fill="#222">${weapon}</text>`)
          .join("")}</svg>`,
      ),
      left: 0,
      top: 0,
    },
  ];

  for (let row = 0; row < actions.length * sampleDirections.length; row += 1) {
    const action = actions[Math.floor(row / sampleDirections.length)];
    const direction = sampleDirections[row % sampleDirections.length];
    composites.push({
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="22"><text x="8" y="16" font-family="Arial" font-size="13" fill="#333">${action}/${direction}</text></svg>`,
      ),
      left: 0,
      top: header + row * cell,
    });
    for (let col = 0; col < weapons.length; col += 1) {
      const weapon = weapons[col];
      const entry = entries.find((item) => item.weapon === weapon && item.action === action && item.direction === direction);
      const filePath = path.join(rootDir, "public", entry.url.replace(/^\//, ""));
      const frame = await sharp(filePath)
        .extract({ left: Math.min(2, frameCounts[action] - 1) * frameSize, top: 0, width: frameSize, height: frameSize })
        .png()
        .toBuffer();
      composites.push({ input: frame, left: col * cell + 2, top: header + row * cell + 20 });
    }
  }

  const outPath = path.join(reviewDir, "player_male_weapon_integrated_artpass_v1_preview.png");
  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 238, g: 232, b: 212, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath);
  return outPath;
}

function frameProgress(action, frameIndex) {
  const count = frameCounts[action];
  if (count <= 1) return 0;
  return frameIndex / (count - 1);
}

function strikeCurve(progress) {
  const start = 0.15;
  const end = 0.82;
  const value = clamp((progress - start) / (end - start), 0, 1);
  return value * value * (3 - 2 * value);
}

function directionVector(direction) {
  const angle = angleByDirection[direction];
  return normalize({ x: Math.cos(angle), y: Math.sin(angle) });
}

function leftHandSide(forward) {
  return normalize({ x: -forward.y, y: forward.x });
}

function perpendicular(vector) {
  return normalize({ x: -vector.y, y: vector.x });
}

function normalize(vector) {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return { x: vector.x / length, y: vector.y / length };
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

function scale(vector, amount) {
  return { x: vector.x * amount, y: vector.y * amount };
}

function mid(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distanceToSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy || 1;
  const t = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq, 0, 1);
  const projection = { x: a.x + t * dx, y: a.y + t * dy };
  return Math.hypot(point.x - projection.x, point.y - projection.y);
}

function line(a, b, color, width, cap = "round", opacity = 1) {
  return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}" opacity="${opacity}"/>`;
}

function polyline(pointsList, color, width, cap = "round", opacity = 1) {
  return `<polyline points="${points(pointsList)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round" opacity="${opacity}"/>`;
}

function circle(center, radius, color) {
  return `<circle cx="${center.x.toFixed(1)}" cy="${center.y.toFixed(1)}" r="${radius}" fill="${color}"/>`;
}

function points(pointsList) {
  return pointsList.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
}

function fmt(point) {
  return `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
}

function entryKey(action, direction) {
  return `${action}:${direction}`;
}

function manifestKey(entry) {
  return `${entry.character}:${entry.weapon}:${entry.action}:${entry.direction}`;
}

function appendArtPass(value, suffix) {
  const base = typeof value === "string" && value.length > 0 ? value : "player-weapon-variants";
  return base.includes(suffix) ? base : `${base}+${suffix}`;
}

function sortManifestEntries(entries) {
  const characterOrder = new Map([
    ["male", 0],
    ["female", 1],
    ["monk", 2],
    ["nun", 3],
    ["tangmen", 4],
    ["wudu", 5],
    ["unarmed", 90],
  ]);
  const weaponOrder = new Map([
    ...weapons.map((weapon, index) => [weapon, index]),
    ["unarmed", 90],
    ["staff", 91],
  ]);
  const actionOrder = new Map(["idle", "run", "lightAttack", "heavyAttack", "hurt", "death"].map((action, index) => [action, index]));
  const directionOrder = new Map(directions.map((direction, index) => [direction, index]));
  return [...entries].sort((a, b) => {
    return (
      (characterOrder.get(a.character) ?? 100) - (characterOrder.get(b.character) ?? 100) ||
      (weaponOrder.get(a.weapon) ?? 100) - (weaponOrder.get(b.weapon) ?? 100) ||
      (actionOrder.get(a.action) ?? 100) - (actionOrder.get(b.action) ?? 100) ||
      (directionOrder.get(a.direction) ?? 100) - (directionOrder.get(b.direction) ?? 100)
    );
  });
}

function toSnake(value) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}
