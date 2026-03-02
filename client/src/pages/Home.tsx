import React, { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Search,
  Plus,
  Trash2,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Activity,
  DollarSign,
  Calendar,
  FileText,
  BarChart2,
  Users,
  Syringe,
  Microscope,
  LayoutGrid,
  GitCompare,
  TrendingUp,
  TrendingDown,
  Building2,
  Briefcase,
  Download,
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useCurrency } from "@/contexts/CurrencyContext";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Mock data for epidemiology and treatment (to be replaced by API later)
const MOCK_EPIDEMIOLOGY = {
  prevalence: "12.5%",
  incidence: "250/100,000",
  patient_population: "2.5M (US)",
  growth_rate: "3.2% CAGR",
  source: "CDC 2023 Report",
};

const MOCK_TREATMENT = {
  current_standard_of_care: "Chemotherapy + Immunotherapy",
  unmet_needs: [
    "High toxicity",
    "Drug resistance",
    "Low response rate in PD-L1 low",
  ],
  competitors: ["Keytruda", "Opdivo", "Tecentriq"],
  differentiation: "Novel mechanism of action targeting resistant tumors",
};

// Mock capital market data
const MOCK_CAPITAL_INFO = {
  stage: "NASDAQ Listed", // Or "Series A", "Series B", "HKEX Listed"
  investors: "-", // Or "Sequoia, Hillhouse, Qiming"
  ticker: "HRTX",
  price: 42.58,
  market_cap: "2.8B",
  change: 1.25,
  change_percent: 3.02,
};

// Mock chart data
const CHART_DATA = [
  { year: "2024", value: 120 },
  { year: "2025", value: 180 },
  { year: "2026", value: 250 },
  { year: "2027", value: 380 },
  { year: "2028", value: 520 },
  { year: "2029", value: 750 },
  { year: "2030", value: 980 },
];

