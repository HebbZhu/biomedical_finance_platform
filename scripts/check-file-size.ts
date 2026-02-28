import fs from "node:fs";
import path from "node:path";

type Baseline = {
  limits: Record<string, number>;
};

const baselinePath = path.join(
  process.cwd(),
  "quality",
  "file-size-baseline.json",
);
const updateBaseline = process.argv.includes("--update-baseline");

if (!fs.existsSync(baselinePath) && !updateBaseline) {
  throw new Error(
    `Missing baseline: ${baselinePath}. Run: pnpm check:file-size -- --update-baseline`,
  );
}

const defaultTargets = [
  "server/routes.ts",
  "client/src/components/ValuationWizard.tsx",
  "client/src/pages/NewValuation.tsx",
  "client/src/pages/ValuationResult.tsx",
  "client/src/pages/ProjectMonitor.tsx",
  "client/src/lib/api.ts",
];

const currentCounts: Record<string, number> = {};
const trackedTargets =
  updateBaseline || !fs.existsSync(baselinePath)
    ? defaultTargets
    : Object.keys(
        (JSON.parse(fs.readFileSync(baselinePath, "utf8")) as Baseline).limits,
      );

for (const relPath of trackedTargets) {
  const absPath = path.join(process.cwd(), relPath);
  if (!fs.existsSync(absPath)) continue;
  const lineCount = fs.readFileSync(absPath, "utf8").split(/\r?\n/).length;
  currentCounts[relPath] = lineCount;
}

if (updateBaseline) {
  fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
  fs.writeFileSync(
    baselinePath,
    `${JSON.stringify({ limits: currentCounts }, null, 2)}\n`,
    "utf8",
  );
  console.log("Updated file size baseline:");
  for (const [file, count] of Object.entries(currentCounts)) {
    console.log(`- ${file}: ${count}`);
  }
  process.exit(0);
}

const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8")) as Baseline;
const violations: string[] = [];

for (const [file, maxLines] of Object.entries(baseline.limits)) {
  const current = currentCounts[file];
  if (typeof current !== "number") continue;
  if (current > maxLines) {
    violations.push(`${file}: current=${current}, baseline=${maxLines}`);
  }
}

if (violations.length > 0) {
  console.error("File size regression detected:");
  for (const item of violations) {
    console.error(`- ${item}`);
  }
  process.exit(1);
}

console.log("File size check passed.");
for (const [file, current] of Object.entries(currentCounts)) {
  const baselineValue = baseline.limits[file];
  console.log(`- ${file}: ${current}/${baselineValue}`);
}
