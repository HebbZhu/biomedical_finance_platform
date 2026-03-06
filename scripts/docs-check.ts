import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DOCS_DIR = path.join(ROOT, "docs");

const listMarkdownFiles = (dir: string): string[] => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listMarkdownFiles(fullPath));
      continue;
    }
    if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      files.push(fullPath);
    }
  }
  return files;
};

const isRemoteLink = (link: string) =>
  /^(https?:|mailto:|tel:)/i.test(link);

const normalizeLink = (link: string) => {
  const trimmed = link.trim();
  if (!trimmed || trimmed.startsWith("#")) return "";
  const hashIndex = trimmed.indexOf("#");
  const queryIndex = trimmed.indexOf("?");
  let end = trimmed.length;
  if (hashIndex >= 0) end = Math.min(end, hashIndex);
  if (queryIndex >= 0) end = Math.min(end, queryIndex);
  return trimmed.slice(0, end);
};

const resolveLinkPath = (baseFile: string, link: string) => {
  const normalized = normalizeLink(link);
  if (!normalized || isRemoteLink(normalized)) return "";
  if (normalized.startsWith("/")) {
    return path.join(ROOT, normalized.replace(/^\/+/, ""));
  }
  return path.resolve(path.dirname(baseFile), normalized);
};

const isAllowedNonAsciiPath = (filePath: string) => {
  const relative = path.relative(DOCS_DIR, filePath).replace(/\\/g, "/");
  return (
    relative.startsWith("06-Resources/example-data/") ||
    relative.startsWith("archive/")
  );
};

const hasNonAscii = (value: string) => /[^\x00-\x7F]/.test(value);

const isNamingValid = (filePath: string) => {
  const base = path.basename(filePath);
  if (base === "README.md" || base === "AGENTS.md") return true;
  if (isAllowedNonAsciiPath(filePath)) return true;
  if (hasNonAscii(base)) return false;
  if (base.includes(" ")) return false;
  return true;
};

const normalizeContent = (content: string) => {
  const lines = content.split(/\r?\n/);
  const filtered = lines.filter(
    (line) =>
      !/^\s*(更新时间|Last updated|Updated|Update Time)\s*[:：]/i.test(
        line,
      ),
  );
  return filtered.join("\n").replace(/\s+/g, " ").trim();
};

const hashContent = (content: string) =>
  createHash("sha256").update(content).digest("hex");

const markdownFiles = listMarkdownFiles(DOCS_DIR);
if (fs.existsSync(path.join(ROOT, "README.md"))) {
  markdownFiles.push(path.join(ROOT, "README.md"));
}

const brokenLinks: Array<{ file: string; link: string }> = [];
const namingViolations: string[] = [];
const encodingViolations: string[] = [];
const duplicateBuckets = new Map<string, string[]>();

for (const filePath of markdownFiles) {
  const buffer = fs.readFileSync(filePath);
  let content = "";
  try {
    content = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    encodingViolations.push(path.relative(ROOT, filePath));
    continue;
  }
  const relativePath = path.relative(ROOT, filePath).replace(/\\/g, "/");
  const isArchive = relativePath.startsWith("docs/archive/");

  if (!isNamingValid(filePath)) {
    namingViolations.push(path.relative(ROOT, filePath));
  }

  const normalized = normalizeContent(content);
  if (normalized) {
    const hash = hashContent(normalized);
    const bucket = duplicateBuckets.get(hash) ?? [];
    bucket.push(path.relative(ROOT, filePath));
    duplicateBuckets.set(hash, bucket);
  }

  if (!isArchive) {
    const linkRegex = /!?\[[^\]]*\]\(([^)]+)\)/g;
    let match: RegExpExecArray | null;
    while ((match = linkRegex.exec(content))) {
      const rawLink = match[1] ?? "";
      const resolved = resolveLinkPath(filePath, rawLink);
      if (!resolved) continue;

      const candidates = [resolved];
      if (!path.extname(resolved)) {
        candidates.push(`${resolved}.md`);
      }

      const exists = candidates.some((candidate) => fs.existsSync(candidate));
      if (!exists) {
        brokenLinks.push({
          file: path.relative(ROOT, filePath),
          link: rawLink,
        });
      }
    }
  }
}

const duplicates = [...duplicateBuckets.values()].filter(
  (bucket) => bucket.length > 1,
);

if (namingViolations.length) {
  console.error("[docs-check] Naming violations:");
  for (const item of namingViolations) {
    console.error(`- ${item}`);
  }
}

if (brokenLinks.length) {
  console.error("[docs-check] Broken links:");
  for (const item of brokenLinks) {
    console.error(`- ${item.file} -> ${item.link}`);
  }
}

if (duplicates.length) {
  console.error("[docs-check] Duplicate content detected:");
  for (const bucket of duplicates) {
    console.error(`- ${bucket.join(" | ")}`);
  }
}

if (encodingViolations.length) {
  console.error("[docs-check] Non-UTF8 markdown files detected:");
  for (const item of encodingViolations) {
    console.error(`- ${item}`);
  }
}

if (
  namingViolations.length ||
  brokenLinks.length ||
  duplicates.length ||
  encodingViolations.length
) {
  process.exit(1);
}

console.log("[docs-check] OK");