export default function Home() {
  const queryClient = useQueryClient();
  const { formatAmount } = useCurrency();
  const { t } = useTranslation();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"overview" | "comparison">(
    "overview",
  );

  // Resizable sidebar state
  const [sidebarWidth, setSidebarWidth] = useState(320); // Default 320px (w-80)
  const [isResizing, setIsResizing] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(true);

  // Load saved width from localStorage on mount
  useEffect(() => {
    const savedWidth = localStorage.getItem("projectListSidebarWidth");
    if (savedWidth) {
      setSidebarWidth(parseInt(savedWidth, 10));
    }
  }, []);

  const startResizing = useCallback((mouseDownEvent: React.MouseEvent) => {
    mouseDownEvent.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => {
    setIsResizing(false);
    localStorage.setItem("projectListSidebarWidth", sidebarWidth.toString());
  }, [sidebarWidth]);

  const resize = useCallback(
    (mouseMoveEvent: MouseEvent) => {
      if (isResizing) {
        const newWidth =
          mouseMoveEvent.clientX -
          (document.querySelector("aside")?.getBoundingClientRect().width || 0);
        if (newWidth > 240 && newWidth < 600) {
          setSidebarWidth(newWidth);
        }
      }
    },
    [isResizing],
  );

  useEffect(() => {
    window.addEventListener("mousemove", resize);
    window.addEventListener("mouseup", stopResizing);
    return () => {
      window.removeEventListener("mousemove", resize);
      window.removeEventListener("mouseup", stopResizing);
    };
  }, [resize, stopResizing]);

  const { data: tasks, isLoading } = useQuery({
    queryKey: ["valuationTasks"],
    queryFn: api.getTasks,
  });

  // Select first project by default when data loads
  useEffect(() => {
    if (tasks && tasks.length > 0 && !selectedProjectId) {
      setSelectedProjectId(tasks[0].task_id);
    }
  }, [tasks, selectedProjectId]);

  const selectedProject = tasks?.find(
    (t: any) => t.task_id === selectedProjectId,
  );

  const handleDelete = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(t('home.confirmDelete'))) return;

    try {
      await api.deleteValuationTask(taskId);
      toast.success(t('home.deleteSuccess'));
      queryClient.invalidateQueries({ queryKey: ["valuationTasks"] });
      if (selectedProjectId === taskId) {
        setSelectedProjectId(null);
      }
    } catch (error) {
      console.error("Failed to delete task:", error);
      toast.error(t('home.deleteFailed'));
    }
  };

  const handleExport = async () => {
    if (!selectedProject) return;
    try {
      const companyName = selectedProject.inputs?.company_name || "Valuation";
      await api.exportValuationReport(selectedProject.task_id, companyName);
      toast.success(t('home.exportSuccess'));
    } catch (error) {
      console.error("Export failed:", error);
      toast.error(t('home.exportFailed'));
    }
  };

  const filteredTasks =
    tasks?.filter((task: any) => {
      const name = (
        task.inputs?.company_name ||
        task.inputs?.drug_name ||
        "未命名项目"
      ).toLowerCase();
      return name.includes(searchQuery.toLowerCase());
    }) || [];

  // Prepare comparison data
  const pipelineComparisonData = React.useMemo(() => {
    if (!selectedProject?.inputs?.pipelines)
      return { rnpvData: [], cashFlowData: [] };

    // rNPV Comparison Data
    const rnpvData = selectedProject.inputs.pipelines.map((p: any) => ({
      name: p.name,
      rnpv:
        p.indications.reduce((sum: number, ind: any) => {
          // Simple mock calculation for rNPV if not available directly
          const peakSales =
            ind.params.target_patients *
            ind.params.price_per_patient *
            (ind.params.peak_market_share / 100);
          const pos =
            ind.params.pos_p1 *
            ind.params.pos_p2 *
            ind.params.pos_p3 *
            ind.params.pos_nda;
          return sum + peakSales * pos * 3; // Simplified multiple
        }, 0) / 1000000, // Convert to Millions
    }));

    // Cash Flow Comparison Data (Mocked for now as we don't have full cash flows in task list)
    const years = Array.from({ length: 10 }, (_, i) => 2024 + i);
    const cashFlowData = years.map((year) => {
      const point: any = { year: year.toString() };
      selectedProject.inputs.pipelines.forEach((p: any, index: number) => {
        // Generate a mock curve based on pipeline index to show difference
        const offset = index * 2;
        const peakYear = 2028 + offset;
        const value =
          year < 2026
            ? -50
            : year === peakYear
              ? 500
              : year > peakYear
                ? 400
                : 100 * (year - 2025);
        point[p.name] = value;
      });
      return point;
    });

    return { rnpvData, cashFlowData };
  }, [selectedProject]);

  return (
    <DashboardLayout>
      <div className="flex h-[calc(100vh-4rem)] md:h-screen md:pt-0">
        {/* Left Sidebar: Project List */}
        <div
          className="border-r bg-card flex flex-col relative group shrink-0 h-full overflow-hidden"
          style={{ width: sidebarWidth }}
        >
          <div className="p-4 border-b space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-lg">{t('home.projectList')}</h2>
                <Link href="/app/valuation/new">
                  <Button size="icon" variant="ghost" className="h-8 w-8">
                    <Plus className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t('home.searchProjects')}
                  className="pl-8"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

          <ScrollArea className="flex-1 h-full">
            <div className="p-2 space-y-1">
              {isLoading ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  {t('home.loading')}
                </div>
              ) : filteredTasks.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  {t('home.noProjects')}
                </div>
              ) : (
                filteredTasks.map((project: any) => (
                  <div
                    key={project.task_id}
                    onClick={() => setSelectedProjectId(project.task_id)}
                    className={`
                      group/item flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors
                      ${
                        selectedProjectId === project.task_id
                          ? "bg-primary/10 text-primary"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      }
                    `}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">
                        {project.inputs?.company_name ||
                          project.inputs?.drug_name ||
                          t('home.unnamedProject')}
                      </div>
                      <div className="text-xs opacity-70 flex items-center gap-2 mt-1">
                        <span>
                          {new Date(project.created_at).toLocaleDateString()}
                        </span>
                        {project.final_valuation && (
                          <span className="font-mono">
                            {formatAmount(project.final_valuation)}M
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover/item:opacity-100 transition-opacity"
                      onClick={(e) => handleDelete(project.task_id, e)}
                    >
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>

          {/* Resize Handle */}
          <div
            className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50 transition-colors z-50"
            onMouseDown={startResizing}
          >
            <div
              className={`absolute right-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-border rounded-full transition-colors ${isResizing ? "bg-primary" : "group-hover:bg-primary/50"}`}
            />
          </div>
        </div>

        {/* Right Content: Project Details */}
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-background min-w-0 relative">
          {/* Sidebar Toggle Button (Visible when collapsed) */}
          <div
            className={`absolute left-0 top-1/2 transform -translate-y-1/2 z-50 transition-opacity duration-300 ${sidebarWidth === 0 ? "opacity-100" : "opacity-0 pointer-events-none"}`}
          >
            <Button
              variant="secondary"
              size="icon"
              className="h-12 w-6 rounded-l-none rounded-r-lg shadow-md border-l-0"
              onClick={() => setSidebarWidth(320)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {selectedProject ? (
            <div className="flex flex-col h-full min-h-0">
              {/* Header with View Switcher - Fixed Height */}
              <div className="flex-none px-6 py-4 border-b bg-card/50 backdrop-blur supports-[backdrop-filter]:bg-card/50 space-y-4 z-10">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
                      {selectedProject.inputs?.company_name ||
                        selectedProject.inputs?.drug_name ||
                        "未命名项目"}
                      {MOCK_CAPITAL_INFO.stage.includes("Listed") && (
                        <Badge variant="outline" className="font-mono text-xs">
                          {MOCK_CAPITAL_INFO.ticker}
                        </Badge>
                      )}
                    </h1>
                    <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Building2 className="h-4 w-4" />
                        {MOCK_CAPITAL_INFO.stage}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        {MOCK_CAPITAL_INFO.investors}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {new Date(
                          selectedProject.created_at,
                        ).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button variant="outline" onClick={handleExport}>
                      <Download className="w-4 h-4 mr-2" />
                      {t('home.exportExcel')}
                    </Button>
                    <div className="bg-muted p-1 rounded-lg flex items-center">
                      <Button
                        variant={
                          viewMode === "overview" ? "secondary" : "ghost"
                        }
                        size="sm"
                        onClick={() => setViewMode("overview")}
                        className="h-8"
                      >
                        <LayoutGrid className="w-4 h-4 mr-2" />
                        {t('home.companyOverview')}
                      </Button>
                      <Button
                        variant={
                          viewMode === "comparison" ? "secondary" : "ghost"
                        }
                        size="sm"
                        onClick={() => setViewMode("comparison")}
                        className="h-8"
                      >
                        <GitCompare className="w-4 h-4 mr-2" />
                        {t('home.pipelineComparison')}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Stock Info Bar */}
                <div className="flex items-center gap-8 text-sm">
                  <div>
                    <span className="text-muted-foreground block text-xs mb-0.5">
                      {t('home.stockPrice')}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-mono font-bold">
                        ${MOCK_CAPITAL_INFO.price}
                      </span>
                      <span
                        className={`font-mono text-xs ${MOCK_CAPITAL_INFO.change > 0 ? "text-green-600" : "text-red-600"}`}
                      >
                        {MOCK_CAPITAL_INFO.change > 0 ? "+" : ""}
                        {MOCK_CAPITAL_INFO.change} (
                        {MOCK_CAPITAL_INFO.change_percent}%)
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-xs mb-0.5">
                      {t('home.marketCap')}
                    </span>
                    <span className="text-xl font-mono font-bold">
                      {MOCK_CAPITAL_INFO.market_cap}
                    </span>
                  </div>
                </div>
              </div>

              {/* Scrollable Content Area */}
              <div className="flex-1 h-full overflow-y-auto p-6 space-y-6">
                {viewMode === "overview" ? (
                  <>
                    <Collapsible
                      open={isSummaryOpen}
                      onOpenChange={setIsSummaryOpen}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-lg flex items-center gap-2">
                          <Activity className="w-5 h-5" />
                          {t('home.valuationOverview')}
                        </h3>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" size="sm" className="w-9 p-0">
                            {isSummaryOpen ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                            <span className="sr-only">Toggle Summary</span>
                          </Button>
                        </CollapsibleTrigger>
                      </div>

                      <CollapsibleContent className="space-y-4">
                        {/* Valuation Summary Card */}
                        <Card className="bg-gradient-to-br from-primary/5 via-card to-card border-primary/20">
                          <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-sm font-medium text-muted-foreground mb-1">
                                  {t('home.companyValuation')}
                                </p>
                                <div className="flex items-baseline gap-2">
                                  <h2 className="text-4xl font-bold text-primary">
                                    {formatAmount(
                                      selectedProject.final_valuation,
                                    )}
                                    M
                                  </h2>
                                  <span className="text-sm text-muted-foreground">
                                    USD
                                  </span>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-medium text-muted-foreground mb-1">
                                  {t('home.singlePipelineValuation')}
                                </p>
                                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                                  {formatAmount(0)}M
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        {/* Key Metrics Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <Card>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-sm font-medium text-muted-foreground">
                                {t('home.cashEquivalents')}
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="text-2xl font-bold">$50M</div>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-sm font-medium text-muted-foreground">
                                {t('home.techPlatformValue')}
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="text-2xl font-bold">$30M</div>
                              <p className="text-xs text-muted-foreground mt-1">
                                {t('home.basicRDP')}
                              </p>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-sm font-medium text-muted-foreground">
                                {t('home.pipelineCount')}
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="text-2xl font-bold">
                                {selectedProject.inputs?.pipelines?.length || 0}
                              </div>
                            </CardContent>
                          </Card>
                        </div>

                        {/* Cash Flow Chart */}
                        <Card>
                          <CardHeader>
                            <CardTitle>{t('home.cashFlowOverview')}</CardTitle>
                            <CardDescription>
                              {t('home.cashFlowForecast')}
                            </CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="h-[300px] w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={CHART_DATA}>
                                  <defs>
                                    <linearGradient
                                      id="colorValue"
                                      x1="0"
                                      y1="0"
                                      x2="0"
                                      y2="1"
                                    >
                                      <stop
                                        offset="5%"
                                        stopColor="#3b82f6"
                                        stopOpacity={0.3}
                                      />
                                      <stop
                                        offset="95%"
                                        stopColor="#3b82f6"
                                        stopOpacity={0}
                                      />
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid
                                    strokeDasharray="3 3"
                                    vertical={false}
                                    className="stroke-muted"
                                  />
                                  <XAxis
                                    dataKey="year"
                                    axisLine={false}
                                    tickLine={false}
                                  />
                                  <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tickFormatter={(value) => `$${value}M`}
                                  />
                                  <Tooltip
                                    contentStyle={{
                                      backgroundColor: "hsl(var(--card))",
                                      borderColor: "hsl(var(--border))",
                                    }}
                                    formatter={(value: number) => [
                                      `$${value}M`,
                                      "Cash Flow",
                                    ]}
                                  />
                                  <Area
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#3b82f6"
                                    fillOpacity={1}
                                    fill="url(#colorValue)"
                                    strokeWidth={2}
                                  />
                                </AreaChart>
                              </ResponsiveContainer>
                            </div>
                          </CardContent>
                        </Card>
                      </CollapsibleContent>
                    </Collapsible>

                    <Separator />

                    {/* Pipeline Details Accordion */}
                    <div className="space-y-4 pb-10">
                      <h3 className="font-semibold text-lg flex items-center gap-2">
                        <Syringe className="w-5 h-5" />
                        {t('home.pipelineDetails')}
                      </h3>
                      <Accordion type="single" collapsible className="w-full">
                        {selectedProject.inputs?.pipelines?.map(
                          (pipeline: any, index: number) => (
                            <AccordionItem key={index} value={`item-${index}`}>
                              <AccordionTrigger className="hover:no-underline">
                                <div className="flex items-center gap-4 w-full pr-4">
                                  <Badge
                                    variant={
                                      pipeline.phase === "Marketed"
                                        ? "default"
                                        : "secondary"
                                    }
                                  >
                                    {pipeline.phase}
                                  </Badge>
                                  <span className="font-medium">
                                    {pipeline.name}
                                  </span>
                                  <span className="text-sm text-muted-foreground ml-auto mr-4">
                                    {pipeline.indications?.length || 0}{" "}
                                    {t('home.indications')}
                                  </span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent>
                                <div className="p-4 space-y-6">
                                  {/* Epidemiology Section */}
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="flex flex-col space-y-3">
                                      <h4 className="text-sm font-semibold flex items-center gap-2 text-primary">
                                        <Users className="w-4 h-4" />
                                        {t('home.epidemiologyData')}
                                      </h4>
                                      <Card className="flex-1 bg-card/50 border-border/50 shadow-sm">
                                        <CardContent className="p-4 space-y-3 text-sm h-full flex flex-col">
                                          <div className="flex justify-between items-center py-1">
                                            <span className="text-muted-foreground">
                                              {t('home.prevalence')}
                                            </span>
                                            <span className="font-medium font-mono">
                                              {MOCK_EPIDEMIOLOGY.prevalence}
                                            </span>
                                          </div>
                                          <div className="flex justify-between items-center py-1">
                                            <span className="text-muted-foreground">
                                              {t('home.incidence')}
                                            </span>
                                            <span className="font-medium font-mono">
                                              {MOCK_EPIDEMIOLOGY.incidence}
                                            </span>
                                          </div>
                                          <div className="flex justify-between items-center py-1">
                                            <span className="text-muted-foreground">
                                              {t('home.targetPopulation')}
                                            </span>
                                            <span className="font-medium font-mono">
                                              {
                                                MOCK_EPIDEMIOLOGY.patient_population
                                              }
                                            </span>
                                          </div>
                                          <div className="mt-auto pt-3 border-t flex justify-between items-center">
                                            <span className="text-xs text-muted-foreground">
                                              {t('home.dataSource')}
                                            </span>
                                            <a
                                              href="#"
                                              className="text-xs text-primary hover:underline font-medium"
                                            >
                                              {MOCK_EPIDEMIOLOGY.source}
                                            </a>
                                          </div>
                                        </CardContent>
                                      </Card>
                                    </div>

                                    <div className="flex flex-col space-y-3">
                                      <h4 className="text-sm font-semibold flex items-center gap-2 text-primary">
                                        <Microscope className="w-4 h-4" />
                                        {t('home.clinicalCompetitiveLandscape')}
                                      </h4>
                                      <Card className="flex-1 bg-card/50 border-border/50 shadow-sm">
                                        <CardContent className="p-4 space-y-4 text-sm h-full flex flex-col">
                                          <div>
                                            <span className="text-xs text-muted-foreground block mb-1.5 uppercase tracking-wider">
                                              {t('home.currentSoC')}
                                            </span>
                                            <span className="font-medium block">
                                              {
                                                MOCK_TREATMENT.current_standard_of_care
                                              }
                                            </span>
                                          </div>
                                          <div>
                                            <span className="text-xs text-muted-foreground block mb-1.5 uppercase tracking-wider">
                                              {t('home.unmetNeeds')}
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                              {MOCK_TREATMENT.unmet_needs.map(
                                                (need, i) => (
                                                  <Badge
                                                    key={i}
                                                    variant="outline"
                                                    className="text-xs bg-background/50 border-primary/20 text-primary/80 hover:bg-primary/5"
                                                  >
                                                    {need}
                                                  </Badge>
                                                ),
                                              )}
                                            </div>
                                          </div>
                                          <div className="mt-auto pt-3 border-t">
                                            <span className="text-xs text-muted-foreground block mb-1.5 uppercase tracking-wider">
                                              {t('home.keyCompetitors')}
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                              {MOCK_TREATMENT.competitors.map(
                                                (comp, i) => (
                                                  <Badge
                                                    key={i}
                                                    variant="secondary"
                                                    className="text-xs bg-secondary/50 hover:bg-secondary"
                                                  >
                                                    {comp}
                                                  </Badge>
                                                ),
                                              )}
                                            </div>
                                          </div>
                                        </CardContent>
                                      </Card>
                                    </div>
                                  </div>

                                  <Separator />

                                  {/* Indications List */}
                                  <div className="space-y-3">
                                    <h4 className="text-sm font-semibold text-muted-foreground">
                                      {t('home.indicationsValuationDetails')}
                                    </h4>
                                    <div className="grid gap-3">
                                      {pipeline.indications?.map(
                                        (ind: any, i: number) => (
                                          <div
                                            key={i}
                                            className="flex items-center justify-between p-3 border rounded-lg bg-background"
                                          >
                                            <div>
                                              <div className="font-medium">
                                                {ind.name}
                                              </div>
                                              <div className="text-xs text-muted-foreground mt-1">
                                                {t('home.pos')}:{" "}
                                                {(
                                                  ind.params.pos_p1 *
                                                  ind.params.pos_p2 *
                                                  ind.params.pos_p3 *
                                                  ind.params.pos_nda *
                                                  100
                                                ).toFixed(1)}
                                                % | {t('home.peakShare')}:{" "}
                                                {ind.params.peak_market_share}%
                                              </div>
                                            </div>
                                            <div className="text-right">
                                              <div className="font-mono font-bold text-primary">
                                                {formatAmount(
                                                  ind.params.target_patients *
                                                    ind.params
                                                      .price_per_patient *
                                                    (ind.params
                                                      .peak_market_share /
                                                      100) *
                                                    3,
                                                )}
                                                M
                                              </div>
                                              <div className="text-xs text-muted-foreground">
                                                Est. rNPV
                                              </div>
                                            </div>
                                          </div>
                                        ),
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          ),
                        )}
                      </Accordion>
                    </div>
                  </>
                ) : (
                  <div className="space-y-6">
                    {/* Comparison View */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* rNPV Contribution Chart */}
                      <Card>
                        <CardHeader>
                            <CardTitle>{t('home.pipelineRNPVComparison')}</CardTitle>
                            <CardDescription>
                              {t('home.pipelineValuationContribution')}
                            </CardDescription>
                          </CardHeader>
                        <CardContent>
                          <div className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                data={pipelineComparisonData.rnpvData}
                                layout="vertical"
                              >
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  horizontal={true}
                                  vertical={false}
                                />
                                <XAxis
                                  type="number"
                                  tickFormatter={(val) => `$${val}M`}
                                />
                                <YAxis
                                  dataKey="name"
                                  type="category"
                                  width={100}
                                />
                                <Tooltip
                                  cursor={{ fill: "transparent" }}
                                  contentStyle={{
                                    backgroundColor: "hsl(var(--card))",
                                    borderColor: "hsl(var(--border))",
                                  }}
                                  formatter={(value: number) => [
                                    `$${value.toFixed(1)}M`,
                                    "rNPV",
                                  ]}
                                />
                                <Bar
                                  dataKey="rnpv"
                                  fill="#3b82f6"
                                  radius={[0, 4, 4, 0]}
                                  barSize={32}
                                />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Cash Flow Comparison Chart */}
                      <Card>
                        <CardHeader>
                            <CardTitle>{t('home.pipelineCashFlowComparison')}</CardTitle>
                            <CardDescription>
                              {t('home.pipelineCashFlowForecast')}
                            </CardDescription>
                          </CardHeader>
                        <CardContent>
                          <div className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart
                                data={pipelineComparisonData.cashFlowData}
                              >
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  vertical={false}
                                />
                                <XAxis dataKey="year" />
                                <YAxis tickFormatter={(val) => `$${val}M`} />
                                <Tooltip
                                  contentStyle={{
                                    backgroundColor: "hsl(var(--card))",
                                    borderColor: "hsl(var(--border))",
                                  }}
                                />
                                <Legend />
                                {selectedProject.inputs?.pipelines?.map(
                                  (p: any, i: number) => (
                                    <Line
                                      key={p.name}
                                      type="monotone"
                                      dataKey={p.name}
                                      stroke={`hsl(${210 + i * 30}, 70%, 50%)`}
                                      strokeWidth={2}
                                      dot={false}
                                    />
                                  ),
                                )}
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Detailed Comparison Table */}
                    <Card>
                      <CardHeader>
                        <CardTitle>{t('home.keyMetricsComparison')}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="relative overflow-x-auto">
                          <table className="w-full text-sm text-left">
                            <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                              <tr>
                                <th className="px-6 py-3">{t('home.pipelineName')}</th>
                                <th className="px-6 py-3">{t('home.phase')}</th>
                                <th className="px-6 py-3">{t('home.indicationsCount')}</th>
                                <th className="px-6 py-3">{t('home.expectedLaunchYear')}</th>
                                <th className="px-6 py-3">{t('home.peakSales')}</th>
                                <th className="px-6 py-3">{t('home.rNPV')}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedProject.inputs?.pipelines?.map(
                                (p: any, i: number) => (
                                  <tr
                                    key={i}
                                    className="border-b hover:bg-muted/50"
                                  >
                                    <td className="px-6 py-4 font-medium">
                                      {p.name}
                                    </td>
                                    <td className="px-6 py-4">
                                      <Badge variant="outline">{p.phase}</Badge>
                                    </td>
                                    <td className="px-6 py-4">
                                      {p.indications?.length || 0}
                                    </td>
                                    <td className="px-6 py-4">
                                      {Math.min(
                                        ...(p.indications?.map(
                                          (ind: any) => ind.params.launch_year,
                                        ) || [2030]),
                                      )}
                                    </td>
                                    <td className="px-6 py-4 font-mono">
                                      {formatAmount(
                                        p.indications?.reduce(
                                          (sum: number, ind: any) =>
                                            sum +
                                            ind.params.target_patients *
                                              ind.params.price_per_patient *
                                              (ind.params.peak_market_share /
                                                100),
                                          0,
                                        ) / 1000000,
                                      )}
                                      M
                                    </td>
                                    <td className="px-6 py-4 font-mono font-bold text-primary">
                                      {formatAmount(
                                        pipelineComparisonData.rnpvData.find(
                                          (d: any) => d.name === p.name,
                                        )?.rnpv || 0,
                                      )}
                                      M
                                    </td>
                                  </tr>
                                ),
                              )}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>

              {/* Resize Overlay */}
              {isResizing && (
                <div className="fixed inset-0 z-[9999] cursor-col-resize" />
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <div className="bg-muted/50 p-6 rounded-full mb-4">
                <LayoutGrid className="w-12 h-12 opacity-50" />
              </div>
              <h3 className="text-lg font-medium mb-2">{t('home.selectOrCreateProject')}</h3>
              <p className="text-sm max-w-xs text-center mb-6">
                {t('home.selectExistingOrCreateNew')}
              </p>
              <Link href="/app/valuation/new">
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  {t('home.createNewValuationProject')}
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
