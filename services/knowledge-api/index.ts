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

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3002;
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
    message: "Knowledge API service is healthy",
    data: {
      timestamp: new Date().toISOString(),
      service: "knowledge-api",
    },
  });
});

// Knowledge search endpoint
app.get("/api/v1/knowledge/search", async (req, res) => {
  try {
    const { q, type, limit = 20, offset = 0 } = req.query;

    if (!q) {
      return res.status(400).json({
        code: 40001,
        message: "Search query is required",
        data: null,
      });
    }

    // Search in Elasticsearch
    const esResults = await esClient.search({
      index: "knowledge_base",
      query: {
        bool: {
          must: [
            {
              multi_match: {
                query: q as string,
                fields: ["title", "content"],
                fuzziness: "auto",
              },
            },
            type
              ? {
                  term: {
                    document_type: type,
                  },
                }
              : {},
          ].filter(Boolean),
        },
      },
      size: parseInt(limit as string),
      from: parseInt(offset as string),
    });

    // Format results
    const results = esResults.hits.hits.map((hit: any) => ({
      id: hit._id,
      document_type: hit._source.document_type,
      title: hit._source.title,
      snippet: hit._source.content?.substring(0, 200) + "...",
      source_url: hit._source.source_url,
      score: hit._score,
    }));

    res.json({
      code: 0,
      message: "Search completed successfully",
      data: {
        total: esResults.hits.total.value,
        results,
      },
    });
  } catch (error) {
    console.error("Search error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

// Knowledge graph endpoint
app.get("/api/v1/knowledge/graph", async (req, res) => {
  try {
    const { entity_ids, depth = 1 } = req.query;

    if (!entity_ids) {
      return res.status(400).json({
        code: 40002,
        message: "Entity IDs are required",
        data: null,
      });
    }

    const entityIdList = (entity_ids as string).split(",");

    // Query Neo4j for graph data
    const session = neo4jDriver.session();

    try {
      const result = await session.run(
        `MATCH (n)-[r*1..${depth}]->(m)
         WHERE id(n) IN $entityIds
         RETURN n, r, m`,
        { entityIds: entityIdList },
      );

      // Format results
      const nodes = new Set();
      const edges = [];

      result.records.forEach((record) => {
        // Process nodes
        const startNode = record.get("n");
        const endNode = record.get("m");
        const relationships = record.get("r");

        nodes.add({
          id: startNode.elementId,
          label: Object.keys(startNode.labels)[0],
          properties: startNode.properties,
        });

        nodes.add({
          id: endNode.elementId,
          label: Object.keys(endNode.labels)[0],
          properties: endNode.properties,
        });

        // Process relationships
        if (Array.isArray(relationships)) {
          relationships.forEach((rel) => {
            edges.push({
              from: rel.startNodeElementId,
              to: rel.endNodeElementId,
              type: rel.type,
              properties: rel.properties,
            });
          });
        } else {
          edges.push({
            from: relationships.startNodeElementId,
            to: relationships.endNodeElementId,
            type: relationships.type,
            properties: relationships.properties,
          });
        }
      });

      res.json({
        code: 0,
        message: "Graph query completed successfully",
        data: {
          nodes: Array.from(nodes),
          edges,
        },
      });
    } finally {
      await session.close();
    }
  } catch (error) {
    console.error("Graph query error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

// Industry graph endpoint
app.get("/api/v1/graph/data", async (req, res) => {
  try {
    const query =
      typeof req.query.query === "string" ? req.query.query.trim() : "";
    const limit = Math.min(
      200,
      Math.max(1, Number.parseInt(String(req.query.limit ?? "80"), 10) || 80),
    );

    const session = neo4jDriver.session();

    try {
      const result = await session.run(
        `
        MATCH (n)
        WHERE $query = '' OR toLower(coalesce(n.name, '')) CONTAINS toLower($query)
        WITH n
        LIMIT $limit
        OPTIONAL MATCH (n)-[r]-(m)
        RETURN n, r, m
        LIMIT $edgeLimit
        `,
        {
          query,
          limit,
          edgeLimit: limit * 5,
        },
      );

      const nodeMap = new Map<
        string,
        {
          id: string;
          type: string;
          name: string;
          properties: Record<string, unknown>;
        }
      >();
      const edgeMap = new Map<
        string,
        {
          id: string;
          sourceId: string;
          targetId: string;
          type: string;
          properties: Record<string, unknown>;
        }
      >();

      result.records.forEach((record) => {
        const n = record.get("n");
        const m = record.get("m");
        const r = record.get("r");

        if (n && n.elementId) {
          nodeMap.set(n.elementId, {
            id: n.elementId,
            type:
              Array.isArray(n.labels) && n.labels.length > 0
                ? String(n.labels[0])
                : "Unknown",
            name: String(n.properties?.name ?? n.properties?.title ?? n.elementId),
            properties: (n.properties ?? {}) as Record<string, unknown>,
          });
        }

        if (m && m.elementId) {
          nodeMap.set(m.elementId, {
            id: m.elementId,
            type:
              Array.isArray(m.labels) && m.labels.length > 0
                ? String(m.labels[0])
                : "Unknown",
            name: String(m.properties?.name ?? m.properties?.title ?? m.elementId),
            properties: (m.properties ?? {}) as Record<string, unknown>,
          });
        }

        if (r && r.elementId && r.startNodeElementId && r.endNodeElementId) {
          edgeMap.set(r.elementId, {
            id: r.elementId,
            sourceId: r.startNodeElementId,
            targetId: r.endNodeElementId,
            type: String(r.type ?? "RELATED_TO"),
            properties: (r.properties ?? {}) as Record<string, unknown>,
          });
        }
      });

      res.json({
        code: 0,
        message: "Graph data retrieved successfully",
        data: {
          nodes: Array.from(nodeMap.values()),
          edges: Array.from(edgeMap.values()),
          query,
        },
      });
    } finally {
      await session.close();
    }
  } catch (error) {
    console.error("Graph data error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

// Get drug details endpoint
app.get("/api/v1/knowledge/drugs/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Get drug from PostgreSQL
    const drug = await prisma.drug.findUnique({
      where: { id },
    });

    if (!drug) {
      return res.status(404).json({
        code: 40401,
        message: "Drug not found",
        data: null,
      });
    }

    res.json({
      code: 0,
      message: "Drug retrieved successfully",
      data: drug,
    });
  } catch (error) {
    console.error("Get drug error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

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
  console.log(`Knowledge API service running on port ${PORT}`);
});

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("Shutting down Knowledge API service...");

  // Close database connections
  await prisma.$disconnect();
  await neo4jDriver.close();
  await esClient.close();

  process.exit(0);
});
