import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "Generic sk-* token", regex: /sk-[A-Za-z0-9]{20,}/g },
  { name: "AWS access key id", regex: /AKIA[0-9A-Z]{16}/g },
  {
    name: "Private key material",
    regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  },
];

const TEXT_EXT = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".cjs",
  ".json",
  ".md",
  ".yml",
  ".yaml",
  ".env",
  ".example",
  ".txt",
  ".py",
  ".toml",
]);

const IGNORE_FILES = new Set(["pnpm-lock.yaml"]);

const trackedFiles = execSync("git ls-files", { encoding: "utf8" })
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean)
  .filter((file) => !IGNORE_FILES.has(path.basename(file)));

const findings: Array<{ file: string; line: number; pattern: string }> = [];

for (const relFile of trackedFiles) {
  const absFile = path.join(repoRoot, relFile);
  const ext = path.extname(relFile).toLowerCase();
  const isEnvVariant = path.basename(relFile).startsWith(".env");
  if (!TEXT_EXT.has(ext) && !isEnvVariant) continue;
  if (!fs.existsSync(absFile)) continue;

  let text = "";
  try {
    text = fs.readFileSync(absFile, "utf8");
  } catch {
    continue;
  }

  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(line)) {
        findings.push({
          file: relFile,
          line: index + 1,
          pattern: pattern.name,
        });
      }
      pattern.regex.lastIndex = 0;
    }
  }
}

if (findings.length > 0) {
  console.error("Secret scan failed. Potential credentials found:");
  for (const finding of findings) {
    console.error(`- ${finding.file}:${finding.line} (${finding.pattern})`);
  }
  process.exit(1);
}

console.log(
  `Secret scan passed. Checked ${trackedFiles.length} tracked files.`,
);
