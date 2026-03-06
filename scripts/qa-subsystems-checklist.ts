import fs from "node:fs";
import path from "node:path";

type CheckResult = {
  id: string;
  passed: boolean;
  detail: string;
};

const ROOT = process.cwd();

const absolute = (relativePath: string) => path.join(ROOT, relativePath);

const readFileSafe = (relativePath: string): string | null => {
  const target = absolute(relativePath);
  if (!fs.existsSync(target)) {
    return null;
  }
  return fs.readFileSync(target, "utf8");
};

const fileExists = (relativePath: string): CheckResult => ({
  id: `file:${relativePath}`,
  passed: fs.existsSync(absolute(relativePath)),
  detail: `${relativePath} exists`,
});

const fileContains = (
  relativePath: string,
  expected: string,
  checkName?: string,
): CheckResult => {
  const content = readFileSafe(relativePath);
  if (!content) {
    return {
      id: checkName ?? `contains:${relativePath}:${expected}`,
      passed: false,
      detail: `${relativePath} not found`,
    };
  }

  const passed = content.includes(expected);
  return {
    id: checkName ?? `contains:${relativePath}:${expected}`,
    passed,
    detail: `${relativePath} contains "${expected}"`,
  };
};

const checks: CheckResult[] = [];

const requiredPages = [
  "client/src/pages/IndustryStatusDashboard.tsx",
  "client/src/pages/IndustryHotspotsPage.tsx",
  "client/src/pages/CompanyScoringPage.tsx",
  "client/src/pages/IndustryMapExplorePage.tsx",
  "client/src/pages/operation-monitoring/MonitoredCompaniesPage.tsx",
  "client/src/pages/operation-monitoring/AlertRulesPage.tsx",
  "client/src/pages/operation-monitoring/RiskEventsPage.tsx",
  "client/src/pages/investment-attraction/InvestmentProfileConfigPage.tsx",
  "client/src/pages/investment-attraction/TargetSelectionPage.tsx",
  "client/src/pages/investment-attraction/CompanyPanoramaPage.tsx",
  "client/src/pages/investment-attraction/ProjectManagementPage.tsx",
  "client/src/pages/PolicyServicePlaceholder.tsx",
  "client/src/pages/EnterpriseServicePlaceholder.tsx",
];
for (const page of requiredPages) {
  checks.push(fileExists(page));
}

const requiredServices = [
  "services/industry-status-svc/index.ts",
  "services/industry-status-svc/routes.ts",
  "services/industry-status-svc/service.ts",
  "services/industry-status-svc/types.ts",
  "services/operation-monitoring-svc/index.ts",
  "services/operation-monitoring-svc/routes.ts",
  "services/operation-monitoring-svc/service.ts",
  "services/operation-monitoring-svc/types.ts",
  "services/investment-attraction-svc/index.ts",
  "services/investment-attraction-svc/routes.ts",
  "services/investment-attraction-svc/service.ts",
  "services/investment-attraction-svc/types.ts",
];
for (const file of requiredServices) {
  checks.push(fileExists(file));
}

const requiredAppRoutes = [
  "/app/industry-status/dashboard",
  "/app/industry-status/hotspots",
  "/app/industry-status/company-scoring",
  "/app/industry-map/explore",
  "/app/operation-monitoring/companies",
  "/app/operation-monitoring/alerts",
  "/app/operation-monitoring/events",
  "/app/investment-attraction/profile-config",
  "/app/investment-attraction/target-selection",
  "/app/investment-attraction/company-panorama/:id",
  "/app/investment-attraction/project-management",
  "/app/policy-service",
  "/app/enterprise-service",
];
for (const route of requiredAppRoutes) {
  checks.push(fileContains("client/src/App.tsx", route, `route:${route}`));
}

const requiredNavEntries = [
  'section: "industry-status"',
  'section: "industry-map"',
  'section: "operation-monitoring"',
  'section: "investment-attraction"',
  'section: "policy-service"',
  'section: "enterprise-service"',
];
for (const item of requiredNavEntries) {
  checks.push(
    fileContains(
      "client/src/components/layout/DashboardLayout.tsx",
      item,
      `nav:${item}`,
    ),
  );
}

