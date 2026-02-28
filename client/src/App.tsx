import React, { useEffect, useRef } from "react";
import { Switch, Route, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { CurrencyProvider } from "@/contexts/CurrencyContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { api } from "@/lib/api";
import NotFound from "@/pages/not-found";
import ProjectMonitor from "@/pages/ProjectMonitor";
import NewValuation from "@/pages/NewValuation";
import ValuationResult from "@/pages/ValuationResult";
import PipelineDetail from "@/pages/PipelineDetail";

import Analytics from "@/pages/Analytics";
import Settings from "@/pages/Settings";
import DocumentsPage from "@/pages/DocumentsPage";
import KnowledgePage from "@/pages/KnowledgePage";
import CompaniesPage from "@/pages/CompaniesPage";
import ArticlesPage from "@/pages/ArticlesPage";
import AgentsPage from "@/pages/AgentsPage";
import AgentTasksPage from "@/pages/AgentTasksPage";
import CompanyAnalysisDetailPage from "@/pages/CompanyAnalysisDetailPage";
import ArticleDetailPage from "@/pages/ArticleDetailPage";
import KnowledgeGraphDashboard from "@/pages/KnowledgeGraphDashboard";
import WeChatSchedulerPage from "@/pages/WeChatSchedulerPage";
import WeChatGroupsPage from "@/pages/WeChatGroupsPage";
import ContentStudioPage from "@/pages/ContentStudioPage";
import ScoringPage from "@/pages/ScoringPage";
import HotspotsPage from "@/pages/HotspotsPage";

function RouteAnalyticsTracker() {
  const [location] = useLocation();
  const lastTracked = useRef<string>("");

  useEffect(() => {
    if (location === lastTracked.current) return;
    lastTracked.current = location;
    void api
      .trackAnalyticsEvent({
        eventType: "page_view",
        pagePath: location,
      })
      .catch(() => undefined);
  }, [location]);

  return null;
}

function Router() {
  return (
    <>
      <RouteAnalyticsTracker />
      <Switch>
        <Route path="/" component={ProjectMonitor} />

        <Route path="/analytics" component={Analytics} />
        <Route path="/settings" component={Settings} />
        <Route path="/new-valuation" component={NewValuation} />
        <Route path="/valuation/new" component={NewValuation} />
        <Route path="/valuation/result/:taskId" component={ValuationResult} />
        <Route
          path="/project/:taskId/pipeline/:pipelineIndex"
          component={PipelineDetail}
        />

        <Route path="/documents" component={DocumentsPage} />
        <Route path="/knowledge" component={KnowledgePage} />
        <Route path="/knowledge-graph" component={KnowledgeGraphDashboard} />
        <Route path="/wechat-scheduler" component={WeChatSchedulerPage} />
        <Route path="/wechat-groups" component={WeChatGroupsPage} />
        <Route path="/scoring" component={ScoringPage} />
        <Route path="/hotspots" component={HotspotsPage} />
        <Route path="/companies" component={CompaniesPage} />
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
    </>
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
