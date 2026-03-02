import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  Calculator,
  Info,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  TrendingUp,
  Building2,
  FlaskConical,
  DollarSign,
  BrainCircuit,
  FileText,
  ChevronRight,
  Lightbulb,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  api,
  EnterpriseSchema,
  PipelineSchema,
  IndicationSchema,
  IndicationParamsSchema,
  AIAnalysisDetail,
  FinancialsSchema,
  PlatformSchema,
  AnalysisMaterialDocument,
} from "@/lib/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { AnalysisProgress } from "@/components/valuation/AnalysisProgress";
import { NumberInput } from "@/components/ui/NumberInput";
import { SourceCitation } from "@/components/common/SourceCitation";
import ModelInputPreviewPanel from "@/components/analysis/ModelInputPreviewPanel";
import DataLineagePanel from "@/components/analysis/DataLineagePanel";
import {
  DEFAULT_INDICATION_OPTIONS,
  type IndicationOption,
  buildNewIndication,
  findIndicationOptionById,
  findIndicationOptionByName,
  hydrateIndicationParams,
  hydratePipelinesWithPresets,
  inferAreaLabel,
} from "@/lib/pipelinePresets";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

// --- Types ---

type Step = "input" | "financials" | "pipelines" | "result";

// --- Components ---

const StepIndicator = ({ currentStep }: { currentStep: Step }) => {
  const steps: { id: Step; label: string; icon: React.ReactNode }[] = [
    { id: "input", label: "启动", icon: <Search className="w-4 h-4" /> },
    {
      id: "financials",
      label: "企业概况",
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      id: "pipelines",
      label: "管线评估",
      icon: <FlaskConical className="w-4 h-4" />,
    },
    {
      id: "result",
      label: "估值结果",
      icon: <Calculator className="w-4 h-4" />,
    },
  ];

  const getStepIndex = (step: Step) => steps.findIndex((s) => s.id === step);
  const currentIndex = getStepIndex(currentStep);

  return (
    <div className="w-full py-4 mb-8">
      <div className="flex items-center justify-between relative">
        <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-full h-1 bg-secondary -z-10" />
        <div
          className="absolute left-0 top-1/2 transform -translate-y-1/2 h-1 bg-primary transition-all duration-500 -z-10"
          style={{ width: `${(currentIndex / (steps.length - 1)) * 100}%` }}
        />

        {steps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;

          return (
            <div
              key={step.id}
              className="flex flex-col items-center bg-background px-2"
            >
              <div
                className={`
                  w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300
                  ${isCompleted || isCurrent ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground bg-background text-muted-foreground"}
                `}
              >
                {isCompleted ? <CheckCircle2 className="w-6 h-6" /> : step.icon}
              </div>
              <span
                className={`mt-2 text-xs font-medium ${isCurrent ? "text-primary" : "text-muted-foreground"}`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const SOTPEducationCard = () => (
  <Card className="bg-blue-50/50 border-blue-100 dark:bg-blue-950/20 dark:border-blue-900 mb-6">
    <CardContent className="pt-6">
      <div className="flex items-start gap-4">
        <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
          <BrainCircuit className="w-6 h-6 text-blue-600 dark:text-blue-400" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-2">
            SOTP (Sum of the Parts) 分部估值模型
          </h3>
          <p className="text-sm text-blue-700 dark:text-blue-300 mb-4 leading-relaxed">
            本平台采用业界标准的 SOTP
            模型对生物医药企业进行整体估值。我们将企业价值拆解为三个核心部分分别计算，最后进行加总。
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-lg border border-blue-100 dark:border-blue-900 shadow-sm">
              <div className="flex items-center gap-2 mb-2 text-blue-600 dark:text-blue-400 font-medium">
                <FlaskConical className="w-4 h-4" />
                <span>管线价值 (rNPV)</span>
              </div>
              <p className="text-xs text-muted-foreground">
                对每个在研药物（Asset）的每个适应症进行风险调整净现值计算，汇总得到管线总价值。
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-lg border border-blue-100 dark:border-blue-900 shadow-sm">
              <div className="flex items-center gap-2 mb-2 text-purple-600 dark:text-purple-400 font-medium">
                <Building2 className="w-4 h-4" />
                <span>技术平台价值</span>
              </div>
              <p className="text-xs text-muted-foreground">
                评估企业底层技术平台（如 mRNA、ADC
                平台）的潜在授权价值或重置成本。
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-lg border border-blue-100 dark:border-blue-900 shadow-sm">
              <div className="flex items-center gap-2 mb-2 text-green-600 dark:text-green-400 font-medium">
                <DollarSign className="w-4 h-4" />
                <span>净现金 (Net Cash)</span>
              </div>
              <p className="text-xs text-muted-foreground">
                企业当前的现金等价物减去总债务。反映企业的资金安全垫。
              </p>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-blue-200 dark:border-blue-800 flex items-center justify-center">
            <code className="bg-blue-100 dark:bg-blue-900 px-3 py-1 rounded text-blue-800 dark:text-blue-200 font-mono text-sm">
              企业估值 = ∑(管线rNPV) + 技术平台价值 + (现金 - 债务)
            </code>
          </div>
        </div>
      </div>
    </CardContent>
  </Card>
);

const AIAnalysisDialog = ({
  detail,
  isOpen,
  onClose,
}: {
  detail: AIAnalysisDetail | undefined;
  isOpen: boolean;
  onClose: () => void;
}) => {
  if (!detail) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-primary" />
            AI 参数分析详情
          </DialogTitle>
          <DialogDescription>
            基于行业大数据与企业特性的智能推导
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="flex items-center justify-between bg-muted/50 p-4 rounded-lg">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                置信度评分
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-2xl font-bold text-primary">
                  {(detail.confidence * 100).toFixed(0)}%
                </span>
                <Progress
                  value={detail.confidence * 100}
                  className="w-24 h-2"
                />
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-muted-foreground">
                数据来源
              </p>
              <div className="mt-1">
                <SourceCitation
                  source={detail.source}
                  title={detail.source_title}
                  year={detail.source_year}
                  url={detail.source_url}
                  confidence={detail.confidence}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-500" />
              分析摘要
            </h4>
            <p className="text-sm text-muted-foreground leading-relaxed bg-blue-50 dark:bg-blue-950/30 p-3 rounded-md border border-blue-100 dark:border-blue-900">
              {detail.summary}
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              推导逻辑
            </h4>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {detail.reasoning}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// --- Main Page Component ---

export default function NewValuation() {
  const [location, setLocation] = useLocation();
  const { t, millionUnit, millionSharesUnit } = useLanguage();
  const [currentStep, setCurrentStep] = useState<Step>("input");

  // State
  const [companyName, setCompanyName] = useState("");
  const [financials, setFinancials] = useState<FinancialsSchema>({
    cash_equivalents: 0,
    total_debt: 0,
    shares_outstanding: 0,
  });
  const [platform, setPlatform] = useState<PlatformSchema>({
    value: 0,
    description: "",
    valuation_method: "",
    reference_range: "",
  });
  const [pipelines, setPipelines] = useState<PipelineSchema[]>([]);
  const [indicationOptions, setIndicationOptions] = useState(
    DEFAULT_INDICATION_OPTIONS,
  );

  // Analysis State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState<{
    status:
      | "idle"
      | "awaiting_confirmation"
      | "queued"
      | "pending"
      | "processing"
      | "completed"
      | "failed";
    progress: number;
    currentStep: string;
  }>({ status: "idle", progress: 0, currentStep: "" });
  const [analysisTaskId, setAnalysisTaskId] = useState<string | null>(null);
  const [analysisPlan, setAnalysisPlan] = useState<any | null>(null);
  const [showAnalysisConfirm, setShowAnalysisConfirm] = useState(false);
  const [analysisEvidenceDocs, setAnalysisEvidenceDocs] = useState<
    AnalysisMaterialDocument[]
  >([]);
  const [analysisGapPlan, setAnalysisGapPlan] = useState<any | null>(null);
  const [analysisReport, setAnalysisReport] = useState<any | null>(null);
  const [showEvidenceDialog, setShowEvidenceDialog] = useState(false);
  const [snippetsByDocId, setSnippetsByDocId] = useState<Record<string, any[]>>(
    {},
  );
  const [activeDocId, setActiveDocId] = useState<string | null>(null);

  const [selectedGapKeys, setSelectedGapKeys] = useState<
    Record<string, boolean>
  >({});
  const [gapFillTaskId, setGapFillTaskId] = useState<string | null>(null);
  const [gapFillPlan, setGapFillPlan] = useState<any | null>(null);
  const [showGapFillConfirm, setShowGapFillConfirm] = useState(false);
  const [isGapFilling, setIsGapFilling] = useState(false);
  const [gapFillStatus, setGapFillStatus] = useState<{
    status: string;
    progress: number;
    currentStep: string;
  }>({
    status: "idle",
    progress: 0,
    currentStep: "",
  });

  // UI State
  const [selectedPipelineIndex, setSelectedPipelineIndex] = useState<number>(0);
  const [selectedIndicationIndex, setSelectedIndicationIndex] =
    useState<number>(0);
  const [showAIDetail, setShowAIDetail] = useState(false);
  const [currentAIDetail, setCurrentAIDetail] = useState<
    AIAnalysisDetail | undefined
  >(undefined);

  useEffect(() => {
    let cancelled = false;
    const loadIndications = async () => {
      try {
        const items = await api.getIndications();
        if (cancelled || !Array.isArray(items) || items.length === 0) return;
        setIndicationOptions((prev) => {
          const merged = new Map<string, IndicationOption>();
          for (const option of prev) merged.set(option.id, option);
          for (const item of items) {
            merged.set(item.id, {
              id: item.id,
              name: item.name,
              area:
                findIndicationOptionByName(prev, item.name)?.area ?? "other",
            });
          }
          return Array.from(merged.values());
        });
      } catch (error) {
        console.error("Failed to load indications:", error);
      }
    };
    void loadIndications();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load data for edit mode
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "edit") {
      const savedData = localStorage.getItem("edit_valuation_data");
      if (savedData) {
        try {
          const data = JSON.parse(savedData);
          setCompanyName(data.company_name || "");
          if (data.financials) setFinancials(data.financials);
          if (data.platform) setPlatform(data.platform);
          if (data.pipelines)
            setPipelines(hydratePipelinesWithPresets(data.pipelines));

          // Jump to pipelines step as it's the most likely place for edits
          setCurrentStep("pipelines");
          toast.success("已加载上次填写的参数");
        } catch (e) {
          console.error("Failed to parse saved valuation data", e);
          toast.error("加载数据失败");
        }
      }
    }
  }, [location]);

  // Polling Logic
  const pollAnalysisStatus = async (taskId: string) => {
    const interval = setInterval(async () => {
      try {
        const status = await api.getAnalysisStatus(taskId);
        setAnalysisStatus({
          status: status.status,
          progress: status.progress,
          currentStep: status.current_step,
        });

        if (status.status === "completed" && status.result) {
          clearInterval(interval);
          const meta = (status.result as any)?.metadata;
          try {
            const materials = await api.getAnalysisMaterials(taskId);
            setAnalysisEvidenceDocs(materials.documents || []);
            // Prime snippet cache to avoid extra calls for most items.
            const seeded: Record<string, any[]> = {};
            for (const doc of materials.documents || []) {
              if (Array.isArray((doc as any).snippets))
                seeded[String(doc.id)] = (doc as any).snippets;
            }
            setSnippetsByDocId((prev) => ({ ...seeded, ...prev }));
            if (!activeDocId && materials.documents?.[0]?.id) {
              setActiveDocId(String(materials.documents[0].id));
            }
          } catch (error) {
            console.error("Failed to fetch analysis materials:", error);
          }
          setAnalysisGapPlan(meta?.gap_plan ?? null);
          setAnalysisReport(meta?.analysis_report ?? null);
          // Apply results
          if (status.result.financials) setFinancials(status.result.financials);
          if (status.result.platform) setPlatform(status.result.platform);
          setPipelines(
            hydratePipelinesWithPresets(status.result.pipelines || []),
          );

          setIsAnalyzing(false);
          setCurrentStep("financials"); // Move to next step
        } else if (status.status === "failed") {
          clearInterval(interval);
          setIsAnalyzing(false);
          alert(`分析失败: ${status.error}`);
        }
      } catch (error) {
        console.error("Polling error:", error);
        // Don't clear interval on transient network errors, only on fatal ones if needed
      }
    }, 1000);
  };

  const handleAnalyzeCompany = async () => {
    if (!companyName.trim()) {
      alert("请输入企业名称");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisStatus({
      status: "pending",
      progress: 0,
      currentStep: "启动分析引擎...",
    });

    try {
      const response = await api.analyzeCompany(companyName);
      setAnalysisTaskId(response.task_id);

      if (response.status === "awaiting_confirmation" && response.plan) {
        setAnalysisPlan(response.plan);
        setShowAnalysisConfirm(true);
        setIsAnalyzing(false);
        setAnalysisStatus({
          status: "awaiting_confirmation",
          progress: 0,
          currentStep: "Waiting for confirmation",
        });
        return;
      }

      pollAnalysisStatus(response.task_id);
    } catch (error) {
      console.error("Failed to start analysis:", error);
      setIsAnalyzing(false);
      alert("启动分析失败，请重试");
    }
  };

  const handleConfirmAnalysis = async () => {
    if (!analysisTaskId) return;
    setShowAnalysisConfirm(false);
    setAnalysisPlan(null);

    setIsAnalyzing(true);
    setAnalysisStatus({
      status: "processing",
      progress: 0,
      currentStep: "Confirmed. Running...",
    });

    try {
      await api.confirmAnalysis(analysisTaskId);
      pollAnalysisStatus(analysisTaskId);
    } catch (error) {
      console.error("Failed to confirm analysis:", error);
      setIsAnalyzing(false);
      alert("Failed to confirm analysis. Please retry.");
    }
  };

  const handleCancelAnalysis = () => {
    setShowAnalysisConfirm(false);
    setAnalysisPlan(null);
    setAnalysisTaskId(null);
    setIsAnalyzing(false);
    setAnalysisStatus({ status: "idle", progress: 0, currentStep: "" });
  };

  const gapKey = (g: any) =>
    `${g.paramKey}|${g.scopeLevel}|${g.indicationKey ?? ""}`;

  const handlePrepareGapFill = async () => {
    if (!analysisTaskId) return;
    const gaps = Array.isArray((analysisGapPlan as any)?.gaps)
      ? ((analysisGapPlan as any).gaps as any[])
      : [];
    const selected = gaps
      .filter((g) => selectedGapKeys[gapKey(g)])
      .map((g) => ({
        paramKey: g.paramKey,
        scopeLevel: g.scopeLevel,
        indicationKey: g.indicationKey,
      }));

    if (selected.length === 0) {
      toast.error("Please select gaps to fill.");
      return;
    }

    try {
      const resp = await api.createGapFillTask({
        analysis_task_id: analysisTaskId,
        selected,
      });
      setGapFillTaskId(resp.task_id);
      setGapFillPlan(resp.plan ?? null);
      setShowGapFillConfirm(true);
    } catch (error) {
      console.error("Failed to prepare gap fill:", error);
      toast.error("Failed to prepare gap fill.");
    }
  };

  const pollGapFillStatus = async (taskId: string) => {
    const interval = setInterval(async () => {
      try {
        const status = await api.getGapFillStatus(taskId);
        setGapFillStatus({
          status: status.status,
          progress: status.progress,
          currentStep: status.current_step,
        });

        if (status.status === "completed") {
          clearInterval(interval);
          setIsGapFilling(false);
          setShowGapFillConfirm(false);

          try {
            const materials = await api.getGapFillMaterials(taskId);
            const merged = [
              ...analysisEvidenceDocs,
              ...(materials.documents || []),
            ];
            const seen = new Set<string>();
            setAnalysisEvidenceDocs(
              merged.filter((d) => {
                const id = String((d as any).id);
                if (seen.has(id)) return false;
                seen.add(id);
                return true;
              }),
            );
            const seeded: Record<string, any[]> = {};
            for (const doc of materials.documents || []) {
              if (Array.isArray((doc as any).snippets))
                seeded[String(doc.id)] = (doc as any).snippets;
            }
            setSnippetsByDocId((prev) => ({ ...seeded, ...prev }));
          } catch (error) {
            console.error("Failed to fetch gap fill materials:", error);
          }

          const createdCount = (status.result as any)?.created_count ?? 0;
          toast.success(
            `Gap fill completed. Pending params: ${createdCount ?? 0}`,
          );
        } else if (status.status === "failed") {
          clearInterval(interval);
          setIsGapFilling(false);
          toast.error(`Gap fill failed: ${status.error || "unknown"}`);
        }
      } catch (error) {
        console.error("Gap fill polling error:", error);
      }
    }, 1000);
  };

  const handleConfirmGapFill = async () => {
    if (!gapFillTaskId) return;
    setIsGapFilling(true);
    setGapFillStatus({
      status: "processing",
      progress: 0,
      currentStep: "Starting gap fill...",
    });
    try {
      await api.confirmGapFillTask(gapFillTaskId);
      pollGapFillStatus(gapFillTaskId);
    } catch (error) {
      console.error("Failed to confirm gap fill:", error);
      setIsGapFilling(false);
      toast.error("Failed to start gap fill.");
    }
  };

  const handleCancelGapFill = () => {
    setShowGapFillConfirm(false);
    setGapFillPlan(null);
    setGapFillTaskId(null);
    setIsGapFilling(false);
    setGapFillStatus({ status: "idle", progress: 0, currentStep: "" });
  };

  const loadSnippets = async (docId: string) => {
    setActiveDocId(docId);
    if (snippetsByDocId[docId]) return;
    try {
      const snippets = await api.listDocumentSnippets(docId);
      setSnippetsByDocId((prev) => ({ ...prev, [docId]: snippets }));
    } catch (error) {
      console.error("Failed to load snippets:", error);
    }
  };

  const handlePipelineAdd = () => {
    setPipelines([
      ...pipelines,
      {
        name: `New Pipeline ${pipelines.length + 1}`,
        indications: [],
      },
    ]);
    setSelectedPipelineIndex(pipelines.length);
    setSelectedIndicationIndex(0);
  };

  const handleIndicationAdd = (pipelineIndex: number) => {
    const newPipelines = [...pipelines];
    const defaultName = indicationOptions[0]?.name ?? "NSCLC";
    newPipelines[pipelineIndex].indications.push(
      buildNewIndication(defaultName, "Phase 2"),
    );
    setPipelines(newPipelines);
    setSelectedIndicationIndex(
      newPipelines[pipelineIndex].indications.length - 1,
    );
  };

  const handleParamChange = (
    pipelineIndex: number,
    indicationIndex: number,
    field: keyof IndicationParamsSchema,
    value: number,
  ) => {
    if (!Number.isFinite(value)) {
      toast.error("Invalid number");
      return;
    }
    if (field === "launch_year" || field === "peak_sales_year") {
      value = Math.round(value);
    }
    // Non-negative validation
    if (value < 0) {
      toast.error("数值不能为负数");
      return;
    }

    // Percentage validation (0-1 or 0-100)
    if (field.startsWith("pos_") || field === "peak_market_share") {
      // Assuming PoS is 0-1, Market Share is 0-100
      if (field.startsWith("pos_") && value > 1) {
        toast.error("成功率 (PoS) 必须在 0 到 1 之间");
        return;
      }
      if (field === "peak_market_share" && value > 100) {
        toast.error("市场份额不能超过 100%");
        return;
      }
    }

    const newPipelines = [...pipelines];
    const targetParams = newPipelines[pipelineIndex].indications[
      indicationIndex
    ].params as any;
    targetParams[field] = value;
    setPipelines(newPipelines);
  };

  const handleSubmit = async () => {
    if (!companyName.trim()) {
      toast.error("请先填写企业名称");
      return;
    }
    try {
      const enterpriseData: EnterpriseSchema = {
        company_name: companyName.trim(),
        financials,
        platform,
        pipelines,
      };

      const response = await api.submitValuation(enterpriseData);
      toast.success("估值计算完成");
      // Redirect to Project Monitor dashboard instead of standalone result page
      setLocation(`/app/new-valuation?project=${response.task_id}`);
    } catch (error) {
      console.error("Submission failed:", error);
      const anyErr = error as any;
      const apiMessage =
        anyErr?.response?.data?.error?.message ||
        anyErr?.message ||
        "提交失败，请重试";
      const issues = anyErr?.response?.data?.error?.details?.issues;
      const finalMessage =
        Array.isArray(issues) && issues.length > 0
          ? (() => {
              const first = issues[0];
              const hint = first?.path
                ? `${first.path}: ${first.message}`
                : String(first?.message ?? "");
              return hint ? `${apiMessage} (${hint})` : apiMessage;
            })()
          : apiMessage;
      toast.error("提交失败", { description: String(finalMessage) });
    }
  };

  // --- Render Steps ---

  const renderStepInput = () => (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="text-center space-y-4 mb-12">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          开启企业估值之旅
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          输入企业名称，AI 将自动检索财报、构建管线结构并匹配行业基准参数。
        </p>
      </div>

      <SOTPEducationCard />

      <Card className="border-2 border-primary/10 shadow-lg">
        <CardContent className="pt-8 pb-8 px-8">
          <div className="flex gap-4">
            <div className="flex-1">
              <Label
                htmlFor="company-name"
                className="text-base font-medium mb-2 block"
              >
                目标企业名称
              </Label>
              <Input
                id="company-name"
                placeholder="例如: Moderna, BioNTech, 或某未上市 Biotech 公司名"
                className="h-12 text-lg"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAnalyzeCompany()}
              />
            </div>
            <div className="flex items-end">
              <Button
                size="lg"
                className="h-12 px-8 text-base"
                onClick={handleAnalyzeCompany}
                disabled={isAnalyzing || showAnalysisConfirm}
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    分析中...
                  </>
                ) : (
                  <>
                    <BrainCircuit className="mr-2 h-5 w-5" />
                    智能分析 & 下一步
                  </>
                )}
              </Button>
            </div>
          </div>

          {isAnalyzing && (
            <div className="mt-8">
              <AnalysisProgress
                status={analysisStatus.status}
                progress={analysisStatus.progress}
                currentStep={analysisStatus.currentStep}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-center gap-3">
        <Button
          variant="outline"
          onClick={() => setShowEvidenceDialog(true)}
          disabled={analysisEvidenceDocs.length === 0}
        >
          <FileText className="mr-2 h-4 w-4" />
          Evidence ({analysisEvidenceDocs.length})
        </Button>
      </div>

      <Dialog
        open={showAnalysisConfirm}
        onOpenChange={(open) => {
          setShowAnalysisConfirm(open);
          if (!open) handleCancelAnalysis();
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {t("analysis.confirm.title", "Confirm External Queries")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "analysis.confirm.desc",
                "This will call external search endpoints and models. Proceed only if you accept cost and data access.",
              )}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[55vh] pr-4">
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="font-semibold">
                  {t("common.sources", "Sources")}
                </div>
                {(analysisPlan?.sources || []).map((s: any) => (
                  <div
                    key={s.provider}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-medium">{s.provider}</div>
                      <div className="text-xs text-muted-foreground break-words">
                        {s.request_preview}
                      </div>
                      {s.reason ? (
                        <div className="text-xs text-muted-foreground">
                          {s.reason}
                        </div>
                      ) : null}
                    </div>
                    <Badge variant={s.enabled ? "default" : "secondary"}>
                      {s.enabled
                        ? t("common.enabled", "enabled")
                        : t("common.disabled", "disabled")}
                    </Badge>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="font-semibold">
                  {t("common.models", "Models")}
                </div>
                {(analysisPlan?.models || []).map((m: any) => (
                  <div
                    key={m.provider}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-medium">{m.provider}</div>
                      <div className="text-xs text-muted-foreground break-words">
                        {m.model ? `model=${m.model}` : "model=default"}
                      </div>
                      {m.reason ? (
                        <div className="text-xs text-muted-foreground">
                          {m.reason}
                        </div>
                      ) : null}
                    </div>
                    <Badge variant={m.enabled ? "default" : "secondary"}>
                      {m.enabled
                        ? t("common.enabled", "enabled")
                        : t("common.disabled", "disabled")}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </ScrollArea>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={handleCancelAnalysis}>
              {t("common.cancel", "Cancel")}
            </Button>
            <Button onClick={handleConfirmAnalysis}>
              {t("common.confirm_run", "Confirm & Run")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showEvidenceDialog}
        onOpenChange={(open) => {
          setShowEvidenceDialog(open);
          if (!open) setActiveDocId(null);
        }}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Search Evidence</DialogTitle>
            <DialogDescription>
              Materials saved during analysis (per tenant). Click an item to
              view snippets.
            </DialogDescription>
          </DialogHeader>

          {analysisGapPlan ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Data Gaps</CardTitle>
                <CardDescription>
                  gap_count={(analysisGapPlan as any)?.gap_count ?? "n/a"}{" "}
                  region={(analysisGapPlan as any)?.region_assumed ?? "n/a"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {Array.isArray((analysisGapPlan as any)?.gaps) ? (
                  <div className="space-y-2">
                    {((analysisGapPlan as any).gaps as any[])
                      .slice(0, 20)
                      .map((g) => {
                        const key = gapKey(g);
                        const checked = Boolean(selectedGapKeys[key]);
                        return (
                          <label
                            key={`${g.paramKey}-${g.indicationKey ?? ""}`}
                            className="flex items-start gap-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedGapKeys((prev) => ({
                                  ...prev,
                                  [key]: e.target.checked,
                                }))
                              }
                            />
                            <span className="min-w-0">
                              <span className="font-medium">{g.paramKey}</span>
                              {g.indicationName ? (
                                <span className="text-muted-foreground">
                                  {" "}
                                  / {g.indicationName}
                                </span>
                              ) : null}
                              {Array.isArray(g.suggestedQueries) &&
                              g.suggestedQueries[0] ? (
                                <div className="text-muted-foreground truncate">
                                  {g.suggestedQueries[0]}
                                </div>
                              ) : null}
                            </span>
                          </label>
                        );
                      })}

                    <div className="flex items-center justify-between pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const gaps = (
                            (analysisGapPlan as any).gaps as any[]
                          ).slice(0, 20);
                          const all: Record<string, boolean> = {};
                          for (const g of gaps) all[gapKey(g)] = true;
                          setSelectedGapKeys(all);
                        }}
                      >
                        Select shown
                      </Button>
                      <Button
                        size="sm"
                        onClick={handlePrepareGapFill}
                        disabled={!analysisTaskId}
                      >
                        Prepare Gap Fill
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">
                    No gap plan found.
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {analysisReport ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Analysis Execution Report
                </CardTitle>
                <CardDescription>
                  sources/models execution status and parameter coverage
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold">Source Runs</div>
                  {(analysisReport?.source_runs || []).map((r: any) => (
                    <div
                      key={`src-${r.provider}`}
                      className="flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-medium">{r.provider}</div>
                        <div className="text-muted-foreground">
                          status={r.status} items={r.item_count ?? 0}
                        </div>
                        {r.error ? (
                          <div className="text-red-600 break-words">
                            {r.error}
                          </div>
                        ) : null}
                      </div>
                      <Badge
                        variant={
                          r.status === "success" ? "default" : "secondary"
                        }
                      >
                        {r.status}
                      </Badge>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <div className="font-semibold">Model Runs</div>
                  {(analysisReport?.model_runs || []).map((r: any) => (
                    <div
                      key={`mdl-${r.provider}`}
                      className="flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-medium">{r.provider}</div>
                        <div className="text-muted-foreground">
                          status={r.status}
                          {typeof r.confidence === "number"
                            ? ` confidence=${r.confidence.toFixed(2)}`
                            : ""}
                        </div>
                        {r.error ? (
                          <div className="text-red-600 break-words">
                            {r.error}
                          </div>
                        ) : null}
                      </div>
                      <Badge
                        variant={
                          r.status === "success" ? "default" : "secondary"
                        }
                      >
                        {r.status}
                      </Badge>
                    </div>
                  ))}
                </div>
                <ModelInputPreviewPanel report={analysisReport} />
                <DataLineagePanel report={analysisReport} />
                {analysisReport?.coverage ? (
                  <div className="rounded border p-2 bg-muted/30">
                    coverage: filled{" "}
                    {analysisReport.coverage.filled_param_slots}/
                    {analysisReport.coverage.total_param_slots}, missing{" "}
                    {analysisReport.coverage.missing_param_slots}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ScrollArea className="h-[55vh] pr-3">
              <div className="space-y-2">
                {analysisEvidenceDocs.map((doc: any) => (
                  <button
                    key={doc.id}
                    type="button"
                    className={`w-full text-left rounded-md border p-3 hover:bg-muted transition ${
                      activeDocId === doc.id ? "bg-muted" : ""
                    }`}
                    onClick={() => loadSnippets(String(doc.id))}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{doc.title}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {doc.sourceRef}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {doc.provider ? `provider=${doc.provider} ` : ""}
                          {doc.sourceType ? `type=${doc.sourceType}` : ""}
                        </div>
                      </div>
                      <a
                        className="text-xs underline"
                        href={api.documentDownloadUrl(String(doc.id))}
                        onClick={(e) => e.stopPropagation()}
                      >
                        download
                      </a>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>

            <ScrollArea className="h-[55vh] pr-3">
              <div className="space-y-3">
                {activeDocId && snippetsByDocId[activeDocId] ? (
                  (snippetsByDocId[activeDocId] || []).map((snip: any) => (
                    <Card key={snip.id}>
                      <CardContent className="pt-4">
                        <pre className="whitespace-pre-wrap text-xs leading-relaxed">
                          {snip.content}
                        </pre>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="text-sm text-muted-foreground">
                    {activeDocId
                      ? "Loading snippets..."
                      : "Select a document to view snippets."}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showGapFillConfirm}
        onOpenChange={(open) => {
          setShowGapFillConfirm(open);
          if (!open) handleCancelGapFill();
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Confirm Gap Fill</DialogTitle>
            <DialogDescription>
              This will run external queries and models to generate pending
              reference parameters for review.
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[55vh] pr-4">
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="font-semibold">Sources</div>
                {(gapFillPlan?.sources || []).map((s: any) => (
                  <div
                    key={s.provider}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-medium">{s.provider}</div>
                      <div className="text-xs text-muted-foreground break-words">
                        {s.request_preview}
                      </div>
                      {s.reason ? (
                        <div className="text-xs text-muted-foreground">
                          {s.reason}
                        </div>
                      ) : null}
                    </div>
                    <Badge variant={s.enabled ? "default" : "secondary"}>
                      {s.enabled ? "enabled" : "disabled"}
                    </Badge>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="font-semibold">Models</div>
                {(gapFillPlan?.models || []).map((m: any) => (
                  <div
                    key={m.provider}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-medium">{m.provider}</div>
                      <div className="text-xs text-muted-foreground break-words">
                        {m.model ? `model=${m.model}` : "model=default"}
                      </div>
                      {m.reason ? (
                        <div className="text-xs text-muted-foreground">
                          {m.reason}
                        </div>
                      ) : null}
                    </div>
                    <Badge variant={m.enabled ? "default" : "secondary"}>
                      {m.enabled ? "enabled" : "disabled"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </ScrollArea>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={handleCancelGapFill}>
              Cancel
            </Button>
            <Button onClick={handleConfirmGapFill}>Confirm & Run</Button>
          </div>
        </DialogContent>
      </Dialog>

      {isGapFilling && (
        <AnalysisProgress
          status={"processing" as any}
          progress={gapFillStatus.progress}
          currentStep={gapFillStatus.currentStep || "Gap filling..."}
        />
      )}
    </div>
  );

  const renderStepFinancials = () => (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">企业概况与平台价值</h2>
          <p className="text-muted-foreground">
            AI 已根据公开信息预填数据，请核对并补充。
          </p>
        </div>
        <Button variant="outline" onClick={() => setCurrentStep("pipelines")}>
          下一步：管线评估 <ArrowRight className="ml-2 w-4 h-4" />
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Financials */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-600" />
              财务状况 (Financials)
            </CardTitle>
            <CardDescription>
              用于计算净现金 (Net Cash) 及每股价值
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>{`现金及等价物 ($${millionUnit})`}</Label>
              <NumberInput
                value={financials.cash_equivalents}
                onChange={(v: number) =>
                  setFinancials({ ...financials, cash_equivalents: v })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>{`总债务 ($${millionUnit})`}</Label>
              <NumberInput
                value={financials.total_debt}
                onChange={(v: number) =>
                  setFinancials({ ...financials, total_debt: v })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>{`流通股数 (${millionSharesUnit})`}</Label>
              <NumberInput
                value={financials.shares_outstanding}
                onChange={(v: number) =>
                  setFinancials({ ...financials, shares_outstanding: v })
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Platform Value */}
        <Card className="border-purple-100 dark:border-purple-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-purple-700 dark:text-purple-300">
              <Building2 className="w-5 h-5" />
              技术平台价值 (Platform Value)
            </CardTitle>
            <CardDescription>
              底层技术平台（如 mRNA, ADC）的独立价值
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>{`平台估值 ($${millionUnit})`}</Label>
              <NumberInput
                value={platform.value}
                onChange={(v: number) => setPlatform({ ...platform, value: v })}
                className="border-purple-200 focus-visible:ring-purple-500"
              />
            </div>
            <div className="space-y-2">
              <Label>平台描述</Label>
              <Input
                value={platform.description}
                onChange={(e) =>
                  setPlatform({ ...platform, description: e.target.value })
                }
                placeholder="例如: 专有脂质纳米颗粒(LNP)递送系统"
              />
            </div>

            {/* AI Guidance Box */}
            {(platform.valuation_method || platform.reference_range) && (
              <div className="bg-purple-50 dark:bg-purple-950/30 p-4 rounded-lg border border-purple-100 dark:border-purple-900 mt-4">
                <h4 className="text-sm font-semibold text-purple-800 dark:text-purple-200 flex items-center gap-2 mb-2">
                  <BrainCircuit className="w-4 h-4" />
                  AI 估值建议
                </h4>
                <div className="space-y-2 text-sm text-purple-700 dark:text-purple-300">
                  {platform.valuation_method && (
                    <p>
                      <span className="font-medium">建议方法:</span>{" "}
                      {platform.valuation_method}
                    </p>
                  )}
                  {platform.reference_range && (
                    <p>
                      <span className="font-medium">参考区间:</span>{" "}
                      {platform.reference_range}
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );

  const renderStepPipelines = () => {
    const currentPipeline = pipelines[selectedPipelineIndex];
    const currentIndication =
      currentPipeline?.indications[selectedIndicationIndex];

    return (
      <div className="h-[calc(100vh-200px)] flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">管线详细评估</h2>
            <p className="text-muted-foreground">
              调整每个管线的适应症参数，AI 已提供基准建议。
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setCurrentStep("financials")}
            >
              <ArrowLeft className="mr-2 w-4 h-4" /> 上一步
            </Button>
            <Button onClick={handleSubmit}>
              完成并计算 <Calculator className="ml-2 w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 flex gap-6 overflow-hidden">
          {/* Left Sidebar: Pipeline Tree */}
          <Card className="w-1/4 flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">管线列表</CardTitle>
                <Button variant="ghost" size="sm" onClick={handlePipelineAdd}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <Separator />
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-2">
                {pipelines.map((pipeline, pIdx) => (
                  <div key={pIdx} className="space-y-1">
                    <div
                      className={`
                        group flex items-center justify-between p-2 rounded-md cursor-pointer text-sm font-medium
                        ${selectedPipelineIndex === pIdx ? "bg-secondary text-secondary-foreground" : "hover:bg-muted"}
                      `}
                      onClick={() => {
                        setSelectedPipelineIndex(pIdx);
                        setSelectedIndicationIndex(0);
                      }}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FlaskConical className="w-4 h-4 opacity-70" />
                        <span className="truncate">{pipeline.name}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 opacity-0 group-hover:opacity-100"
                        onClick={(e) => {
                          e.stopPropagation();
                          const newPipelines = pipelines.filter(
                            (_, i) => i !== pIdx,
                          );
                          setPipelines(newPipelines);
                          if (selectedPipelineIndex === pIdx)
                            setSelectedPipelineIndex(0);
                        }}
                      >
                        <Trash2 className="w-3 h-3 text-destructive" />
                      </Button>
                    </div>

                    {/* Indications Sub-list */}
                    {selectedPipelineIndex === pIdx && (
                      <div className="ml-4 pl-2 border-l-2 border-muted space-y-1">
                        {pipeline.indications.map((ind, iIdx) => (
                          <div
                            key={iIdx}
                            className={`
                              group flex items-center justify-between p-1.5 rounded-md cursor-pointer text-xs
                              ${selectedIndicationIndex === iIdx ? "bg-primary/10 text-primary" : "hover:bg-muted"}
                            `}
                            onClick={() => setSelectedIndicationIndex(iIdx)}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span className="truncate">
                                {ind.name} ({ind.phase})
                              </span>
                              {ind.ai_analysis && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <BrainCircuit className="w-3 h-3 text-blue-500" />
                                    </TooltipTrigger>
                                    <TooltipContent>AI 已分析</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5 opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                const newPipelines = [...pipelines];
                                newPipelines[pIdx].indications = newPipelines[
                                  pIdx
                                ].indications.filter((_, i) => i !== iIdx);
                                setPipelines(newPipelines);
                                if (selectedIndicationIndex === iIdx)
                                  setSelectedIndicationIndex(0);
                              }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        ))}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start text-xs h-7 text-muted-foreground"
                          onClick={() => handleIndicationAdd(pIdx)}
                        >
                          <Plus className="w-3 h-3 mr-1" /> 添加适应症
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </Card>

          {/* Right Content: Parameters */}
          <Card className="flex-1 overflow-y-auto">
            {currentIndication ? (
              <CardContent className="p-6 space-y-8">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="space-y-4 flex-1 mr-8">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>管线名称</Label>
                        <Input
                          value={currentPipeline.name}
                          onChange={(e) => {
                            const newPipelines = [...pipelines];
                            newPipelines[selectedPipelineIndex].name =
                              e.target.value;
                            setPipelines(newPipelines);
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Indication</Label>
                        <Select
                          value={
                            findIndicationOptionByName(
                              indicationOptions,
                              currentIndication.name,
                            )?.id ?? `custom:${currentIndication.name}`
                          }
                          onValueChange={async (v) => {
                            if (v.startsWith("custom:")) return;
                            const selected = findIndicationOptionById(
                              indicationOptions,
                              v,
                            );
                            if (!selected) return;

                            const newPipelines = [...pipelines];
                            newPipelines[selectedPipelineIndex].indications[
                              selectedIndicationIndex
                            ].name = selected.name;
                            setPipelines(newPipelines);

                            const toastId = toast.loading(
                              "Loading benchmark parameters...",
                            );
                            try {
                              const rec = await api.getRecommendedParams({
                                indication_id: v,
                                phase: currentIndication.phase,
                              });
                              const updatedPipelines = [...newPipelines];
                              const targetIndication =
                                updatedPipelines[selectedPipelineIndex]
                                  .indications[selectedIndicationIndex];

                              targetIndication.params.pos_p1 =
                                rec.pos.phase1_to_phase2;
                              targetIndication.params.pos_p2 =
                                rec.pos.phase2_to_phase3;
                              targetIndication.params.pos_p3 =
                                rec.pos.phase3_to_nda;
                              targetIndication.params.pos_nda =
                                rec.pos.nda_to_approval;
                              targetIndication.params.cost_p1 =
                                rec.cost_usd_m.phase1;
                              targetIndication.params.cost_p2 =
                                rec.cost_usd_m.phase2;
                              targetIndication.params.cost_p3 =
                                rec.cost_usd_m.phase3;
                              targetIndication.params.cost_nda =
                                rec.cost_usd_m.nda;
                              targetIndication.params = hydrateIndicationParams(
                                targetIndication.name,
                                targetIndication.phase,
                                targetIndication.params,
                                selectedIndicationIndex + 1,
                              );

                              targetIndication.ai_analysis = {
                                summary: rec.ai_analysis_summary,
                                confidence: rec.confidence_score,
                                source: rec.source,
                                reasoning:
                                  "Auto recommendation based on industry benchmark data",
                              };

                              setPipelines(updatedPipelines);
                              toast.success(
                                "Benchmark parameters auto-filled",
                                { id: toastId },
                              );
                            } catch (error) {
                              console.error(
                                "Failed to fetch recommendations",
                                error,
                              );
                              toast.error(
                                "Failed to fetch benchmark parameters",
                                { id: toastId },
                              );
                            }
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select indication" />
                          </SelectTrigger>
                          <SelectContent>
                            {indicationOptions.map((item) => (
                              <SelectItem key={item.id} value={item.id}>
                                {item.name}
                              </SelectItem>
                            ))}
                            {!findIndicationOptionByName(
                              indicationOptions,
                              currentIndication.name,
                            ) ? (
                              <SelectItem
                                value={`custom:${currentIndication.name}`}
                              >
                                {currentIndication.name} (Custom)
                              </SelectItem>
                            ) : null}
                          </SelectContent>
                        </Select>
                        <div className="text-xs text-muted-foreground">
                          Area: {inferAreaLabel(currentIndication.name)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>当前阶段</Label>
                        <Select
                          value={currentIndication.phase}
                          onValueChange={(v) => {
                            const newPipelines = [...pipelines];
                            const target =
                              newPipelines[selectedPipelineIndex].indications[
                                selectedIndicationIndex
                              ];
                            target.phase = v as typeof currentIndication.phase;
                            target.params = hydrateIndicationParams(
                              target.name,
                              target.phase,
                              {
                                ...target.params,
                                launch_year: undefined,
                                peak_sales_year: undefined,
                              },
                              selectedIndicationIndex + 1,
                            );
                            setPipelines(newPipelines);
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Preclinical">
                              Pre-clinical
                            </SelectItem>
                            <SelectItem value="Phase 1">Phase 1</SelectItem>
                            <SelectItem value="Phase 2">Phase 2</SelectItem>
                            <SelectItem value="Phase 3">Phase 3</SelectItem>
                            <SelectItem value="NDA">NDA (申请上市)</SelectItem>
                            <SelectItem value="Marketed">
                              Marketed (已上市)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {currentIndication.ai_analysis && (
                        <div className="flex items-end">
                          <Button
                            variant="secondary"
                            className="w-full bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300"
                            onClick={() => {
                              setCurrentAIDetail(currentIndication.ai_analysis);
                              setShowAIDetail(true);
                            }}
                          >
                            <BrainCircuit className="w-4 h-4 mr-2" />
                            查看 AI 分析详情
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Parameters Form */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Left Column: Market & Sales */}
                  <div className="space-y-6">
                    <h3 className="font-semibold flex items-center gap-2">
                      <TrendingUp className="w-4 h-4" /> 市场假设
                    </h3>

                    <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
                      <div className="space-y-3 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-md border border-slate-100 dark:border-slate-800">
                        <div className="flex items-center justify-between">
                          <Label className="text-base">目标患者人数</Label>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <Info className="w-4 h-4 text-muted-foreground" />
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs">
                                <p>
                                  目标患者人数 = 疾病总患病人数 × 用药分层比例
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  不同药品治疗分层不同，该部分为患者占总体疾病患者的比例（估算）
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">
                              总患病人数 (估算)
                            </Label>
                            <NumberInput
                              value={currentIndication.params.target_patients}
                              onChange={(v: number) =>
                                handleParamChange(
                                  selectedPipelineIndex,
                                  selectedIndicationIndex,
                                  "target_patients",
                                  v,
                                )
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground flex items-center gap-1">
                              用药分层比例 (%)
                              <span
                                className="inline-block w-3 h-3 rounded-full bg-blue-100 text-blue-600 text-[10px] flex items-center justify-center border border-blue-200 cursor-help"
                                title="不同药品治疗分层不同"
                              >
                                ?
                              </span>
                            </Label>
                            <div className="relative">
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                value={100}
                                readOnly
                                className="pr-6"
                              />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                                %
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-xs text-muted-foreground pt-1">
                          *
                          请直接输入最终的目标患者人数，或使用分层比例辅助估算。
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>年治疗费用 ($)</Label>
                        <NumberInput
                          value={currentIndication.params.price_per_patient}
                          onChange={(v: number) =>
                            handleParamChange(
                              selectedPipelineIndex,
                              selectedIndicationIndex,
                              "price_per_patient",
                              v,
                            )
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>峰值市场份额 (%)</Label>
                        <NumberInput
                          value={currentIndication.params.peak_market_share}
                          onChange={(v: number) =>
                            handleParamChange(
                              selectedPipelineIndex,
                              selectedIndicationIndex,
                              "peak_market_share",
                              v,
                            )
                          }
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>预计上市年份</Label>
                          <NumberInput
                            value={
                              currentIndication.params.launch_year ??
                              new Date().getFullYear()
                            }
                            onChange={(v: number) => {
                              const currentYear = new Date().getFullYear();
                              // Validation: If not in Market phase, launch year must be >= current year
                              if (
                                currentIndication.phase !== "Marketed" &&
                                v < currentYear
                              ) {
                                toast.error(
                                  `对于未上市产品，预计上市年份不能早于当前年份 (${currentYear})`,
                                );
                                return;
                              }
                              handleParamChange(
                                selectedPipelineIndex,
                                selectedIndicationIndex,
                                "launch_year",
                                v,
                              );
                            }}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>销售达峰年份</Label>
                          <NumberInput
                            value={
                              currentIndication.params.peak_sales_year ||
                              (currentIndication.params.launch_year ??
                                new Date().getFullYear()) + 6
                            }
                            onChange={(v: number) =>
                              handleParamChange(
                                selectedPipelineIndex,
                                selectedIndicationIndex,
                                "peak_sales_year",
                                v,
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: R&D Risk & Cost */}
                  <div className="space-y-6">
                    <h3 className="font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" /> 研发风险与成本
                    </h3>

                    {currentIndication.phase === "Marketed" ? (
                      <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-100 dark:border-green-900 flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-green-600" />
                        <p className="text-sm text-green-800 dark:text-green-200">
                          当前阶段为 Marketed，研发风险已消除 (PoS =
                          100%)，无需计算剩余研发成本。
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
                        <div className="grid grid-cols-3 gap-4 text-sm font-medium text-muted-foreground mb-2">
                          <span>阶段</span>
                          <span>成功率 (PoS)</span>
                          <span>{`成本 ($${millionUnit})`}</span>
                        </div>

                        {["p1", "p2", "p3", "nda"].map((phase) => (
                          <div
                            key={phase}
                            className="grid grid-cols-3 gap-4 items-center"
                          >
                            <span className="uppercase text-xs font-bold text-muted-foreground">
                              {phase}
                            </span>
                            <NumberInput
                              value={
                                currentIndication.params[
                                  `pos_${phase}` as keyof IndicationParamsSchema
                                ] as number
                              }
                              onChange={(v: number) =>
                                handleParamChange(
                                  selectedPipelineIndex,
                                  selectedIndicationIndex,
                                  `pos_${phase}` as keyof IndicationParamsSchema,
                                  v,
                                )
                              }
                              className="h-8"
                            />
                            <NumberInput
                              value={
                                currentIndication.params[
                                  `cost_${phase}` as keyof IndicationParamsSchema
                                ] as number
                              }
                              onChange={(v: number) =>
                                handleParamChange(
                                  selectedPipelineIndex,
                                  selectedIndicationIndex,
                                  `cost_${phase}` as keyof IndicationParamsSchema,
                                  v,
                                )
                              }
                              className="h-8"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                请选择或添加一个适应症以编辑参数
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout>
      <div className="container mx-auto py-6 max-w-7xl">
        <StepIndicator currentStep={currentStep} />

        {currentStep === "input" && renderStepInput()}
        {currentStep === "financials" && renderStepFinancials()}
        {currentStep === "pipelines" && renderStepPipelines()}

        <AIAnalysisDialog
          detail={currentAIDetail}
          isOpen={showAIDetail}
          onClose={() => setShowAIDetail(false)}
        />
      </div>
    </DashboardLayout>
  );
}