const requiredApiEndpoints = [
  "/industry-status/overview",
  "/industry-status/hotspots",
  "/industry-status/scoring/",
  "/graph/data",
  "/monitoring/companies",
  "/monitoring/alerts",
  "/monitoring/events",
  "/investment-attraction/profiles",
  "/investment-attraction/screening",
  "/investment-attraction/companies/",
  "/investment-attraction/projects",
];
for (const endpoint of requiredApiEndpoints) {
  checks.push(
    fileContains(
      "client/src/lib/api.ts",
      endpoint,
      `api-client-endpoint:${endpoint}`,
    ),
  );
}

const requiredServerMounts = [
  'router.use("/industry-status", industryStatusRoutes);',
  "router.use(industryMapRoutes);",
  'router.use("/monitoring", operationMonitoringRoutes);',
  'router.use("/investment-attraction", investmentAttractionRoutes);',
  'router.get("/policy/status", (_req, res) =>',
  'router.get("/enterprise-service/status", (_req, res) =>',
];
for (const mount of requiredServerMounts) {
  checks.push(fileContains("server/routes.ts", mount, `server-mount:${mount}`));
}

const requiredRouteHandlers = [
  { file: "server/routes/industry-status.ts", needle: 'router.get("/overview"' },
  { file: "server/routes/industry-status.ts", needle: 'router.get("/hotspots"' },
  {
    file: "server/routes/industry-status.ts",
    needle: 'router.get("/scoring/:companyId"',
  },
  { file: "server/routes/industry-map.ts", needle: 'router.get("/graph/data"' },
  {
    file: "server/routes/operation-monitoring.ts",
    needle: 'router.get("/companies"',
  },
  {
    file: "server/routes/operation-monitoring.ts",
    needle: 'router.post("/companies"',
  },
  {
    file: "server/routes/operation-monitoring.ts",
    needle: 'router.get("/alerts"',
  },
  {
    file: "server/routes/operation-monitoring.ts",
    needle: 'router.post("/alerts"',
  },
  {
    file: "server/routes/operation-monitoring.ts",
    needle: 'router.get("/events"',
  },
  {
    file: "server/routes/investment-attraction.ts",
    needle: 'router.get("/profiles"',
  },
  {
    file: "server/routes/investment-attraction.ts",
    needle: 'router.post("/profiles"',
  },
  {
    file: "server/routes/investment-attraction.ts",
    needle: 'router.post("/screening"',
  },
  {
    file: "server/routes/investment-attraction.ts",
    needle: 'router.get("/projects"',
  },
  {
    file: "server/routes/investment-attraction.ts",
    needle: 'router.post("/projects"',
  },
];
for (const item of requiredRouteHandlers) {
  checks.push(fileContains(item.file, item.needle, `route-handler:${item.needle}`));
}

const requiredSeedMarkers = [
  "seedSubsystemDemoData",
  "demo-hotspot-pd1",
  "demo-track-pd1",
  "demo-capital-",
  "demo-node-company-",
  "demo-edge-develops-",
  "demo-monitor-",
  "demo-alert-rule-",
  "demo-risk-",
  "demo-investment-profile",
  "demo-investment-project-",
];
for (const marker of requiredSeedMarkers) {
  checks.push(fileContains("prisma/seed.ts", marker, `seed:${marker}`));
}

const requiredDocs = [
  "docs/05-Assessments/2026-03/MINIMAL_CLOSED_LOOP_DEMOS_4_SUBSYSTEMS_2026-03-03.md",
  "docs/03-Engineering/QA/ENGINEERING_ACCEPTANCE_CHECKLIST_4_SUBSYSTEMS_2026-03-03.md",
  "docs/05-Assessments/2026-03/ONE_PAGE_BUSINESS_CHAIN_MAP_2026-03-03.md",
];
for (const file of requiredDocs) {
  checks.push(fileExists(file));
}

const passed = checks.filter((item) => item.passed);
const failed = checks.filter((item) => !item.passed);

console.log("[qa-subsystems-checklist] summary");
console.log(`- total: ${checks.length}`);
console.log(`- passed: ${passed.length}`);
console.log(`- failed: ${failed.length}`);

for (const item of failed) {
  console.error(`[FAIL] ${item.id} :: ${item.detail}`);
}

if (failed.length > 0) {
  process.exit(1);
}

console.log("[qa-subsystems-checklist] OK");
