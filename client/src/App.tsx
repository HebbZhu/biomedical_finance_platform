import { useEffect, useRef } from "react";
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

function RouteAnalyticsTracker() {
  const [location] = useLocation();
  const lastTracked = useRef<string>("");

  useEffect(() => {
    if (location === lastTracked.current) return;
    lastTracked.current = location;
    void api.trackAnalyticsEvent({
      eventType: "page_view",
      pagePath: location
    }).catch(() => undefined);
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
        <Route path="/project/:taskId/pipeline/:pipelineIndex" component={PipelineDetail} />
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
