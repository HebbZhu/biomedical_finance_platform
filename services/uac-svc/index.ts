import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const prisma = new PrismaClient();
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
const REFRESH_TOKEN_SECRET = getRequiredEnv("REFRESH_TOKEN_SECRET");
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
    message: "UAC service is healthy",
    data: {
      timestamp: new Date().toISOString(),
      service: "uac-svc",
    },
  });
});

// Auth routes
app.post("/api/v1/auth/register", async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Validate input
    if (!email || !password || !name) {
      return res.status(400).json({
        code: 40001,
        message: "Email, password and name are required",
        data: null,
      });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(400).json({
        code: 40002,
        message: "User with this email already exists",
        data: null,
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
      },
    });

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, name: user.name },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    res.status(201).json({
      code: 0,
      message: "User registered successfully",
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        access_token: token,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

app.post("/api/v1/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        code: 40001,
        message: "Email and password are required",
        data: null,
      });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(401).json({
        code: 40102,
        message: "Invalid email or password",
        data: null,
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        code: 40102,
        message: "Invalid email or password",
        data: null,
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, name: user.name },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    // Generate refresh token
    const refreshToken = jwt.sign({ userId: user.id }, REFRESH_TOKEN_SECRET, {
      expiresIn: "30d",
    });

    res.json({
      code: 0,
      message: "Login successful",
      data: {
        access_token: token,
        refresh_token: refreshToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
        },
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

app.post("/api/v1/auth/refresh-token", async (req, res) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({
        code: 40003,
        message: "Refresh token is required",
        data: null,
      });
    }

    // Verify refresh token
    jwt.verify(refresh_token, REFRESH_TOKEN_SECRET, async (err, decoded) => {
      if (err) {
        return res.status(403).json({
          code: 40302,
          message: "Invalid or expired refresh token",
          data: null,
        });
      }

      const { userId } = decoded as any;

      // Find user
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        return res.status(401).json({
          code: 40103,
          message: "User not found",
          data: null,
        });
      }

      // Generate new access token
      const token = jwt.sign(
        { userId: user.id, email: user.email, name: user.name },
        JWT_SECRET,
        { expiresIn: "7d" },
      );

      res.json({
        code: 0,
        message: "Token refreshed successfully",
        data: {
          access_token: token,
        },
      });
    });
  } catch (error) {
    console.error("Refresh token error:", error);
    res.status(500).json({
      code: 50001,
      message: "Internal server error",
      data: null,
    });
  }
});

// Protected routes
app.get("/api/v1/auth/me", authenticateJWT, async (req, res) => {
  try {
    const { userId } = (req as any).user;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        code: 40401,
        message: "User not found",
        data: null,
      });
    }

    res.json({
      code: 0,
      message: "User information retrieved successfully",
      data: user,
    });
  } catch (error) {
    console.error("Get user error:", error);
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
  console.log(`UAC service running on port ${PORT}`);
});
