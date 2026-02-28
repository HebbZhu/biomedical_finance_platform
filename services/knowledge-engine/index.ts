import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import neo4j from "neo4j-driver";
import { Client as ElasticsearchClient } from "@elastic/elasticsearch";
import { MilvusClient } from "@zilliz/milvus2-sdk-node";
import axios from "axios";
import { Queue, Worker } from "bullmq";
import pdf from "pdf-parse";
import { htmlToText } from "html-to-text";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3004;
const IS_PROD = process.env.NODE_ENV === "production";

const resolveCorsOrigins = (): string[] | "*" => {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (!raw) {
    if (IS_PROD) {
      throw new Error("CORS_ORIGIN is required in production");
    }
    return ["http://localhost:3000", "http://127.0.0.1:3000"];
  }
  const parsed = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (parsed.length === 0) {
    if (IS_PROD) {
      throw new Error("CORS_ORIGIN is required in production");
    }
    return ["http://localhost:3000", "http://127.0.0.1:3000"];
  }
  if (parsed.includes("*")) {
    if (IS_PROD) {
      throw new Error("CORS wildcard is forbidden in production");
    }
    return "*";
  }
  return parsed;
};
const corsOrigin = resolveCorsOrigins();
const corsCredentials = corsOrigin !== "*";

// Initialize clients
const prisma = new PrismaClient();

// Neo4j driver
const neo4jDriver = neo4j.driver(
  process.env.NEO4J_URI || "bolt://localhost:7687",
  neo4j.auth.basic(
    process.env.NEO4J_USER || "neo4j",
    process.env.NEO4J_PASSWORD || "your-password",
  ),
);

// Elasticsearch client
const esClient = new ElasticsearchClient({
  node: process.env.ELASTICSEARCH_URI || "http://localhost:9200",
  auth: {
    username: process.env.ELASTICSEARCH_USER || "elastic",
    password: process.env.ELASTICSEARCH_PASSWORD || "your-password",
  },
});

// Milvus client
const milvusClient = new MilvusClient({
  address: process.env.MILVUS_URI || "localhost:19530",
  username: process.env.MILVUS_USER || "",
  password: process.env.MILVUS_PASSWORD || "",
});

// Redis connection for BullMQ
const redisOptions = {
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379"),
};

// Create queues
const ingestionQueue = new Queue("ingestion", {
  connection: redisOptions,
});

const parsingQueue = new Queue("parsing", {
  connection: redisOptions,
});

const extractionQueue = new Queue("extraction", {
  connection: redisOptions,
});

const indexingQueue = new Queue("indexing", {
  connection: redisOptions,
});

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: corsOrigin,
    credentials: corsCredentials,
  }),
);
app.use(morgan("combined"));
app.use(express.json());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// API routes
app.get("/health", (req, res) => {
  res.json({
    code: 0,
    message: "Knowledge Engine service is healthy",
    data: {
      timestamp: new Date().toISOString(),
      service: "knowledge-engine",
    },
  });
});

