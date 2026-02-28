import { Router, Request, Response } from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { v4 as uuidv4 } from "uuid";
import {
  DocumentCreateSchema,
  DocumentSnippetCreateSchema,
  DocumentSnippetReviewSchema,
  DocumentSnippetAutoExtractSchema,
} from "../../shared/schema";
import prisma from "../db/prisma";
import { getAuthContext, requireRole } from "../auth";
import { extractEvidenceSnippetsFromPdf } from "../services/documentSnippetExtractor";
import { MAX_PDF_UPLOAD_BYTES, UPLOAD_DIR } from "../config";
import { log } from "../observability/logger";

const router = Router();

const sendSuccess = <T>(res: Response, data: T, status = 200) =>
  res.status(status).json({ success: true, data });

const sendError = (
  res: Response,
  status: number,
  message: string,
  code = "ERR_GENERIC",
  details?: unknown,
) =>
  res
    .status(status)
    .json({ success: false, error: { message, code, details } });

const uploadDir = path.resolve(UPLOAD_DIR);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_PDF_UPLOAD_BYTES },
});

const isProbablyPdf = (buf: Buffer) => {
  return buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46;
};

router.post("/documents/upload", upload.single("file"), async (req, res) => {
  const auth = getAuthContext(req);

  if (!req.file) {
    return sendError(res, 400, "No file uploaded", "MISSING_FILE");
  }

  const file = req.file;

  if (!isProbablyPdf(file.buffer)) {
    fs.unlink(file.path, () => {});
    return sendError(res, 400, "Only PDF files are accepted", "INVALID_FILE_TYPE");
  }

  const { title, projectId, documentType } = req.body;

  const doc = await prisma.document.create({
    data: {
      tenantId: auth.tenantId,
      title: title || file.originalname,
      fileName: file.filename,
      originalName: file.originalname,
      contentType: file.mimetype,
      sizeBytes: file.size,
      storagePath: file.path,
      sourceType: "manual_upload",
      projectId: projectId ?? null,
      documentType: documentType ?? "other",
      status: "pending",
    },
  });

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    eventType: "document_upload",
    metadata: {
      documentId: doc.id,
      fileName: file.originalname,
      fileSize: file.size,
    },
  });

  return sendSuccess(res, { id: doc.id, status: "uploaded" }, 201);
});

router.get("/documents", async (req, res) => {
  const auth = getAuthContext(req);
  const { status, projectId, documentType, q } = req.query;

  const documents = await prisma.document.findMany({
    where: {
      tenantId: auth.tenantId,
      status: status ? String(status) : undefined,
      projectId: projectId ? String(projectId) : undefined,
      documentType: documentType ? String(documentType) : undefined,
      OR: q
        ? [
            { title: { contains: String(q), mode: "insensitive" } },
            { originalName: { contains: String(q), mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return sendSuccess(
    res,
    documents.map((d) => ({
      id: d.id,
      title: d.title,
      originalName: d.originalName,
      mimeType: d.contentType,
      fileSize: d.sizeBytes,
      documentType: d.documentType,
      status: d.status,
      projectId: d.projectId,
      createdAt: d.createdAt.toISOString(),
    })),
  );
});

router.get("/documents/:id", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const doc = await prisma.document.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!doc) {
    return sendError(res, 404, "Document not found", "NOT_FOUND");
  }

  return sendSuccess(res, {
    id: doc.id,
    title: doc.title,
    originalName: doc.originalName,
    mimeType: doc.contentType,
    fileSize: doc.sizeBytes,
    documentType: doc.documentType,
    status: doc.status,
    projectId: doc.projectId,
    createdAt: doc.createdAt.toISOString(),
  });
});

router.get("/documents/:id/snippets", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const doc = await prisma.document.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!doc) {
    return sendError(res, 404, "Document not found", "NOT_FOUND");
  }

  const snippets = await prisma.documentSnippet.findMany({
    where: { documentId: id },
    orderBy: { createdAt: "desc" },
  });

  return sendSuccess(
    res,
    snippets.map((s) => ({
      id: s.id,
      content: s.content,
      pageStart: s.pageStart,
      pageEnd: s.pageEnd,
      reviewStatus: s.reviewStatus,
      confidence: s.extractionConfidence,
      createdAt: s.createdAt.toISOString(),
    })),
  );
});

router.post("/documents/:id/snippets", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const doc = await prisma.document.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!doc) {
    return sendError(res, 404, "Document not found", "NOT_FOUND");
  }

  const parsed = DocumentSnippetCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid snippet payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const snippet = await prisma.documentSnippet.create({
    data: {
      documentId: id,
      tenantId: auth.tenantId,
      content: parsed.data.content,
      pageStart: parsed.data.pageStart ?? null,
      pageEnd: parsed.data.pageEnd ?? null,
      extractionMethod: "manual",
      reviewStatus: "pending",
      extractionConfidence: parsed.data.confidence ?? 0.5,
      createdBy: auth.keyName ?? null,
    },
  });

  return sendSuccess(res, { id: snippet.id }, 201);
});

