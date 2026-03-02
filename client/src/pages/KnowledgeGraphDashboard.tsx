import React, { useEffect, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Building2,
  FlaskConical,
  Syringe,
  TrendingUp,
  Search,
  Plus,
  LayoutDashboard,
  Database,
  Network,
  Activity,
  ArrowUpRight,
  Users,
} from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function KnowledgeGraphDashboard() {
  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ["kg-overview"],
    queryFn: api.getKnowledgeGraphOverview,
  });

  const { data: network, isLoading: networkLoading } = useQuery({
    queryKey: ["kg-network"],
    queryFn: () => api.getKnowledgeGraphNetwork({ limit: 50 }),
  });

  const { data: drugs, isLoading: drugsLoading } = useQuery({
    queryKey: ["drugs-list"],
    queryFn: () => api.listDrugs({ limit: 10 }),
  });

  const { data: companies, isLoading: companiesLoading } = useQuery({
    queryKey: ["companies-list"],
    queryFn: () => api.listCompanies({ limit: 10 }),
  });

  const { data: trials, isLoading: trialsLoading } = useQuery({
    queryKey: ["trials-list"],
    queryFn: () => api.listClinicalTrials({ limit: 10 }),
  });

  const { data: externalTrials, isLoading: externalTrialsLoading } = useQuery({
    queryKey: ["external-trials-list"],
    queryFn: () => api.listExternalClinicalTrials({ limit: 10 }),
  });

  const displayTrials = (trials?.clinicalTrials?.length
    ? trials.clinicalTrials
    : (externalTrials?.items ?? []).map((item: any) => ({
        id: item.nct_id,
        phase: item.phase,
        indication: Array.isArray(item.conditions)
          ? item.conditions[0]
          : item.brief_title,
        status: item.overall_status,
        drug: {
          standardName:
            Array.isArray(item.interventions) && item.interventions.length > 0
              ? item.interventions[0]?.name
              : undefined,
        },
        sponsor: { name: item.lead_sponsor },
      }))) as any[];
  const combinedTrialsLoading = trialsLoading && externalTrialsLoading;

  const { data: transactions, isLoading: transactionsLoading } = useQuery({
    queryKey: ["transactions-list"],
    queryFn: () => api.listTransactions({ limit: 10 }),
  });

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              生物医药智能平台
            </h1>
            <p className="text-muted-foreground mt-1">
              知识图谱驱动的生物医药企业分析与管线管理平台
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              添加数据
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-500" />
                企业
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">
                {overviewLoading ? "..." : overview?.overview.companies}
              </div>
              <p className="text-xs text-muted-foreground mt-1">生物医药企业</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-purple-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-purple-500" />
                药物/管线
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-600">
                {overviewLoading ? "..." : overview?.overview.drugs}
              </div>
              <p className="text-xs text-muted-foreground mt-1">在研药物管线</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-green-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Syringe className="w-4 h-4 text-green-500" />
                临床试验
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">
                {overviewLoading ? "..." : overview?.overview.clinicalTrials}
              </div>
              <p className="text-xs text-muted-foreground mt-1">临床研究项目</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-orange-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-orange-500" />
                交易
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-600">
                {overviewLoading ? "..." : overview?.overview.transactions}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                许可/并购交易
              </p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <LayoutDashboard className="w-4 h-4" />
              概览
            </TabsTrigger>
            <TabsTrigger value="graph" className="flex items-center gap-2">
              <Network className="w-4 h-4" />
              知识图谱
            </TabsTrigger>
            <TabsTrigger value="entities" className="flex items-center gap-2">
              <Database className="w-4 h-4" />
              实体管理
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="w-5 h-5" />
                    企业列表
                  </CardTitle>
                  <CardDescription>生物医药企业概览</CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    {companiesLoading ? (
                      <div className="text-center py-8 text-muted-foreground">
                        加载中...
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {companies?.companies?.map((company: any) => (
                          <div
                            key={company.id}
                            className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted transition-colors"
                          >
                            <div>
                              <div className="font-medium">{company.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {company.stockCode
                                  ? `${company.stockExchange}:${company.stockCode}`
                                  : company.industry}
                              </div>
                            </div>
                            <Link href={`/app/companies/${company.id}`}>
                              <Button variant="ghost" size="sm">
                                <ArrowUpRight className="w-4 h-4" />
                              </Button>
                            </Link>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FlaskConical className="w-5 h-5" />
                    药物管线
                  </CardTitle>
                  <CardDescription>在研药物管线</CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    {drugsLoading ? (
                      <div className="text-center py-8 text-muted-foreground">
                        加载中...
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {drugs?.drugs?.map((drug: any) => (
                          <div
                            key={drug.id}
                            className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted transition-colors"
                          >
                            <div>
                              <div className="font-medium flex items-center gap-2">
                                {drug.standardName}
                                {drug.company && (
                                  <Badge variant="outline" className="text-xs">
                                    {drug.company.name}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
                                {drug.targets?.slice(0, 2).map((t: string) => (
                                  <Badge
                                    key={t}
                                    variant="secondary"
                                    className="text-xs"
                                  >
                                    {t}
                                  </Badge>
                                ))}
                                {drug.indications
                                  ?.slice(0, 2)
                                  .map((i: string) => (
                                    <span
                                      key={i}
                                      className="text-muted-foreground"
                                    >
                                      {i}
                                    </span>
                                  ))}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Syringe className="w-5 h-5" />
                    临床试验
                  </CardTitle>
                  <CardDescription>临床研究进展</CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    {combinedTrialsLoading ? (
                      <div className="text-center py-8 text-muted-foreground">
                        加载中...
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {displayTrials.map((trial: any) => (
                          <div
                            key={trial.id}
                            className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted transition-colors"
                          >
                            <div>
                              <div className="font-medium flex items-center gap-2">
                                <Badge
                                  variant={
                                    trial.status === "COMPLETED"
                                      ? "default"
                                      : "secondary"
                                  }
                                >
                                  {trial.phase}
                                </Badge>
                                {trial.indication}
                              </div>
                              <div className="text-xs text-muted-foreground mt-1">
                                {trial.drug?.standardName} ·{" "}
                                {trial.sponsor?.name}
                              </div>
                            </div>
                            <Badge variant="outline">{trial.status}</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5" />
                    交易记录
                  </CardTitle>
                  <CardDescription>许可与并购</CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    {transactionsLoading ? (
                      <div className="text-center py-8 text-muted-foreground">
                        加载中...
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {transactions?.transactions?.map((trans: any) => (
                          <div
                            key={trans.id}
                            className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted transition-colors"
                          >
                            <div>
                              <div className="font-medium">
                                {trans.description}
                              </div>
                              <div className="text-xs text-muted-foreground mt-1">
                                {trans.seller?.name} → {trans.buyer?.name}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono font-bold text-orange-600">
                                {trans.amount}M {trans.currency}
                              </div>
                              <Badge variant="outline" className="text-xs">
                                {trans.transactionType}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="graph" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Network className="w-5 h-5" />
                  知识图谱可视化
                </CardTitle>
                <CardDescription>实体关系网络</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="border rounded-lg p-8 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-950/20 dark:to-purple-950/20">
                  {networkLoading ? (
                    <div className="text-center py-12 text-muted-foreground">
                      加载知识图谱中...
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="text-center p-4 bg-white dark:bg-gray-800 rounded-lg shadow-sm">
                          <div className="text-2xl font-bold text-blue-600">
                            {network?.nodes?.length || 0}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            实体节点
                          </div>
                        </div>
                        <div className="text-center p-4 bg-white dark:bg-gray-800 rounded-lg shadow-sm">
                          <div className="text-2xl font-bold text-purple-600">
                            {network?.links?.length || 0}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            关系连接
                          </div>
                        </div>
                        <div className="text-center p-4 bg-white dark:bg-gray-800 rounded-lg shadow-sm">
                          <div className="text-2xl font-bold text-green-600">
                            4
                          </div>
                          <div className="text-sm text-muted-foreground">
                            实体类型
                          </div>
                        </div>
                        <div className="text-center p-4 bg-white dark:bg-gray-800 rounded-lg shadow-sm">
                          <div className="text-2xl font-bold text-orange-600">
                            6+
                          </div>
                          <div className="text-sm text-muted-foreground">
                            关系类型
                          </div>
                        </div>
                      </div>

                      <div className="border-t pt-6">
                        <h3 className="text-lg font-semibold mb-4">
                          实体类型分布
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg border border-blue-200 dark:border-blue-800">
                            <div className="flex items-center gap-2">
                              <Building2 className="w-5 h-5 text-blue-600" />
                              <span className="font-medium">企业</span>
                            </div>
                          </div>
                          <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-lg border border-purple-200 dark:border-purple-800">
                            <div className="flex items-center gap-2">
                              <FlaskConical className="w-5 h-5 text-purple-600" />
                              <span className="font-medium">药物</span>
                            </div>
                          </div>
                          <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-lg border border-green-200 dark:border-green-800">
                            <div className="flex items-center gap-2">
                              <Syringe className="w-5 h-5 text-green-600" />
                              <span className="font-medium">临床试验</span>
                            </div>
                          </div>
                          <div className="p-3 bg-orange-100 dark:bg-orange-900/30 rounded-lg border border-orange-200 dark:border-orange-800">
                            <div className="flex items-center gap-2">
                              <TrendingUp className="w-5 h-5 text-orange-600" />
                              <span className="font-medium">交易</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-6 p-4 bg-white dark:bg-gray-800 rounded-lg border">
                        <h3 className="text-sm font-semibold mb-3 text-muted-foreground">
                          核心价值
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Activity className="w-4 h-4 text-blue-500" />
                              <span className="font-medium">实体精准识别</span>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              企业、药物等多实体统一管理，支持别名识别
                            </p>
                          </div>
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Network className="w-4 h-4 text-purple-500" />
                              <span className="font-medium">关系网络分析</span>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              构建企业-药物-临床-交易的完整知识图谱
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="entities" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>实体管理中心</CardTitle>
                <CardDescription>
                  统一管理生物医药领域的各类实体数据
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Link href="/app/companies">
                    <div className="p-6 border rounded-lg hover:bg-muted transition-colors cursor-pointer">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                          <Building2 className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                          <h3 className="font-semibold">企业管理</h3>
                          <p className="text-sm text-muted-foreground">
                            生物医药企业信息管理
                          </p>
                        </div>
                      </div>
                    </div>
                  </Link>

                  <div className="p-6 border rounded-lg hover:bg-muted transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                        <FlaskConical className="w-6 h-6 text-purple-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold">药物管线</h3>
                        <p className="text-sm text-muted-foreground">
                          在研药物与管线管理
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 border rounded-lg hover:bg-muted transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-lg">
                        <Syringe className="w-6 h-6 text-green-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold">临床试验</h3>
                        <p className="text-sm text-muted-foreground">
                          临床研究项目管理
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 border rounded-lg hover:bg-muted transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
                        <TrendingUp className="w-6 h-6 text-orange-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold">交易记录</h3>
                        <p className="text-sm text-muted-foreground">
                          许可与并购交易管理
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
