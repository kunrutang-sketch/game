import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createRunPolishAuditReport,
  formatRunPolishAuditMarkdown,
  formatRunPolishAuditSummary,
} from "../src/game/RunPolishAudit";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const outputDir = path.resolve(rootDir, args.outputDir ?? "output");
  const jsonPath = path.join(outputDir, "run-polish-audit.json");
  const markdownPath = path.join(outputDir, "run-polish-audit.md");

  await mkdir(outputDir, { recursive: true });

  const report = createRunPolishAuditReport();
  const sourceTextAudit = await createSourceTextAudit(rootDir);
  if (sourceTextAudit.suspiciousSamples.length > 0) {
    report.status = "fail";
    report.failures.push(
      `Source text scan found ${sourceTextAudit.suspiciousSamples.length} suspicious mojibake line(s).`,
    );
  }

  const outputReport = { ...report, sourceTextAudit };
  await writeFile(jsonPath, `${JSON.stringify(outputReport, null, 2)}\n`, "utf8");
  await writeFile(
    markdownPath,
    appendSourceTextAuditMarkdown(formatRunPolishAuditMarkdown(report), sourceTextAudit),
    "utf8",
  );

  console.log(formatRunPolishAuditSummary(report));
  console.log(`Wrote ${path.relative(rootDir, jsonPath)} and ${path.relative(rootDir, markdownPath)}`);

  if (report.failures.length > 0) {
    process.exitCode = 1;
  }
}

function parseArgs(items: string[]): { outputDir?: string } {
  const result: { outputDir?: string } = {};
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++i];
    }
  }
  return result;
}

interface SourceTextAudit {
  readonly scannedFileCount: number;
  readonly suspiciousCount: number;
  readonly suspiciousSamples: SourceTextAuditSample[];
}

interface SourceTextAuditSample {
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

const SourceScanRoots = ["src", "scripts"] as const;
const SourceScanExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md"]);
const SourceScanIgnoredDirectories = new Set([".git", "dist", "node_modules", "output"]);
const SourceScanMojibakeNeedles: readonly string[] = [
  "\u951B",
  "\u9225",
  "\u6FB6\u6EC3",
  "\u6FB6\u6EC0",
  "\u7F01\u5806",
  "\u7F01\u582F",
  "\u7A0B\u51B2",
  "\u93C0\u7470",
  "\u6D63\u64BB",
  "\u7039\u6A3F",
  "\u9351\u70D8",
  "\u95C2\u64AE",
  "\u701B\u6AE3",
  "\u6FC2\u56EC",
  "\u6942\u6A40",
  "\u9429\u6977",
  "\u7D31\uE218",
  "\u7027\uE215",
];

async function createSourceTextAudit(projectRoot: string): Promise<SourceTextAudit> {
  const files: string[] = [];
  for (const scanRoot of SourceScanRoots) {
    await collectSourceFiles(path.join(projectRoot, scanRoot), files);
  }

  const suspiciousSamples: SourceTextAuditSample[] = [];
  for (const file of files) {
    const content = await readFile(file, "utf8");
    const lines = content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index++) {
      const text = lines[index];
      if (isLikelySourceMojibake(text)) {
        suspiciousSamples.push({
          file: toPosixPath(path.relative(projectRoot, file)),
          line: index + 1,
          text: text.trim().slice(0, 240),
        });
      }
    }
  }

  return {
    scannedFileCount: files.length,
    suspiciousCount: suspiciousSamples.length,
    suspiciousSamples: suspiciousSamples.slice(0, 40),
  };
}

async function collectSourceFiles(directory: string, result: string[]): Promise<void> {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!SourceScanIgnoredDirectories.has(entry.name)) await collectSourceFiles(fullPath, result);
      continue;
    }
    if (SourceScanExtensions.has(path.extname(entry.name))) result.push(fullPath);
  }
}

function appendSourceTextAuditMarkdown(markdown: string, audit: SourceTextAudit): string {
  const lines = [
    markdown.trimEnd(),
    "",
    "## Source Text Scan",
    "",
    `- Scanned files: ${audit.scannedFileCount}`,
    `- Suspicious source lines: ${audit.suspiciousCount}`,
  ];

  for (const sample of audit.suspiciousSamples.slice(0, 12)) {
    lines.push(`- ${sample.file}:${sample.line}: ${sample.text}`);
  }

  return `${lines.join("\n")}\n`;
}

function isLikelySourceMojibake(text: string): boolean {
  return /[\uFFFD\uE000-\uF8FF]/u.test(text) || SourceScanMojibakeNeedles.some((needle) => text.includes(needle));
}

function toPosixPath(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

await main();
