import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import axios from "axios";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3003;
const prisma = new PrismaClient();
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

// Knowledge API client
const knowledgeApiClient = axios.create({
  baseURL: process.env.KNOWLEDGE_API_URL || "http://localhost:3002",
  timeout: 10000,
});

// API routes
app.get("/health", (req, res) => {
  res.json({
    code: 0,
    message: "Valuation service is healthy",
    data: {
      timestamp: new Date().toISOString(),
      service: "valuation-svc",
    },
  });
});

// Valuation project endpoints
app.post("/api/v1/valuation/projects", async (req, res) => {
  try {
    const { project_name, drug_id, company_id } = req.body;
    const userId = (req as any).user?.userId;

    if (!project_name) {
      return res.status(400).json({
        code: 40001,
        message: "Project name is required",
        data: null,
      });
    }

    if (!userId) {
      return res.status(401).json({
        code: 40101,
        message: "User ID is required",
        data: null,
      });
    }

    // Create valuation project
    const project = await prisma.valuationProject.create({
      data: {
        projectName: project_name,
        userId,
        drugId: drug_id,
        companyId: company_id,
        status: "draft",
      },
    });

    res.status(201).json({
      code: 0,
      message: "Valuation project created successfully",
      data: project,
    });
  } catch (error) {
    console.error("Create project error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

app.get("/api/v1/valuation/projects", async (req, res) => {
  try {
    const userId = (req as any).user?.userId;

    if (!userId) {
      return res.status(401).json({
        code: 40101,
        message: "User ID is required",
        data: null,
      });
    }

    // Get user's valuation projects
    const projects = await prisma.valuationProject.findMany({
      where: { userId },
      include: {
        drug: true,
        company: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json({
      code: 0,
      message: "Projects retrieved successfully",
      data: projects,
    });
  } catch (error) {
    console.error("Get projects error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

app.get("/api/v1/valuation/projects/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.userId;

    if (!userId) {
      return res.status(401).json({
        code: 40101,
        message: "User ID is required",
        data: null,
      });
    }

    // Get project with parameters
    const project = await prisma.valuationProject.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        drug: true,
        company: true,
        parameters: true,
      },
    });

    if (!project) {
      return res.status(404).json({
        code: 40401,
        message: "Project not found",
        data: null,
      });
    }

    res.json({
      code: 0,
      message: "Project retrieved successfully",
      data: project,
    });
  } catch (error) {
    console.error("Get project error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

app.put("/api/v1/valuation/projects/:id/parameters", async (req, res) => {
  try {
    const { id } = req.params;
    const parameters = req.body;
    const userId = (req as any).user?.userId;

    if (!userId) {
      return res.status(401).json({
        code: 40101,
        message: "User ID is required",
        data: null,
      });
    }

    // Verify project belongs to user
    const project = await prisma.valuationProject.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!project) {
      return res.status(404).json({
        code: 40401,
        message: "Project not found",
        data: null,
      });
    }

    // Update or create parameters
    for (const [key, value] of Object.entries(parameters)) {
      await prisma.valuationParameter.upsert({
        where: {
          projectId_parameterKey: {
            projectId: id,
            parameterKey: key,
          },
        },
        create: {
          projectId: id,
          parameterKey: key,
          parameterValue: value,
        },
        update: {
          parameterValue: value,
        },
      });
    }

    // Get updated project with parameters
    const updatedProject = await prisma.valuationProject.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        drug: true,
        company: true,
        parameters: true,
      },
    });

    res.json({
      code: 0,
      message: "Parameters updated successfully",
      data: updatedProject,
    });
  } catch (error) {
    console.error("Update parameters error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

app.get("/api/v1/valuation/projects/:id/suggestions", async (req, res) => {
  try {
    const { id } = req.params;
    const { param_key } = req.query;
    const userId = (req as any).user?.userId;

    if (!param_key) {
      return res.status(400).json({
        code: 40002,
        message: "Parameter key is required",
        data: null,
      });
    }

    if (!userId) {
      return res.status(401).json({
        code: 40101,
        message: "User ID is required",
        data: null,
      });
    }

    // Verify project belongs to user
    const project = await prisma.valuationProject.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        drug: true,
        company: true,
      },
    });

    if (!project) {
      return res.status(404).json({
        code: 40401,
        message: "Project not found",
        data: null,
      });
    }

    // Generate suggestions based on project data
    let suggestions = [];

    // Example suggestions for clinical success rate
    if (param_key === "clinical_phase2_success_rate") {
      suggestions = [
        {
          value: 0.62,
          source: "Historical data for similar drugs",
          confidence: "high",
        },
        {
          value: 0.7,
          source: "Expert opinion from Nature Reviews",
          confidence: "medium",
        },
      ];
    }
    // Example suggestions for market size
    else if (param_key === "market_size") {
      suggestions = [
        {
          value: 1000000000,
          source: "Industry average for similar indications",
          confidence: "medium",
        },
        {
          value: 1500000000,
          source: "Analyst reports for target market",
          confidence: "high",
        },
      ];
    }
    // Default suggestions
    else {
      suggestions = [
        {
          value: 0.5,
          source: "Default value",
          confidence: "low",
        },
      ];
    }

    res.json({
      code: 0,
      message: "Suggestions retrieved successfully",
      data: {
        suggestions,
      },
    });
  } catch (error) {
    console.error("Get suggestions error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

// rNPV calculation endpoint
app.post("/api/v1/valuation/calculate", async (req, res) => {
  try {
    const { parameters } = req.body;

    if (!parameters) {
      return res.status(400).json({
        code: 40003,
        message: "Calculation parameters are required",
        data: null,
      });
    }

    // Perform rNPV calculation
    const result = calculateRnpv(parameters);

    res.json({
      code: 0,
      message: "rNPV calculation completed successfully",
      data: result,
    });
  } catch (error) {
    console.error("Calculation error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

// rNPV calculation function
function calculateRnpv(parameters: any) {
  // Extract parameters
  const {
    market_size = 1000000000,
    market_growth_rate = 0.05,
    market_penetration = 0.1,
    price_per_unit = 1000,
    variable_cost_per_unit = 200,
    fixed_costs = 100000000,
    discount_rate = 0.1,
    clinical_phase1_success_rate = 0.7,
    clinical_phase2_success_rate = 0.6,
    clinical_phase3_success_rate = 0.5,
    launch_year = 2026,
    patent_expiry_year = 2036,
  } = parameters;

  // Calculate net present value
  let npv = 0;
  const currentYear = new Date().getFullYear();

  // Calculate success probability
  const successProbability =
    clinical_phase1_success_rate *
    clinical_phase2_success_rate *
    clinical_phase3_success_rate;

  // Calculate cash flows for each year
  for (let year = launch_year; year <= patent_expiry_year; year++) {
    const yearDiff = year - currentYear;
    const discountFactor = Math.pow(1 + discount_rate, yearDiff);

    // Calculate revenue for this year
    const yearGrowth = Math.pow(1 + market_growth_rate, year - launch_year);
    const yearMarketSize = market_size * yearGrowth;
    const yearPenetration = Math.min(
      market_penetration * (year - launch_year + 1),
      1,
    );
    const yearRevenue =
      yearMarketSize *
        yearPenetration *
        (price_per_unit - variable_cost_per_unit) -
      fixed_costs;

    // Calculate present value
    const presentValue = yearRevenue / discountFactor;
    npv += presentValue;
  }

  // Apply success probability
  const rnpv = npv * successProbability;

  return {
    rnpv,
    npv,
    successProbability,
    parameters,
    assumptions: {
      market_size,
      market_growth_rate,
      market_penetration,
      price_per_unit,
      variable_cost_per_unit,
      fixed_costs,
      discount_rate,
      clinical_phase1_success_rate,
      clinical_phase2_success_rate,
      clinical_phase3_success_rate,
      launch_year,
      patent_expiry_year,
    },
  };
}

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
  console.log(`Valuation service running on port ${PORT}`);
});

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("Shutting down Valuation service...");

  // Close database connection
  await prisma.$disconnect();

  process.exit(0);
});
