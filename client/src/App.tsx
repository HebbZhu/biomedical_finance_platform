import { ReactNode, Suspense, lazy, useEffect, useRef } from "react";
import { Route, Switch, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import ErrorBoundary from "@/components/ErrorBoundary";
import PlatformAuthGuard from "@/components/PlatformAuthGuard";
import DashboardLayout from "@/components/layout/DashboardLayout";
import LegacyI18nBridge from "@/components/LegacyI18nBridge";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CurrencyProvider } from "@/contexts/CurrencyContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { api } from "@/lib/api";
import {
  getStoredAccessToken,
  getStoredPlatformCapabilities,
  getStoredPlatformAccessToken,
  isPlatformSuperAdmin,
  type AuthCapability,
} from "@/lib/auth";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import PlatformLoginPage from "@/pages/PlatformLoginPage";
import IndustryStatusDashboard from "@/pages/IndustryStatusDashboard";

const NewValuation = lazy(() => import("@/pages/NewValuation"));
const ValuationResult = lazy(() => import("@/pages/ValuationResult"));
const PipelineDetail = lazy(() => import("@/pages/PipelineDetail"));
const Settings = lazy(() => import("@/pages/Settings"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));
const Analytics = lazy(() => import("@/pages/Analytics"));
const DocumentsPage = lazy(() => import("@/pages/DocumentsPage"));
const KnowledgePage = lazy(() => import("@/pages/KnowledgePage"));
const KnowledgeGraphDashboard = lazy(
  () => import("@/pages/KnowledgeGraphDashboard"),
);
const WeChatSchedulerPage = lazy(() => import("@/pages/WeChatSchedulerPage"));
const WeChatGroupsPage = lazy(() => import("@/pages/WeChatGroupsPage"));
const PlatformAccessPage = lazy(() => import("@/pages/PlatformAccessPage"));
const PlatformSuperAdminPage = lazy(
  () => import("@/pages/PlatformSuperAdminPage"),
);
const PlatformUserOperationsPage = lazy(
  () => import("@/pages/PlatformUserOperationsPage"),
);
const PlatformDataGovernancePage = lazy(
  () => import("@/pages/PlatformDataGovernancePage"),
);
const CompaniesPage = lazy(() => import("@/pages/CompaniesPage"));
const TransactionAssetGovernancePage = lazy(
  () => import("@/pages/TransactionAssetGovernancePage"),
);
const CompanyAnalysisDetailPage = lazy(
  () => import("@/pages/CompanyAnalysisDetailPage"),
);
const ArticlesPage = lazy(() => import("@/pages/ArticlesPage"));
const ArticleDetailPage = lazy(() => import("@/pages/ArticleDetailPage"));
const ContentStudioPage = lazy(() => import("@/pages/ContentStudioPage"));
const AgentsPage = lazy(() => import("@/pages/AgentsPage"));
const AgentTasksPage = lazy(() => import("@/pages/AgentTasksPage"));
const ScoringPage = lazy(() => import("@/pages/ScoringPage"));
const HotspotsPage = lazy(() => import("@/pages/HotspotsPage"));
const IntelligencePage = lazy(() => import("@/pages/IntelligencePage"));
const ChatPage = lazy(() => import("@/pages/ChatPage"));
const IndustryHotspotsPage = lazy(() => import("@/pages/IndustryHotspotsPage"));
const CompanyScoringPage = lazy(() => import("@/pages/CompanyScoringPage"));
const IndustryTechTracksPage = lazy(
  () => import("@/pages/IndustryTechTracksPage"),
);
const IndustryCapitalFlowPage = lazy(
  () => import("@/pages/IndustryCapitalFlowPage"),
);
const IndustryMapExplorePage = lazy(
  () => import("@/pages/IndustryMapExplorePage"),
);
const IndustryMapPathAnalysisPage = lazy(
  () => import("@/pages/IndustryMapPathAnalysisPage"),
);
const MonitoringDashboardPage = lazy(
  () => import("@/pages/operation-monitoring/MonitoringDashboardPage"),
);
const MonitoredCompaniesPage = lazy(
  () => import("@/pages/operation-monitoring/MonitoredCompaniesPage"),
);
const AlertRulesPage = lazy(
  () => import("@/pages/operation-monitoring/AlertRulesPage"),
);
const RiskEventsPage = lazy(
  () => import("@/pages/operation-monitoring/RiskEventsPage"),
);
const MonitoringReportsPage = lazy(
  () => import("@/pages/operation-monitoring/MonitoringReportsPage"),
);
const InvestmentDashboardPage = lazy(
  () => import("@/pages/investment-attraction/InvestmentDashboardPage"),
);
const InvestmentProfileConfigPage = lazy(
  () => import("@/pages/investment-attraction/InvestmentProfileConfigPage"),
);
const TargetSelectionPage = lazy(
  () => import("@/pages/investment-attraction/TargetSelectionPage"),
);
const CompanyPanoramaPage = lazy(
  () => import("@/pages/investment-attraction/CompanyPanoramaPage"),
);
const ProjectManagementPage = lazy(
  () => import("@/pages/investment-attraction/ProjectManagementPage"),
);
const PolicyServicePlaceholder = lazy(
  () => import("@/pages/PolicyServicePlaceholder"),
);
const EnterpriseServicePlaceholder = lazy(
  () => import("@/pages/EnterpriseServicePlaceholder"),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
    },
  },
});

