import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DOCS_DIR = path.join(ROOT, "docs");

const writeFile = (filePath: string, content: string) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
};

const listMarkdown = (dir: string) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".md"))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

const listDirs = (dir: string) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

const buildAssessmentsIndex = () => {
  const assessmentsDir = path.join(DOCS_DIR, "05-Assessments");
  const buckets = listDirs(assessmentsDir).filter((name) => /^\d{4}-\d{2}$/.test(name));

  const lines: string[] = ["# 评估报告索引", ""];
  for (const bucket of buckets) {
    lines.push(`## ${bucket}`, "");
    const files = listMarkdown(path.join(assessmentsDir, bucket));
    for (const file of files) {
      lines.push(`- \`${bucket}/${file}\``);
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
};

const buildResourcesIndex = () => {
  const resourcesDir = path.join(DOCS_DIR, "06-Resources");
  const templatesDir = path.join(resourcesDir, "templates");
  const exampleDataDir = path.join(resourcesDir, "example-data");

  const lines: string[] = ["# 资源与模板索引", "", "## 模板", ""];
  if (fs.existsSync(templatesDir)) {
    for (const file of listMarkdown(templatesDir)) {
      lines.push(`- \`templates/${file}\``);
    }
  }

  lines.push("", "## 示例数据", "");
  if (fs.existsSync(exampleDataDir)) {
    const dataFiles = fs
      .readdirSync(exampleDataDir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));
    for (const file of dataFiles) {
      lines.push(`- \`example-data/${file}\``);
    }
  }

  return lines.join("\n").trimEnd() + "\n";
};

writeFile(path.join(DOCS_DIR, "05-Assessments", "README.md"), buildAssessmentsIndex());
writeFile(path.join(DOCS_DIR, "06-Resources", "README.md"), buildResourcesIndex());

console.log("[docs-sync] Updated docs/05-Assessments/README.md and docs/06-Resources/README.md");
