import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTranslation } from 'react-i18next';
import {
  api,
  type DocumentSnippetType,
  type DocumentSourceType,
  type KnowledgeChatMessageType,
  type ReferenceParamKeyType,
  type ReferenceParamReviewLogType,
  type ReferenceRegionType,
  type ReferenceScopeType,
} from "@/lib/api";
import { toast } from "sonner";

const SOURCE_OPTIONS = (t: (key: string) => string): Array<{ value: DocumentSourceType; label: string }> => [
  { value: "paper", label: t('document.paper') },
  { value: "report", label: t('document.report') },
  { value: "regulatory", label: t('document.regulatory') },
  { value: "manual", label: t('document.manual') },
  { value: "other", label: t('document.other') },
];

const PARAM_OPTIONS: Array<{
  key: ReferenceParamKeyType;
  label: string;
  unit: string;
}> = [
  { key: "pos_p1", label: "PoS P1→P2", unit: "prob" },
  { key: "pos_p2", label: "PoS P2→P3", unit: "prob" },
  { key: "pos_p3", label: "PoS P3→NDA", unit: "prob" },
  { key: "pos_nda", label: "PoS NDA→批准", unit: "prob" },
  { key: "duration_p1", label: "P1周期", unit: "month" },
  { key: "duration_p2", label: "P2周期", unit: "month" },
  { key: "duration_p3", label: "P3周期", unit: "month" },
  { key: "duration_nda", label: "NDA周期", unit: "month" },
  { key: "cost_p1", label: "P1成本", unit: "USD_m" },
  { key: "cost_p2", label: "P2成本", unit: "USD_m" },
  { key: "cost_p3", label: "P3成本", unit: "USD_m" },
  { key: "cost_nda", label: "NDA成本", unit: "USD_m" },
  { key: "target_patients", label: "目标患者数", unit: "count" },
  { key: "price_per_patient", label: "单患者年价格", unit: "USD_per_year" },
  { key: "peak_market_share", label: "峰值市场份额", unit: "percent" },
  { key: "discount_rate", label: "折现率", unit: "rate" },
  { key: "tax_rate", label: "税率", unit: "rate" },
  { key: "opex_rate", label: "运营费率", unit: "rate" },
];

const formatTime = (value?: string) =>
  value ? new Date(value).toLocaleString() : "-";
const getLatestCreatedAt = (items: Array<{ createdAt: string }>) =>
  items.reduce((latest, item) => {
    if (!latest) return item.createdAt;
    return item.createdAt > latest ? item.createdAt : latest;
  }, "");

type ReviewParamItem = Awaited<
  ReturnType<typeof api.listReferenceParams>
>[number];
type ParamRelationKind = "company" | "pipeline";
type ParamSourceKind =
  | "api"
  | "llm"
  | "preset"
  | "manual"
  | "document"
  | "other";
type ParamLogicKind =
  | "manual_entry"
  | "api_ingest"
  | "model_estimate"
  | "model_arbitration"
  | "preset_rule"
  | "document_extract"
  | "other";

const SOURCE_KIND_LABEL = (t: (key: string) => string): Record<ParamSourceKind, string> => ({
  api: "API",
  llm: t('sourceKind.llm'),
  preset: t('sourceKind.preset'),
  manual: t('sourceKind.manual'),
  document: t('sourceKind.document'),
  other: t('sourceKind.other'),
});

const LOGIC_KIND_LABEL = (t: (key: string) => string): Record<ParamLogicKind, string> => ({
  manual_entry: t('logicKind.manualEntry'),
  api_ingest: t('logicKind.apiIngest'),
  model_estimate: t('logicKind.modelEstimate'),
  model_arbitration: t('logicKind.modelArbitration'),
  preset_rule: t('logicKind.presetRule'),
  document_extract: t('logicKind.documentExtract'),
  other: t('logicKind.other'),
});

const PARAM_SCOPE_LABEL = (t: (key: string) => string): Record<ReferenceScopeType, string> => ({
  baseline: t('paramScope.baseline'),
  domain: t('paramScope.domain'),
  project: t('paramScope.project'),
});

const COMPANY_LEVEL_PARAM_KEYS = new Set<ReferenceParamKeyType>([
  "discount_rate",
  "tax_rate",
  "opex_rate",
]);

const normalizeText = (value?: string) => (value || "").trim().toLowerCase();