function NotFound() {
  const { t } = useLanguage();
  return (
    <div className="flex h-[50vh] items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold">404</h1>
        <p className="mt-2 text-muted-foreground">
          {t("app.notFound", "Page not found")}
        </p>
      </div>
    </div>
  );
}

function RedirectTo({ path }: { path: string }) {
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (location !== path) {
      setLocation(path);
    }
  }, [location, path, setLocation]);

  return null;
}

function PlatformHomeRedirect() {
  if (isPlatformSuperAdmin()) {
    return <RedirectTo path="/platform/super-admin" />;
  }
  const capabilities = new Set(getStoredPlatformCapabilities());
  if (capabilities.has("governance.review")) {
    return <RedirectTo path="/platform/transactions/governance" />;
  }
  if (capabilities.has("analytics.view")) {
    return <RedirectTo path="/platform/analytics" />;
  }
  if (capabilities.has("scheduler.manage")) {
    return <RedirectTo path="/platform/wechat-scheduler" />;
  }
  if (capabilities.has("access.manage")) {
    return <RedirectTo path="/platform/access" />;
  }
  return <RedirectTo path="/platform/login" />;
}

function PlatformOnly({
  children,
  capability,
}: {
  children: ReactNode;
  capability: AuthCapability;
}) {
  return (
    <PlatformAuthGuard requiredCapability={capability}>
      {children}
    </PlatformAuthGuard>
  );
}

function IndustryStatusSubsystem() {
  return (
    <DashboardLayout>
      <Switch>
        <Route
          path="/app/industry-status/dashboard"
          component={IndustryStatusDashboard}
        />
        <Route
          path="/app/industry-status/hotspots"
          component={IndustryHotspotsPage}
        />
        <Route
          path="/app/industry-status/company-scoring"
          component={CompanyScoringPage}
        />
        <Route
          path="/app/industry-status/tech-tracks"
          component={IndustryTechTracksPage}
        />
        <Route
          path="/app/industry-status/capital-flow"
          component={IndustryCapitalFlowPage}
        />
        <Route component={() => <RedirectTo path="/app/industry-status/dashboard" />} />
      </Switch>
    </DashboardLayout>
  );
}

function IndustryMapSubsystem() {
  return (
    <DashboardLayout>
      <Switch>
        <Route path="/app/industry-map/explore" component={IndustryMapExplorePage} />
        <Route
          path="/app/industry-map/path-analysis"
          component={IndustryMapPathAnalysisPage}
        />
        <Route component={() => <RedirectTo path="/app/industry-map/explore" />} />
      </Switch>
    </DashboardLayout>
  );
}

function OperationMonitoringSubsystem() {
  return (
    <DashboardLayout>
      <Switch>
        <Route
          path="/app/operation-monitoring/dashboard"
          component={MonitoringDashboardPage}
        />
        <Route
          path="/app/operation-monitoring/companies"
          component={MonitoredCompaniesPage}
        />
        <Route path="/app/operation-monitoring/alerts" component={AlertRulesPage} />
        <Route path="/app/operation-monitoring/events" component={RiskEventsPage} />
        <Route
          path="/app/operation-monitoring/reports"
          component={MonitoringReportsPage}
        />
        <Route
          component={() => <RedirectTo path="/app/operation-monitoring/dashboard" />}
        />
      </Switch>
    </DashboardLayout>
  );
}

function InvestmentAttractionSubsystem() {
  return (
    <DashboardLayout>
      <Switch>
        <Route
          path="/app/investment-attraction/dashboard"
          component={InvestmentDashboardPage}
        />
        <Route
          path="/app/investment-attraction/profile-config"
          component={InvestmentProfileConfigPage}
        />
        <Route
          path="/app/investment-attraction/target-selection"
          component={TargetSelectionPage}
        />
        <Route
          path="/app/investment-attraction/company-panorama/:id"
          component={CompanyPanoramaPage}
        />
        <Route
          path="/app/investment-attraction/project-management"
          component={ProjectManagementPage}
        />
        <Route
          component={() => <RedirectTo path="/app/investment-attraction/dashboard" />}
        />
      </Switch>
    </DashboardLayout>
  );
}

