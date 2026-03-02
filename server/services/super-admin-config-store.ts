import fs from "node:fs";
import path from "node:path";

const STORE_DIR = path.resolve(
  process.cwd(),
  "server/data/super-admin",
);
const STORE_FILE = path.resolve(STORE_DIR, "runtime-config-overrides.json");

export type RuntimeConfigValue = string | number | boolean | string[];
export type RuntimeConfigOverrides = Record<string, RuntimeConfigValue>;

const ensureStoreDir = () => {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
};

export const readRuntimeConfigOverrides = (): RuntimeConfigOverrides => {
  try {
    if (!fs.existsSync(STORE_FILE)) return {};
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as RuntimeConfigOverrides;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed;
  } catch {
    return {};
  }
};

export const writeRuntimeConfigOverrides = (overrides: RuntimeConfigOverrides) => {
  ensureStoreDir();
  fs.writeFileSync(STORE_FILE, JSON.stringify(overrides, null, 2), "utf8");
};

const valueToEnvString = (value: RuntimeConfigValue): string => {
  if (Array.isArray(value)) return value.join(",");
  return String(value);
};

export const applyRuntimeConfigOverrides = (overrides: RuntimeConfigOverrides) => {
  for (const [key, value] of Object.entries(overrides)) {
    process.env[key] = valueToEnvString(value);
  }
};

// Apply persisted overrides at boot-time import.
applyRuntimeConfigOverrides(readRuntimeConfigOverrides());
