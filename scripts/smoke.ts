import dotenv from "dotenv";
import {
  spawn,
  spawnSync,
  type ChildProcessWithoutNullStreams,
} from "node:child_process";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";

dotenv.config();

type Result = {
  test: string;
  pass: boolean;
  detail: string;
};

type ApiResponse = {
  status: number;
  body: any;
  headers: Headers;
};

const smokePort = Number(process.env.SMOKE_PORT ?? 8011);
const baseUrl = `http://127.0.0.1:${smokePort}`;
const apiBase = `${baseUrl}/api/v1`;
// Use a dedicated tenant/key so smoke runs never pollute the user's normal dev tenant.
const adminKey =
  process.env.SMOKE_ADMIN_API_KEY ?? "smoke_tenant_a_admin_key_123456789";
const defaultTenantName = process.env.SMOKE_TENANT_A_NAME ?? "Smoke Tenant A";
const tenantBName = process.env.SMOKE_TENANT_B_NAME ?? "Smoke Tenant B";
const tenantBKey =
  process.env.SMOKE_TENANT_B_API_KEY ?? "smoke_tenant_b_admin_key_123456789";
const analystKey =
  process.env.SMOKE_ANALYST_API_KEY ?? "smoke_tenant_a_analyst_key_123456789";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required.");
}

const results: Result[] = [];

const addResult = (test: string, pass: boolean, detail: string) => {
  results.push({ test, pass, detail });
};

const spawnServer = (): ChildProcessWithoutNullStreams => {
  const command =
    process.platform === "win32"
      ? { cmd: "cmd.exe", args: ["/c", "pnpm exec tsx server/index.ts"] }
      : { cmd: "sh", args: ["-lc", "pnpm exec tsx server/index.ts"] };

  return spawn(command.cmd, command.args, {
    cwd: process.cwd(),
    env: {
      ...process.env,
      AUTH_REQUIRED: "true",
      PORT: String(smokePort),
      // Smoke tests must be deterministic and cost-free: disable paid model/search providers.
      ANALYSIS_MODEL_PROVIDERS: "rule_based",
      OPENAI_API_KEY: "",
      AI302_API_KEY: "",
      QWEN_API_KEY: "",
      AMINER_API_KEY: "",
    },
    stdio: "pipe",
  });
};

const terminateServer = async (server: ChildProcessWithoutNullStreams) => {
  if (!server.pid || server.exitCode !== null) return;

  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], {
      stdio: "ignore",
    });
    return;
  }

  server.kill("SIGTERM");
  await sleep(500);
  if (server.exitCode === null) {
    server.kill("SIGKILL");
  }
};

