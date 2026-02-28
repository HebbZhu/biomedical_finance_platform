import { createHash } from "node:crypto";

export const hashApiKey = (rawKey: string) =>
  createHash("sha256").update(rawKey).digest("hex");
