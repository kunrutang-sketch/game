import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createRunBalanceSimulationReport,
  formatRunBalanceSimulationMarkdown,
  formatRunBalanceSimulationSummary,
  serializeRunBalanceSimulationReport,
} from "../src/game/RunBalanceSimulation";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const args = parseArgs(process.argv.slice(2));
const outputDir = path.resolve(rootDir, args.outputDir ?? "output");
const jsonPath = path.join(outputDir, "run-balance-simulation.json");
const markdownPath = path.join(outputDir, "run-balance-simulation.md");

await mkdir(outputDir, { recursive: true });

const report = createRunBalanceSimulationReport({ sampleCount: args.sampleCount });
await writeFile(jsonPath, `${serializeRunBalanceSimulationReport(report)}\n`, "utf8");
await writeFile(markdownPath, formatRunBalanceSimulationMarkdown(report), "utf8");

console.log(formatRunBalanceSimulationSummary(report));
console.log(`Wrote ${path.relative(rootDir, jsonPath)} and ${path.relative(rootDir, markdownPath)}`);

function parseArgs(items: string[]): { outputDir?: string; sampleCount?: number } {
  const result: { outputDir?: string; sampleCount?: number } = {};
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (item === "--output-dir" || item === "--outputDir") {
      result.outputDir = items[++index];
    } else if (item === "--samples" || item === "--sample-count" || item === "--sampleCount") {
      const parsed = Number(items[++index]);
      if (Number.isFinite(parsed) && parsed > 0) result.sampleCount = Math.floor(parsed);
    }
  }
  return result;
}
