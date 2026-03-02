export const AUTH_CAPABILITIES = [
  "platform.access",
  "governance.review",
  "scheduler.manage",
  "analytics.view",
  "access.manage",
] as const;

export type AuthCapability = (typeof AUTH_CAPABILITIES)[number];

export const AUTH_CAPABILITY_META: Record<
  AuthCapability,
  { label: string; description: string }
> = {
  "platform.access": {
    label: "Platform Access",
    description: "Enter platform workspace and use platform-scoped session.",
  },
  "governance.review": {
    label: "Governance Review",
    description: "Review unresolved transaction assets and alias mappings.",
  },
  "scheduler.manage": {
    label: "Scheduler Manage",
    description: "Manage WeChat groups, crawling, and schedule runs.",
  },
  "analytics.view": {
    label: "Analytics View",
    description: "Read platform analytics summary and events.",
  },
  "access.manage": {
    label: "Access Manage",
    description: "Manage role capability assignment in platform console.",
  },
};

const CAPABILITY_SET = new Set<AuthCapability>(AUTH_CAPABILITIES);

const DEFAULT_ROLE_CAPABILITIES: Record<"admin" | "analyst", AuthCapability[]> = {
  admin: [...AUTH_CAPABILITIES],
  analyst: [],
};

const normalizeCapability = (value: unknown): AuthCapability | null => {
  if (typeof value !== "string") return null;
  const normalized = value.trim() as AuthCapability;
  return CAPABILITY_SET.has(normalized) ? normalized : null;
};

const extractCapabilities = (value: unknown, depth = 0): AuthCapability[] => {
  if (depth > 4 || value == null) return [];

  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeCapability(item))
      .filter((item): item is AuthCapability => Boolean(item));
  }

  if (typeof value !== "object") {
    const single = normalizeCapability(value);
    return single ? [single] : [];
  }

  const source = value as Record<string, unknown>;
  const collected: AuthCapability[] = [];
  const fields = ["capabilities", "permissions", "allow"] as const;
  for (const field of fields) {
    if (field in source) {
      collected.push(...extractCapabilities(source[field], depth + 1));
    }
  }
  return collected;
};

const normalizeWithDependencies = (
  input: Iterable<AuthCapability>,
): AuthCapability[] => {
  const merged = new Set<AuthCapability>(input);
  const needsPlatformAccess =
    merged.has("governance.review") ||
    merged.has("scheduler.manage") ||
    merged.has("analytics.view") ||
    merged.has("access.manage");
  if (needsPlatformAccess) {
    merged.add("platform.access");
  }
  return AUTH_CAPABILITIES.filter((capability) => merged.has(capability));
};

export const normalizeRequestedCapabilities = (
  value: unknown,
): AuthCapability[] => {
  const extracted = extractCapabilities(value);
  return normalizeWithDependencies(extracted);
};

export const resolveCapabilities = (
  role: "admin" | "analyst",
  rolePermissions?: unknown,
): AuthCapability[] => {
  const merged = new Set<AuthCapability>(DEFAULT_ROLE_CAPABILITIES[role]);
  for (const capability of extractCapabilities(rolePermissions)) {
    merged.add(capability);
  }
  return normalizeWithDependencies(merged);
};

export const buildRolePermissionsPayload = (
  currentPermissions: unknown,
  capabilities: AuthCapability[],
): Record<string, unknown> => {
  if (
    currentPermissions &&
    typeof currentPermissions === "object" &&
    !Array.isArray(currentPermissions)
  ) {
    return {
      ...(currentPermissions as Record<string, unknown>),
      capabilities: normalizeWithDependencies(capabilities),
    };
  }
  return { capabilities: normalizeWithDependencies(capabilities) };
};
