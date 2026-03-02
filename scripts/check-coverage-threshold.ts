import fs from "node:fs";
import path from "node:path";

type MetricKey = "lines" | "statements" | "functions" | "branches";

type MetricMap = Record<MetricKey, number>;

type Baseline = {
  minimum: MetricMap;
  maxDrop: number;
  baseline: MetricMap;
  core?: Record<string, Partial<MetricMap>>;
};

const detailedPath = path.join(process.cwd(), "coverage", "coverage-final.json");
const baselinePath = path.join(process.cwd(), "quality", "coverage-baseline.json");
const updateBaseline = process.argv.includes("--update-baseline");
const metricKeys: MetricKey[] = ["lines", "statements", "functions", "branches"];

type CoverageEntry = {
  path: string;
  s: Record<string, number>;
  f: Record<string, number>;
  b: Record<string, number[]>;
  statementMap: Record<
    string,
    { start: { line: number; column: number }; end: { line: number; column: number } }
  >;
};

type CoverageMap = Record<string, CoverageEntry>;

const ensureDetailedExists = () => {
  if (!fs.existsSync(detailedPath)) {
    throw new Error(
      `Missing coverage report: ${detailedPath}. Run: pnpm test:coverage`,
    );
  }
};

const readDetailed = (): CoverageMap => {
  ensureDetailedExists();
  return JSON.parse(fs.readFileSync(detailedPath, "utf8")) as CoverageMap;
};

const toPct = (covered: number, total: number) =>
  total === 0 ? 100 : (covered / total) * 100;

const computeEntryMetrics = (entry: CoverageEntry): MetricMap => {
  const statementEntries = Object.entries(entry.s);
  const coveredStatements = statementEntries.filter(([, hits]) => hits > 0).length;
  const totalStatements = statementEntries.length;

  const functionEntries = Object.entries(entry.f);
  const coveredFunctions = functionEntries.filter(([, hits]) => hits > 0).length;
  const totalFunctions = functionEntries.length;

  const branchEntries = Object.entries(entry.b);
  let coveredBranchPaths = 0;
  let totalBranchPaths = 0;
  for (const [, hits] of branchEntries) {
    totalBranchPaths += hits.length;
    coveredBranchPaths += hits.filter((value) => value > 0).length;
  }
  const coveredLines = coveredStatements;
  const totalLines = totalStatements;

  return {
    statements: toPct(coveredStatements, totalStatements),
    functions: toPct(coveredFunctions, totalFunctions),
    branches: toPct(coveredBranchPaths, totalBranchPaths),
    lines: toPct(coveredLines, totalLines),
  };
};

const readCurrentGlobal = (): MetricMap => {
  const detailed = readDetailed();
  let coveredStatements = 0;
  let totalStatements = 0;
  let coveredFunctions = 0;
  let totalFunctions = 0;
  let coveredBranches = 0;
  let totalBranches = 0;

  for (const [file, entry] of Object.entries(detailed)) {
    for (const hits of Object.values(entry.s)) {
      totalStatements += 1;
      if (hits > 0) coveredStatements += 1;
    }

    for (const hits of Object.values(entry.f)) {
      totalFunctions += 1;
      if (hits > 0) coveredFunctions += 1;
    }

    for (const hits of Object.values(entry.b)) {
      totalBranches += hits.length;
      coveredBranches += hits.filter((value) => value > 0).length;
    }

  }
  const coveredLines = coveredStatements;
  const totalLines = totalStatements;

  return {
    statements: toPct(coveredStatements, totalStatements),
    functions: toPct(coveredFunctions, totalFunctions),
    branches: toPct(coveredBranches, totalBranches),
    lines: toPct(coveredLines, totalLines),
  };
};

const normalizePath = (value: string) => value.replace(/\\/g, "/");

const resolveMetricForFile = (
  detailed: CoverageMap,
  relPath: string,
  metric: MetricKey,
): number | null => {
  const normalizedTarget = normalizePath(relPath);
  for (const [file, entry] of Object.entries(detailed)) {
    if (normalizePath(file).endsWith(normalizedTarget)) {
      const metrics = computeEntryMetrics(entry);
      return metrics[metric];
    }
  }
  return null;
};

const current = readCurrentGlobal();

if (updateBaseline) {
  const defaultMinimum = {
    lines: Math.min(current.lines, 10),
    statements: Math.min(current.statements, 10),
    functions: Math.min(current.functions, 10),
    branches: Math.min(current.branches, 5),
  };
  const existing = fs.existsSync(baselinePath)
    ? (JSON.parse(fs.readFileSync(baselinePath, "utf8")) as Baseline)
    : null;
  const next: Baseline = {
    minimum: existing?.minimum ?? defaultMinimum,
    maxDrop: existing?.maxDrop ?? 0.5,
    baseline: current,
    core: existing?.core ?? {},
  };
  fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
  fs.writeFileSync(baselinePath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  console.log("Updated coverage baseline:");
  for (const key of metricKeys) {
    console.log(`- ${key}: ${next.baseline[key].toFixed(2)}%`);
  }
  process.exit(0);
}

if (!fs.existsSync(baselinePath)) {
  throw new Error(
    `Missing baseline: ${baselinePath}. Run: pnpm check:coverage -- --update-baseline`,
  );
}

const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8")) as Baseline;
const violations: string[] = [];

for (const key of metricKeys) {
  const minimum = baseline.minimum[key];
  if (current[key] < minimum) {
    violations.push(
      `${key} below minimum: current=${current[key].toFixed(2)} minimum=${minimum.toFixed(2)}`,
    );
  }

  const floor = baseline.baseline[key] - baseline.maxDrop;
  if (current[key] < floor) {
    violations.push(
      `${key} dropped too much: current=${current[key].toFixed(2)} baseline=${baseline.baseline[key].toFixed(2)} maxDrop=${baseline.maxDrop.toFixed(2)}`,
    );
  }
}

if (baseline.core && Object.keys(baseline.core).length > 0) {
  const detailed = readDetailed();
  for (const [file, thresholds] of Object.entries(baseline.core)) {
    for (const [metricKey, min] of Object.entries(thresholds)) {
      const metric = metricKey as MetricKey;
      const currentPct = resolveMetricForFile(detailed, file, metric);
      if (currentPct == null) {
        violations.push(`core file missing in coverage report: ${file}`);
        continue;
      }
      if (currentPct < (min ?? 0)) {
        violations.push(
          `core threshold failed (${file} ${metric}): current=${currentPct.toFixed(2)} minimum=${(min ?? 0).toFixed(2)}`,
        );
      }
    }
  }
}

if (violations.length > 0) {
  console.error("Coverage regression detected:");
  for (const violation of violations) {
    console.error(`- ${violation}`);
  }
  process.exit(1);
}

console.log("Coverage threshold check passed.");
for (const key of metricKeys) {
  console.log(
    `- ${key}: current=${current[key].toFixed(2)} baseline=${baseline.baseline[key].toFixed(2)} minimum=${baseline.minimum[key].toFixed(2)}`,
  );
}