router.post(
  "/documents/:id/snippets/auto-extract",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const { id } = req.params;

    const doc = await prisma.document.findFirst({
      where: { id, tenantId: auth.tenantId },
    });

    if (!doc) {
      return sendError(res, 404, "Document not found", "NOT_FOUND");
    }

    try {
      const snippets = await extractEvidenceSnippetsFromPdf({
        storagePath: doc.storagePath,
        documentTitle: doc.title,
        maxSnippets: 10,
      });

      return sendSuccess(res, {
        extracted: true,
        count: snippets.length,
      });
    } catch (error) {
      log("error", "snippet_extraction_failed", {
        documentId: id,
        error: error instanceof Error ? error.message : String(error),
      });

      return sendError(
        res,
        500,
        "Failed to extract snippets",
        "EXTRACTION_FAILED",
      );
    }
  },
);

router.post(
  "/documents/:id/snippets/:snippetId/review",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const { id, snippetId } = req.params;

    const doc = await prisma.document.findFirst({
      where: { id, tenantId: auth.tenantId },
    });

    if (!doc) {
      return sendError(res, 404, "Document not found", "NOT_FOUND");
    }

    const snippet = await prisma.documentSnippet.findFirst({
      where: { id: snippetId, documentId: id },
    });

    if (!snippet) {
      return sendError(res, 404, "Snippet not found", "NOT_FOUND");
    }

    const parsed = DocumentSnippetReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid review payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const { status, comment } = parsed.data;

    const updated = await prisma.documentSnippet.update({
      where: { id: snippetId },
      data: {
        reviewStatus: status,
        reviewComment: comment ?? null,
        reviewedBy: auth.keyName ?? null,
        reviewedAt: new Date(),
      },
    });

    return sendSuccess(res, { id: updated.id, reviewStatus: updated.reviewStatus });
  },
);

router.get("/documents/:id/download", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const doc = await prisma.document.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!doc) {
    return sendError(res, 404, "Document not found", "NOT_FOUND");
  }

  if (!fs.existsSync(doc.storagePath)) {
    return sendError(res, 404, "File not found", "FILE_NOT_FOUND");
  }

  res.setHeader("Content-Type", doc.contentType);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${doc.originalName}"`,
  );

  const fileStream = fs.createReadStream(doc.storagePath);
  fileStream.pipe(res);
});

router.delete("/documents/:id", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const doc = await prisma.document.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!doc) {
    return sendError(res, 404, "Document not found", "NOT_FOUND");
  }

  if (fs.existsSync(doc.storagePath)) {
    fs.unlink(doc.storagePath, () => {});
  }

  await prisma.document.delete({
    where: { id },
  });

  return sendSuccess(res, { deleted: true });
});

async function recordAnalyticsEvent(args: {
  req: Request;
  tenantId: string;
  eventType: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await prisma.analyticsEvent.create({
      data: {
        tenantId: args.tenantId,
        eventType: args.eventType,
        requestPath: args.req.originalUrl.split("?")[0] ?? null,
        requestMethod: args.req.method ?? null,
        metadata: (args.metadata ?? null) as any,
      },
    });
  } catch (error) {
    log("warn", "analytics_event_write_failed", {
      eventType: args.eventType,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

export default router;
