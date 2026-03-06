import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TEXT_EXTENSIONS = new Set([
  ".md",
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".cjs",
  ".json",
  ".yml",
  ".yaml",
  ".prisma",
  ".sql",
  ".sh",
  ".ps1",
]);

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
  "artifacts",
]);

const invalidUtf8Files: string[] = [];

const walk = (dir: string) => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(fullPath);
      continue;
    }

    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!TEXT_EXTENSIONS.has(ext)) continue;

    const buffer = fs.readFileSync(fullPath);
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      invalidUtf8Files.push(path.relative(ROOT, fullPath).replace(/\\/g, "/"));
    }
  }
};

walk(ROOT);

if (invalidUtf8Files.length > 0) {
  console.error("[check-text-encoding] Non-UTF8 files detected:");
  for (const file of invalidUtf8Files) {
    console.error(`- ${file}`);
  }
  process.exit(1);
}

console.log("[check-text-encoding] OK");
