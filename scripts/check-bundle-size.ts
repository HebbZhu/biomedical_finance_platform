import fs from "node:fs";
import path from "node:path";

type Metrics = {
  totalJsBytes: number;
  totalCssBytes: number;
  largestJsBytes: number;
  largestCssBytes: number;
  entryJsBytes: number;
  jsChunkCount: number;
  cssChunkCount: number;
};

type Baseline = {
  max: Metrics;
};

const assetsDir = path.join(process.cwd(), "dist", "public", "assets");
const baselinePath = path.join(process.cwd(), "quality", "bundle-size-baseline.json");
const updateBaseline = process.argv.includes("--update-baseline");

const toKb = (bytes: number) => `${(bytes / 1024).toFixed(1)}KB`;

const collectMetrics = (): Metrics => {
  if (!fs.existsSync(assetsDir)) {
    throw new Error(`Missing assets dir: ${assetsDir}. Run: pnpm build`);
  }

  const files = fs
    .readdirSync(assetsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => ({
      name: entry.name,
      size: fs.statSync(path.join(assetsDir, entry.name)).size,
    }));

  const jsFiles = files.filter((f) => f.name.endsWith(".js"));
  const cssFiles = files.filter((f) => f.name.endsWith(".css"));

  const entryJs = jsFiles.find((f) => /^index-.*\.js$/.test(f.name));

  return {
    totalJsBytes: jsFiles.reduce((sum, item) => sum + item.size, 0),
    totalCssBytes: cssFiles.reduce((sum, item) => sum + item.size, 0),
    largestJsBytes: jsFiles.reduce((max, item) => Math.max(max, item.size), 0),
    largestCssBytes: cssFiles.reduce((max, item) => Math.max(max, item.size), 0),
    entryJsBytes: entryJs?.size ?? 0,
    jsChunkCount: jsFiles.length,
    cssChunkCount: cssFiles.length,
  };
};

const current = collectMetrics();

if (updateBaseline) {
  const next: Baseline = { max: current };
  fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
  fs.writeFileSync(baselinePath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  console.log("Updated bundle size baseline:");
  for (const [key, value] of Object.entries(current)) {
    const display = key.endsWith("Bytes") ? toKb(value) : String(value);
    console.log(`- ${key}: ${display}`);
  }
  process.exit(0);
}

if (!fs.existsSync(baselinePath)) {
  throw new Error(
    `Missing baseline: ${baselinePath}. Run: pnpm check:bundle-size -- --update-baseline`,
  );
}

const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8")) as Baseline;
const violations: string[] = [];

for (const [key, maxValue] of Object.entries(baseline.max) as Array<
  [keyof Metrics, number]
>) {
  const value = current[key];
  if (value > maxValue) {
    const formattedCurrent = key.endsWith("Bytes") ? toKb(value) : String(value);
    const formattedMax = key.endsWith("Bytes")
      ? toKb(maxValue)
      : String(maxValue);
    violations.push(`${key}: current=${formattedCurrent}, baseline=${formattedMax}`);
  }
}

if (violations.length > 0) {
  console.error("Bundle size regression detected:");
  for (const item of violations) {
    console.error(`- ${item}`);
  }
  process.exit(1);
}

console.log("Bundle size check passed.");
for (const [key, maxValue] of Object.entries(baseline.max) as Array<
  [keyof Metrics, number]
>) {
  const value = current[key];
  const formattedCurrent = key.endsWith("Bytes") ? toKb(value) : String(value);
  const formattedMax = key.endsWith("Bytes")
    ? toKb(maxValue)
    : String(maxValue);
  console.log(`- ${key}: ${formattedCurrent}/${formattedMax}`);
}

