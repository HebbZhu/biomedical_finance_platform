import { ReactNode, Suspense, lazy, useEffect, useRef } from "react";
import { Route, Switch, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import ErrorBoundary from "@/components/ErrorBoundary";
import PlatformAuthGuard from "@/components/PlatformAuthGuard";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CurrencyProvider } from "@/contexts/CurrencyContext";
import { api } from "@/lib/api";
import {
  getStoredAccessToken,
  getStoredPlatformCapabilities,
  getStoredPlatformAccessToken,
  isPlatformSuperAdmin,
  type AuthCapability,
} from "@/lib/auth";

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
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const PlatformLoginPage = lazy(() => import("@/pages/PlatformLoginPage"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
    },
  },
});

function NotFound() {
  return (
    <div className="flex h-[50vh] items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold">404</h1>
        <p className="mt-2 text-muted-foreground">Page not found</p>
      </div>
    </div>
  );
}

function RedirectTo({ path }: { path: string }) {
  window.location.href = path;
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
  return (
    <Suspense
      fallback={
        <div className="flex h-[50vh] items-center justify-center text-sm text-muted-foreground">
          Loading...
        </div>
      }
    >
      <RouteAnalyticsTracker />
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route path="/register" component={RegisterPage} />
        <Route path="/platform/login" component={PlatformLoginPage} />

        <Route path="/" component={() => <RedirectTo path="/chat" />} />
        <Route
          path="/platform"
          component={() => (
            <PlatformOnly capability="platform.access">
              <PlatformHomeRedirect />
            </PlatformOnly>
          )}
        />

        <Route path="/chat" component={ChatPage} />
        <Route path="/intelligence" component={IntelligencePage} />
        <Route path="/subscriptions" component={Settings} />
        <Route path="/settings" component={Settings} />
        <Route path="/settings-page" component={SettingsPage} />
        <Route path="/new-valuation" component={NewValuation} />
        <Route path="/valuation" component={NewValuation} />
        <Route path="/valuation/new" component={NewValuation} />
        <Route path="/valuation/result/:taskId" component={ValuationResult} />
        <Route
          path="/project/:taskId/pipeline/:pipelineIndex"
          component={PipelineDetail}
        />

        <Route path="/documents" component={DocumentsPage} />
        <Route path="/knowledge" component={KnowledgePage} />
        <Route path="/knowledge-graph" component={KnowledgeGraphDashboard} />
        <Route path="/scoring" component={ScoringPage} />
        <Route path="/hotspots" component={HotspotsPage} />
        <Route path="/companies" component={CompaniesPage} />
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
          path="/company-analyses/:id"
          component={CompanyAnalysisDetailPage}
        />
        <Route path="/articles" component={ArticlesPage} />
        <Route path="/content-studio" component={ContentStudioPage} />
        <Route path="/articles/:id" component={ArticleDetailPage} />
        <Route path="/agents" component={AgentsPage} />
        <Route path="/agent-tasks" component={AgentTasksPage} />

        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <CurrencyProvider>
            <Router />
            <Toaster />
          </CurrencyProvider>
        </LanguageProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
