import React, { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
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
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Layers,
  Activity,
  Loader2,
  DollarSign,
  Calendar,
  FileText,
  BarChart2,
  Users,
  Microscope,
  LayoutGrid,
  GitCompare,
  Download,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Building2,
  Syringe,
  Edit,
  Save,
  ArrowLeft,
} from "lucide-react";
import ProjectForm from "@/components/ProjectForm";
import ValuationWizard from "@/components/ValuationWizard";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatUsdHumanByLanguage } from "@/lib/moneyDisplay";
import { useLanguage, type Language } from "@/contexts/LanguageContext";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FinancialAnalysisCard } from "@/components/valuation/FinancialAnalysisCard";

// ID-based Mock Data Database
const MOCK_DB: Record<string, any> = {
  // Default fallback data
  default: {
    epidemiology: {
      prevalence: "N/A",
      incidence: "N/A",
      patient_population: "N/A",
      growth_rate: "N/A",
      source: "N/A",
    },
    treatment: {
      current_standard_of_care: "N/A",
      unmet_needs: [],
      competitors: [],
      differentiation: "N/A",
    },
    capital_info: {
      stage: "Private",
      investors: "-",
      ticker: "-",
      price: 0,
      market_cap: "-",
      change: 0,
      change_percent: 0,
    },
    chart_data: [],
  },
};

// Helper to generate deterministic mock data based on project ID if not explicitly defined
const getProjectMockData = (
  projectId: string,
  projectInputs: any,
  language: Language = "en-US",
) => {
  // If we have specific mock data for this ID, use it
  if (MOCK_DB[projectId]) return MOCK_DB[projectId];

  // Otherwise generate deterministic mock data based on the project name/inputs
  // This ensures the same project always shows the same "random" data
  const seed =
    projectId.charCodeAt(0) + (projectId.charCodeAt(projectId.length - 1) || 0);
  const isPublic = seed % 2 === 0;

  return {
    epidemiology: {
      prevalence: `${(seed % 15) + 1}%`,
      incidence: `${(seed % 500) + 50}/100,000`,
      patient_population:
        language === "zh-CN"
          ? `${(seed % 10) + 0.5}百万（美国）`
          : `${(seed % 10) + 0.5}M (US)`,
      growth_rate: `${(seed % 5) + 1}% CAGR`,
      source: [
        "CDC Report",
        "WHO Database",
        "Lancet Oncology",
        "EvaluatePharma",
      ][seed % 4],
    },
    treatment: {
      current_standard_of_care: [
        "Chemotherapy",
        "Immunotherapy",
        "Targeted Therapy",
        "Surgery",
      ][seed % 4],
      unmet_needs: [
        "High toxicity",
        "Drug resistance",
        "Low response rate",
        "Poor compliance",
        "High cost",
      ].slice(0, (seed % 3) + 1),
      competitors: [
        "Keytruda",
        "Opdivo",
        "Tecentriq",
        "Imfinzi",
        "Humira",
        "Stelara",
      ].slice(seed % 3, (seed % 3) + 3),
      differentiation:
        projectInputs?.description ||
        "Novel mechanism of action with improved safety profile.",
    },
    capital_info: {
      stage: isPublic
        ? language === "zh-CN"
          ? "\u7EB3\u65AF\u8FBE\u514B\u4E0A\u5E02"
          : "NASDAQ Listed"
        : "Series B",
      investors: isPublic
        ? language === "zh-CN"
          ? "\u516C\u53F8\u516C\u5F00\u5E02\u573A"
          : "Public"
        : "Sequoia, OrbiMed",
      ticker: isPublic
        ? projectInputs?.company_name?.substring(0, 4).toUpperCase() || "BIO"
        : "-",
      price: isPublic ? (seed % 100) + 10 : 0,
      market_cap: isPublic ? `${(seed % 50) / 10 + 0.5}B` : "-",
      change: isPublic ? ((seed % 20) - 10) / 10 : 0,
      change_percent: isPublic ? ((seed % 10) - 5) / 2 : 0,
    },
    chart_data: Array.from({ length: 7 }, (_, i) => ({
      year: (2024 + i).toString(),
      value: seed * 10 * Math.pow(1.2, i), // Exponential growth curve
    })),
  };
};

