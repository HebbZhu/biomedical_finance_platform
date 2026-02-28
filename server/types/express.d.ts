import "express";

declare global {
  namespace Express {
    interface Request {
      tenantId?: string;
      id?: string;
      auth?: {
        tenantId: string;
        apiKeyId: string | null;
        role: "admin" | "analyst";
        keyName?: string;
      };
    }
  }
}

export {};
