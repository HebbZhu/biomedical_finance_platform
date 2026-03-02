export type UserRole = "admin" | "analyst";

export type AuthCapability =
  | "platform.access"
  | "governance.review"
  | "scheduler.manage"
  | "analytics.view"
  | "access.manage";

const KNOWN_CAPABILITIES: AuthCapability[] = [
  "platform.access",
  "governance.review",
  "scheduler.manage",
  "analytics.view",
  "access.manage",
];

export const PLATFORM_ACCESS_TOKEN_KEY = "platform_access_token";
export const PLATFORM_REFRESH_TOKEN_KEY = "platform_refresh_token";
export const PLATFORM_USER_KEY = "platform_user";
export const PLATFORM_TENANT_ID_KEY = "platform_tenant_id";

type StoredUser = {
  id?: string;
  name?: string;
  email?: string;
  role?: UserRole;
  tenantId?: string;
  capabilities?: string[];
  isSuperAdmin?: boolean;
};

const parseStoredObject = <T>(raw: string | null): T | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as T;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

const normalizeCapabilities = (value: unknown): AuthCapability[] => {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is AuthCapability =>
    KNOWN_CAPABILITIES.includes(item as AuthCapability),
  );
};

export const getStoredAccessToken = (): string | null =>
  localStorage.getItem("accessToken") ||
  localStorage.getItem("api_key") ||
  localStorage.getItem("token");

export const getStoredPlatformAccessToken = (): string | null =>
  localStorage.getItem(PLATFORM_ACCESS_TOKEN_KEY);

export const buildAuthHeaders = (
  headers?: HeadersInit,
  includeJsonContentType = true,
): Headers => {
  const merged = new Headers(headers);
  if (includeJsonContentType && !merged.has("Content-Type")) {
    merged.set("Content-Type", "application/json");
  }

  const token = getStoredAccessToken();
  if (token && !merged.has("Authorization")) {
    merged.set("Authorization", `Bearer ${token}`);
  }
  return merged;
};

export const authedFetch = (
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> => {
  return fetch(input, {
    ...init,
    headers: buildAuthHeaders(init?.headers),
  });
};

export const getStoredUser = (): StoredUser | null =>
  parseStoredObject<StoredUser>(localStorage.getItem("user"));

export const getStoredUserRole = (): UserRole => {
  const role = getStoredUser()?.role;
  return role === "admin" ? "admin" : "analyst";
};

export const getStoredUserCapabilities = (): AuthCapability[] =>
  normalizeCapabilities(getStoredUser()?.capabilities);

export const isAdminUser = () => getStoredUserRole() === "admin";

export const getStoredPlatformUser = (): StoredUser | null =>
  parseStoredObject<StoredUser>(localStorage.getItem(PLATFORM_USER_KEY));

export const getStoredPlatformRole = (): UserRole => {
  const role = getStoredPlatformUser()?.role;
  return role === "admin" ? "admin" : "analyst";
};

export const getStoredPlatformCapabilities = (): AuthCapability[] =>
  normalizeCapabilities(getStoredPlatformUser()?.capabilities);

export const isPlatformSuperAdmin = (): boolean =>
  Boolean(getStoredPlatformUser()?.isSuperAdmin);

export const hasPlatformCapability = (capability: AuthCapability): boolean =>
  getStoredPlatformCapabilities().includes(capability);

export const isPlatformSessionActive = (): boolean => {
  if (!getStoredPlatformAccessToken()) return false;
  return hasPlatformCapability("platform.access");
};

export const savePlatformSession = (payload: {
  accessToken: string;
  refreshToken?: string;
  user: {
    id?: string;
    name?: string;
    email?: string;
    role?: UserRole;
    tenantId?: string;
    capabilities?: string[];
    isSuperAdmin?: boolean;
  };
}) => {
  localStorage.setItem(PLATFORM_ACCESS_TOKEN_KEY, payload.accessToken);
  localStorage.setItem(
    PLATFORM_REFRESH_TOKEN_KEY,
    payload.refreshToken || payload.accessToken,
  );
  localStorage.setItem(PLATFORM_USER_KEY, JSON.stringify(payload.user || {}));
  if (payload.user?.tenantId) {
    localStorage.setItem(PLATFORM_TENANT_ID_KEY, payload.user.tenantId);
  }
};

export const clearPlatformSession = () => {
  localStorage.removeItem(PLATFORM_ACCESS_TOKEN_KEY);
  localStorage.removeItem(PLATFORM_REFRESH_TOKEN_KEY);
  localStorage.removeItem(PLATFORM_USER_KEY);
  localStorage.removeItem(PLATFORM_TENANT_ID_KEY);
};