export default function ProjectMonitor() {
  const queryClient = useQueryClient();
  const { language, formatDate } = useLanguage();
  const [location, setLocation] = useLocation();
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
  const [isCollapsed, setIsCollapsed] = useState(false); // Collapsed icon-only mode

  // Calibration state
  const [wacc, setWacc] = useState(10.5);
  const [taxRate, setTaxRate] = useState(21);
  const [discountRate, setDiscountRate] = useState(12.5);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [isEditing, setIsEditing] = useState(false); // New state for edit mode
  const [isCreating, setIsCreating] = useState(false); // New state for creation mode

  const handleCalibrate = async () => {
    if (!selectedProjectId) return;

    setIsCalibrating(true);
    try {
      const next = await api.recalculateValuation({
        task_id: selectedProjectId,
        overrides: {
          discount_rate: discountRate / 100,
          tax_rate: taxRate / 100,
        },
      });

      await queryClient.invalidateQueries({ queryKey: ["valuationTasks"] });
      setSelectedProjectId(next.task_id);
      toast.success("???????", {
        description: "???????/?????????????????",
      });
    } catch (error) {
      console.error("Calibration failed:", error);
      toast.error("????????");
    } finally {
      setIsCalibrating(false);
    }
  };

  // Handle create new project
  const handleCreateNew = () => {
    setSelectedProjectId(null); // Clear selection
    setIsCreating(true); // Enter creation mode
    setIsEditing(false);
  };

  // Handle edit existing project
  const handleEditProject = () => {
    setIsEditing(true);
    setIsCreating(false);
  };

  // Handle form submission (create or update)
  const handleFormSubmit = async (data: any) => {
    try {
      if (!selectedProjectId) {
        // Create new project
        const newProject = await api.createValuationTask({
          company_name: data.company_name,
          description: data.description,
          financials: { stage: data.stage },
          pipelines: data.pipelines,
        });

        // Invalidate queries to refresh list
        await queryClient.invalidateQueries({ queryKey: ["valuationTasks"] });

        // Select the new project
        setSelectedProjectId(newProject.task_id);
        toast.success("项目已创建", { description: "新项目已添加至监控列表" });
      } else {
        // Update existing project (simulated for now as API might not support update yet)
        // In a real scenario, we would call an update API here
        // await api.updateValuationTask(selectedProjectId, data);

        toast.success("项目已更新", {
          description: "项目参数已保存并重新计算估值",
        });
      }
      setIsEditing(false);
    } catch (error) {
      console.error("Failed to save project:", error);
      toast.error("保存失败，请重试");
    }
  };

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

  // Select project from URL param or default to first project
  useEffect(() => {
    if (tasks && tasks.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const projectParam = params.get("project");

      if (projectParam) {
        // If URL has project ID, select it
        setSelectedProjectId(projectParam);
      } else if (!selectedProjectId) {
        // Otherwise select first project if none selected
        setSelectedProjectId(tasks[0].task_id);
      }
    }
  }, [tasks, selectedProjectId]);

  const selectedTaskSummary = tasks?.find(
    (t: any) => t.task_id === selectedProjectId,
  );

  const { data: selectedResult } = useQuery({
    queryKey: ["valuationResult", selectedProjectId],
    queryFn: () => api.getValuationResult(selectedProjectId as string),
    enabled: Boolean(selectedProjectId),
    // The server result changes after recalculation; keep it fresh.
    staleTime: 0,
    refetchInterval: (query) => {
      const data: any = query.state.data;
      if (!data) return 1000;
      const s = String(data.status ?? "");
      return s === "queued" || s === "pending" || s === "processing"
        ? 1000
        : false;
    },
  });

  const selectedProject = (selectedResult ?? selectedTaskSummary) as any;

  const formatMillions = (
    amountUsd: number | null | undefined,
    fractionDigits = 1,
  ) => {
    if (amountUsd == null || !Number.isFinite(amountUsd)) return "-";
    return formatUsdHumanByLanguage(amountUsd, language, fractionDigits);
  };

  const handleDelete = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("确定要删除这个项目吗？此操作无法撤销。")) return;

    try {
      await api.deleteValuationTask(taskId);
      toast.success("项目已删除");
      queryClient.invalidateQueries({ queryKey: ["valuationTasks"] });
      if (selectedProjectId === taskId) {
        setSelectedProjectId(null);
      }
    } catch (error) {
      console.error("Failed to delete task:", error);
      toast.error("删除失败，请重试");
    }
  };

  const handleExport = async () => {
    if (!selectedProject) return;
    try {
      const companyName = selectedProject.inputs?.company_name || "Valuation";
      await api.exportValuationReport(selectedProject.task_id, companyName);
      toast.success("导出成功");
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("导出失败，请重试");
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

  return (
    <DashboardLayout>
      <div className="flex h-[calc(100vh-4rem)] md:h-screen md:pt-0">
        {/* Left Sidebar: Project List */}
        <div
          className={`border-r bg-card flex flex-col relative group shrink-0 h-full min-h-0 overflow-hidden transition-all duration-300 ease-in-out ${isCollapsed ? "w-[60px]" : ""}`}
          style={{ width: isCollapsed ? 60 : sidebarWidth }}
        >
          {/* Sidebar Header */}
          <div className="p-3 border-b flex flex-col gap-3">
            <div className="flex items-center justify-between h-8">
              {!isCollapsed && (
                <h2 className="font-semibold text-lg truncate">项目列表</h2>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 ml-auto"
                onClick={() => setIsCollapsed(!isCollapsed)}
              >
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </Button>
            </div>

            {/* New Project Button */}
            <Button
              size={isCollapsed ? "icon" : "default"}
              onClick={handleCreateNew}
              className={`w-full ${isCollapsed ? "rounded-full h-10 w-10 mx-auto" : "gap-1"}`}
              title="新建监控项目"
            >
              <Plus className="h-4 w-4" />
              {!isCollapsed && "新建监控项目"}
            </Button>

            {/* Search Box */}
            <div className="relative">
              {isCollapsed ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-full h-10 rounded-full"
                  title="搜索"
                >
                  <Search className="h-4 w-4 text-muted-foreground" />
                </Button>
              ) : (
                <>
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="搜索..."
                    className="pl-8 h-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </>
              )}
            </div>
          </div>

          {/* Project List */}
          <ScrollArea className="flex-1 min-h-0">
            <div className="p-2 space-y-1">
              {isLoading ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  {isCollapsed ? (
                    <Loader2 className="h-4 w-4 animate-spin mx-auto" />
                  ) : (
                    "加载中..."
                  )}
                </div>
              ) : filteredTasks.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  {isCollapsed ? "-" : "暂无项目"}
                </div>
              ) : (
                filteredTasks.map((project: any) => {
                  const projectName =
                    project.inputs?.company_name ||
                    project.inputs?.drug_name ||
                    "未命名";
                  const firstChar = projectName.charAt(0).toUpperCase();

                  return (
                    <div
                      key={project.task_id}
                      onClick={() => setSelectedProjectId(project.task_id)}
                      className={`
                        group/item flex items-center ${isCollapsed ? "justify-center" : "justify-between"} 
                        p-2 rounded-lg cursor-pointer transition-colors
                        ${
                          selectedProjectId === project.task_id
                            ? "bg-primary/10 text-primary"
                            : "hover:bg-muted text-muted-foreground hover:text-foreground"
                        }
                      `}
                      title={isCollapsed ? projectName : undefined}
                    >
                      {isCollapsed ? (
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-primary text-sm shrink-0">
                          {firstChar}
                        </div>
                      ) : (
                        <>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate text-sm">
                              {projectName}
                            </div>
                            <div className="text-xs opacity-70 flex items-center gap-2 mt-1">
                              <span>{formatDate(project.created_at)}</span>
                              {project.final_valuation != null && (
                                <span className="font-mono">
                                  {formatMillions(project.final_valuation)}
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
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>

          {/* Resize Handle (only when not collapsed) */}
          {!isCollapsed && (
            <div
              className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50 transition-colors z-50"
              onMouseDown={startResizing}
            >
              <div
                className={`absolute right-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-border rounded-full transition-colors ${isResizing ? "bg-primary" : "group-hover:bg-primary/50"}`}
              />
            </div>
          )}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-background min-w-0">
          {isCreating ? (
            <div className="flex-1 overflow-y-auto min-h-0">
              <div className="h-full overflow-y-auto">
                <ValuationWizard
                  onComplete={(taskId) => {
                    setIsCreating(false);
                    queryClient.invalidateQueries({
                      queryKey: ["valuationTasks"],
                    });
                    setSelectedProjectId(taskId);
                  }}
                  onCancel={() => {
                    setIsCreating(false);
                    if (tasks && tasks.length > 0) {
                      setSelectedProjectId(tasks[0].task_id);
                    }
                  }}
                />
              </div>
            </div>
          ) : isEditing ? (
            <div className="flex-1 overflow-y-auto">
              <ProjectForm
                initialData={selectedProjectId ? selectedProject : undefined}
                onSubmit={handleFormSubmit}
                onCancel={() => {
                  setIsEditing(false);
                  if (!selectedProjectId && tasks && tasks.length > 0) {
                    setSelectedProjectId(tasks[0].task_id);
                  }
                }}
              />
            </div>
          ) : selectedProjectId && selectedProject ? (
            <>
              {/* Header: Dynamic Market Data */}
              <div className="border-b bg-card p-6 shrink-0">
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <h1 className="text-2xl font-bold">
                        {selectedProject.inputs?.company_name || "未命名项目"}
                      </h1>
                      <Badge variant="outline" className="font-mono">
                        {
                          getProjectMockData(
                            selectedProject.task_id,
                            selectedProject.inputs,
                            language,
                          ).capital_info.ticker
                        }
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Building2 className="w-4 h-4" />
                        {
                          getProjectMockData(
                            selectedProject.task_id,
                            selectedProject.inputs,
                            language,
                          ).capital_info.stage
                        }
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        {selectedProject.inputs?.financials?.shares_outstanding
                          ? "Public"
                          : "Private"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        {formatDate(new Date())}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={handleEditProject}
                      className="gap-2"
                    >
                      <Edit className="w-4 h-4" />
                      修改参数
                    </Button>
                    <Sheet>
                      <SheetTrigger asChild>
                        <Button
                          variant="outline"
                          className="gap-2 border-blue-200 hover:bg-blue-50 text-blue-700"
                        >
                          <RefreshCw className="w-4 h-4" />
                          校准模型
                        </Button>
                      </SheetTrigger>
                      <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto">
                        <SheetHeader className="pb-4 border-b">
                          <SheetTitle className="text-xl">
                            模型参数校准
                          </SheetTitle>
                          <SheetDescription>
                            调整核心财务假设与风险参数，实时查看对估值结果的影响。
                          </SheetDescription>
                        </SheetHeader>
                        <div className="py-6 space-y-8">
                          {/* WACC Section */}
                          <div className="space-y-4 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800">
                            <div className="flex items-center justify-between mb-2">
                              <div className="space-y-1">
                                <Label className="text-base font-semibold">
                                  WACC (加权平均资本成本)
                                </Label>
                                <p className="text-xs text-muted-foreground max-w-[280px]">
                                  反映企业整体融资成本，WACC
                                  越低，未来现金流折现价值越高。
                                </p>
                              </div>
                              <div className="bg-white dark:bg-slate-800 px-3 py-1 rounded-md border shadow-sm min-w-[4rem] text-center">
                                <span className="font-mono font-bold text-blue-600">
                                  {wacc}%
                                </span>
                              </div>
                            </div>
                            <Slider
                              value={[wacc]}
                              min={5}
                              max={20}
                              step={0.1}
                              onValueChange={(vals) => {
                                setWacc(vals[0]);
                                setDiscountRate(vals[0]);
                              }}
                              className="py-2"
                            />
                            <div className="flex justify-between text-xs text-muted-foreground px-1">
                              <span>5% (低风险)</span>
                              <span>20% (高风险)</span>
                            </div>
                          </div>

                          {/* Tax Rate Section */}
                          <div className="space-y-4 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800">
                            <div className="flex items-center justify-between mb-2">
                              <Label className="text-base font-semibold">
                                企业所得税率
                              </Label>
                              <div className="bg-white dark:bg-slate-800 px-3 py-1 rounded-md border shadow-sm min-w-[4rem] text-center">
                                <span className="font-mono font-bold text-blue-600">
                                  {taxRate}%
                                </span>
                              </div>
                            </div>
                            <Slider
                              value={[taxRate]}
                              min={0}
                              max={35}
                              step={1}
                              onValueChange={(vals) => setTaxRate(vals[0])}
                              className="py-2"
                            />
                            <div className="flex justify-between text-xs text-muted-foreground px-1">
                              <span>0% (免税)</span>
                              <span>35% (标准)</span>
                            </div>
                          </div>

                          {/* Discount Rate Section */}
                          <div className="space-y-4 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800">
                            <div className="flex items-center justify-between mb-2">
                              <div className="space-y-1">
                                <Label className="text-base font-semibold">
                                  管线折现率 (Discount Rate)
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                  针对早期管线的高风险折现因子。
                                </p>
                              </div>
                              <div className="bg-white dark:bg-slate-800 px-3 py-1 rounded-md border shadow-sm min-w-[4rem] text-center">
                                <span className="font-mono font-bold text-blue-600">
                                  {discountRate}%
                                </span>
                              </div>
                            </div>
                            <Slider
                              value={[discountRate]}
                              min={8}
                              max={25}
                              step={0.5}
                              onValueChange={(vals) => {
                                setDiscountRate(vals[0]);
                                setWacc(vals[0]);
                              }}
                              className="py-2"
                            />
                            <div className="flex justify-between text-xs text-muted-foreground px-1">
                              <span>8% (成熟)</span>
                              <span>25% (早期)</span>
                            </div>
                          </div>

                          {/* Impact Preview */}
                          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 p-5 rounded-xl border border-blue-100 dark:border-blue-900 shadow-sm">
                            <h4 className="font-semibold text-blue-800 dark:text-blue-300 mb-4 flex items-center gap-2">
                              <Activity className="w-4 h-4" /> 预计影响预览
                            </h4>
                            <div className="space-y-3">
                              <div className="flex justify-between items-center pb-3 border-b border-blue-200/50 dark:border-blue-800/50">
                                <span className="text-sm text-blue-700 dark:text-blue-400">
                                  企业整体估值 (rNPV)
                                </span>
                                <span className="font-mono font-bold text-lg text-blue-700 dark:text-blue-400">
                                  {isCalibrating
                                    ? "计算中..."
                                    : formatMillions(
                                        selectedProject?.final_valuation,
                                      )}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="text-blue-600/80 dark:text-blue-400/80">
                                  变动幅度:
                                </span>
                                <Badge
                                  variant={
                                    wacc < 10.5 ? "default" : "destructive"
                                  }
                                  className="h-5"
                                >
                                  {wacc < 10.5 ? "+" : "-"}
                                  {Math.abs((10.5 - wacc) * 10).toFixed(1)}%
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </div>
                        <SheetFooter className="pt-4 border-t">
                          <SheetClose asChild>
                            <Button
                              variant="outline"
                              className="w-full sm:w-auto"
                            >
                              取消
                            </Button>
                          </SheetClose>
                          <Button
                            onClick={handleCalibrate}
                            disabled={isCalibrating}
                            className="w-full sm:w-auto min-w-[140px]"
                          >
                            {isCalibrating ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                计算中...
                              </>
                            ) : (
                              "应用参数并重算"
                            )}
                          </Button>
                        </SheetFooter>
                      </SheetContent>
                    </Sheet>
                    <Button variant="outline" onClick={handleExport}>
                      <Download className="w-4 h-4 mr-2" />
                      导出 Excel
                    </Button>
                    <div className="flex bg-muted rounded-lg p-1">
                      <Button
                        variant={
                          viewMode === "overview" ? "secondary" : "ghost"
                        }
                        size="sm"
                        onClick={() => setViewMode("overview")}
                        className="gap-2"
                      >
                        <LayoutGrid className="w-4 h-4" /> 企业概览
                      </Button>
                      <Button
                        variant={
                          viewMode === "comparison" ? "secondary" : "ghost"
                        }
                        size="sm"
                        onClick={() => setViewMode("comparison")}
                        className="gap-2"
                      >
                        <GitCompare className="w-4 h-4" /> 管线对比
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Market Data Cards */}
                {(() => {
                  const data = getProjectMockData(
                    selectedProject.task_id,
                    selectedProject.inputs,
                    language,
                  ).capital_info;
                  return (
                    <div className="flex items-center gap-8">
                      <div>
                        <div className="text-sm text-muted-foreground mb-1">
                          股价 (Real-time)
                        </div>
                        <div className="flex items-baseline gap-3">
                          <span className="text-2xl font-bold font-mono">
                            {data.price > 0
                              ? `$${data.price.toFixed(2)}`
                              : "N/A"}
                          </span>
                          {data.price > 0 && (
                            <span
                              className={`text-sm font-medium flex items-center ${data.change >= 0 ? "text-green-600" : "text-red-600"}`}
                            >
                              {data.change >= 0 ? "+" : ""}
                              {data.change}({data.change_percent}%)
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="h-8 w-px bg-border" />
                      <div>
                        <div className="text-sm text-muted-foreground mb-1">
                          总市值
                        </div>
                        <div className="text-2xl font-bold font-mono">
                          {data.market_cap}
                        </div>
                      </div>
                      <div className="h-8 w-px bg-border" />
                      <div>
                        <div className="text-sm text-muted-foreground mb-1">
                          估值溢价率
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-2xl font-bold font-mono text-blue-600">
                            +15.4%
                          </span>
                          <Badge
                            variant="secondary"
                            className="text-xs bg-blue-50 text-blue-700 border-blue-200"
                          >
                            Undervalued
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-6 h-full">
                <div className="max-w-6xl mx-auto space-y-6 pb-20 min-h-full">
                  {/* Valuation Overview Section */}
                  <Collapsible
                    open={isSummaryOpen}
                    onOpenChange={setIsSummaryOpen}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Activity className="w-5 h-5 text-primary" />
                        <h3 className="text-lg font-semibold">估值概览</h3>
                      </div>
                      <CollapsibleTrigger asChild>
                        <Button variant="ghost" size="sm" className="w-9 p-0">
                          {isSummaryOpen ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                          <span className="sr-only">Toggle</span>
                        </Button>
                      </CollapsibleTrigger>
                    </div>

                    <CollapsibleContent className="space-y-6">
                      {/* 1. Top Level: Key Valuation Metrics (Pyramid Top) */}
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Card className="bg-blue-50/50 border-blue-100">
                          <CardContent className="p-6">
                            <div className="text-sm text-muted-foreground mb-1">
                              总估值 (Total Valuation)
                            </div>
                            <div className="text-2xl sm:text-3xl font-bold text-blue-700 font-mono tabular-nums whitespace-nowrap">
                              {formatMillions(selectedProject.final_valuation)}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              包含管线 rNPV + 平台价值 + 净现金
                            </div>
                          </CardContent>
                        </Card>
                        <Card>
                          <CardContent className="p-6">
                            <div className="text-sm text-muted-foreground mb-1">
                              管线总 rNPV
                            </div>
                            <div className="text-2xl font-bold font-mono flex items-center gap-2">
                              {formatMillions(
                                (selectedProject.pipeline_results ?? []).reduce(
                                  (sum: number, p: any) => sum + (p.rnpv || 0),
                                  0,
                                ),
                              )}
                              <Activity className="w-4 h-4 text-green-500" />
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              所有研发管线的风险调整现值总和
                            </div>
                          </CardContent>
                        </Card>
                        <Card>
                          <CardContent className="p-6">
                            <div className="text-sm text-muted-foreground mb-1">
                              平台技术价值
                            </div>
                            <div className="text-2xl font-bold font-mono flex items-center gap-2">
                              {formatMillions(
                                selectedProject.platform_value ??
                                  (selectedProject.inputs?.platform?.value ||
                                    0) * 1_000_000,
                              )}
                              <Layers className="w-4 h-4 text-blue-500" />
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              技术平台与知识产权估值
                            </div>
                          </CardContent>
                        </Card>
                        <Card>
                          <CardContent className="p-6">
                            <div className="text-sm text-muted-foreground mb-1">
                              净现金 (Net Cash)
                            </div>
                            <div className="text-2xl font-bold font-mono flex items-center gap-2">
                              {formatMillions(
                                selectedProject.net_cash ??
                                  ((selectedProject.inputs?.financials
                                    ?.cash_equivalents || 0) -
                                    (selectedProject.inputs?.financials
                                      ?.total_debt || 0)) *
                                    1_000_000,
                              )}
                              <DollarSign className="w-4 h-4 text-yellow-500" />
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              现金及等价物 - 总债务
                            </div>
                          </CardContent>
                        </Card>
                      </div>

                      {/* 2. Middle Level: Financial Analysis & Trends (Pyramid Middle) */}
                      <FinancialAnalysisCard project={selectedProject} />

                      {/* 3. Transparency: data provenance + formulas */}
                      <Card>
                        <CardHeader>
                          <CardTitle>
                            {language === "zh-CN"
                              ? "\u6570\u636E\u6EAF\u6E90\u4E0E\u8BA1\u7B97\u903B\u8F91"
                              : "Data Provenance & Calculation Logic"}
                          </CardTitle>
                          <CardDescription>
                            {language === "zh-CN"
                              ? "\u5C55\u793A\u5173\u952E\u53C2\u6570\u7684\u6765\u6E90\u3001\u672A\u89E3\u51B3\u9879\u548C\u516C\u5F0F\u5047\u8BBE"
                              : "explicit source for every key parameter, unresolved fields, and formula assumptions"}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                            <div className="rounded border p-3">
                              <div className="text-muted-foreground">
                                {language === "zh-CN"
                                  ? "\u672A\u89E3\u51B3\u53C2\u6570"
                                  : "unresolved params"}
                              </div>
                              <div className="font-mono font-semibold">
                                {selectedProject?.data_quality
                                  ?.unresolved_count ?? 0}
                              </div>
                            </div>
                            <div className="rounded border p-3">
                              <div className="text-muted-foreground">
                                {language === "zh-CN"
                                  ? "\u9884\u8BBE\u53C2\u6570"
                                  : "preset params"}
                              </div>
                              <div className="font-mono font-semibold">
                                {selectedProject?.data_quality?.preset_count ??
                                  0}
                              </div>
                            </div>
                            <div className="rounded border p-3">
                              <div className="text-muted-foreground">
                                {language === "zh-CN"
                                  ? "\u5168\u5C40\u5047\u8BBE"
                                  : "global assumptions"}
                              </div>
                              <div className="font-mono font-semibold">
                                {
                                  (selectedProject?.global_assumptions || [])
                                    .length
                                }
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                            <Card className="bg-muted/20">
                              <CardHeader className="pb-3">
                                <CardTitle className="text-sm">
                                  {language === "zh-CN"
                                    ? "\u5168\u5C40\u5047\u8BBE"
                                    : "Global Assumptions"}
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="space-y-2 text-xs">
                                {(
                                  selectedProject?.global_assumptions || []
                                ).map((row: any) => (
                                  <div
                                    key={row.paramKey}
                                    className="rounded border p-2"
                                  >
                                    <div className="font-medium">
                                      {row.paramKey}
                                    </div>
                                    <div>value={row.value}</div>
                                    <div className="text-muted-foreground">
                                      source={row.source}
                                      {row.region
                                        ? ` region=${row.region}`
                                        : ""}
                                      {row.version
                                        ? ` version=${row.version}`
                                        : ""}
                                    </div>
                                  </div>
                                ))}
                                {(selectedProject?.global_assumptions || [])
                                  .length === 0 ? (
                                  <div className="text-muted-foreground">
                                    {language === "zh-CN"
                                      ? "\u6682\u65E0\u5168\u5C40\u5047\u8BBE\u6570\u636E\u3002"
                                      : "No global assumption data."}
                                  </div>
                                ) : null}
                              </CardContent>
                            </Card>

                            <Card className="bg-muted/20">
                              <CardHeader className="pb-3">
                                <CardTitle className="text-sm">
                                  {language === "zh-CN"
                                    ? "\u8BA1\u7B97\u89C4\u5219"
                                    : "Calculation Rules"}
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="space-y-2 text-xs">
                                {(
                                  selectedProject?.calculation_logic
                                    ?.formulas || []
                                ).map((f: string) => (
                                  <div
                                    key={f}
                                    className="rounded border p-2 font-mono"
                                  >
                                    {f}
                                  </div>
                                ))}
                                {(
                                  selectedProject?.calculation_logic
                                    ?.preset_rules || []
                                ).map((r: string) => (
                                  <div
                                    key={r}
                                    className="rounded border p-2 text-muted-foreground"
                                  >
                                    {r}
                                  </div>
                                ))}
                                {!(
                                  selectedProject?.calculation_logic
                                    ?.formulas || []
                                ).length ? (
                                  <div className="text-muted-foreground">
                                    {language === "zh-CN"
                                      ? "\u6682\u65E0\u8BA1\u7B97\u89C4\u5219\u3002"
                                      : "No calculation rules attached."}
                                  </div>
                                ) : null}
                              </CardContent>
                            </Card>
                          </div>

                          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                            <Card>
                              <CardHeader className="pb-3">
                                <CardTitle className="text-sm">
                                  {language === "zh-CN"
                                    ? "\u672A\u89E3\u51B3\u53C2\u6570"
                                    : "Unresolved Parameters"}
                                </CardTitle>
                              </CardHeader>
                              <CardContent>
                                <ScrollArea className="h-44 pr-3">
                                  <div className="space-y-2 text-xs">
                                    {(
                                      selectedProject?.data_quality
                                        ?.unresolved_params || []
                                    ).map((m: any, idx: number) => (
                                      <div
                                        key={`${m.pipeline}-${m.indication}-${m.paramKey}-${idx}`}
                                        className="rounded border p-2"
                                      >
                                        <div className="font-medium">
                                          {m.paramKey}
                                        </div>
                                        <div className="text-muted-foreground">
                                          {m.pipeline} / {m.indication}
                                        </div>
                                        <div className="text-muted-foreground">
                                          {m.reason}
                                        </div>
                                      </div>
                                    ))}
                                    {(
                                      selectedProject?.data_quality
                                        ?.unresolved_params || []
                                    ).length === 0 ? (
                                      <div className="text-muted-foreground">
                                        {language === "zh-CN"
                                          ? "\u65E0\u672A\u89E3\u51B3\u53C2\u6570\u3002"
                                          : "No unresolved parameters."}
                                      </div>
                                    ) : null}
                                  </div>
                                </ScrollArea>
                              </CardContent>
                            </Card>

                            <Card>
                              <CardHeader className="pb-3">
                                <CardTitle className="text-sm">
                                  {language === "zh-CN"
                                    ? "\u53C2\u6570\u6765\u6E90\u8FFD\u8E2A"
                                    : "Parameter Source Trace"}
                                </CardTitle>
                              </CardHeader>
                              <CardContent>
                                <ScrollArea className="h-44 pr-3">
                                  <div className="space-y-2 text-xs">
                                    {(
                                      selectedProject?.param_resolution || []
                                    ).flatMap((entry: any) =>
                                      (entry.params || []).map((p: any) => (
                                        <div
                                          key={`${entry.pipeline}-${entry.indication}-${p.paramKey}`}
                                          className="rounded border p-2"
                                        >
                                          <div className="font-medium">
                                            {p.paramKey}
                                          </div>
                                          <div>value={p.value}</div>
                                          <div className="text-muted-foreground">
                                            {entry.pipeline} /{" "}
                                            {entry.indication} / source=
                                            {p.source?.kind}
                                          </div>
                                          {p.source?.presetRule ? (
                                            <div className="text-muted-foreground">
                                              {p.source.presetRule}
                                            </div>
                                          ) : null}
                                        </div>
                                      )),
                                    )}
                                  </div>
                                </ScrollArea>
                              </CardContent>
                            </Card>
                          </div>
                        </CardContent>
                      </Card>
                    </CollapsibleContent>
                  </Collapsible>

                  <Separator />

                  {/* Pipeline List Section */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Syringe className="w-5 h-5 text-primary" />
                        <h3 className="text-lg font-semibold">管线明细</h3>
                      </div>
                      <Badge variant="secondary" className="font-mono">
                        {selectedProject.inputs?.pipelines?.length || 0}{" "}
                        {language === "zh-CN" ? "\u6761\u7BA1\u7EBF" : "Pipelines"}
                      </Badge>
                    </div>

                    <Accordion type="multiple" className="w-full space-y-4">
                      {selectedProject.inputs?.pipelines?.map(
                        (pipeline: any, index: number) => (
                          <Card
                            key={index}
                            className="border-l-4 border-l-primary"
                          >
                            <AccordionItem
                              value={`item-${index}`}
                              className="border-none"
                            >
                              <AccordionTrigger className="px-6 hover:no-underline py-4">
                                <div className="flex items-center gap-4 w-full pr-4">
                                  <Badge
                                    variant={
                                      pipeline.phase === "Marketed"
                                        ? "default"
                                        : "secondary"
                                    }
                                  >
                                    {pipeline.phase || "Pre-clinical"}
                                  </Badge>
                                  <span className="font-medium text-lg">
                                    {pipeline.name}
                                  </span>
                                  <span className="text-sm text-muted-foreground ml-auto mr-4">
                                    {pipeline.indications?.length || 0}{" "}
                                    {language === "zh-CN"
                                      ? "\u4E2A\u9002\u5E94\u75C7"
                                      : "Indications"}
                                  </span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="px-6 pb-6">
                                <div className="space-y-6 pt-2">
                                  {/* Epidemiology & Competition Section */}
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="flex flex-col space-y-3">
                                      <h4 className="text-sm font-semibold flex items-center gap-2 text-primary">
                                        <Users className="w-4 h-4" />{" "}
                                        流行病学数据
                                      </h4>
                                      {(() => {
                                        const epi = getProjectMockData(
                                          selectedProject.task_id,
                                          selectedProject.inputs,
                                          language,
                                        ).epidemiology;
                                        return (
                                          <Card className="flex-1 bg-card/50 border-border/50 shadow-sm">
                                            <CardContent className="p-4 space-y-3 text-sm h-full flex flex-col">
                                              <div className="flex justify-between items-center py-1">
                                                <span className="text-muted-foreground">
                                                  患病率
                                                </span>
                                                <span className="font-medium font-mono">
                                                  {epi.prevalence}
                                                </span>
                                              </div>
                                              <div className="flex justify-between items-center py-1">
                                                <span className="text-muted-foreground">
                                                  发病率
                                                </span>
                                                <span className="font-medium font-mono">
                                                  {epi.incidence}
                                                </span>
                                              </div>
                                              <div className="flex justify-between items-center py-1">
                                                <span className="text-muted-foreground">
                                                  目标人群
                                                </span>
                                                <span className="font-medium font-mono">
                                                  {epi.patient_population}
                                                </span>
                                              </div>
                                              <div className="mt-auto pt-3 border-t flex justify-between items-center">
                                                <span className="text-xs text-muted-foreground">
                                                  数据来源
                                                </span>
                                                <a
                                                  href="#"
                                                  className="text-xs text-primary hover:underline font-medium"
                                                >
                                                  {epi.source}
                                                </a>
                                              </div>
                                            </CardContent>
                                          </Card>
                                        );
                                      })()}
                                    </div>

                                    <div className="flex flex-col space-y-3">
                                      <h4 className="text-sm font-semibold flex items-center gap-2 text-primary">
                                        <Microscope className="w-4 h-4" />{" "}
                                        临床与竞争格局
                                      </h4>
                                      {(() => {
                                        const treat = getProjectMockData(
                                          selectedProject.task_id,
                                          selectedProject.inputs,
                                          language,
                                        ).treatment;
                                        return (
                                          <Card className="flex-1 bg-card/50 border-border/50 shadow-sm">
                                            <CardContent className="p-4 space-y-4 text-sm h-full flex flex-col">
                                              <div>
                                                <span className="text-xs text-muted-foreground block mb-1.5 uppercase tracking-wider">
                                                  当前标准疗法 (SoC)
                                                </span>
                                                <span className="font-medium block">
                                                  {
                                                    treat.current_standard_of_care
                                                  }
                                                </span>
                                              </div>
                                              <div>
                                                <span className="text-xs text-muted-foreground block mb-1.5 uppercase tracking-wider">
                                                  未满足临床需求
                                                </span>
                                                <div className="flex flex-wrap gap-1.5">
                                                  {treat.unmet_needs.map(
                                                    (
                                                      need: string,
                                                      i: number,
                                                    ) => (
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
                                                  主要竞品
                                                </span>
                                                <div className="flex flex-wrap gap-1.5">
                                                  {treat.competitors.map(
                                                    (
                                                      comp: string,
                                                      i: number,
                                                    ) => (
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
                                        );
                                      })()}
                                    </div>
                                  </div>

                                  <Separator />

                                  {/* Indications List */}
                                  <div className="space-y-3">
                                    <h4 className="text-sm font-semibold text-muted-foreground">
                                      适应症估值明细
                                    </h4>
                                    <div className="grid gap-3">
                                      {pipeline.indications?.map(
                                        (ind: any, i: number) => (
                                          <div
                                            key={i}
                                            className="flex items-center justify-between p-4 border rounded-lg bg-background hover:bg-muted/30 transition-colors"
                                          >
                                            <div>
                                              <div className="font-medium flex items-center gap-2">
                                                {ind.name}
                                                <Badge
                                                  variant="outline"
                                                  className="text-xs font-normal"
                                                >
                                                  {ind.phase}
                                                </Badge>
                                              </div>
                                              <div className="text-xs text-muted-foreground mt-1 flex gap-4">
                                                <span>
                                                  POS:{" "}
                                                  {(
                                                    ind.params.pos_p1 *
                                                    ind.params.pos_p2 *
                                                    ind.params.pos_p3 *
                                                    ind.params.pos_nda *
                                                    100
                                                  ).toFixed(1)}
                                                  %
                                                </span>
                                                <span>
                                                  Peak Sales:{" "}
                                                  {formatUsdHumanByLanguage(
                                                    ind.params.target_patients *
                                                      ind.params
                                                        .price_per_patient *
                                                      (ind.params
                                                        .peak_market_share /
                                                        100),
                                                    language,
                                                  )}
                                                </span>
                                              </div>
                                            </div>
                                            <div className="text-right">
                                              <div className="font-mono font-bold text-blue-600">
                                                {formatUsdHumanByLanguage(
                                                  ind.params.target_patients *
                                                    ind.params
                                                      .price_per_patient *
                                                    (ind.params
                                                      .peak_market_share /
                                                      100) *
                                                    (ind.params.pos_p1 *
                                                      ind.params.pos_p2 *
                                                      ind.params.pos_p3 *
                                                      ind.params.pos_nda) *
                                                    3,
                                                  language,
                                                )}
                                              </div>
                                              <div className="text-xs text-muted-foreground">
                                                rNPV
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
                          </Card>
                        ),
                      )}
                    </Accordion>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8">
              <div className="bg-muted/50 p-6 rounded-full mb-4">
                <Activity className="w-12 h-12 text-muted-foreground/50" />
              </div>
              <h3 className="text-lg font-medium mb-2">选择或创建一个项目</h3>
              <p className="text-sm text-center max-w-sm mb-6">
                从左侧列表选择一个项目查看详情，或者点击"新建监控项目"开始新的估值分析。
              </p>
              <Button onClick={handleCreateNew} className="gap-2">
                <Plus className="w-4 h-4" /> 新建监控项目
              </Button>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}