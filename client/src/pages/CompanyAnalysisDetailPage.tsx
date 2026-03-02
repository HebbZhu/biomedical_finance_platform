import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  XCircle,
} from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { api, type Company, type CompanyAnalysis } from "@/lib/api";

const getStatusBadge = (status?: string) => {
  switch (status) {
    case "pending":
      return <Badge variant="outline">待处理</Badge>;
    case "running":
      return <Badge>运行中</Badge>;
    case "completed":
      return (
        <Badge variant="default" className="bg-green-500">
          已完成
        </Badge>
      );
    case "failed":
      return <Badge variant="destructive">失败</Badge>;
    default:
      return <Badge variant="outline">未知</Badge>;
  }
};

const toRelativeTime = (value?: string) =>
  value
    ? formatDistanceToNow(new Date(value), { addSuffix: true, locale: zhCN })
    : "-";

const renderJsonPanel = (data: unknown, emptyText: string) => {
  if (
    !data ||
    (typeof data === "object" &&
      Object.keys(data as Record<string, unknown>).length === 0)
  ) {
    return (
      <div className="py-8 text-center text-muted-foreground">{emptyText}</div>
    );
  }
  return (
    <ScrollArea className="h-[500px] rounded-md border">
      <pre className="p-4 text-sm">{JSON.stringify(data, null, 2)}</pre>
    </ScrollArea>
  );
};

export default function CompanyAnalysisDetailPage() {
  const [, setLocation] = useLocation();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState<
    (CompanyAnalysis & { company: Company }) | null
  >(null);

  useEffect(() => {
    const run = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const result = await api.getCompanyAnalysis(id);
        setAnalysis(result);
      } catch {
        toast({
          title: "加载失败",
          description: "无法加载企业分析详情",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };
    void run();
  }, [id, toast]);

  const sourceList = useMemo(() => {
    if (!analysis?.sources) return [];
    return Array.isArray(analysis.sources)
      ? analysis.sources
      : [analysis.sources];
  }, [analysis?.sources]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="container mx-auto max-w-[1600px] py-6">
          <div className="flex items-center justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!analysis) {
    return (
      <DashboardLayout>
        <div className="container mx-auto max-w-[1600px] py-6">
          <div className="py-12 text-center">
            <FileText className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
            <p className="mb-4 text-muted-foreground">分析不存在</p>
            <Button onClick={() => setLocation("/app/companies")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回列表
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-[1600px] space-y-6 py-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Button variant="outline" onClick={() => setLocation("/app/companies")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回
            </Button>
            <div>
              <h1 className="flex items-center gap-2 text-3xl font-bold">
                <Building2 className="h-8 w-8" />
                {analysis.company?.name || "企业分析"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">企业分析详情</p>
            </div>
          </div>

          <Button
            onClick={() =>
              toast({
                title: "下载中",
                description: "分析报告下载功能将在下一版本开放",
              })
            }
          >
            <Download className="mr-2 h-4 w-4" />
            下载报告
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>分析概览</CardTitle>
                <CardDescription>分析ID: {analysis.id}</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {getStatusBadge(analysis.status)}
                {analysis.status === "completed" ? (
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                ) : null}
                {analysis.status === "failed" ? (
                  <XCircle className="h-5 w-5 text-red-500" />
                ) : null}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="mb-1 text-sm text-muted-foreground">状态</p>
                <p className="font-medium">{analysis.status || "-"}</p>
              </div>
              <div>
                <p className="mb-1 text-sm text-muted-foreground">创建时间</p>
                <p className="inline-flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {toRelativeTime(analysis.createdAt)}
                </p>
              </div>
              <div>
                <p className="mb-1 text-sm text-muted-foreground">处理耗时</p>
                <p className="inline-flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {analysis.processingTimeMs
                    ? `${analysis.processingTimeMs} ms`
                    : "-"}
                </p>
              </div>
              <div>
                <p className="mb-1 text-sm text-muted-foreground">LLM Tokens</p>
                <p className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-4 w-4" />
                  {analysis.llmTokensUsed ?? "-"}
                </p>
              </div>
            </div>

            {analysis.errorMessage ? (
              <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-medium text-red-600">错误信息</p>
                <p className="mt-1 text-sm text-red-500">
                  {analysis.errorMessage}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">概览</TabsTrigger>
            <TabsTrigger value="business">业务信息</TabsTrigger>
            <TabsTrigger value="tech">技术信息</TabsTrigger>
            <TabsTrigger value="market">市场信息</TabsTrigger>
            <TabsTrigger value="risk">风险信息</TabsTrigger>
            <TabsTrigger value="sources">数据源</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Card>
              <CardHeader>
                <CardTitle>分析摘要</CardTitle>
              </CardHeader>
              <CardContent>
                {analysis.oneLineSummary ? (
                  <p className="text-lg">{analysis.oneLineSummary}</p>
                ) : (
                  <div className="py-8 text-center text-muted-foreground">
                    暂无概览信息
                  </div>
                )}

                {analysis.matchedTechPath || analysis.newTagCandidates ? (
                  <div className="mt-6">
                    <Separator className="my-4" />
                    <h4 className="mb-3 font-medium">补充字段</h4>
                    <div className="space-y-2 rounded-md border p-4 text-sm">
                      {analysis.matchedTechPath ? (
                        <p>matchedTechPath: {analysis.matchedTechPath}</p>
                      ) : null}
                      {analysis.newTagCandidates ? (
                        <p>newTagCandidates: {analysis.newTagCandidates}</p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="business">
            <Card>
              <CardHeader>
                <CardTitle>业务信息</CardTitle>
              </CardHeader>
              <CardContent>
                {renderJsonPanel(analysis.businessInfo, "暂无业务信息")}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tech">
            <Card>
              <CardHeader>
                <CardTitle>技术信息</CardTitle>
              </CardHeader>
              <CardContent>
                {renderJsonPanel(analysis.techInfo, "暂无技术信息")}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="market">
            <Card>
              <CardHeader>
                <CardTitle>市场信息</CardTitle>
              </CardHeader>
              <CardContent>
                {renderJsonPanel(analysis.marketInfo, "暂无市场信息")}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="risk">
            <Card>
              <CardHeader>
                <CardTitle>风险信息</CardTitle>
              </CardHeader>
              <CardContent>
                {renderJsonPanel(analysis.riskInfo, "暂无风险信息")}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sources">
            <Card>
              <CardHeader>
                <CardTitle>数据源</CardTitle>
              </CardHeader>
              <CardContent>
                {sourceList.length > 0 ? (
                  <div className="space-y-4">
                    {sourceList.map((source, index) => (
                      <Card key={index}>
                        <CardContent className="pt-6">
                          <pre className="text-sm">
                            {JSON.stringify(source, null, 2)}
                          </pre>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-muted-foreground">
                    暂无数据源
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
