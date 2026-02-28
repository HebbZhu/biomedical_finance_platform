import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

type Baseline = {
  maxCount: number;
};

const baselinePath = path.join(
  process.cwd(),
  "quality",
  "explicit-any-baseline.json",
);
const updateBaseline = process.argv.includes("--update-baseline");

const command = 'rg -n "\\bas any\\b|:\\s*any\\b" client/src server shared';
let count = 0;
let sampleOutput = "";

try {
  const output = execSync(command, { encoding: "utf8" });
  sampleOutput = output.trim();
  count = sampleOutput ? sampleOutput.split(/\r?\n/).length : 0;
} catch (error) {
  const maybe = error as { status?: number; stdout?: string };
  if (maybe.status === 1) {
    count = 0;
    sampleOutput = "";
  } else {
    throw error;
  }
}

if (updateBaseline) {
  fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
  fs.writeFileSync(
    baselinePath,
    `${JSON.stringify({ maxCount: count }, null, 2)}\n`,
    "utf8",
  );
  console.log(`Updated explicit-any baseline to ${count}`);
  process.exit(0);
}

if (!fs.existsSync(baselinePath)) {
  throw new Error(
    `Missing baseline: ${baselinePath}. Run: pnpm check:any -- --update-baseline`,
  );
}

const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8")) as Baseline;
if (count > baseline.maxCount) {
  console.error(
    `Explicit any regression: current=${count}, baseline=${baseline.maxCount}.`,
  );
  if (sampleOutput) {
    console.error("Sample matches:");
    console.error(sampleOutput.split(/\r?\n/).slice(0, 30).join("\n"));
  }
  process.exit(1);
}

console.log(
  `Explicit any check passed. current=${count}, baseline=${baseline.maxCount}, remaining_debt=${count}`,
);