const parseNotePayload = (notes?: string) => {
  if (!notes) return null;
  try {
    const parsed = JSON.parse(notes);
    if (parsed && typeof parsed === "object")
      return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  return null;
};

const getParamSourceKind = (sourceType?: string): ParamSourceKind => {
  const source = normalizeText(sourceType);
  if (!source) return "other";
  if (
    source.includes("api") ||
    source.includes("endpoint") ||
    source.includes("crawler")
  )
    return "api";
  if (
    source.includes("llm") ||
    source.includes("model") ||
    source.includes("gpt") ||
    source.includes("openai") ||
    source.includes("qwen") ||
    source.includes("claude") ||
    source.includes("deepseek") ||
    source.includes("kimi") ||
    source.includes("ai")
  ) {
    return "llm";
  }
  if (
    source.includes("preset") ||
    source.includes("rule") ||
    source.includes("default")
  )
    return "preset";
  if (
    source.includes("manual") ||
    source.includes("human") ||
    source.includes("user")
  )
    return "manual";
  if (
    source.includes("document") ||
    source.includes("snippet") ||
    source.includes("pdf") ||
    source.includes("paper") ||
    source.includes("report")
  ) {
    return "document";
  }
  return "other";
};

const getParamRelationKind = (param: ReviewParamItem): ParamRelationKind => {
  if (param.relationType === "company" || param.relationType === "pipeline")
    return param.relationType;
  if (
    param.indicationKey ||
    param.indicationName ||
    param.pipelineName ||
    param.assetKey ||
    param.modality ||
    param.therapeuticArea
  )
    return "pipeline";
  if (COMPANY_LEVEL_PARAM_KEYS.has(param.paramKey)) return "company";
  return "company";
};

const getParamRelationLabel = (param: ReviewParamItem): string => {
  if (getParamRelationKind(param) === "pipeline") {
    const pipeline = param.pipelineName ? `管线 ${param.pipelineName}` : "";
    const indication = param.indicationName || param.indicationKey;
    const indicationText = indication ? `适应症 ${indication}` : "";
    const fallback =
      param.assetKey ||
      param.therapeuticArea ||
      param.modality ||
      "未标注具体管线";
    const joined = [pipeline, indicationText].filter(Boolean).join(" / ");
    return joined ? joined : `管线/适应症：${fallback}`;
  }
  if (param.projectId) return `公司级（项目 ${param.projectId}）`;
  return "公司级（全局）";
};

const getParamLogicKind = (param: ReviewParamItem): ParamLogicKind => {
  if (param.logicType) return param.logicType;
  const sourceKind = getParamSourceKind(param.sourceType);
  if (sourceKind === "api") return "api_ingest";
  if (sourceKind === "llm") return "model_estimate";
  if (sourceKind === "preset") return "preset_rule";
  if (sourceKind === "manual") return "manual_entry";
  if (sourceKind === "document") return "document_extract";
  return "other";
};

const getParamFormulaText = (param: ReviewParamItem): string => {
  if (param.formulaExpression) return param.formulaExpression;
  const payload = parseNotePayload(param.notes);
  if (payload?.arbitration === "weighted_median") {
    return "value = weighted_median(candidate_values, weights=confidence); confidence = chosen_confidence * conflict_penalty";
  }
  if (typeof payload?.formula === "string" && payload.formula.trim())
    return payload.formula;
  return "-";
};

const groupPendingByProject = (items: ReviewParamItem[]) => {
  const grouped: Record<string, ReviewParamItem[]> = {};
  for (const item of items) {
    const key = item.projectId || "未指定项目";
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(item);
  }
  for (const key of Object.keys(grouped)) {
    grouped[key].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return grouped;
};

export default function Settings() {
  const queryClient = useQueryClient();
  const { currency, setCurrency } = useCurrency();
  const { language, setLanguage } = useLanguage();
  const { t } = useTranslation();

  const [reviewerName, setReviewerName] = useState(
    () =>
      localStorage.getItem("reviewer_name") ||
      localStorage.getItem("analytics_user_name") ||
      "",
  );

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [sourceType, setSourceType] = useState<DocumentSourceType>("paper");
  const [sourceRef, setSourceRef] = useState("");
  const [publishedYear, setPublishedYear] = useState("");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);

  const [snippetDocId, setSnippetDocId] = useState("");
  const [snippetContent, setSnippetContent] = useState("");
  const [snippetMethod, setSnippetMethod] = useState<"ai" | "manual">("manual");
  const [snippetMap, setSnippetMap] = useState<
    Record<string, DocumentSnippetType[]>
  >({});
  const [snippetLoading, setSnippetLoading] = useState<Record<string, boolean>>(
    {},
  );
  const [snippetAiLoading, setSnippetAiLoading] = useState<
    Record<string, boolean>
  >({});

  const [paramScope, setParamScope] = useState<ReferenceScopeType>("baseline");
  const [paramRegion, setParamRegion] = useState<ReferenceRegionType>("GLOBAL");
  const [paramProjectFilter, setParamProjectFilter] = useState("");
  const [pendingRelationFilter, setPendingRelationFilter] = useState<
    "all" | ParamRelationKind
  >("all");
  const [pendingSourceFilter, setPendingSourceFilter] = useState<
    "all" | ParamSourceKind
  >("all");
  const [pendingKeyword, setPendingKeyword] = useState("");
  const [paramKey, setParamKey] = useState<ReferenceParamKeyType>("pos_p1");
  const [paramValue, setParamValue] = useState("");
  const [paramVersion, setParamVersion] = useState("v2026.02");
  const [paramEffectiveDate, setParamEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [paramConfidence, setParamConfidence] = useState("0.55");
  const [paramSourceType, setParamSourceType] = useState("manual");
  const [paramSourceRef, setParamSourceRef] = useState("");
  const [paramRelationType, setParamRelationType] =
    useState<ParamRelationKind>("company");
  const [paramPipelineName, setParamPipelineName] = useState("");
  const [paramIndicationName, setParamIndicationName] = useState("");
  const [paramLogicType, setParamLogicType] =
    useState<ParamLogicKind>("manual_entry");
  const [paramFormulaExpression, setParamFormulaExpression] = useState("");
  const [paramLogicSummary, setParamLogicSummary] = useState("");
  const [paramProjectId, setParamProjectId] = useState("");
  const [paramIndicationKey, setParamIndicationKey] = useState("");
  const [paramEvidenceId, setParamEvidenceId] = useState("");
  const [paramSubmitting, setParamSubmitting] = useState(false);
  const [logMap, setLogMap] = useState<
    Record<string, ReferenceParamReviewLogType[]>
  >({});
  const [logLoading, setLogLoading] = useState<Record<string, boolean>>({});

  const [knowledgeStatus, setKnowledgeStatus] = useState<
    "all" | "candidate" | "confirmed" | "published"
  >("all");
  const [knowledgeProjectFilter, setKnowledgeProjectFilter] = useState("");
  const [knowledgeQuery, setKnowledgeQuery] = useState("");
  const [knowledgeTitle, setKnowledgeTitle] = useState("");
  const [knowledgeContent, setKnowledgeContent] = useState("");
  const [knowledgeSubmitting, setKnowledgeSubmitting] = useState(false);
  const [chatSessionId, setChatSessionId] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);

  const { data: documents = [], isLoading: loadingDocuments } = useQuery({
    queryKey: ["documents"],
    queryFn: () => api.listDocuments(),
  });

  const { data: pendingParams = [] } = useQuery({
    queryKey: ["reference-params", "pending", paramRegion, paramProjectFilter],
    queryFn: () =>
      api.listReferenceParams({
        status: "pending",
        region: paramRegion,
        projectId: paramProjectFilter || undefined,
      }),
  });

  const { data: referenceParams = [], isLoading: loadingParams } = useQuery({
    queryKey: ["reference-params", paramScope, paramRegion, paramProjectFilter],
    queryFn: () =>
      api.listReferenceParams({
        scopeLevel: paramScope,
        region: paramRegion,
        projectId: paramProjectFilter || undefined,
      }),
  });

  const { data: knowledgeItems = [] } = useQuery({
    queryKey: [
      "knowledge-items",
      knowledgeStatus,
      knowledgeProjectFilter,
      knowledgeQuery,
    ],
    queryFn: () =>
      api.listKnowledgeItems({
        status: knowledgeStatus === "all" ? undefined : knowledgeStatus,
        projectId: knowledgeProjectFilter || undefined,
        q: knowledgeQuery || undefined,
      }),
  });

  const { data: publishedItems = [] } = useQuery({
    queryKey: ["knowledge-items-published"],
    queryFn: () => api.listKnowledgeItems({ status: "published" }),
  });

  const { data: chatSessions = [] } = useQuery({
    queryKey: ["knowledge-chat-sessions"],
    queryFn: () => api.listKnowledgeChatSessions(),
  });

  const { data: chatMessages = [] } = useQuery({
    queryKey: ["knowledge-chat-messages", chatSessionId],
    queryFn: () => api.listKnowledgeChatMessages(chatSessionId),
    enabled: Boolean(chatSessionId),
  });

  const paramUnit = useMemo(
    () => PARAM_OPTIONS.find((item) => item.key === paramKey)?.unit ?? "unit",
    [paramKey],
  );
  const selectedSnippets = snippetDocId ? (snippetMap[snippetDocId] ?? []) : [];
  const documentTitleMap = useMemo(
    () => new Map(documents.map((doc) => [doc.id, doc.title] as const)),
    [documents],
  );

  const pendingGroupedAll = useMemo(
    () => groupPendingByProject(pendingParams),
    [pendingParams],
  );

  const filteredPendingParams = useMemo(() => {
    const keyword = pendingKeyword.trim().toLowerCase();
    return pendingParams.filter((item) => {
      if (
        pendingRelationFilter !== "all" &&
        getParamRelationKind(item) !== pendingRelationFilter
      )
        return false;
      if (
        pendingSourceFilter !== "all" &&
        getParamSourceKind(item.sourceType) !== pendingSourceFilter
      )
        return false;
      if (!keyword) return true;
      const searchable = [
        item.projectId,
        item.paramKey,
        item.indicationName,
        item.pipelineName,
        item.indicationKey,
        item.assetKey,
        item.therapeuticArea,
        item.modality,
        item.logicType,
        item.logicSummary,
        item.formulaExpression,
        item.sourceType,
        item.sourceRef,
        item.version,
        String(item.valueNumber ?? ""),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return searchable.includes(keyword);
    });
  }, [
    pendingKeyword,
    pendingParams,
    pendingRelationFilter,
    pendingSourceFilter,
  ]);

  const pendingGrouped = useMemo(
    () => groupPendingByProject(filteredPendingParams),
    [filteredPendingParams],
  );

  const pendingProjectStats = useMemo(() => {
    return Object.entries(pendingGroupedAll)
      .map(([projectId, items]) => ({
        projectId,
        count: items.length,
        latestCreatedAt: getLatestCreatedAt(items),
      }))
      .sort((a, b) => b.count - a.count);
  }, [pendingGroupedAll]);

  const refreshParams = async () =>
    queryClient.invalidateQueries({ queryKey: ["reference-params"] });
  const refreshKnowledge = async () => {
    await queryClient.invalidateQueries({ queryKey: ["knowledge-items"] });
    await queryClient.invalidateQueries({
      queryKey: ["knowledge-items-published"],
    });
  };

  useEffect(() => {
    const normalized = reviewerName.trim();
    if (!normalized) return;
    localStorage.setItem("reviewer_name", normalized);
    localStorage.setItem("analytics_user_name", normalized);
  }, [reviewerName]);

  const uploadDocument = async () => {
    if (!pdfFile || pdfFile.type !== "application/pdf")
      return toast.error("请先选择 PDF 文件");
    const year = publishedYear.trim() ? Number(publishedYear) : undefined;
    if (
      publishedYear.trim() &&
      (!Number.isFinite(year) || year! < 1900 || year! > 3000)
    ) {
      return toast.error("发表年份不合法");
    }
    setUploading(true);
    try {
      await api.uploadDocument({
        file: pdfFile,
        title: title || undefined,
        sourceType,
        sourceRef: sourceRef || undefined,
        publishedYear: year,
        notes: notes || undefined,
      });
      setPdfFile(null);
      setTitle("");
      setSourceRef("");
      setPublishedYear("");
      setNotes("");
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast.success("文献上传成功");
    } catch (error) {
      toast.error("上传失败", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setUploading(false);
    }
  };

  const loadSnippets = async (documentId: string) => {
    setSnippetDocId(documentId);
    setSnippetLoading((prev) => ({ ...prev, [documentId]: true }));
    try {
      const data = await api.listDocumentSnippets(documentId);
      setSnippetMap((prev) => ({ ...prev, [documentId]: data }));
    } finally {
      setSnippetLoading((prev) => ({ ...prev, [documentId]: false }));
    }
  };

  const autoExtractSnippets = async (documentId: string) => {
    setSnippetDocId(documentId);
    setSnippetAiLoading((prev) => ({ ...prev, [documentId]: true }));
    try {
      const data = await api.autoExtractDocumentSnippets(documentId, {
        maxSnippets: 8,
        force: false,
      });
      setSnippetMap((prev) => ({ ...prev, [documentId]: data }));
      toast.success(`AI 已提取 ${data.length} 条源信息`);
    } catch (error) {
      toast.error("AI 抽取失败", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setSnippetAiLoading((prev) => ({ ...prev, [documentId]: false }));
    }
  };

  const createSnippet = async () => {
    if (!snippetDocId || !snippetContent.trim())
      return toast.error("请先选择文献并填写原文段落");
    await api.createDocumentSnippet({
      documentId: snippetDocId,
      content: snippetContent.trim(),
      extractionMethod: snippetMethod,
      createdBy: reviewerName || undefined,
    });
    setSnippetContent("");
    await loadSnippets(snippetDocId);
    toast.success("源信息已保存");
  };

  const reviewSnippet = async (
    snippetId: string,
    status: "approved" | "rejected",
  ) => {
    if (!reviewerName.trim()) return toast.error("请先填写审核人");
    const reviewComment =
      status === "rejected"
        ? window.prompt("请输入驳回原因") || undefined
        : undefined;
    if (status === "rejected" && !reviewComment) return;
    await api.reviewDocumentSnippet(snippetDocId, snippetId, {
      status,
      reviewedBy: reviewerName.trim(),
      comment: reviewComment,
    });
    await loadSnippets(snippetDocId);
    toast.success(status === "approved" ? "源信息已通过" : "源信息已驳回");
  };

  const createParam = async () => {
    const valueNumber = Number(paramValue);
    const confidence = Number(paramConfidence);
    if (!Number.isFinite(valueNumber)) return toast.error("参数值必须是数字");
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)
      return toast.error("置信度范围必须在 0 到 1");
    if (
      paramRelationType === "pipeline" &&
      !paramPipelineName.trim() &&
      !paramIndicationName.trim() &&
      !paramIndicationKey.trim()
    ) {
      return toast.error("管线级参数至少要填写管线名、适应症名或适应症Key之一");
    }
    setParamSubmitting(true);
    try {
      await api.createReferenceParam({
        scopeLevel: paramScope,
        region: paramRegion,
        paramKey,
        valueNumber,
        unit: paramUnit,
        version: paramVersion,
        effectiveDate: paramEffectiveDate,
        sourceType: paramSourceType,
        sourceRef: paramSourceRef || undefined,
        relationType: paramRelationType,
        pipelineName: paramPipelineName || undefined,
        indicationName: paramIndicationName || undefined,
        logicType: paramLogicType,
        logicSummary: paramLogicSummary || undefined,
        formulaExpression: paramFormulaExpression || undefined,
        confidence,
        projectId: paramProjectId || undefined,
        indicationKey: paramIndicationKey || undefined,
        evidenceDocumentId: paramEvidenceId || undefined,
      });
      setParamValue("");
      setParamFormulaExpression("");
      setParamLogicSummary("");
      await refreshParams();
      toast.success("参数已提交审核");
    } finally {
      setParamSubmitting(false);
    }
  };

  const approveParam = async (id: string) => {
    if (!reviewerName.trim()) return toast.error("请先填写审核人");
    await api.approveReferenceParam(id, {
      approvedBy: reviewerName.trim(),
      lock: true,
    });
    await refreshParams();
    toast.success("参数审核通过并已锁定");
  };

  const rejectParam = async (id: string) => {
    if (!reviewerName.trim()) return toast.error("请先填写审核人");
    const rejectedReason = window.prompt("请输入驳回原因");
    if (!rejectedReason) return;
    await api.rejectReferenceParam(id, {
      rejectedReason,
      reviewedBy: reviewerName.trim(),
    });
    await refreshParams();
    toast.success("参数已驳回");
  };

  const toggleLock = async (id: string, locked: boolean) => {
    if (!reviewerName.trim()) return toast.error("请先填写审核人");
    const unlockReason = locked ? undefined : window.prompt("请输入解锁原因");
    if (!locked && !unlockReason) return;
    await api.lockReferenceParam(id, {
      locked,
      lockedBy: reviewerName.trim(),
      unlockReason: unlockReason || undefined,
    });
    await refreshParams();
  };

  const loadLogs = async (id: string) => {
    setLogLoading((prev) => ({ ...prev, [id]: true }));
    try {
      const data = await api.listReferenceParamReviewLogs(id);
      setLogMap((prev) => ({ ...prev, [id]: data }));
    } finally {
      setLogLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  const sendChat = async () => {
    if (!chatInput.trim()) return;
    setChatSending(true);
    try {
      const response = await api.sendKnowledgeChatMessage({
        sessionId: chatSessionId || undefined,
        message: chatInput.trim(),
        userName: reviewerName || "匿名用户",
        projectId: knowledgeProjectFilter || undefined,
      });
      setChatSessionId(response.session.id);
      setChatInput("");
      await queryClient.invalidateQueries({
        queryKey: ["knowledge-chat-sessions"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["knowledge-chat-messages", response.session.id],
      });
    } finally {
      setChatSending(false);
    }
  };

  const addCitation = async (
    message: KnowledgeChatMessageType,
    citation: KnowledgeChatMessageType["citations"][number],
  ) => {
    await api.createKnowledgeItem({
      title: citation.title || "对话引用",
      content: citation.excerpt || message.content,
      summary: `来自会话 ${chatSessionId}`,
      sourceType: citation.type === "snippet" ? "document_snippet" : "chat",
      sourceRef: citation.sourceRef,
      documentSnippetId: citation.type === "snippet" ? citation.id : undefined,
      projectId: knowledgeProjectFilter || undefined,
      contributorName: reviewerName || "匿名用户",
      createdBy: reviewerName || undefined,
    });
    await refreshKnowledge();
    toast.success("已加入知识候选");
  };

  const createKnowledge = async () => {
    if (!knowledgeTitle.trim() || !knowledgeContent.trim())
      return toast.error("请填写知识标题和内容");
    setKnowledgeSubmitting(true);
    try {
      await api.createKnowledgeItem({
        title: knowledgeTitle.trim(),
        content: knowledgeContent.trim(),
        sourceType: "manual",
        projectId: knowledgeProjectFilter || undefined,
        contributorName: reviewerName || "匿名用户",
        createdBy: reviewerName || undefined,
      });
      setKnowledgeTitle("");
      setKnowledgeContent("");
      await refreshKnowledge();
      toast.success("知识候选已创建");
    } finally {
      setKnowledgeSubmitting(false);
    }
  };

  const confirmKnowledge = async (id: string) => {
    if (!reviewerName.trim()) return toast.error("请先填写审核人");
    await api.confirmKnowledgeItem(id, reviewerName.trim());
    await refreshKnowledge();
  };

  const publishKnowledge = async (id: string) => {
    if (!reviewerName.trim()) return toast.error("请先填写审核人");
    await api.publishKnowledgeItem(id, reviewerName.trim());
    await refreshKnowledge();
  };

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-[1600px] space-y-4 py-6">
        <div>
          <h1 className="text-3xl font-bold">系统设置</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            按“录入 → 审核 → 发布”完成参数与知识沉淀闭环。
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>操作流程</CardTitle>
            <CardDescription>
              不新增独立页面，全部在当前分栏体系里完成。
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3 text-sm">
            <div className="rounded border p-3">
              1. 录入：上传 PDF、抽取源信息、提交参数、对话采集。
            </div>
            <div className="rounded border p-3">
              2. 审核：按项目审核参数、审核源信息、确认知识候选。
            </div>
            <div className="rounded border p-3">
              3. 发布：发布知识并展示贡献者，形成平台沉淀。
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="capture" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic">基础设置</TabsTrigger>
            <TabsTrigger value="capture">录入中心</TabsTrigger>
            <TabsTrigger value="review">审核中心</TabsTrigger>
            <TabsTrigger value="publish">发布中心</TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('settings.preferences')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>{t('settings.language')}</Label>
                  <div className="flex items-center gap-2">
                    <span>{t('languages.zh-CN')}</span>
                    <Switch
                      checked={language === "en-US"}
                      onCheckedChange={(v) => setLanguage(v ? "en-US" : "zh-CN")}
                    />
                    <span>{t('languages.en-US')}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <Label>{t('common.currency')}</Label>
                  <div className="flex items-center gap-2">
                    <span>USD</span>
                    <Switch
                      checked={currency === "CNY"}
                      onCheckedChange={(v) => setCurrency(v ? "CNY" : "USD")}
                    />
                    <span>CNY</span>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>审核身份</CardTitle>
                <CardDescription>
                  参数审批、源信息审核、知识确认/发布统一使用该身份。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Input
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="例如：张三（药经团队）"
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="capture" className="space-y-4">
            <div className="grid gap-4 xl:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>上传文献</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                  />
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="文献标题（可选）"
                  />
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={sourceType}
                    onChange={(e) =>
                      setSourceType(e.target.value as DocumentSourceType)
                    }
                  >
                    {SOURCE_OPTIONS(t).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={sourceRef}
                    onChange={(e) => setSourceRef(e.target.value)}
                    placeholder="来源引用（URL/DOI/PMID）"
                  />
                  <Input
                    value={publishedYear}
                    onChange={(e) => setPublishedYear(e.target.value)}
                    placeholder="发表年份（可选）"
                  />
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="备注（可选）"
                  />
                  <Button
                    onClick={uploadDocument}
                    disabled={!pdfFile || uploading}
                  >
                    {uploading ? "上传中..." : "上传并入库"}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>源信息录入</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={snippetDocId}
                    onChange={(e) => setSnippetDocId(e.target.value)}
                  >
                    <option value="">选择文献</option>
                    {documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title}
                      </option>
                    ))}
                  </select>
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={snippetMethod}
                    onChange={(e) =>
                      setSnippetMethod(e.target.value as "ai" | "manual")
                    }
                  >
                    <option value="manual">人工录入</option>
                    <option value="ai">AI录入</option>
                  </select>
                  <Textarea
                    value={snippetContent}
                    onChange={(e) => setSnippetContent(e.target.value)}
                    placeholder="粘贴原文段落"
                  />
                  <Button onClick={createSnippet}>保存源信息</Button>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>文献列表</CardTitle>
                <CardDescription>
                  {loadingDocuments
                    ? "加载中..."
                    : `共 ${documents.length} 条文献`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded border p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="text-sm">{doc.title}</div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => autoExtractSnippets(doc.id)}
                        disabled={snippetAiLoading[doc.id]}
                      >
                        {snippetAiLoading[doc.id] ? "AI抽取中..." : "AI抽取"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => loadSnippets(doc.id)}
                        disabled={snippetLoading[doc.id]}
                      >
                        {snippetLoading[doc.id] ? "加载中..." : "查看源信息"}
                      </Button>
                      <a
                        className="text-sm text-primary underline underline-offset-4"
                        href={api.documentDownloadUrl(doc.id)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        下载
                      </a>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>参数录入</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={paramScope}
                      onChange={(e) =>
                        setParamScope(e.target.value as ReferenceScopeType)
                      }
                    >
                      <option value="baseline">baseline</option>
                      <option value="domain">domain</option>
                      <option value="project">project</option>
                    </select>
                    <select
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={paramRegion}
                      onChange={(e) =>
                        setParamRegion(e.target.value as ReferenceRegionType)
                      }
                    >
                      <option value="GLOBAL">GLOBAL</option>
                      <option value="US">US</option>
                      <option value="CN">CN</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={paramKey}
                      onChange={(e) =>
                        setParamKey(e.target.value as ReferenceParamKeyType)
                      }
                    >
                      {PARAM_OPTIONS.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <Input
                      value={paramValue}
                      onChange={(e) => setParamValue(e.target.value)}
                      placeholder={`参数值（${paramUnit}）`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={paramVersion}
                      onChange={(e) => setParamVersion(e.target.value)}
                      placeholder="版本号"
                    />
                    <Input
                      type="date"
                      value={paramEffectiveDate}
                      onChange={(e) => setParamEffectiveDate(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={paramConfidence}
                      onChange={(e) => setParamConfidence(e.target.value)}
                      placeholder="置信度（0~1）"
                    />
                    <Input
                      value={paramSourceType}
                      onChange={(e) => setParamSourceType(e.target.value)}
                      placeholder="来源类型"
                    />
                  </div>
                  <Input
                    value={paramSourceRef}
                    onChange={(e) => setParamSourceRef(e.target.value)}
                    placeholder="来源引用（可选）"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={paramRelationType}
                      onChange={(e) =>
                        setParamRelationType(
                          e.target.value as ParamRelationKind,
                        )
                      }
                    >
                      <option value="company">公司级参数</option>
                      <option value="pipeline">管线级参数</option>
                    </select>
                    <select
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={paramLogicType}
                      onChange={(e) =>
                        setParamLogicType(e.target.value as ParamLogicKind)
                      }
                    >
                      <option value="manual_entry">逻辑：人工录入</option>
                      <option value="api_ingest">逻辑：API拉取</option>
                      <option value="model_estimate">逻辑：模型估计</option>
                      <option value="model_arbitration">逻辑：模型仲裁</option>
                      <option value="preset_rule">逻辑：预设规则</option>
                      <option value="document_extract">逻辑：文献抽取</option>
                      <option value="other">逻辑：其他</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={paramPipelineName}
                      onChange={(e) => setParamPipelineName(e.target.value)}
                      placeholder="管线名称（管线级建议填写）"
                    />
                    <Input
                      value={paramIndicationName}
                      onChange={(e) => setParamIndicationName(e.target.value)}
                      placeholder="适应症名称（可选）"
                    />
                  </div>
                  <Input
                    value={paramLogicSummary}
                    onChange={(e) => setParamLogicSummary(e.target.value)}
                    placeholder="逻辑摘要（可选，例如：3模型仲裁后取中位）"
                  />
                  <Textarea
                    value={paramFormulaExpression}
                    onChange={(e) => setParamFormulaExpression(e.target.value)}
                    placeholder="计算公式（可选，例如：value = weighted_median(v1,v2,v3)）"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={paramProjectId}
                      onChange={(e) => setParamProjectId(e.target.value)}
                      placeholder="参数所属项目ID（project级必填）"
                    />
                    <Input
                      value={paramIndicationKey}
                      onChange={(e) => setParamIndicationKey(e.target.value)}
                      placeholder="适应症Key（可选）"
                    />
                  </div>
                  <select
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={paramEvidenceId}
                    onChange={(e) => setParamEvidenceId(e.target.value)}
                  >
                    <option value="">不绑定证据</option>
                    {documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title}
                      </option>
                    ))}
                  </select>
                  <Button onClick={createParam} disabled={paramSubmitting}>
                    {paramSubmitting ? "提交中..." : "提交参数"}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>对话式知识采集</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Input
                    value={knowledgeProjectFilter}
                    onChange={(e) => setKnowledgeProjectFilter(e.target.value)}
                    placeholder="项目ID（可选）"
                  />
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={chatSessionId}
                    onChange={(e) => setChatSessionId(e.target.value)}
                  >
                    <option value="">新建会话</option>
                    {chatSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} · {formatTime(s.updatedAt)}
                      </option>
                    ))}
                  </select>
                  <div className="max-h-80 overflow-y-auto rounded border p-3 space-y-2">
                    {chatMessages.map((m) => (
                      <div
                        key={m.id}
                        className={
                          m.role === "user" ? "text-right" : "text-left"
                        }
                      >
                        <div
                          className={`inline-block max-w-[90%] rounded px-3 py-2 text-sm ${m.role === "user" ? "bg-blue-100" : "bg-slate-100"}`}
                        >
                          <div className="whitespace-pre-wrap">{m.content}</div>
                          {m.role === "assistant" && m.citations.length > 0 ? (
                            <div className="mt-2 space-y-1 border-t pt-2">
                              {m.citations.map((c, idx) => (
                                <div
                                  key={`${m.id}-${c.id}-${idx}`}
                                  className="rounded border bg-white p-2 text-xs"
                                >
                                  <div className="font-medium">
                                    [{idx + 1}] {c.title || c.id}
                                  </div>
                                  {c.excerpt ? (
                                    <div className="mt-1 whitespace-pre-wrap">
                                      {c.excerpt}
                                    </div>
                                  ) : null}
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="mt-2 h-7"
                                    onClick={() => addCitation(m, c)}
                                  >
                                    加入知识候选
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="输入问题，例如：NSCLC 三期成功率区间及证据来源"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void sendChat();
                        }
                      }}
                    />
                    <Button onClick={sendChat} disabled={chatSending}>
                      {chatSending ? "发送中..." : "发送"}
                    </Button>
                  </div>
                  <Input
                    value={knowledgeTitle}
                    onChange={(e) => setKnowledgeTitle(e.target.value)}
                    placeholder="知识标题"
                  />
                  <Textarea
                    value={knowledgeContent}
                    onChange={(e) => setKnowledgeContent(e.target.value)}
                    placeholder="知识内容"
                  />
                  <Button
                    onClick={createKnowledge}
                    disabled={knowledgeSubmitting}
                  >
                    {knowledgeSubmitting ? "提交中..." : "创建知识候选"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="review" className="space-y-4">
            {!reviewerName.trim() ? (
              <Card>
                <CardContent className="pt-6 text-sm text-amber-600">
                  请先在“基础设置”填写审核身份，再执行审批动作。
                </CardContent>
              </Card>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>源信息审核</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={snippetDocId}
                    onChange={(e) => setSnippetDocId(e.target.value)}
                  >
                    <option value="">选择文献</option>
                    {documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="outline"
                    disabled={!snippetDocId || snippetLoading[snippetDocId]}
                    onClick={() => snippetDocId && loadSnippets(snippetDocId)}
                  >
                    {snippetDocId && snippetLoading[snippetDocId]
                      ? "加载中..."
                      : "刷新"}
                  </Button>
                  <div className="max-h-80 overflow-y-auto space-y-2">
                    {selectedSnippets.map((s) => (
                      <div key={s.id} className="rounded border p-3">
                        <div className="mb-1 text-xs text-muted-foreground">
                          {s.extractionMethod} · 审核状态 {s.reviewStatus} ·{" "}
                          {formatTime(s.createdAt)}
                        </div>
                        <div className="whitespace-pre-wrap text-sm">
                          {s.content}
                        </div>
                        {s.reviewStatus === "pending" ? (
                          <div className="mt-2 flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => reviewSnippet(s.id, "approved")}
                            >
                              通过
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => reviewSnippet(s.id, "rejected")}
                            >
                              驳回
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="xl:col-span-2">
                <CardHeader>
                  <CardTitle>参数审核（结构化视图）</CardTitle>
                  <CardDescription>
                    按项目、关联对象、来源性质分层展示，避免参数“堆在一起”。
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-2 md:grid-cols-4">
                    <div className="rounded border p-3 text-sm">
                      <div className="text-muted-foreground">待审核项目数</div>
                      <div className="mt-1 text-lg font-semibold">
                        {pendingProjectStats.length}
                      </div>
                    </div>
                    <div className="rounded border p-3 text-sm">
                      <div className="text-muted-foreground">
                        待审核参数总数
                      </div>
                      <div className="mt-1 text-lg font-semibold">
                        {pendingParams.length}
                      </div>
                    </div>
                    <div className="rounded border p-3 text-sm">
                      <div className="text-muted-foreground">当前筛选结果</div>
                      <div className="mt-1 text-lg font-semibold">
                        {filteredPendingParams.length}
                      </div>
                    </div>
                    <div className="rounded border p-3 text-sm">
                      <div className="text-muted-foreground">当前维度</div>
                      <div className="mt-1 text-lg font-semibold">
                        {pendingRelationFilter === "all"
                          ? "全部"
                          : pendingRelationFilter === "company"
                            ? "公司级"
                            : "管线级"}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-2 md:grid-cols-4">
                    <Input
                      value={paramProjectFilter}
                      onChange={(e) => setParamProjectFilter(e.target.value)}
                      placeholder="按项目筛选（projectId）"
                    />
                    <select
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={pendingRelationFilter}
                      onChange={(e) =>
                        setPendingRelationFilter(
                          e.target.value as "all" | ParamRelationKind,
                        )
                      }
                    >
                      <option value="all">关联对象：全部</option>
                      <option value="company">关联对象：公司级</option>
                      <option value="pipeline">关联对象：管线级</option>
                    </select>
                    <select
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={pendingSourceFilter}
                      onChange={(e) =>
                        setPendingSourceFilter(
                          e.target.value as "all" | ParamSourceKind,
                        )
                      }
                    >
                      <option value="all">来源性质：全部</option>
                      <option value="api">来源性质：API</option>
                      <option value="llm">来源性质：大模型</option>
                      <option value="preset">来源性质：预设规则</option>
                      <option value="manual">来源性质：人工录入</option>
                      <option value="document">来源性质：文献/PDF</option>
                      <option value="other">来源性质：其他</option>
                    </select>
                    <Input
                      value={pendingKeyword}
                      onChange={(e) => setPendingKeyword(e.target.value)}
                      placeholder="关键词（参数名/来源/适应症/版本）"
                    />
                  </div>

                  {pendingProjectStats.length > 0 ? (
                    <div className="rounded border p-3">
                      <div className="mb-2 text-sm font-medium">
                        项目快速筛选
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {pendingProjectStats.map((stat) => {
                          const disabled = stat.projectId === "未指定项目";
                          const active = paramProjectFilter === stat.projectId;
                          return (
                            <Button
                              key={stat.projectId}
                              size="sm"
                              type="button"
                              variant={active ? "default" : "outline"}
                              disabled={disabled}
                              title={`最近提交 ${formatTime(stat.latestCreatedAt)}`}
                              onClick={() =>
                                setParamProjectFilter(stat.projectId)
                              }
                            >
                              {stat.projectId} · {stat.count}
                            </Button>
                          );
                        })}
                        <Button
                          size="sm"
                          type="button"
                          variant="ghost"
                          onClick={() => setParamProjectFilter("")}
                        >
                          清空项目筛选
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {Object.entries(pendingGrouped).length === 0 ? (
                    <div className="rounded border p-4 text-sm text-muted-foreground">
                      当前筛选条件下没有待审核参数。
                    </div>
                  ) : null}

                  {Object.entries(pendingGrouped).map(([project, items]) => (
                    <div key={project} className="rounded border p-3">
                      <div className="mb-2 text-sm font-semibold">
                        项目：{project} · {items.length} 条待审 · 最近提交{" "}
                        {formatTime(getLatestCreatedAt(items))}
                      </div>
                      <div className="overflow-x-auto rounded border">
                        <table className="min-w-[1500px] w-full text-left text-sm">
                          <thead className="bg-muted/40">
                            <tr>
                              <th className="px-3 py-2 font-medium">参数</th>
                              <th className="px-3 py-2 font-medium">数值</th>
                              <th className="px-3 py-2 font-medium">
                                关联对象
                              </th>
                              <th className="px-3 py-2 font-medium">
                                来源性质
                              </th>
                              <th className="px-3 py-2 font-medium">
                                逻辑类型
                              </th>
                              <th className="px-3 py-2 font-medium">
                                计算公式
                              </th>
                              <th className="px-3 py-2 font-medium">
                                来源引用
                              </th>
                              <th className="px-3 py-2 font-medium">证据</th>
                              <th className="px-3 py-2 font-medium">
                                版本/层级
                              </th>
                              <th className="px-3 py-2 font-medium">
                                提交时间
                              </th>
                              <th className="px-3 py-2 font-medium">操作</th>
                            </tr>
                          </thead>
                          <tbody>
                            {items.map((param) => {
                              const sourceKind = getParamSourceKind(
                                param.sourceType,
                              );
                              const evidenceTitle = param.evidenceDocumentId
                                ? documentTitleMap.get(
                                    param.evidenceDocumentId,
                                  ) || param.evidenceDocumentId
                                : "-";
                              return (
                                <tr
                                  key={param.id}
                                  className="border-t align-top"
                                >
                                  <td className="px-3 py-2">
                                    <div className="font-medium">
                                      {param.paramKey}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2 whitespace-nowrap">
                                    {param.valueNumber} {param.unit}
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="max-w-[250px]">
                                      {getParamRelationLabel(param)}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2">
                                    <Badge variant="outline">
                                      {SOURCE_KIND_LABEL(t)[sourceKind]}
                                    </Badge>
                                    <div className="mt-1 text-xs text-muted-foreground">
                                      {param.sourceType}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2">
                                    <Badge variant="outline">
                                      {
                                        LOGIC_KIND_LABEL(t)[
                                          getParamLogicKind(param)
                                        ]
                                      }
                                    </Badge>
                                    <div className="mt-1 text-xs text-muted-foreground max-w-[180px]">
                                      {param.logicSummary || "-"}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="max-w-[360px] whitespace-pre-wrap text-xs">
                                      {getParamFormulaText(param)}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="max-w-[220px] break-all text-xs">
                                      {param.sourceRef || "-"}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="max-w-[220px] break-all text-xs">
                                      {evidenceTitle}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2 whitespace-nowrap text-xs">
                                    {param.version} ·{" "}
                                    {PARAM_SCOPE_LABEL(t)[param.scopeLevel]}
                                  </td>
                                  <td className="px-3 py-2 whitespace-nowrap text-xs">
                                    {formatTime(param.createdAt)}
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => approveParam(param.id)}
                                      >
                                        通过并锁定
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => rejectParam(param.id)}
                                      >
                                        驳回
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>知识池审核</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid gap-2 md:grid-cols-3">
                  <select
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={knowledgeStatus}
                    onChange={(e) =>
                      setKnowledgeStatus(
                        e.target.value as typeof knowledgeStatus,
                      )
                    }
                  >
                    <option value="all">全部状态</option>
                    <option value="candidate">候选</option>
                    <option value="confirmed">已确认</option>
                    <option value="published">已发布</option>
                  </select>
                  <Input
                    value={knowledgeProjectFilter}
                    onChange={(e) => setKnowledgeProjectFilter(e.target.value)}
                    placeholder="项目ID筛选（可选）"
                  />
                  <Input
                    value={knowledgeQuery}
                    onChange={(e) => setKnowledgeQuery(e.target.value)}
                    placeholder="关键词搜索"
                  />
                </div>
                {knowledgeItems.map((item) => (
                  <div key={item.id} className="rounded border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">{item.title}</div>
                        <div className="text-xs text-muted-foreground">
                          状态：{item.status} · 贡献者：{item.contributorName} ·
                          项目：{item.projectId || "-"}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {item.status === "candidate" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => confirmKnowledge(item.id)}
                          >
                            确认
                          </Button>
                        ) : null}
                        {item.status === "confirmed" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => publishKnowledge(item.id)}
                          >
                            发布
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    <div className="mt-2 whitespace-pre-wrap text-sm">
                      {item.content}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>参数记录与审批历史</CardTitle>
                <CardDescription>
                  {loadingParams
                    ? "加载中..."
                    : `共 ${referenceParams.length} 条`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {referenceParams.slice(0, 80).map((p) => (
                  <div key={p.id} className="rounded border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">
                          {p.paramKey} · {p.valueNumber ?? "-"} {p.unit}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {PARAM_SCOPE_LABEL(t)[p.scopeLevel]} · {p.region} ·{" "}
                          {p.version} · {getParamRelationLabel(p)} · {t('common.source')}{" "}
                          {SOURCE_KIND_LABEL(t)[getParamSourceKind(p.sourceType)]}{" "}
                          · {t('common.logic')} {LOGIC_KIND_LABEL(t)[getParamLogicKind(p)]}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleLock(p.id, !p.locked)}
                        >
                          {p.locked ? "解锁" : "锁定"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => loadLogs(p.id)}
                          disabled={logLoading[p.id]}
                        >
                          {logLoading[p.id] ? "加载中..." : "审批记录"}
                        </Button>
                      </div>
                    </div>
                    {logMap[p.id]?.map((l) => (
                      <div
                        key={l.id}
                        className="mt-1 text-xs text-muted-foreground"
                      >
                        {formatTime(l.createdAt)} · {l.action} · {l.actor}
                        {l.comment ? ` · ${l.comment}` : ""}
                      </div>
                    ))}
                    <div className="mt-2 text-xs text-muted-foreground">
                      计算公式：{getParamFormulaText(p)}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="publish" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>知识发布墙</CardTitle>
                <CardDescription>
                  已发布知识展示贡献者与发布者，形成平台沉淀。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {publishedItems.slice(0, 100).map((item) => (
                  <div key={item.id} className="rounded border p-3">
                    <div className="text-sm font-medium">{item.title}</div>
                    <div className="text-xs text-muted-foreground">
                      贡献者：{item.contributorName} · 发布者：
                      {item.publishedBy || "-"} · 发布时间：
                      {formatTime(item.publishedAt)}
                    </div>
                    <div className="mt-1 whitespace-pre-wrap text-sm">
                      {item.summary || item.content}
                    </div>
                  </div>
                ))}
                {publishedItems.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    暂无已发布知识。
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
