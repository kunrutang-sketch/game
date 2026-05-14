/* global window */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const { chromium } = await importPlaywright();

const baseUrl = getArg("--url") ?? "http://127.0.0.1:5173";
const outputDir = path.resolve(process.cwd(), getArg("--output-dir") ?? "output/player-weapon-overlay-matrix");
const characters = ["default", "female", "monk", "nun", "tangmen", "wudu"];
const weapons = ["sword", "saber", "spear", "crossbow", "bell", "whisk"];
const cropSize = 220;
const scale = 2;

fs.mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push({ type: "console", text: msg.text() });
});
page.on("pageerror", (error) => errors.push({ type: "pageerror", text: String(error) }));

const matrixRows = [];
const stateRows = [];
for (const character of characters) {
  await page.goto(`${baseUrl}/?player=${character}`, { waitUntil: "domcontentloaded" });
  await waitForReady(page);
  await page.evaluate(() => window.__inkWuxiaTest.restartRunWithSeed(90210, 1, true));
  await waitForMode(page, (mode) => mode !== "booting");
  await page.evaluate(() => window.__inkWuxiaTest.clearEnemies());

  const rowImages = [];
  for (const weapon of weapons) {
    const result = await page.evaluate((nextWeapon) => {
      window.__inkWuxiaTest.setPlayerWeapon(nextWeapon);
      window.__inkWuxiaTest.setPlayerState("idle");
      window.__inkWuxiaTest.clearEnemies();
      return window.render_game_to_text();
    }, weapon);
    const state = JSON.parse(result);
    stateRows.push({ character, weapon, renderedWeapon: state.player?.weapon ?? null, mode: state.mode });
    if (state.player?.weapon !== weapon) {
      throw new Error(`Weapon mismatch for ${character}/${weapon}: ${state.player?.weapon}`);
    }
    await page.evaluate(async () => {
      if (typeof window.advanceTime === "function") await window.advanceTime(200);
    });
    const canvas = await page.$("canvas");
    if (!canvas) throw new Error("Canvas not found");
    const screenshot = await canvas.screenshot({ type: "png" });
    const meta = await sharp(screenshot).metadata();
    const left = Math.max(0, Math.round((meta.width ?? 1280) / 2 - cropSize / 2));
    const top = Math.max(0, Math.round((meta.height ?? 720) / 2 - cropSize / 2));
    const crop = await sharp(screenshot)
      .extract({ left, top, width: cropSize, height: cropSize })
      .resize(cropSize * scale, cropSize * scale, { kernel: "nearest" })
      .png()
      .toBuffer();
    rowImages.push(crop);
  }
  const rowPath = path.join(outputDir, `${character}-weapons.png`);
  await writeContactSheet(rowPath, rowImages, weapons.length, 1);
  matrixRows.push(rowImages);
}

const allCrops = matrixRows.flat();
const matrixPath = path.join(outputDir, "all-character-weapons.png");
await writeContactSheet(matrixPath, allCrops, weapons.length, characters.length);
fs.writeFileSync(path.join(outputDir, "states.json"), `${JSON.stringify(stateRows, null, 2)}\n`, "utf8");
if (errors.length > 0) {
  fs.writeFileSync(path.join(outputDir, "errors.json"), `${JSON.stringify(errors, null, 2)}\n`, "utf8");
  throw new Error(`Browser errors detected: ${errors.length}`);
}

await browser.close();
console.log(JSON.stringify({ matrix: matrixPath, states: stateRows.length, characters, weapons }, null, 2));

async function waitForReady(targetPage) {
  await targetPage.waitForFunction(
    () => typeof window.render_game_to_text === "function" && typeof window.__inkWuxiaTest?.setPlayerWeapon === "function",
    null,
    { timeout: 30000 },
  );
  await waitForMode(targetPage, (mode) => mode !== "booting");
}

async function waitForMode(targetPage, predicate) {
  await targetPage.waitForFunction(
    (predicateSource) => {
      const parsed = JSON.parse(window.render_game_to_text());
      return Function("mode", `return (${predicateSource})(mode);`)(parsed.mode);
    },
    predicate.toString(),
    { timeout: 30000 },
  );
}

async function writeContactSheet(outPath, images, columns, rows) {
  const cellSize = cropSize * scale;
  const composites = images.map((input, index) => ({
    input,
    left: (index % columns) * cellSize,
    top: Math.floor(index / columns) * cellSize,
  }));
  await sharp({
    create: {
      width: columns * cellSize,
      height: rows * cellSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath);
}

function getArg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

async function importPlaywright() {
  try {
    return await import("playwright");
  } catch {
    const bundledPath = path.join(
      process.env.USERPROFILE ?? "C:/Users/111",
      ".codex",
      "skills",
      "develop-web-game",
      "node_modules",
      "playwright",
      "index.mjs",
    );
    return import(pathToFileURL(bundledPath).href);
  }
}
