import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import type { EnemyKind } from "../src/config/GameConfig";
import {
  EnemyArtKinds,
  EnemyAttackFrameCount,
  EnemyDirections,
  EnemyFrameSize,
  EnemyRunFrameCount,
  getEnemyAttackSpritesheetUrl,
  getEnemyRunSpritesheetUrl,
  getEnemyTextureUrl,
  type EnemyDirection,
} from "../src/assets/EnemyArt";

type MatrixActionId = "idle" | "run" | "attack";

interface MatrixActionConfig {
  readonly id: MatrixActionId;
  readonly label: string;
  readonly frameCount: number;
  readonly frameIndex: number;
  readonly urlFor: (kind: EnemyKind, direction: EnemyDirection) => string;
}

interface MatrixAssetRecord {
  readonly kind: EnemyKind;
  readonly direction: EnemyDirection;
  readonly action: MatrixActionId;
  readonly file: string;
  readonly absolutePath: string;
  readonly ok: boolean;
  readonly reason?: string;
  readonly width?: number;
  readonly height?: number;
}

interface CompositeLayer {
  readonly input: Buffer;
  readonly left: number;
  readonly top: number;
}

interface MatrixExportReport {
  readonly generatedAt: string;
  readonly enemyKindCount: number;
  readonly directionCount: number;
  readonly actionCount: number;
  readonly expectedAssetCount: number;
  readonly presentAssetCount: number;
  readonly missingAssetCount: number;
  readonly invalidAssetCount: number;
  readonly outputImage: string;
  readonly missingAssets: readonly MatrixAssetSummary[];
  readonly invalidAssets: readonly MatrixAssetSummary[];
}

interface MatrixAssetSummary {
  readonly kind: EnemyKind;
  readonly direction: EnemyDirection;
  readonly action: MatrixActionId;
  readonly file: string;
  readonly reason?: string;
  readonly width?: number;
  readonly height?: number;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? "output");
const cellSize = args.cellSize ?? 64;
const outputImagePath = path.join(outputDir, "enemy-action-matrix.png");
const outputJsonPath = path.join(outputDir, "enemy-action-matrix.json");

const MatrixActions: readonly MatrixActionConfig[] = [
  {
    id: "idle",
    label: "idle",
    frameCount: 1,
    frameIndex: 0,
    urlFor: getEnemyTextureUrl,
  },
  {
    id: "run",
    label: "run f2",
    frameCount: EnemyRunFrameCount,
    frameIndex: Math.min(1, EnemyRunFrameCount - 1),
    urlFor: getEnemyRunSpritesheetUrl,
  },
  {
    id: "attack",
    label: "attack f4",
    frameCount: EnemyAttackFrameCount,
    frameIndex: Math.max(0, EnemyAttackFrameCount - 1),
    urlFor: getEnemyAttackSpritesheetUrl,
  },
];

const DirectionLabels: Record<EnemyDirection, string> = {
  down: "D",
  downRight: "DR",
  right: "R",
  upRight: "UR",
  up: "U",
  upLeft: "UL",
  left: "L",
  downLeft: "DL",
};

