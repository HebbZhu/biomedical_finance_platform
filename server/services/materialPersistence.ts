import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import prisma from "../db/prisma";
import { UPLOAD_DIR } from "../config";
import type { SourceMaterial } from "../providers/types";

const mapSourceType = (sourceType: SourceMaterial["sourceType"]) => {
  if (sourceType === "paper") return "paper";
  if (sourceType === "report") return "report";
  if (sourceType === "regulatory") return "regulatory";
  return "other";
};

const ensureDir = (dir: string) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

export const persistSourceMaterials = async (args: {
  tenantId: string;
  taskId: string;
  taskKind: "analysis" | "gap_fill";
  materials: SourceMaterial[];
}) => {
  ensureDir(UPLOAD_DIR);

  const docs: Array<{
    id: string;
    title: string;
    sourceRef: string;
    provider?: string;
    sourceType: string;
  }> = [];
  for (const material of args.materials) {
    const id = uuidv4();
    const content = material.content.trim();
    if (!content) continue;

    const fileName = `${id}.txt`;
    const storagePath = path.join(UPLOAD_DIR, fileName);
    fs.writeFileSync(storagePath, content, "utf8");
    const sizeBytes = Buffer.byteLength(content, "utf8");
    const sha256 = createHash("sha256").update(content).digest("hex");

    const notePrefix = args.taskKind === "analysis" ? "analysis" : "gap fill";
    const noteSuffix = material.provider
      ? ` provider:${material.provider}`
      : "";

    const doc = await prisma.document.create({
      data: {
        id,
        tenantId: args.tenantId,
        title: material.title,
        originalName: `${material.title}.txt`,
        fileName,
        contentType: "text/plain",
        sizeBytes,
        sha256,
        storagePath,
        sourceType: mapSourceType(material.sourceType),
        sourceRef: material.sourceRef,
        publishedYear: material.publishedYear ?? null,
        notes: `Captured by ${notePrefix} task ${args.taskId}${noteSuffix}`,
      },
    });

    await prisma.documentSnippet.create({
      data: {
        id: uuidv4(),
        tenantId: args.tenantId,
        documentId: doc.id,
        content: content.slice(0, 2000),
        extractionMethod: "ai",
        createdBy: `${args.taskKind}:${args.taskId}`,
      },
    });

    docs.push({
      id: doc.id,
      title: doc.title,
      sourceRef: doc.sourceRef ?? "",
      provider: material.provider,
      sourceType: doc.sourceType,
    });
  }

  return docs;
};