function PolicyServiceSubsystem() {
  return (
    <DashboardLayout>
      <PolicyServicePlaceholder />
    </DashboardLayout>
  );
}

function EnterpriseServiceSubsystem() {
  return (
    <DashboardLayout>
      <EnterpriseServicePlaceholder />
    </DashboardLayout>
  );
}

function RouteAnalyticsTracker() {
  const [location] = useLocation();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (location === lastTrackedRef.current) return;
    if (location === "/login" || location === "/register") return;
    if (location === "/platform/login") return;

    const scope = location.startsWith("/platform") ? "platform" : "user";
    const token =
      scope === "platform"
        ? getStoredPlatformAccessToken()
        : getStoredAccessToken();
    if (!token) return;

    lastTrackedRef.current = location;
    void api
      .trackAnalyticsEvent(
        {
          eventType: "page_view",
          pagePath: location,
          metadata: {
            appSurface: scope,
            subApp: scope === "platform" ? "platform-console" : "user-app",
          },
        },
        { scope },
      )
      .catch(() => undefined);
  }, [location]);

  return null;
}

function Router() {
  const { t } = useLanguage();
  return (
    <Suspense
      fallback={
        <div className="flex h-[50vh] items-center justify-center text-sm text-muted-foreground">
          {t("app.loading", "Loading...")}
        </div>
      }
    >
      <RouteAnalyticsTracker />
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route path="/register" component={RegisterPage} />
        <Route path="/platform/login" component={PlatformLoginPage} />

        <Route
          path="/industry-status/:rest*"
          component={() => <RedirectTo path="/app/industry-status/dashboard" />}
        />
        <Route
          path="/industry-map/:rest*"
          component={() => <RedirectTo path="/app/industry-map/explore" />}
        />
        <Route
          path="/operation-monitoring/:rest*"
          component={() => <RedirectTo path="/app/operation-monitoring/dashboard" />}
        />
        <Route
          path="/investment-attraction/:rest*"
          component={() => <RedirectTo path="/app/investment-attraction/dashboard" />}
        />
        <Route
          path="/policy-service"
          component={() => <RedirectTo path="/app/policy-service" />}
        />
        <Route
          path="/enterprise-service"
          component={() => <RedirectTo path="/app/enterprise-service" />}
        />
        <Route path="/chat" component={() => <RedirectTo path="/app/chat" />} />
        <Route
          path="/intelligence"
          component={() => <RedirectTo path="/app/intelligence" />}
        />
        <Route
          path="/settings"
          component={() => <RedirectTo path="/app/settings" />}
        />
        <Route
          path="/documents"
          component={() => <RedirectTo path="/app/documents" />}
        />
        <Route
          path="/knowledge"
          component={() => <RedirectTo path="/app/knowledge" />}
        />
        <Route
          path="/scoring"
          component={() => <RedirectTo path="/app/scoring" />}
        />
        <Route
          path="/hotspots"
          component={() => <RedirectTo path="/app/hotspots" />}
        />
        <Route
          path="/companies"
          component={() => <RedirectTo path="/app/companies" />}
        />
        <Route
          path="/articles"
          component={() => <RedirectTo path="/app/articles" />}
        />
        <Route
          path="/articles/:id"
          component={(params: any) => (
            <RedirectTo path={`/app/articles/${params.id}`} />
          )}
        />
        <Route
          path="/new-valuation"
          component={() => <RedirectTo path="/app/new-valuation" />}
        />
        <Route
          path="/valuation"
          component={() => <RedirectTo path="/app/valuation" />}
        />
        <Route
          path="/valuation/new"
          component={() => <RedirectTo path="/app/valuation/new" />}
        />
        <Route
          path="/settings-page"
          component={() => <RedirectTo path="/app/settings-page" />}
        />
        <Route
          path="/content-studio"
          component={() => <RedirectTo path="/app/content-studio" />}
        />
        <Route
          path="/agents"
          component={() => <RedirectTo path="/app/agents" />}
        />
        <Route
          path="/agent-tasks"
          component={() => <RedirectTo path="/app/agent-tasks" />}
        />
        <Route
          path="/company-analyses/:id"
          component={(params: any) => (
            <RedirectTo path={`/app/company-analyses/${params.id}`} />
          )}
        />
        <Route
          path="/valuation/result/:taskId"
          component={(params: any) => (
            <RedirectTo path={`/app/valuation/result/${params.taskId}`} />
          )}
        />
        <Route
          path="/project/:taskId/pipeline/:pipelineIndex"
          component={(params: any) => (
            <RedirectTo
              path={`/app/project/${params.taskId}/pipeline/${params.pipelineIndex}`}
            />
          )}
        />

        <Route
          path="/app/industry-status/:rest*"
          component={IndustryStatusSubsystem}
        />
        <Route path="/app/industry-map/:rest*" component={IndustryMapSubsystem} />
        <Route
          path="/app/operation-monitoring/:rest*"
          component={OperationMonitoringSubsystem}
        />
        <Route
          path="/app/investment-attraction/:rest*"
          component={InvestmentAttractionSubsystem}
        />
        <Route path="/app/policy-service" component={PolicyServiceSubsystem} />
        <Route
          path="/app/enterprise-service"
          component={EnterpriseServiceSubsystem}
        />

        <Route
          path="/"
          component={() => <RedirectTo path="/app/industry-status/dashboard" />}
        />
        <Route
          path="/app"
          component={() => <RedirectTo path="/app/industry-status/dashboard" />}
        />
        <Route
          path="/platform"
          component={() => (
            <PlatformOnly capability="platform.access">
              <PlatformHomeRedirect />
            </PlatformOnly>
          )}
        />

        <Route path="/app/chat" component={ChatPage} />
        <Route path="/app/intelligence" component={IntelligencePage} />
        <Route path="/app/subscriptions" component={Settings} />
        <Route path="/app/settings" component={Settings} />
        <Route path="/app/settings-page" component={SettingsPage} />
        <Route path="/app/new-valuation" component={NewValuation} />
        <Route path="/app/valuation" component={NewValuation} />
        <Route path="/app/valuation/new" component={NewValuation} />
        <Route path="/app/valuation/result/:taskId" component={ValuationResult} />
        <Route
          path="/app/project/:taskId/pipeline/:pipelineIndex"
          component={PipelineDetail}
        />

        <Route path="/app/documents" component={DocumentsPage} />
        <Route path="/app/knowledge" component={KnowledgePage} />
        <Route path="/app/knowledge-graph" component={KnowledgeGraphDashboard} />
        <Route path="/app/scoring" component={ScoringPage} />
        <Route path="/app/hotspots" component={HotspotsPage} />
        <Route path="/app/companies" component={CompaniesPage} />
        <Route
          path="/platform/transactions/governance"
          component={() => (
            <PlatformOnly capability="governance.review">
              <TransactionAssetGovernancePage />
            </PlatformOnly>
          )}
        />
        <Route
          path="/platform/analytics"
          component={() => (
            <PlatformOnly capability="analytics.view">
              <Analytics />
            </PlatformOnly>
          )}
        />
        <Route
          path="/platform/data-governance"
          component={() => (
            <PlatformOnly capability="analytics.view">
              <PlatformDataGovernancePage />
            </PlatformOnly>
          )}
        />
        <Route
          path="/platform/operations"
          component={() => (
            <PlatformOnly capability="analytics.view">
              <PlatformUserOperationsPage />
            </PlatformOnly>
          )}
        />
        <Route
          path="/platform/wechat-scheduler"
          component={() => (
            <PlatformOnly capability="scheduler.manage">
              <WeChatSchedulerPage />
            </PlatformOnly>
          )}
        />
        <Route
          path="/platform/wechat-groups"
          component={() => (
            <PlatformOnly capability="scheduler.manage">
              <WeChatGroupsPage />
            </PlatformOnly>
          )}
        />
        <Route
          path="/platform/super-admin"
          component={() => (
            <PlatformOnly capability="platform.access">
              <PlatformSuperAdminPage />
            </PlatformOnly>
          )}
        />
        <Route
          path="/platform/access"
          component={() => (
            <PlatformOnly capability="access.manage">
              <PlatformAccessPage />
            </PlatformOnly>
          )}
        />

        <Route
          path="/analytics"
          component={() => (
            <PlatformOnly capability="analytics.view">
              <RedirectTo path="/platform/analytics" />
            </PlatformOnly>
          )}
        />
        <Route
          path="/wechat-scheduler"
          component={() => (
            <PlatformOnly capability="scheduler.manage">
              <RedirectTo path="/platform/wechat-scheduler" />
            </PlatformOnly>
          )}
        />
        <Route
          path="/wechat-groups"
          component={() => (
            <PlatformOnly capability="scheduler.manage">
              <RedirectTo path="/platform/wechat-groups" />
            </PlatformOnly>
          )}
        />

        <Route
          path="/app/company-analyses/:id"
          component={CompanyAnalysisDetailPage}
        />
        <Route path="/app/articles" component={ArticlesPage} />
        <Route path="/app/content-studio" component={ContentStudioPage} />
        <Route path="/app/articles/:id" component={ArticleDetailPage} />
        <Route path="/app/agents" component={AgentsPage} />
        <Route path="/app/agent-tasks" component={AgentTasksPage} />

        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  const enableLegacyI18nBridge =
    import.meta.env.VITE_ENABLE_LEGACY_I18N_BRIDGE === "true";

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <CurrencyProvider>
            {enableLegacyI18nBridge ? <LegacyI18nBridge /> : null}
            <Router />
            <Toaster />
          </CurrencyProvider>
        </LanguageProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