await mkdir(outputDir, { recursive: true });
const report = await exportEnemyActionMatrix();
await writeFile(outputJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

const summary = `Enemy action matrix ${report.missingAssetCount + report.invalidAssetCount === 0 ? "PASS" : "FAIL"} | ${report.presentAssetCount}/${report.expectedAssetCount} assets | wrote ${toPosixPath(path.relative(rootDir, outputImagePath))}`;
console.log(summary);
console.log(`Wrote ${toPosixPath(path.relative(rootDir, outputJsonPath))}`);

if (report.missingAssetCount > 0 || report.invalidAssetCount > 0) {
  process.exitCode = 1;
}

async function exportEnemyActionMatrix(): Promise<MatrixExportReport> {
  const layout = createLayout(cellSize);
  const svg = createBaseSvg(layout);
  const composites: CompositeLayer[] = [];
  const records: MatrixAssetRecord[] = [];

  for (let rowIndex = 0; rowIndex < EnemyArtKinds.length; rowIndex++) {
    const kind = EnemyArtKinds[rowIndex];
    for (let actionIndex = 0; actionIndex < MatrixActions.length; actionIndex++) {
      const action = MatrixActions[actionIndex];
      for (let directionIndex = 0; directionIndex < EnemyDirections.length; directionIndex++) {
        const direction = EnemyDirections[directionIndex];
        const record = await inspectMatrixAsset(kind, direction, action);
        records.push(record);
        composites.push({
          input: record.ok
            ? await renderAssetFrame(record.absolutePath, action, cellSize)
            : createPlaceholderCell(cellSize),
          left: getCellX(layout, actionIndex, directionIndex),
          top: getCellY(layout, rowIndex),
        });
      }
    }
  }

  await sharp(Buffer.from(svg)).composite(composites).png().toFile(outputImagePath);

  const missingAssets = records.filter((record) => !record.ok && record.reason === "missing");
  const invalidAssets = records.filter((record) => !record.ok && record.reason !== "missing");

  return {
    generatedAt: new Date().toISOString(),
    enemyKindCount: EnemyArtKinds.length,
    directionCount: EnemyDirections.length,
    actionCount: MatrixActions.length,
    expectedAssetCount: records.length,
    presentAssetCount: records.filter((record) => record.ok).length,
    missingAssetCount: missingAssets.length,
    invalidAssetCount: invalidAssets.length,
    outputImage: toPosixPath(path.relative(rootDir, outputImagePath)),
    missingAssets: missingAssets.map(toAssetSummary),
    invalidAssets: invalidAssets.map(toAssetSummary),
  };
}

async function inspectMatrixAsset(
  kind: EnemyKind,
  direction: EnemyDirection,
  action: MatrixActionConfig,
): Promise<MatrixAssetRecord> {
  const url = action.urlFor(kind, direction);
  const absolutePath = path.join(rootDir, "public", url.replace(/^\//, ""));
  const file = toPosixPath(path.relative(rootDir, absolutePath));
  const expectedWidth = EnemyFrameSize * action.frameCount;
  const expectedHeight = EnemyFrameSize;

  if (!existsSync(absolutePath)) {
    return { kind, direction, action: action.id, file, absolutePath, ok: false, reason: "missing" };
  }

  const metadata = await sharp(absolutePath).metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  const ok = width === expectedWidth && height === expectedHeight;
  return {
    kind,
    direction,
    action: action.id,
    file,
    absolutePath,
    ok,
    reason: ok ? undefined : `expected ${expectedWidth}x${expectedHeight}`,
    width,
    height,
  };
}

async function renderAssetFrame(filePath: string, action: MatrixActionConfig, size: number): Promise<Buffer> {
  const frame = sharp(filePath).extract({
    left: action.frameIndex * EnemyFrameSize,
    top: 0,
    width: EnemyFrameSize,
    height: EnemyFrameSize,
  });

  return frame
    .resize({
      width: size,
      height: size,
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();
}

function createPlaceholderCell(size: number): Buffer {
  return Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="5" fill="#3d1f1f" stroke="#b94a3d" stroke-width="2"/>
  <path d="M${size * 0.28} ${size * 0.28} L${size * 0.72} ${size * 0.72} M${size * 0.72} ${size * 0.28} L${size * 0.28} ${size * 0.72}" stroke="#f4d6c9" stroke-width="4" stroke-linecap="round"/>
  <text x="${size / 2}" y="${size - 8}" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" fill="#f4d6c9">MISS</text>
</svg>`);
}

function createLayout(size: number) {
  const labelWidth = 220;
  const gap = 6;
  const groupGap = 16;
  const headerHeight = 96;
  const rowHeight = size + 14;
  const groupWidth = EnemyDirections.length * size + (EnemyDirections.length - 1) * gap;
  const width = labelWidth + MatrixActions.length * groupWidth + (MatrixActions.length - 1) * groupGap + 24;
  const height = headerHeight + EnemyArtKinds.length * rowHeight + 18;

  return { labelWidth, gap, groupGap, headerHeight, rowHeight, groupWidth, width, height, size };
}

function createBaseSvg(layout: ReturnType<typeof createLayout>): string {
  const cells: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">`,
    `<rect width="${layout.width}" height="${layout.height}" fill="#f5efe3"/>`,
    `<text x="24" y="32" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#17130e">Enemy action matrix</text>`,
    `<text x="24" y="56" font-family="Arial, sans-serif" font-size="12" fill="#645847">${EnemyArtKinds.length} kinds - 8 directions - idle / run / attack</text>`,
  ];

  for (let actionIndex = 0; actionIndex < MatrixActions.length; actionIndex++) {
    const x = layout.labelWidth + actionIndex * (layout.groupWidth + layout.groupGap);
    cells.push(
      `<text x="${x}" y="54" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#2f261b">${escapeXml(MatrixActions[actionIndex].label)}</text>`,
    );
    for (let directionIndex = 0; directionIndex < EnemyDirections.length; directionIndex++) {
      const labelX = getCellX(layout, actionIndex, directionIndex) + layout.size / 2;
      cells.push(
        `<text x="${labelX}" y="82" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" fill="#7a6c5a">${DirectionLabels[EnemyDirections[directionIndex]]}</text>`,
      );
    }
  }

  for (let rowIndex = 0; rowIndex < EnemyArtKinds.length; rowIndex++) {
    const rowY = layout.headerHeight + rowIndex * layout.rowHeight;
    const rowFill = rowIndex % 2 === 0 ? "#fffaf0" : "#ece3d3";
    cells.push(
      `<rect x="12" y="${rowY}" width="${layout.width - 24}" height="${layout.rowHeight}" rx="6" fill="${rowFill}"/>`,
    );
    cells.push(
      `<text x="24" y="${rowY + 29}" font-family="Arial, sans-serif" font-size="11" fill="#8a7258">${String(rowIndex + 1).padStart(2, "0")}</text>`,
    );
    cells.push(
      `<text x="56" y="${rowY + 29}" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#241d16">${escapeXml(humanizeKind(EnemyArtKinds[rowIndex]))}</text>`,
    );
    cells.push(
      `<text x="56" y="${rowY + 50}" font-family="Arial, sans-serif" font-size="10" fill="#7a6c5a">${escapeXml(EnemyArtKinds[rowIndex])}</text>`,
    );

    for (let actionIndex = 0; actionIndex < MatrixActions.length; actionIndex++) {
      for (let directionIndex = 0; directionIndex < EnemyDirections.length; directionIndex++) {
        const x = getCellX(layout, actionIndex, directionIndex);
        const y = getCellY(layout, rowIndex);
        cells.push(
          `<rect x="${x}" y="${y}" width="${layout.size}" height="${layout.size}" rx="6" fill="#17130e" opacity="0.08"/>`,
        );
      }
    }
  }

  cells.push("</svg>");
  return cells.join("\n");
}

function getCellX(layout: ReturnType<typeof createLayout>, actionIndex: number, directionIndex: number): number {
  const groupX = layout.labelWidth + actionIndex * (layout.groupWidth + layout.groupGap);
  return groupX + directionIndex * (layout.size + layout.gap);
}

function getCellY(layout: ReturnType<typeof createLayout>, rowIndex: number): number {
  return layout.headerHeight + rowIndex * layout.rowHeight + 7;
}

function toAssetSummary(record: MatrixAssetRecord): MatrixAssetSummary {
  return {
    kind: record.kind,
    direction: record.direction,
    action: record.action,
    file: record.file,
    reason: record.reason,
    width: record.width,
    height: record.height,
  };
}

function parseArgs(items: string[]): { outputDir?: string; cellSize?: number } {
  const result: { outputDir?: string; cellSize?: number } = {};
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++index];
    } else if (item === "--cell-size" || item === "--cellSize") {
      const parsed = Number(items[++index]);
      if (Number.isFinite(parsed) && parsed >= 48 && parsed <= 128) result.cellSize = Math.round(parsed);
    }
  }
  return result;
}

function humanizeKind(kind: string): string {
  return kind.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function toPosixPath(filePath: string): string {
  return filePath.split(path.sep).join("/");
}
