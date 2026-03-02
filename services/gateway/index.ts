import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { createProxyMiddleware } from "http-proxy-middleware";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;
const IS_PROD = process.env.NODE_ENV === "production";

const getRequiredEnv = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return value;
};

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

const JWT_SECRET = getRequiredEnv("JWT_SECRET");
const corsOrigin = resolveCorsOrigins();
const corsCredentials = corsOrigin !== "*";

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

// JWT authentication middleware
const authenticateJWT = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) => {
  const authHeader = req.headers.authorization;

  if (authHeader) {
    const token = authHeader.split(" ")[1];

    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (err) {
        return res.status(403).json({
          code: 40301,
          message: "Invalid or expired token",
          data: null,
        });
      }

      // Inject user information into request
      (req as any).user = user;
      next();
    });
  } else {
    res.status(401).json({
      code: 40101,
      message: "Authorization header required",
      data: null,
    });
  }
};

// API routes
app.get("/health", (req, res) => {
  res.json({
    code: 0,
    message: "Gateway service is healthy",
    data: {
      timestamp: new Date().toISOString(),
      service: "gateway",
    },
  });
});

// Proxy routes to microservices
const uacSvcProxy = createProxyMiddleware({
  target: process.env.UAC_SVC_URL || "http://localhost:3001",
  changeOrigin: true,
  pathRewrite: {
    "^/api/v1/auth": "/api/v1/auth",
  },
});

const knowledgeApiProxy = createProxyMiddleware({
  target: process.env.KNOWLEDGE_API_URL || "http://localhost:3002",
  changeOrigin: true,
  pathRewrite: {
    "^/api/v1/knowledge": "/api/v1/knowledge",
  },
});

const valuationSvcProxy = createProxyMiddleware({
  target: process.env.VALUATION_SVC_URL || "http://localhost:3003",
  changeOrigin: true,
  pathRewrite: {
    "^/api/v1/valuation": "/api/v1/valuation",
  },
});

const knowledgeEngineProxy = createProxyMiddleware({
  target: process.env.KNOWLEDGE_ENGINE_URL || "http://localhost:3004",
  changeOrigin: true,
  pathRewrite: {
    "^/api/v1/knowledge-engine": "/api/v1/knowledge-engine",
  },
});

const industryStatusProxy = createProxyMiddleware({
  target: process.env.INDUSTRY_STATUS_SVC_URL || "http://localhost:3010",
  changeOrigin: true,
  pathRewrite: {
    "^/api/v1/industry-status": "/api/v1/industry-status",
  },
});

const operationMonitoringProxy = createProxyMiddleware({
  target: process.env.OPERATION_MONITORING_SVC_URL || "http://localhost:3011",
  changeOrigin: true,
  pathRewrite: {
    "^/api/v1/monitoring": "/api/v1/monitoring",
  },
});

const investmentAttractionProxy = createProxyMiddleware({
  target: process.env.INVESTMENT_ATTRACTION_SVC_URL || "http://localhost:3012",
  changeOrigin: true,
  pathRewrite: {
    "^/api/v1/investment-attraction": "/api/v1/investment-attraction",
  },
});

const graphProxy = createProxyMiddleware({
  target: process.env.KNOWLEDGE_API_URL || "http://localhost:3002",
  changeOrigin: true,
  pathRewrite: {
    "^/api/v1/graph": "/api/v1/graph",
  },
});

// Public routes
app.use("/api/v1/auth", uacSvcProxy);

// Protected routes
app.use("/api/v1/knowledge", authenticateJWT, knowledgeApiProxy);
app.use("/api/v1/graph", authenticateJWT, graphProxy);
app.use("/api/v1/valuation", authenticateJWT, valuationSvcProxy);
app.use("/api/v1/knowledge-engine", authenticateJWT, knowledgeEngineProxy);
app.use("/api/v1/industry-status", authenticateJWT, industryStatusProxy);
app.use("/api/v1/monitoring", authenticateJWT, operationMonitoringProxy);
app.use(
  "/api/v1/investment-attraction",
  authenticateJWT,
  investmentAttractionProxy,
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
  console.log(`Gateway service running on port ${PORT}`);
});