// Ingestion endpoint
app.post("/api/v1/knowledge-engine/ingest", async (req, res) => {
  try {
    const { source_url, source_type, title } = req.body;

    if (!source_url) {
      return res.status(400).json({
        code: 40001,
        message: "Source URL is required",
        data: null,
      });
    }

    if (!source_type) {
      return res.status(400).json({
        code: 40002,
        message: "Source type is required",
        data: null,
      });
    }

    // Create document record
    const document = await prisma.document.create({
      data: {
        sourceUrl: source_url,
        sourceType: source_type,
        title: title || "",
        contentPath: "", // Will be updated after parsing
        status: "pending",
      },
    });

    // Add to ingestion queue
    await ingestionQueue.add("ingest", {
      documentId: document.id,
      sourceUrl: source_url,
      sourceType: source_type,
    });

    res.status(201).json({
      code: 0,
      message: "Document ingestion initiated successfully",
      data: {
        documentId: document.id,
        status: "pending",
      },
    });
  } catch (error) {
    console.error("Ingestion error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

// Get document status endpoint
app.get("/api/v1/knowledge-engine/documents/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const document = await prisma.document.findUnique({
      where: { id },
    });

    if (!document) {
      return res.status(404).json({
        code: 40401,
        message: "Document not found",
        data: null,
      });
    }

    res.json({
      code: 0,
      message: "Document status retrieved successfully",
      data: document,
    });
  } catch (error) {
    console.error("Get document error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

// Workers

// Ingestion worker
const ingestionWorker = new Worker(
  "ingestion",
  async (job) => {
    try {
      const { documentId, sourceUrl, sourceType } = job.data;

      // Update document status
      await prisma.document.update({
        where: { id: documentId },
        data: { status: "ingesting" },
      });

      // Fetch content from source
      const response = await axios.get(sourceUrl, {
        timeout: 30000,
        responseType: "arraybuffer",
      });

      // Save content to storage (simulated)
      const contentPath = `documents/${documentId}.${sourceUrl.includes(".pdf") ? "pdf" : "html"}`;

      // Update document with content path
      await prisma.document.update({
        where: { id: documentId },
        data: {
          contentPath,
          status: "parsing",
        },
      });

      // Add to parsing queue
      await parsingQueue.add("parse", {
        documentId,
        contentPath,
        sourceType,
      });

      return { success: true, documentId };
    } catch (error) {
      console.error("Ingestion worker error:", error);

      // Update document with error
      await prisma.document.update({
        where: { id: job.data.documentId },
        data: {
          status: "failed",
          errorMessage:
            error instanceof Error ? error.message : "Unknown error",
        },
      });

      throw error;
    }
  },
  {
    connection: redisOptions,
  },
);

// Parsing worker
const parsingWorker = new Worker(
  "parsing",
  async (job) => {
    try {
      const { documentId, contentPath, sourceType } = job.data;

      // Update document status
      await prisma.document.update({
        where: { id: documentId },
        data: { status: "parsing" },
      });

      // Simulate parsing based on file type
      let parsedContent = "";

      if (contentPath.includes(".pdf")) {
        // PDF parsing (simulated)
        parsedContent = "Simulated PDF content extracted from document";
      } else if (contentPath.includes(".html")) {
        // HTML parsing
        parsedContent = htmlToText("Simulated HTML content");
      } else {
        // Default parsing
        parsedContent = "Simulated content from other file types";
      }

      // Update document status
      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: "extracting",
          parsedAt: new Date(),
        },
      });

      // Add to extraction queue
      await extractionQueue.add("extract", {
        documentId,
        parsedContent,
        sourceType,
      });

      return { success: true, documentId };
    } catch (error) {
      console.error("Parsing worker error:", error);

      // Update document with error
      await prisma.document.update({
        where: { id: job.data.documentId },
        data: {
          status: "failed",
          errorMessage:
            error instanceof Error ? error.message : "Unknown error",
        },
      });

      throw error;
    }
  },
  {
    connection: redisOptions,
  },
);

// Extraction worker
const extractionWorker = new Worker(
  "extraction",
  async (job) => {
    try {
      const { documentId, parsedContent, sourceType } = job.data;

      // Update document status
      await prisma.document.update({
        where: { id: documentId },
        data: { status: "extracting" },
      });

      // Simulate entity extraction
      const entities = [
        {
          entityType: "drug",
          entityName: "Paxlovid",
          properties: { type: "small_molecule" },
          sourceText: "Paxlovid is a small molecule drug",
          confidenceScore: 0.95,
        },
        {
          entityType: "company",
          entityName: "Pfizer",
          properties: { country: "USA" },
          sourceText: "Pfizer developed Paxlovid",
          confidenceScore: 0.98,
        },
      ];

      // Save entities to pending audit
      for (const entity of entities) {
        await prisma.entityPendingAudit.create({
          data: {
            documentId,
            entityType: entity.entityType,
            entityName: entity.entityName,
            properties: entity.properties,
            sourceText: entity.sourceText,
            confidenceScore: entity.confidenceScore,
            status: "pending",
          },
        });
      }

      // Update document status
      await prisma.document.update({
        where: { id: documentId },
        data: { status: "indexing" },
      });

      // Add to indexing queue
      await indexingQueue.add("index", {
        documentId,
        entities,
      });

      return { success: true, documentId, entitiesCount: entities.length };
    } catch (error) {
      console.error("Extraction worker error:", error);

      // Update document with error
      await prisma.document.update({
        where: { id: job.data.documentId },
        data: {
          status: "failed",
          errorMessage:
            error instanceof Error ? error.message : "Unknown error",
        },
      });

      throw error;
    }
  },
  {
    connection: redisOptions,
  },
);

// Indexing worker
const indexingWorker = new Worker(
  "indexing",
  async (job) => {
    try {
      const { documentId, entities } = job.data;

      // Update document status
      await prisma.document.update({
        where: { id: documentId },
        data: { status: "indexing" },
      });

      // Simulate indexing to different storage systems

      // Index to Elasticsearch
      await esClient.index({
        index: "knowledge_base",
        document: {
          id: documentId,
          document_type: "document",
          title: "Simulated document title",
          content: "Simulated document content",
          source_url: "https://example.com/document",
          published_at: new Date().toISOString(),
        },
      });

      // Index entities to Neo4j
      const session = neo4jDriver.session();
      try {
        for (const entity of entities) {
          await session.run(
            `MERGE (e:${entity.entityType.charAt(0).toUpperCase() + entity.entityType.slice(1)} {
            id: $id,
            name: $name
          })
          SET e += $properties`,
            {
              id: `${entity.entityType}_${Math.random().toString(36).substr(2, 9)}`,
              name: entity.entityName,
              properties: entity.properties,
            },
          );
        }
      } finally {
        await session.close();
      }

      // Update document status
      await prisma.document.update({
        where: { id: documentId },
        data: { status: "done" },
      });

      return { success: true, documentId };
    } catch (error) {
      console.error("Indexing worker error:", error);

      // Update document with error
      await prisma.document.update({
        where: { id: job.data.documentId },
        data: {
          status: "failed",
          errorMessage:
            error instanceof Error ? error.message : "Unknown error",
        },
      });

      throw error;
    }
  },
  {
    connection: redisOptions,
  },
);

// Error handling middleware
app.use(
  (
    err: any,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    console.error(err.stack);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  },
);

// Start server
app.listen(PORT, () => {
  console.log(`Knowledge Engine service running on port ${PORT}`);
});

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("Shutting down Knowledge Engine service...");

  // Close workers
  await ingestionWorker.close();
  await parsingWorker.close();
  await extractionWorker.close();
  await indexingWorker.close();

  // Close queues
  await ingestionQueue.close();
  await parsingQueue.close();
  await extractionQueue.close();
  await indexingQueue.close();

  // Close database connections
  await prisma.$disconnect();
  await neo4jDriver.close();
  await esClient.close();

  process.exit(0);
});
