import "dotenv/config";

const BASE_URL = process.env.SMOKE_BASE_URL || "http://localhost:8000";
const EMAIL = process.env.SMOKE_USER_EMAIL || "founder@biomed.local";
const PASSWORD = process.env.SMOKE_USER_PASSWORD || "Founder@123456";

const assert = (condition: unknown, message: string) => {
  if (!condition) {
    throw new Error(message);
  }
};

const requestJson = async (
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: any }> => {
  const response = await fetch(`${BASE_URL}${path}`, init);
  const text = await response.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  return { status: response.status, body };
};

async function main() {
  console.log(`[smoke-dual-surface] base=${BASE_URL}`);

  const health = await requestJson("/api/v1/health");
  assert(health.status === 200, `health check failed: ${health.status}`);

  const login = await requestJson("/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  assert(login.status === 200, `login failed: ${login.status}`);
  assert(login.body?.success === true, "login response success=false");

  const accessToken: string | undefined = login.body?.data?.accessToken;
  const tenantId: string | undefined = login.body?.data?.user?.tenantId;
  assert(Boolean(accessToken), "missing access token");
  assert(Boolean(tenantId), "missing tenant id");

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "x-tenant-id": tenantId!,
    "x-session-id": "smoke-dual-surface-session",
    "x-client-id": "smoke-dual-surface-client",
  };

  const me = await requestJson("/api/v1/auth/me", { headers });
  assert(me.status === 200, `auth me failed: ${me.status}`);
  assert(me.body?.success === true, "auth me success=false");

  const opLogs = await requestJson(
    "/api/v1/platform/analytics/operations?days=1&limit=5",
    { headers },
  );
  assert(
    opLogs.status === 200 || opLogs.status === 403,
    `operation logs unexpected status: ${opLogs.status}`,
  );

  const opSummary = await requestJson(
    "/api/v1/platform/analytics/operations/summary?days=1",
    { headers },
  );
  assert(
    opSummary.status === 200 || opSummary.status === 403,
    `operation summary unexpected status: ${opSummary.status}`,
  );

  console.log(
    JSON.stringify(
      {
        success: true,
        loginRole: login.body?.data?.user?.role,
        tenantId,
        operationLogsStatus: opLogs.status,
        operationSummaryStatus: opSummary.status,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error("[smoke-dual-surface] failed", error);
  process.exit(1);
});