const waitForHealth = async () => {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`${apiBase}/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await sleep(250);
  }
  return false;
};

const apiCall = async (args: {
  path: string;
  method?: string;
  key?: string;
  body?: unknown;
}): Promise<ApiResponse> => {
  const headers: Record<string, string> = {};
  if (args.key) headers.authorization = `Bearer ${args.key}`;
  if (args.body != null) headers["content-type"] = "application/json";

  try {
    const response = await fetch(`${apiBase}${args.path}`, {
      method: args.method ?? "GET",
      headers,
      body: args.body == null ? undefined : JSON.stringify(args.body),
    });

    const text = await response.text();
    let body: any = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }

    return { status: response.status, body, headers: response.headers };
  } catch (err) {
    return {
      status: 0,
      body: err instanceof Error ? err.message : String(err),
      headers: new Headers(),
    };
  }
};

const ensureTenantAndKey = async (params: {
  tenantName: string;
  rawKey: string;
  keyName: string;
  role: "admin" | "analyst";
}) => {
  const prisma = new PrismaClient();
  try {
    let tenant = await prisma.tenant.findUnique({
      where: { name: params.tenantName },
    });

    if (!tenant) {
      tenant = await prisma.tenant.create({
        data: { name: params.tenantName },
      });
    }

    const keyHash = createHash("sha256").update(params.rawKey).digest("hex");
    const existing = await prisma.apiKey.findUnique({
      where: { keyHash },
    });

    if (!existing) {
      await prisma.apiKey.create({
        data: {
          tenantId: tenant.id,
          name: params.keyName,
          keyHash,
          role: params.role,
        },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
};

const waitForTask = async (taskId: string) => {
  for (let i = 0; i < 120; i++) {
    const result = await apiCall({
      path: `/valuation/results/${taskId}`,
      key: adminKey,
    });

    if (result.status === 200 && result.body?.data?.status === "completed") {
      return { completed: true, body: result.body?.data };
    }
    if (result.status === 200 && result.body?.data?.status === "failed") {
      return { completed: false, body: result.body?.data };
    }

    await sleep(500);
  }

  return { completed: false, body: null };
};

const waitForAnalysisTask = async (taskId: string) => {
  for (let i = 0; i < 120; i++) {
    const result = await apiCall({
      path: `/parameters/analyze-company/status/${taskId}`,
      key: adminKey,
    });

    if (result.status === 200 && result.body?.data?.status === "completed") {
      return { completed: true, body: result.body?.data };
    }
    if (result.status === 200 && result.body?.data?.status === "failed") {
      return { completed: false, body: result.body?.data };
    }

    await sleep(500);
  }

  return { completed: false, body: null };
};

const waitForGapFillTask = async (taskId: string) => {
  for (let i = 0; i < 120; i++) {
    const result = await apiCall({
      path: `/parameters/gap-fill/status/${taskId}`,
      key: adminKey,
    });

    if (result.status === 200 && result.body?.data?.status === "completed") {
      return { completed: true, body: result.body?.data };
    }
    if (result.status === 200 && result.body?.data?.status === "failed") {
      return { completed: false, body: result.body?.data };
    }

    await sleep(500);
  }

  return { completed: false, body: null };
};

const fetchAnalysisMaterials = async (taskId: string) => {
  return apiCall({
    path: `/parameters/analyze-company/materials/${taskId}`,
    key: adminKey,
  });
};

const fetchGapFillMaterials = async (taskId: string) => {
  return apiCall({
    path: `/parameters/gap-fill/materials/${taskId}`,
    key: adminKey,
  });
};

const run = async () => {
  let server: ChildProcessWithoutNullStreams | null = null;
  let cleanedUp = false;
  const cleanup = async () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (server) {
      await terminateServer(server);
    }
  };

  process.once("SIGINT", () => {
    void cleanup().finally(() => process.exit(130));
  });
  process.once("SIGTERM", () => {
    void cleanup().finally(() => process.exit(143));
  });
  process.once("uncaughtException", (err) => {
    console.error(err);
    void cleanup().finally(() => process.exit(1));
  });
  process.once("unhandledRejection", (err) => {
    console.error(err);
    void cleanup().finally(() => process.exit(1));
  });

  await ensureTenantAndKey({
    tenantName: defaultTenantName,
    rawKey: adminKey,
    keyName: "seed-admin",
    role: "admin",
  });

  await ensureTenantAndKey({
    tenantName: tenantBName,
    rawKey: tenantBKey,
    keyName: "smoke-tenant-b-admin",
    role: "admin",
  });

  server = spawnServer();
  const serverStdErr: string[] = [];
  const serverStdOut: string[] = [];
  server.stdout.on("data", (chunk) => serverStdOut.push(String(chunk)));
  server.stderr.on("data", (chunk) => serverStdErr.push(String(chunk)));

  try {
    const healthy = await waitForHealth();
    if (!healthy) {
      throw new Error("Server failed to start for smoke tests.");
    }

    addResult("health_open", true, "GET /health returned 200");

    const unauth = await apiCall({ path: "/auth/me" });
    addResult(
      "auth_required",
      unauth.status === 401,
      `status=${unauth.status}`,
    );

    const createAnalyst = await apiCall({
      path: "/admin/api-keys",
      method: "POST",
      key: adminKey,
      body: {
        name: "smoke-tenant-a-analyst",
        role: "analyst",
        key: analystKey,
      },
    });
    addResult(
      "admin_create_api_key",
      createAnalyst.status === 201 || createAnalyst.status === 409,
      `status=${createAnalyst.status}`,
    );

    const me = await apiCall({ path: "/auth/me", key: adminKey });
    addResult(
      "admin_auth_me",
      me.status === 200 && Boolean(me.body?.data?.tenant_id),
      `status=${me.status}`,
    );

    const adminList = await apiCall({ path: "/admin/api-keys", key: adminKey });
    addResult(
      "admin_list_api_keys",
      adminList.status === 200,
      `status=${adminList.status}`,
    );

    const analystForbidden = await apiCall({
      path: "/admin/api-keys",
      key: analystKey,
    });
    addResult(
      "analyst_forbidden_admin",
      analystForbidden.status === 403,
      `status=${analystForbidden.status}`,
    );

    const createdParam = await apiCall({
      path: "/reference-params",
      method: "POST",
      key: adminKey,
      body: {
        scopeLevel: "domain",
        region: "US",
        paramKey: "peak_market_share",
        indicationKey: "oncology-nsclc",
        valueNumber: 16,
        unit: "percent",
        version: `smoke-${Date.now()}`,
        effectiveDate: "2026-02-10T00:00:00.000Z",
        sourceType: "manual",
        sourceRef: "smoke",
        confidence: 0.5,
      },
    });

    const paramId = createdParam.body?.data?.id as string | undefined;
    addResult(
      "create_reference_param",
      createdParam.status === 200 && Boolean(paramId),
      `status=${createdParam.status}`,
    );

    const analystApprove = await apiCall({
      path: `/reference-params/${paramId}/approve`,
      method: "POST",
      key: analystKey,
      body: { approvedBy: "analyst" },
    });
    addResult(
      "analyst_cannot_approve_param",
      analystApprove.status === 403,
      `status=${analystApprove.status}`,
    );

    const adminApprove = await apiCall({
      path: `/reference-params/${paramId}/approve`,
      method: "POST",
      key: adminKey,
      body: { approvedBy: "admin", lock: true },
    });
    addResult(
      "admin_can_approve_param",
      adminApprove.status === 200,
      `status=${adminApprove.status}`,
    );

    const tenantBApprove = await apiCall({
      path: `/reference-params/${paramId}/approve`,
      method: "POST",
      key: tenantBKey,
      body: { approvedBy: "tenant-b-admin", lock: true },
    });
    addResult(
      "tenant_isolation_reference_param",
      tenantBApprove.status === 404,
      `status=${tenantBApprove.status}`,
    );

    const valuationSubmit = await apiCall({
      path: "/valuation/submit",
      method: "POST",
      key: adminKey,
      body: {
        overrides: {
          discount_rate: 0.1,
          tax_rate: 0.21,
          opex_rate: 0.2,
        },
        company_name: "__SMOKE__ Smoke Bio",
        region: "US",
        financials: {
          cash_equivalents: 10,
          total_debt: 2,
          shares_outstanding: 5,
        },
        platform: {
          value: 5,
          description: "Platform X",
        },
        pipelines: [
          {
            name: "Lead Asset",
            indications: [
              {
                name: "NSCLC",
                phase: "Phase 2",
                params: {
                  target_patients: 50_000,
                  price_per_patient: 100_000,
                  peak_market_share: 15,

                  pos_p1: 0.6,
                  pos_p2: 0.4,
                  pos_p3: 0.6,
                  pos_nda: 0.9,

                  cost_p1: 8,
                  cost_p2: 15,
                  cost_p3: 25,
                  cost_nda: 5,

                  duration_p1: 2,
                  duration_p2: 2,
                  duration_p3: 3,
                  duration_nda: 1,
                },
              },
            ],
          },
        ],
      },
    });

    const taskId = valuationSubmit.body?.data?.task_id as string | undefined;
    addResult(
      "valuation_submit_queued",
      valuationSubmit.status === 202 && Boolean(taskId),
      `status=${valuationSubmit.status}`,
    );

    const valuationDone = taskId
      ? await waitForTask(taskId)
      : { completed: false, body: null };
    addResult(
      "valuation_async_completed",
      valuationDone.completed,
      valuationDone.completed
        ? `final=${valuationDone.body?.final_valuation ?? "n/a"}`
        : "not completed",
    );

    const exportResult = taskId
      ? await apiCall({ path: `/valuation/export/${taskId}`, key: adminKey })
      : { status: 0, body: null, headers: new Headers() };
    addResult(
      "valuation_export_csv",
      exportResult.status === 200 &&
        (exportResult.headers.get("content-type") ?? "").startsWith("text/csv"),
      `status=${exportResult.status}`,
    );

    const recalc = await apiCall({
      path: "/valuation/recalculate",
      method: "POST",
      key: adminKey,
      body: { task_id: taskId },
    });
    const recalcTaskId = recalc.body?.data?.task_id as string | undefined;
    addResult(
      "valuation_recalculate_queued",
      recalc.status === 202 && Boolean(recalcTaskId),
      `status=${recalc.status}`,
    );

    const recalcDone = recalcTaskId
      ? await waitForTask(recalcTaskId)
      : { completed: false, body: null };
    addResult(
      "valuation_recalculate_completed",
      recalcDone.completed,
      recalcDone.completed ? "completed" : "not completed",
    );

    const metricsAdmin = await fetch(`${baseUrl}/metrics`, {
      headers: { authorization: `Bearer ${adminKey}` },
    });
    addResult(
      "metrics_admin_access",
      metricsAdmin.status === 200,
      `status=${metricsAdmin.status}`,
    );

    const metricsAnalyst = await fetch(`${baseUrl}/metrics`, {
      headers: { authorization: `Bearer ${analystKey}` },
    });
    addResult(
      "metrics_analyst_forbidden",
      metricsAnalyst.status === 403,
      `status=${metricsAnalyst.status}`,
    );

    await apiCall({ path: "/documents", key: adminKey });

    const analysisSubmit = await apiCall({
      path: "/parameters/analyze-company",
      method: "POST",
      key: adminKey,
      body: { company_name: "AstraZeneca" },
    });
    const analysisTaskId = analysisSubmit.body?.data?.task_id as
      | string
      | undefined;
    addResult(
      "analysis_submit_queued",
      analysisSubmit.status === 202 && Boolean(analysisTaskId),
      `status=${analysisSubmit.status}`,
    );

    const analysisConfirm = analysisTaskId
      ? await apiCall({
          path: `/parameters/analyze-company/confirm/${analysisTaskId}`,
          method: "POST",
          key: adminKey,
          body: {},
        })
      : { status: 0, body: null, headers: new Headers() };
    addResult(
      "analysis_confirmed",
      analysisConfirm.status === 200,
      `status=${analysisConfirm.status}`,
    );

    const analysisDone = analysisTaskId
      ? await waitForAnalysisTask(analysisTaskId)
      : { completed: false, body: null };
    addResult(
      "analysis_async_completed",
      analysisDone.completed,
      analysisDone.completed
        ? `source_count=${analysisDone.body?.result?.metadata?.source_count ?? "n/a"}`
        : "not completed",
    );

    const persistedCount = Number(
      analysisDone.body?.result?.metadata?.persisted_document_count ?? 0,
    );
    const persistedDocs = Array.isArray(
      analysisDone.body?.result?.metadata?.persisted_documents,
    )
      ? analysisDone.body.result.metadata.persisted_documents
      : [];
    addResult(
      "analysis_persists_materials",
      persistedCount > 0 && persistedDocs.length > 0,
      `task_persisted=${persistedCount}`,
    );

    const firstPersistedId = persistedDocs[0]?.id
      ? String(persistedDocs[0].id)
      : null;
    const snippets = firstPersistedId
      ? await apiCall({
          path: `/documents/${firstPersistedId}/snippets`,
          key: adminKey,
        })
      : { status: 0, body: null, headers: new Headers() };
    const snippetCount = Array.isArray(snippets.body?.data)
      ? snippets.body.data.length
      : 0;
    addResult(
      "analysis_persists_snippets",
      snippets.status === 200 && snippetCount > 0,
      `status=${snippets.status} count=${snippetCount}`,
    );

    const materialsRes = analysisTaskId
      ? await fetchAnalysisMaterials(analysisTaskId)
      : { status: 0, body: null, headers: new Headers() };
    const materialDocCount = Array.isArray(materialsRes.body?.data?.documents)
      ? materialsRes.body.data.documents.length
      : 0;
    addResult(
      "analysis_materials_endpoint",
      materialsRes.status === 200 && materialDocCount > 0,
      `status=${materialsRes.status} count=${materialDocCount}`,
    );

    const firstGap = analysisDone.body?.result?.metadata?.gap_plan?.gaps?.[0];
    const gapFillCreate =
      analysisTaskId && firstGap
        ? await apiCall({
            path: "/parameters/gap-fill",
            method: "POST",
            key: adminKey,
            body: {
              analysis_task_id: analysisTaskId,
              selected: [
                {
                  paramKey: firstGap.paramKey,
                  scopeLevel: firstGap.scopeLevel,
                  indicationKey: firstGap.indicationKey,
                },
              ],
            },
          })
        : { status: 0, body: null, headers: new Headers() };

    const gapFillTaskId = gapFillCreate.body?.data?.task_id as
      | string
      | undefined;
    addResult(
      "gap_fill_submit_awaiting",
      gapFillCreate.status === 202 && Boolean(gapFillTaskId),
      `status=${gapFillCreate.status}`,
    );

    const gapFillConfirm = gapFillTaskId
      ? await apiCall({
          path: `/parameters/gap-fill/confirm/${gapFillTaskId}`,
          method: "POST",
          key: adminKey,
          body: {},
        })
      : { status: 0, body: null, headers: new Headers() };
    addResult(
      "gap_fill_confirmed",
      gapFillConfirm.status === 200,
      `status=${gapFillConfirm.status}`,
    );

    const gapFillDone = gapFillTaskId
      ? await waitForGapFillTask(gapFillTaskId)
      : { completed: false, body: null };
    addResult(
      "gap_fill_completed",
      gapFillDone.completed,
      gapFillDone.completed
        ? `created=${gapFillDone.body?.result?.created_count ?? "n/a"}`
        : "not completed",
    );

    const gapFillMaterialsRes = gapFillTaskId
      ? await fetchGapFillMaterials(gapFillTaskId)
      : { status: 0, body: null, headers: new Headers() };
    const gapFillDocCount = Array.isArray(
      gapFillMaterialsRes.body?.data?.documents,
    )
      ? gapFillMaterialsRes.body.data.documents.length
      : 0;
    addResult(
      "gap_fill_materials_endpoint",
      gapFillMaterialsRes.status === 200 && gapFillDocCount > 0,
      `status=${gapFillMaterialsRes.status} count=${gapFillDocCount}`,
    );
  } finally {
    await cleanup();
  }

  const failed = results.filter((result) => !result.pass);
  const summary = {
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    results,
  };

  console.log(JSON.stringify(summary, null, 2));

  if (failed.length > 0) {
    const tail = (lines: string[]) =>
      lines.join("").split("\n").slice(-20).join("\n");
    console.error("---- server stdout tail ----");
    console.error(tail(serverStdOut));
    console.error("---- server stderr tail ----");
    console.error(tail(serverStdErr));
    process.exit(1);
  }

  // Force exit to avoid rare hangs from lingering HTTP keep-alives or child-process handles.
  process.exit(0);
};

void run();
