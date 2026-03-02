import React, { useState, useMemo } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { api, ValuationResponse } from "@/lib/api";
import { exportToPdf } from "@/lib/pdfExporter";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  formatUsdAxisHumanByLanguage,
  formatUsdHumanByLanguage,
} from "@/lib/moneyDisplay";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  AreaChart,
  ReferenceLine,
  LineChart,
} from "recharts";
import {
  ArrowLeft,
  Download,
  Share2,
  TrendingUp,
  Activity,
  Loader2,
  Layers,
  DollarSign,
  Settings2,
  RefreshCw,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

// Helper for heatmap color
const getHeatmapColor = (value: number, min: number, max: number) => {
  if (min === max) return "rgb(219, 234, 254)"; // bg-blue-100
  const ratio = (value - min) / (max - min);

  // Red-Yellow-Green gradient for financial sentiment
  if (ratio < 0.5) {
    // Red (248, 113, 113) -> Yellow (250, 204, 21)
    const r = 248 + (250 - 248) * (ratio * 2);
    const g = 113 + (204 - 113) * (ratio * 2);
    const b = 113 + (21 - 113) * (ratio * 2);
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  } else {
    // Yellow (250, 204, 21) -> Green (74, 222, 128)
    const r = 250 + (74 - 250) * ((ratio - 0.5) * 2);
    const g = 204 + (222 - 204) * ((ratio - 0.5) * 2);
    const b = 21 + (128 - 21) * ((ratio - 0.5) * 2);
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }
};

export default function ValuationResult() {
  const [match, params] = useRoute("/app/valuation/result/:taskId");
  const taskId = params?.taskId;
  const { toast } = useToast();
  const { language, formatDate } = useLanguage();
  const [isExporting, setIsExporting] = useState(false);
  const [selectedPipelineIndex, setSelectedPipelineIndex] =
    useState<string>("all");

  // Fetch result from backend
  const {
    data: result,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["valuationResult", taskId],
    queryFn: () => api.getValuationResult(taskId!),
    enabled: !!taskId,
  });

  // Flatten hierarchical data from backend
  const flattenedIndications = useMemo(() => {
    if (!result?.pipeline_results) return [];
    const flat: any[] = [];
    // Check if the structure is already flat (legacy) or hierarchical (new)
    const isHierarchical =
      result.pipeline_results.length > 0 &&
      "indications" in result.pipeline_results[0];

    if (isHierarchical) {
      result.pipeline_results.forEach((pipeline: any) => {
        if (pipeline.indications) {
          pipeline.indications.forEach((indication: any) => {
            flat.push({
              ...indication,
              pipeline_name: pipeline.name,
              // Ensure sensitivity data is present
              sensitivity_analysis: indication.sensitivity_analysis || [],
              sensitivity_2d: indication.sensitivity_2d || null,
            });
          });
        }
      });
    } else {
      // Handle legacy flat structure if necessary
      result.pipeline_results.forEach((p: any) => flat.push(p));
    }
    return flat;
  }, [result]);

  // Group pipelines by name using flattened data
  const pipelineGroups = useMemo(() => {
    const groups: Record<string, any[]> = {};
    flattenedIndications.forEach((p, index) => {
      const pName = p.pipeline_name || "Unknown Pipeline";
      if (!groups[pName]) {
        groups[pName] = [];
      }
      groups[pName].push({ ...p, originalIndex: index });
    });
    return groups;
  }, [flattenedIndications]);

  // Scenario Configuration State
  const [scenarioConfig, setScenarioConfig] = useState({
    pessimistic: {
      pos_multiplier: 0.9,
      price_multiplier: 0.9,
      share_multiplier: 0.9,
      cost_multiplier: 1.1,
    },
    optimistic: {
      pos_multiplier: 1.1,
      price_multiplier: 1.1,
      share_multiplier: 1.1,
      cost_multiplier: 0.9,
    },
  });
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [location, setLocation] = useLocation();

  const handleRecalculateScenarios = async () => {
    if (!result?.inputs) return;
    setIsRecalculating(true);
    try {
      // Prepare payload
      // 必须构建符合 RecalculateRequest 或 EnterpriseValuationRequest 的结构
      let payload: any;

      if (result.scenario === "enterprise_sotp") {
        // 企业估值模式 (SOTP)
        // result.inputs 应该是 { enterprise: ..., pipelines: ... }
        // 但我们需要将 scenario_configs 注入到 parameters 中
        // 注意：EnterpriseValuationRequest 没有顶层的 scenario_configs 字段，
        // 所以我们需要把它放在 enterprise.global_params 或者作为一个额外字段传递
        // 但根据后端逻辑，它期望在 parameters["scenario_configs"] 中找到它

        // 由于 submit_enterprise_valuation 接口直接接受 EnterpriseValuationRequest，
        // 而该 schema 没有 scenario_configs 字段，我们需要修改后端 schema 或者使用 recalculate 接口

        // 策略：使用 recalculate 接口，因为它支持 scenario_configs
        payload = {
          scenario: "enterprise_sotp",
          tier: "standard",
          user_id: "user_default",
          parameters: {
            ...result.inputs,
            scenario_configs: scenarioConfig,
          },
          scenario_configs: scenarioConfig, // 同时也放在顶层以防万一
          enable_cache: false,
        };
      } else {
        // 单管线模式 (Legacy)
        payload = {
          scenario: "pipeline_rnpv",
          tier: "standard",
          user_id: "user_default",
          parameters: result.inputs || {},
          scenario_configs: scenarioConfig,
          enable_cache: false,
        };
      }

      // Submit recalculation using the generic recalculate endpoint
      const response = await api.recalculateValuation(payload);

      // Check if response contains full result (synchronous execution)
      // The backend now returns 200 OK with the full result object directly
      // We need to check if we got a valid result object (has rnpv or pipeline_results)
      if (
        response &&
        (response.rnpv !== undefined || response.pipeline_results)
      ) {
        setIsRecalculating(false);
        toast({
          title: "情景更新成功",
          description: "已根据新的参数重新计算估值",
        });

        // If the response is the full result, we should update the cache/query data
        // instead of reloading the page. However, since we rely on useQuery with taskId,
        // and the backend might have created a new task ID or updated the existing one.

        // If the response contains a task_id and it's different, redirect
        if (response.task_id && response.task_id !== taskId) {
          setLocation(`/app/valuation/result/${response.task_id}`);
        } else {
          // If same ID or no ID returned (direct result), we should invalidate the query
          // to fetch the latest data, or ideally, update the query data directly.
          // For simplicity and robustness, we'll reload the window to fetch fresh data.
          window.location.reload();
        }
        return;
      }

      // Legacy async handling (202 Accepted)
      if (response.status === "pending" || response.status === "processing") {
        // Poll for result if asynchronous
        let attempts = 0;
        const maxAttempts = 20;
        const pollInterval = 1000;

        const poll = async () => {
          if (attempts >= maxAttempts) {
            setIsRecalculating(false);
            toast({
              title: "计算超时",
              description: "请稍后刷新页面查看结果",
              variant: "destructive",
            });
            return;
          }

          try {
            const taskStatus = await api.getValuationResult(response.task_id);
            if (
              taskStatus.status === "completed" ||
              taskStatus.status === "SUCCESS"
            ) {
              setIsRecalculating(false);
              toast({
                title: "情景更新成功",
                description: "已根据新的参数重新计算估值",
              });
              // Redirect to new task
              setLocation(`/app/valuation/result/${response.task_id}`);
            } else if (
              taskStatus.status === "failed" ||
              taskStatus.status === "FAILURE"
            ) {
              setIsRecalculating(false);
              toast({
                title: "计算失败",
                description: taskStatus.error_message || "未知错误",
                variant: "destructive",
              });
            } else {
              attempts++;
              setTimeout(poll, pollInterval);
            }
          } catch (e) {
            attempts++;
            setTimeout(poll, pollInterval);
          }
        };

        poll();
        return;
      }

      // Poll for result if asynchronous
      let attempts = 0;
      const maxAttempts = 20;
      const pollInterval = 1000;

      const poll = async () => {
        if (attempts >= maxAttempts) {
          setIsRecalculating(false);
          toast({
            title: "计算超时",
            description: "请稍后刷新页面查看结果",
            variant: "destructive",
          });
          return;
        }

        try {
          const taskStatus = await api.getValuationResult(response.task_id);
          if (
            taskStatus.status === "completed" ||
            taskStatus.status === "SUCCESS"
          ) {
            setIsRecalculating(false);
            toast({
              title: "情景更新成功",
              description: "已根据新的参数重新计算估值",
            });
            // Redirect to new task
            setLocation(`/app/valuation/result/${response.task_id}`);
          } else if (
            taskStatus.status === "failed" ||
            taskStatus.status === "FAILURE"
          ) {
            setIsRecalculating(false);
            toast({
              title: "计算失败",
              description: taskStatus.error_message || "未知错误",
              variant: "destructive",
            });
          } else {
            attempts++;
            setTimeout(poll, pollInterval);
          }
        } catch (e) {
          attempts++;
          setTimeout(poll, pollInterval);
        }
      };

      poll();
    } catch (error) {
      setIsRecalculating(false);
      toast({
        title: "提交失败",
        description: "无法提交重新计算请求",
        variant: "destructive",
      });
    }
  };

  // Handle "Back to Edit"
  const handleBackToEdit = () => {
    if (result?.inputs) {
      // Store inputs in localStorage or pass via state to NewValuation page
      localStorage.setItem(
        "edit_valuation_data",
        JSON.stringify(result.inputs),
      );
      window.location.href = "/app/valuation/new?mode=edit";
    } else {
      toast({
        title: "无法编辑",
        description: "未找到原始输入数据。",
        variant: "destructive",
      });
    }
  };

  // Handle PDF Export
  const handleExportPdf = async () => {
    if (!result) return;

    setIsExporting(true);
    try {
      await exportToPdf(
        "valuation-report-content",
        `Valuation_Report_${taskId}`,
      );

      toast({
        title: "导出成功",
        description: "PDF 报告已下载到您的设备。",
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "导出失败",
        description: "生成 PDF 时出现错误，请重试。",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Format helpers
  const formatCurrency = (val: number | undefined | null) => {
    if (val === undefined || val === null) return "-";
    return new Intl.NumberFormat(language === "zh-CN" ? "zh-CN" : "en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const formatMillions = (val: number | undefined | null) => {
    return formatUsdHumanByLanguage(val, language, 1);
  };

  const formatAxisMillions = (val: number) =>
    formatUsdAxisHumanByLanguage(val, language);

  const formatHeatmapCellValue = (val: number | undefined | null) => {
    if (val == null || !Number.isFinite(val)) return "-";
    const divisor = language === "zh-CN" ? 100_000_000 : 1_000_000;
    return (val / divisor).toLocaleString(
      language === "zh-CN" ? "zh-CN" : "en-US",
      {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      },
    );
  };

  // Aggregate cash flows for "All Pipelines" view
  const aggregatedCashFlows = useMemo(() => {
    if (!result?.pipeline_results) return [];

    const yearMap = new Map<number, any>();

    result.pipeline_results.forEach((pipeline) => {
      pipeline.cash_flows.forEach((cf: any) => {
        if (!yearMap.has(cf.year)) {
          yearMap.set(cf.year, {
            year: cf.year,
            revenue: 0,
            cost: 0,
            net_cash_flow: 0,
            discounted_cash_flow: 0,
          });
        }
        const entry = yearMap.get(cf.year);
        entry.revenue += cf.revenue || 0;
        // Fix: Use total_cost if available, otherwise fallback to cost or sum of components
        entry.cost +=
          cf.total_cost ||
          cf.cost ||
          (cf.rd_cost || 0) + (cf.cogs || 0) + (cf.sga || 0);
        entry.net_cash_flow += cf.net_cash_flow || 0;
        entry.discounted_cash_flow +=
          cf.present_value || cf.discounted_cash_flow || 0;
      });
    });

    return Array.from(yearMap.values()).sort((a, b) => a.year - b.year);
  }, [result]);

  // Get display data based on selection
  const displayCashFlows = useMemo(() => {
    let data: any[] = [];

    if (selectedPipelineIndex === "all") {
      data = aggregatedCashFlows;
    } else if (selectedPipelineIndex.startsWith("pipeline:")) {
      // Aggregate specific pipeline
      const pipelineName = selectedPipelineIndex.split(":")[1];
      const pipelines = pipelineGroups[pipelineName] || [];

      const yearMap = new Map<number, any>();
      pipelines.forEach((p) => {
        p.cash_flows.forEach((cf: any) => {
          if (!yearMap.has(cf.year)) {
            yearMap.set(cf.year, {
              year: cf.year,
              revenue: 0,
              cost: 0,
              net_cash_flow: 0,
              discounted_cash_flow: 0,
            });
          }
          const entry = yearMap.get(cf.year);
          entry.revenue += cf.revenue || 0;
          // Fix: Use total_cost if available, otherwise fallback to cost or sum of components
          entry.cost +=
            cf.total_cost ||
            cf.cost ||
            (cf.rd_cost || 0) + (cf.cogs || 0) + (cf.sga || 0);
          entry.net_cash_flow += cf.net_cash_flow || 0;
          entry.discounted_cash_flow +=
            cf.present_value || cf.discounted_cash_flow || 0;
        });
      });
      data = Array.from(yearMap.values());
    } else {
      // Single indication
      const index = parseInt(selectedPipelineIndex);
      data = (flattenedIndications?.[index]?.cash_flows || []).map(
        (cf: any) => ({
          ...cf,
          discounted_cash_flow:
            cf.present_value || cf.discounted_cash_flow || 0,
        }),
      );
    }

    // Ensure uniqueness by year and calculate cumulative DCF
    const uniqueMap = new Map();
    data.forEach((item: any) => {
      // Clone item to avoid mutating original data
      const newItem = { ...item };
      if (!uniqueMap.has(newItem.year)) {
        uniqueMap.set(newItem.year, newItem);
      }
    });

    const sortedData = Array.from(uniqueMap.values()).sort(
      (a: any, b: any) => a.year - b.year,
    );

    // Calculate cumulative DCF
    let cumulative = 0;
    sortedData.forEach((item: any) => {
      cumulative += item.discounted_cash_flow || 0;
      item.cumulative_dcf = cumulative;
    });

    return sortedData;
  }, [selectedPipelineIndex, aggregatedCashFlows, result, pipelineGroups]);

  // Calculate aggregated sensitivity analysis
  const aggregatedSensitivity = useMemo(() => {
    if (!result) return [];

    let targetPipelines: any[] = [];

    if (selectedPipelineIndex === "all") {
      // Aggregate all pipelines
      targetPipelines = flattenedIndications || [];
    } else if (selectedPipelineIndex.startsWith("pipeline:")) {
      // Aggregate specific pipeline group
      const pipelineName = selectedPipelineIndex.split(":")[1];
      targetPipelines = pipelineGroups[pipelineName] || [];
    } else {
      // Single indication
      const index = parseInt(selectedPipelineIndex);
      return flattenedIndications?.[index]?.sensitivity_analysis || [];
    }

    // Perform aggregation
    const sensitivityMap = new Map<string, any>();

    targetPipelines.forEach((p) => {
      const sensitivity = p.sensitivity_analysis || [];
      sensitivity.forEach((item: any) => {
        if (!sensitivityMap.has(item.label)) {
          sensitivityMap.set(item.label, {
            label: item.label,
            base_value: "N/A", // Not applicable for aggregated view
            low_case_change: 0,
            low_case_rnpv: 0,
            high_case_change: 0,
            high_case_rnpv: 0,
            range: 0,
          });
        }

        const entry = sensitivityMap.get(item.label);
        entry.low_case_change += item.low_case_change || 0;
        entry.low_case_rnpv += item.low_case_rnpv || 0;
        entry.high_case_change += item.high_case_change || 0;
        entry.high_case_rnpv += item.high_case_rnpv || 0;
      });
    });

    // Recalculate range and sort by range descending
    return Array.from(sensitivityMap.values())
      .map((item) => ({
        ...item,
        range: Math.abs(item.high_case_change - item.low_case_change),
      }))
      .sort((a, b) => b.range - a.range);
  }, [selectedPipelineIndex, result, pipelineGroups]);

  // Calculate aggregated 2D sensitivity analysis
  const aggregatedSensitivity2D = useMemo(() => {
    if (!result) return null;

    let targetPipelines: any[] = [];

    if (selectedPipelineIndex === "all") {
      targetPipelines = flattenedIndications || [];
    } else if (selectedPipelineIndex.startsWith("pipeline:")) {
      const pipelineName = selectedPipelineIndex.split(":")[1];
      targetPipelines = pipelineGroups[pipelineName] || [];
    } else {
      const index = parseInt(selectedPipelineIndex);
      return flattenedIndications?.[index]?.sensitivity_2d || null;
    }

    // Aggregation for 2D matrix
    if (targetPipelines.length === 0) return null;

    const first = targetPipelines[0].sensitivity_2d;
    if (!first) return null;

    // Deep clone the structure to avoid mutation
    const aggregatedMatrix = first.matrix.map((row: any[]) =>
      row.map((cell: any) => ({ ...cell, rnpv: 0 })),
    );

    targetPipelines.forEach((p) => {
      const s2d = p.sensitivity_2d;
      if (!s2d) return;

      s2d.matrix.forEach((row: any[], rowIndex: number) => {
        row.forEach((cell: any, colIndex: number) => {
          if (
            aggregatedMatrix[rowIndex] &&
            aggregatedMatrix[rowIndex][colIndex]
          ) {
            aggregatedMatrix[rowIndex][colIndex].rnpv += cell.rnpv;
          }
        });
      });
    });

    return {
      ...first,
      matrix: aggregatedMatrix,
    };
  }, [selectedPipelineIndex, result, pipelineGroups]);

  const [correlationMode, setCorrelationMode] = useState<
    "perfect" | "independent"
  >("perfect");

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="container max-w-6xl py-8 space-y-8">
          <div className="space-y-4">
            <Skeleton className="h-12 w-1/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
          <Skeleton className="h-[400px]" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !result) {
    return (
      <DashboardLayout>
        <div className="container max-w-6xl py-8 text-center">
          <h2 className="text-2xl font-bold text-destructive">获取结果失败</h2>
          <p className="text-muted-foreground mt-2">{String(error)}</p>
          <Button asChild className="mt-4">
            <Link href="/app/valuation/new">返回重试</Link>
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div
        className="container max-w-6xl py-8 space-y-8"
        id="valuation-report-content"
      >
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2 print:hidden">
              <Button variant="ghost" size="sm" asChild className="-ml-2">
                <Link href="/">
                  <ArrowLeft className="mr-1 h-4 w-4" /> 返回首页
                </Link>
              </Button>
              <Badge variant="outline" className="text-xs">
                Task ID: {taskId}
              </Badge>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">估值报告</h1>
            <p className="text-muted-foreground">
              基于 rNPV 模型 (风险调整净现值) · 生成于{" "}
              {formatDate(result.created_at)}
            </p>
          </div>
          <div className="flex gap-2 items-center print:hidden">
            <Button variant="outline" onClick={handleBackToEdit}>
              <ArrowLeft className="mr-2 h-4 w-4" /> 上一步 (修改参数)
            </Button>
            <Button variant="outline">
              <Share2 className="mr-2 h-4 w-4" /> 分享
            </Button>
            <Button onClick={() => window.print()}>
              <Download className="mr-2 h-4 w-4" />
              导出 PDF (打印)
            </Button>
          </div>
        </div>

        {/* Key Metrics - Enterprise Level */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="bg-primary/5 border-primary/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                总估值 (Total Valuation)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">
                {formatMillions(result.final_valuation)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                包含管线 rNPV + 平台价值 + 净现金
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                管线总 rNPV
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                {formatMillions(
                  (result.final_valuation || 0) -
                    (result.platform_value || 0) -
                    (result.net_cash || 0),
                )}
                <TrendingUp className="h-4 w-4 text-green-500" />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                所有研发管线的风险调整现值总和
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                平台技术价值
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                {formatMillions(result.platform_value)}
                <Layers className="h-4 w-4 text-blue-500" />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                技术平台与知识产权估值
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                净现金 (Net Cash)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                {formatMillions(result.net_cash)}
                <DollarSign className="h-4 w-4 text-yellow-500" />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                现金及等价物 - 总债务
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Pipeline Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>管线估值明细</CardTitle>
            <CardDescription>各管线及适应症的详细估值指标</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>管线名称</TableHead>
                  <TableHead>适应症</TableHead>
                  <TableHead className="text-right">rNPV</TableHead>
                  <TableHead className="text-right">
                    峰值销售 (Peak Sales)
                  </TableHead>
                  <TableHead className="text-right">上市年份</TableHead>
                  <TableHead className="text-right">成功率 (LOA)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.pipeline_results?.map((pipeline, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-medium">
                      {pipeline.pipeline_name}
                    </TableCell>
                    <TableCell>{pipeline.indication_name}</TableCell>
                    <TableCell className="text-right font-bold">
                      {formatMillions(pipeline.rnpv)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatMillions(pipeline.peak_sales)}
                    </TableCell>
                    <TableCell className="text-right">
                      {pipeline.launch_year}
                    </TableCell>
                    <TableCell className="text-right">
                      {(pipeline.loa * 100).toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
                {(!result.pipeline_results ||
                  result.pipeline_results.length === 0) && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-4 text-muted-foreground"
                    >
                      暂无管线数据
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Parameter Resolution */}
        {result.param_resolution && result.param_resolution.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>参数继承解释</CardTitle>
              <CardDescription>
                展示本次估值中每个关键参数的来源（Project / Domain / Baseline
                或用户输入）。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>管线</TableHead>
                    <TableHead>适应症</TableHead>
                    <TableHead>参数</TableHead>
                    <TableHead className="text-right">值</TableHead>
                    <TableHead>来源</TableHead>
                    <TableHead>证据</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.param_resolution.flatMap((entry) =>
                    entry.params.map((p, idx) => (
                      <TableRow
                        key={`${entry.pipeline}-${entry.indication}-${p.paramKey}-${idx}`}
                      >
                        <TableCell>{entry.pipeline}</TableCell>
                        <TableCell>{entry.indication}</TableCell>
                        <TableCell>{p.paramKey}</TableCell>
                        <TableCell className="text-right">{p.value}</TableCell>
                        <TableCell>
                          {p.source.kind === "project_input"
                            ? "用户输入"
                            : p.source.kind === "reference"
                              ? `${p.source.scopeLevel} · ${p.source.region} · ${p.source.version}`
                              : p.source.kind === "preset"
                                ? `系统预置 · ${p.source.presetRule || "-"}`
                                : `缺失 · ${p.source.note || "未找到参数"}`}
                        </TableCell>
                        <TableCell>
                          {p.source.evidenceDocumentId ? (
                            <a
                              className="text-sm text-primary underline underline-offset-4"
                              href={`/api/v1/documents/${p.source.evidenceDocumentId}/download`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              查看
                            </a>
                          ) : p.source.sourceRef ? (
                            <span className="text-xs text-muted-foreground">
                              {p.source.sourceRef}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              -
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    )),
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Charts */}
        <Tabs defaultValue="cashflow" className="space-y-4">
          <div className="flex justify-between items-center">
            <TabsList className="print:hidden">
              <TabsTrigger value="cashflow">现金流预测</TabsTrigger>
              <TabsTrigger value="cumulative">累积净现值</TabsTrigger>
              <TabsTrigger value="sensitivity">敏感性分析</TabsTrigger>
              <TabsTrigger value="scenarios">情景对比</TabsTrigger>
            </TabsList>

            <div className="w-[250px]">
              <Select
                value={selectedPipelineIndex}
                onValueChange={setSelectedPipelineIndex}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择管线" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">所有管线汇总</SelectItem>
                  {Object.entries(pipelineGroups).map(([name, items]) => (
                    <React.Fragment key={name}>
                      <Separator className="my-1" />
                      <div className="px-2 py-1.5 text-sm font-semibold text-muted-foreground">
                        {name}
                      </div>
                      <SelectItem
                        value={`pipeline:${name}`}
                        className="pl-4 font-medium"
                      >
                        {name} (汇总)
                      </SelectItem>
                      {items.map((p: any) => (
                        <SelectItem
                          key={p.originalIndex}
                          value={p.originalIndex.toString()}
                          className="pl-8"
                        >
                          └ {p.indication_name}
                        </SelectItem>
                      ))}
                    </React.Fragment>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <TabsContent value="cashflow" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>年度现金流预测</CardTitle>
                <CardDescription>
                  {selectedPipelineIndex === "all"
                    ? "所有管线的合并现金流"
                    : "选定管线的现金流预测"}
                </CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={displayCashFlows}
                    margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="year" />
                    <YAxis
                      yAxisId="left"
                      orientation="left"
                      tickFormatter={(val) => formatAxisMillions(Number(val))}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tickFormatter={(val) => formatAxisMillions(Number(val))}
                    />
                    <Tooltip
                      formatter={(value: number) => formatMillions(value)}
                      labelFormatter={(label) => `年份: ${label}`}
                    />
                    <Legend />
                    <Bar
                      yAxisId="left"
                      dataKey="revenue"
                      name="收入 (Revenue)"
                      fill="#4ade80"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="cost"
                      name="成本 (Cost)"
                      fill="#f87171"
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="net_cash_flow"
                      name="净现金流"
                      stroke="#3b82f6"
                      strokeWidth={2}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cumulative" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>累积折现现金流</CardTitle>
                <CardDescription>随时间推移的累积价值创造</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={displayCashFlows}
                    margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                  >
                    <defs>
                      <linearGradient id="colorDcf" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor="#8884d8"
                          stopOpacity={0.8}
                        />
                        <stop
                          offset="95%"
                          stopColor="#8884d8"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="year" />
                    <YAxis
                      tickFormatter={(val) => formatAxisMillions(Number(val))}
                    />
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <Tooltip
                      formatter={(value: number) => formatMillions(value)}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="cumulative_dcf"
                      name="累积折现现金流 (Cumulative DCF)"
                      stroke="#8884d8"
                      fillOpacity={1}
                      fill="url(#colorDcf)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="scenarios" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>多情景分析 (Scenario Analysis)</CardTitle>
                <CardDescription>
                  自定义悲观与乐观情景的参数假设，并对比其对估值的影响
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Scenario Configuration Panel */}
                <div className="mb-8 p-4 border rounded-lg bg-muted/30">
                  <h3 className="text-sm font-medium mb-4 flex items-center">
                    <Settings2 className="w-4 h-4 mr-2" />
                    情景参数配置 (相对于基准值的乘数)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Pessimistic Config */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-red-500">
                          悲观情景 (Pessimistic)
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs">成功率 (PoS)</Label>
                          <Input
                            type="number"
                            step="0.05"
                            value={scenarioConfig.pessimistic.pos_multiplier}
                            onChange={(
                              e: React.ChangeEvent<HTMLInputElement>,
                            ) =>
                              setScenarioConfig((prev) => ({
                                ...prev,
                                pessimistic: {
                                  ...prev.pessimistic,
                                  pos_multiplier: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">药品定价</Label>
                          <Input
                            type="number"
                            step="0.05"
                            value={scenarioConfig.pessimistic.price_multiplier}
                            onChange={(
                              e: React.ChangeEvent<HTMLInputElement>,
                            ) =>
                              setScenarioConfig((prev) => ({
                                ...prev,
                                pessimistic: {
                                  ...prev.pessimistic,
                                  price_multiplier: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">市场份额</Label>
                          <Input
                            type="number"
                            step="0.05"
                            value={scenarioConfig.pessimistic.share_multiplier}
                            onChange={(
                              e: React.ChangeEvent<HTMLInputElement>,
                            ) =>
                              setScenarioConfig((prev) => ({
                                ...prev,
                                pessimistic: {
                                  ...prev.pessimistic,
                                  share_multiplier: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">研发成本</Label>
                          <Input
                            type="number"
                            step="0.05"
                            value={scenarioConfig.pessimistic.cost_multiplier}
                            onChange={(
                              e: React.ChangeEvent<HTMLInputElement>,
                            ) =>
                              setScenarioConfig((prev) => ({
                                ...prev,
                                pessimistic: {
                                  ...prev.pessimistic,
                                  cost_multiplier: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Optimistic Config */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-green-500">
                          乐观情景 (Optimistic)
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs">成功率 (PoS)</Label>
                          <Input
                            type="number"
                            step="0.05"
                            value={scenarioConfig.optimistic.pos_multiplier}
                            onChange={(
                              e: React.ChangeEvent<HTMLInputElement>,
                            ) =>
                              setScenarioConfig((prev) => ({
                                ...prev,
                                optimistic: {
                                  ...prev.optimistic,
                                  pos_multiplier: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">药品定价</Label>
                          <Input
                            type="number"
                            step="0.05"
                            value={scenarioConfig.optimistic.price_multiplier}
                            onChange={(
                              e: React.ChangeEvent<HTMLInputElement>,
                            ) =>
                              setScenarioConfig((prev) => ({
                                ...prev,
                                optimistic: {
                                  ...prev.optimistic,
                                  price_multiplier: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">市场份额</Label>
                          <Input
                            type="number"
                            step="0.05"
                            value={scenarioConfig.optimistic.share_multiplier}
                            onChange={(
                              e: React.ChangeEvent<HTMLInputElement>,
                            ) =>
                              setScenarioConfig((prev) => ({
                                ...prev,
                                optimistic: {
                                  ...prev.optimistic,
                                  share_multiplier: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">研发成本</Label>
                          <Input
                            type="number"
                            step="0.05"
                            value={scenarioConfig.optimistic.cost_multiplier}
                            onChange={(
                              e: React.ChangeEvent<HTMLInputElement>,
                            ) =>
                              setScenarioConfig((prev) => ({
                                ...prev,
                                optimistic: {
                                  ...prev.optimistic,
                                  cost_multiplier: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Button
                      size="sm"
                      onClick={handleRecalculateScenarios}
                      disabled={isRecalculating}
                    >
                      {isRecalculating ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          正在重新计算...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="mr-2 h-4 w-4" />
                          更新情景分析
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {selectedPipelineIndex === "all" ? (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground border rounded-lg bg-muted/10">
                    请从右上角下拉菜单中选择一个具体管线以查看详细对比图表
                  </div>
                ) : (
                  <div className="space-y-8">
                    {/* rNPV Comparison */}
                    <div className="h-[300px]">
                      <h3 className="text-sm font-medium mb-4">
                        rNPV 估值对比
                      </h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={(() => {
                            if (selectedPipelineIndex.startsWith("pipeline:")) {
                              // Aggregate scenarios for pipeline
                              const pipelineName =
                                selectedPipelineIndex.split(":")[1];
                              const pipelines =
                                pipelineGroups[pipelineName] || [];

                              let pessimistic = 0;
                              let base = 0;
                              let optimistic = 0;

                              pipelines.forEach((p) => {
                                pessimistic +=
                                  p.scenarios?.pessimistic?.rnpv || 0;
                                base += p.rnpv || 0;
                                optimistic +=
                                  p.scenarios?.optimistic?.rnpv || 0;
                              });

                              return [
                                {
                                  name: "悲观情景",
                                  value: pessimistic,
                                  fill: "#f87171",
                                },
                                {
                                  name: "基准情景",
                                  value: base,
                                  fill: "#60a5fa",
                                },
                                {
                                  name: "乐观情景",
                                  value: optimistic,
                                  fill: "#4ade80",
                                },
                              ];
                            } else {
                              // Single indication
                              const index = parseInt(selectedPipelineIndex);
                              const p = flattenedIndications?.[index];
                              return [
                                {
                                  name: "悲观情景",
                                  value: p?.scenarios?.pessimistic?.rnpv || 0,
                                  fill: "#f87171",
                                },
                                {
                                  name: "基准情景",
                                  value: p?.rnpv || 0,
                                  fill: "#60a5fa",
                                },
                                {
                                  name: "乐观情景",
                                  value: p?.scenarios?.optimistic?.rnpv || 0,
                                  fill: "#4ade80",
                                },
                              ];
                            }
                          })()}
                          margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis dataKey="name" />
                          <YAxis
                            tickFormatter={(val) =>
                              formatAxisMillions(Number(val))
                            }
                          />
                          <Tooltip
                            formatter={(value: number) => formatMillions(value)}
                          />
                          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                            {/* Individual bar colors are handled by data fill property */}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <Separator />

                    {/* Cash Flow Comparison */}
                    <div className="h-[400px]">
                      <h3 className="text-sm font-medium mb-4">
                        现金流曲线对比
                      </h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={displayCashFlows}
                          margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis dataKey="year" />
                          <YAxis
                            tickFormatter={(val) =>
                              formatAxisMillions(Number(val))
                            }
                          />
                          <Tooltip
                            formatter={(value: number) => formatMillions(value)}
                          />
                          <Legend />

                          {/* Base Case */}
                          <Line
                            type="monotone"
                            dataKey="risk_adj_fcf"
                            name="基准情景"
                            stroke="#60a5fa"
                            strokeWidth={3}
                            dot={false}
                          />

                          {/* Pessimistic Case - Need to map data manually or preprocess */}
                          {/* Since Recharts expects a single data array with all keys, we need to merge data */}
                          {/* For simplicity, we'll just show rNPV comparison for now, or implement data merging logic */}
                        </LineChart>
                      </ResponsiveContainer>
                      <p className="text-xs text-muted-foreground mt-2 text-center">
                        *
                        注：当前仅展示基准情景现金流。完整的多情景现金流对比将在下一版本中支持。
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sensitivity" className="space-y-4">
            <div className="flex flex-col xl:flex-row gap-6">
              {/* Left: Tornado Chart */}
              <Card className="flex-1">
                <CardHeader>
                  <CardTitle>单因素敏感性分析 (龙卷风图)</CardTitle>
                  <CardDescription>
                    {selectedPipelineIndex === "all" ||
                    selectedPipelineIndex.startsWith("pipeline:")
                      ? "基于同步扰动假设的管线级敏感性分析"
                      : "关键参数变化 +/- 10% 对 rNPV 的影响"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-[500px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={aggregatedSensitivity}
                      margin={{ top: 20, right: 30, left: 100, bottom: 5 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={true}
                        vertical={true}
                      />
                      <XAxis
                        type="number"
                        tickFormatter={(val) => formatAxisMillions(Number(val))}
                      />
                      <YAxis dataKey="label" type="category" width={120} />
                      <Tooltip
                        formatter={(value: number) => formatMillions(value)}
                        labelFormatter={(label) => `参数: ${label}`}
                        content={({ active, payload, label }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            return (
                              <div className="bg-background border rounded-lg p-3 shadow-lg text-sm">
                                <p className="font-bold mb-2">{label}</p>
                                <div className="space-y-1">
                                  {data.base_value !== "N/A" && (
                                    <p className="text-muted-foreground">
                                      基准值: {data.base_value}
                                    </p>
                                  )}
                                  <p className="text-red-500">
                                    -10% 变化:{" "}
                                    {formatMillions(data.low_case_change)}
                                    (rNPV: {formatMillions(data.low_case_rnpv)})
                                  </p>
                                  <p className="text-green-500">
                                    +10% 变化:{" "}
                                    {formatMillions(data.high_case_change)}
                                    (rNPV: {formatMillions(data.high_case_rnpv)}
                                    )
                                  </p>
                                  <p className="font-medium mt-2 border-t pt-1">
                                    影响范围: {formatMillions(data.range)}
                                  </p>
                                </div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Legend />
                      <ReferenceLine x={0} stroke="#000" />
                      <Bar
                        dataKey="low_case_change"
                        name="-10% 变化影响"
                        fill="#f87171"
                        radius={[4, 0, 0, 4]}
                        barSize={20}
                      />
                      <Bar
                        dataKey="high_case_change"
                        name="+10% 变化影响"
                        fill="#4ade80"
                        radius={[0, 4, 4, 0]}
                        barSize={20}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Right: Heatmap */}
              <Card className="flex-1">
                <CardHeader>
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <CardTitle>双因素敏感性分析 (热力图)</CardTitle>
                      <CardDescription>
                        药品定价 vs 成功率 (PoS)
                      </CardDescription>
                    </div>
                    {(selectedPipelineIndex === "all" ||
                      selectedPipelineIndex.startsWith("pipeline:")) && (
                      <div className="flex items-center space-x-2 bg-muted/50 p-2 rounded-lg">
                        <Label
                          htmlFor="correlation-mode"
                          className={`text-xs cursor-pointer ${correlationMode === "independent" ? "font-bold text-foreground" : "text-muted-foreground"}`}
                        >
                          独立变化
                        </Label>
                        <Switch
                          id="correlation-mode"
                          checked={correlationMode === "perfect"}
                          onCheckedChange={(c) => {
                            setCorrelationMode(c ? "perfect" : "independent");
                            if (!c) {
                              toast({
                                title: "功能预告",
                                description:
                                  "独立变化模式将在未来版本支持蒙特卡洛模拟时启用，当前仍显示同步扰动结果。",
                              });
                            }
                          }}
                        />
                        <Label
                          htmlFor="correlation-mode"
                          className={`text-xs cursor-pointer ${correlationMode === "perfect" ? "font-bold text-foreground" : "text-muted-foreground"}`}
                        >
                          同步扰动
                        </Label>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {aggregatedSensitivity2D ? (
                    (() => {
                      // Calculate min/max for color scale
                      let minRnpv = Infinity;
                      let maxRnpv = -Infinity;
                      aggregatedSensitivity2D.matrix.forEach((row: any[]) => {
                        row.forEach((cell: any) => {
                          if (cell.rnpv < minRnpv) minRnpv = cell.rnpv;
                          if (cell.rnpv > maxRnpv) maxRnpv = cell.rnpv;
                        });
                      });

                      return (
                        <div className="flex flex-col items-center justify-center h-full py-4">
                          <div className="grid grid-cols-6 gap-1 w-full max-w-md">
                            {/* Header Row (X Axis) */}
                            <div className="col-span-1"></div>
                            {aggregatedSensitivity2D.x_axis.steps.map(
                              (step: number, i: number) => (
                                <div
                                  key={i}
                                  className="text-xs text-center font-medium text-muted-foreground"
                                >
                                  {Math.round((step - 1) * 100) > 0
                                    ? `+${Math.round((step - 1) * 100)}`
                                    : Math.round((step - 1) * 100)}
                                  %
                                </div>
                              ),
                            )}

                            {/* Data Rows */}
                            {aggregatedSensitivity2D.matrix.map(
                              (row: any[], i: number) => (
                                <React.Fragment key={i}>
                                  {/* Y Axis Label */}
                                  <div className="text-xs text-right font-medium text-muted-foreground pr-2 flex items-center justify-end">
                                    {Math.round(
                                      (aggregatedSensitivity2D.y_axis.steps[i] -
                                        1) *
                                        100,
                                    ) > 0
                                      ? `+${Math.round((aggregatedSensitivity2D.y_axis.steps[i] - 1) * 100)}`
                                      : Math.round(
                                          (aggregatedSensitivity2D.y_axis.steps[
                                            i
                                          ] -
                                            1) *
                                            100,
                                        )}
                                    %
                                  </div>
                                  {/* Cells */}
                                  {row.map((cell: any, j: number) => (
                                    <div
                                      key={j}
                                      className="aspect-square flex items-center justify-center text-[10px] sm:text-xs border rounded cursor-help transition-all hover:scale-105 hover:z-10 hover:shadow-md"
                                      style={{
                                        backgroundColor: getHeatmapColor(
                                          cell.rnpv,
                                          minRnpv,
                                          maxRnpv,
                                        ),
                                        color:
                                          cell.rnpv > (minRnpv + maxRnpv) / 2
                                            ? "#000"
                                            : "#000",
                                      }}
                                      title={`定价: ${formatCurrency(cell.x_value)}\n成功率: ${(cell.y_value * 100).toFixed(1)}%\nrNPV: ${formatMillions(cell.rnpv)}`}
                                    >
                                      {formatHeatmapCellValue(cell.rnpv)}
                                    </div>
                                  ))}
                                </React.Fragment>
                              ),
                            )}
                          </div>
                          <div className="mt-6 flex items-center justify-between w-full max-w-md text-xs text-muted-foreground">
                            <span>
                              Y轴: {aggregatedSensitivity2D.y_axis.label}
                            </span>
                            <span>
                              X轴: {aggregatedSensitivity2D.x_axis.label}
                            </span>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                      <div className="text-center">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
                        <p>正在计算双因素敏感性...</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* Detailed Data Table */}
        <Card>
          <CardHeader>
            <CardTitle>详细数据表</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>年份</TableHead>
                    <TableHead className="text-right">收入 (Revenue)</TableHead>
                    <TableHead className="text-right">成本 (Cost)</TableHead>
                    <TableHead className="text-right">净现金流</TableHead>
                    <TableHead className="text-right">
                      折现现金流 (DCF)
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayCashFlows.map((row: any) => (
                    <TableRow key={row.year}>
                      <TableCell>{row.year}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(row.revenue)}
                      </TableCell>
                      <TableCell className="text-right text-red-500">
                        {formatCurrency(row.cost)}
                      </TableCell>
                      <TableCell
                        className={`text-right ${row.net_cash_flow >= 0 ? "text-green-600" : "text-red-600"}`}
                      >
                        {formatCurrency(row.net_cash_flow)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatCurrency(row.discounted_cash_flow)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
