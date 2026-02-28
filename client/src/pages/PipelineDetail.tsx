import React from "react";
import { useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatUsdHumanByLanguage } from "@/lib/moneyDisplay";
import {
  ArrowLeft,
  Activity,
  Users,
  Target,
  Microscope,
  TrendingUp,
  AlertCircle,
  FileText,
  GitBranch,
  BarChart2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  ZAxis,
  Cell,
} from "recharts";

// Mock data for deep dive (to be replaced by API)
const MOCK_CLINICAL_DATA = {
  trial_id: "NCT04567890",
  phase: "Phase 3",
  status: "Recruiting",
  enrollment: 450,
  primary_endpoint: "PFS (Progression-Free Survival)",
  secondary_endpoints: ["OS", "ORR", "DoR"],
  sites: 120,
  start_date: "2023-05-15",
  est_completion: "2025-12-30",
};

const MOCK_COMPETITORS = [
  {
    name: "Keytruda",
    company: "Merck",
    phase: "Marketed",
    mechanism: "PD-1",
    efficacy: 85,
    safety: 90,
    market_share: 45,
  },
  {
    name: "Opdivo",
    company: "BMS",
    phase: "Marketed",
    mechanism: "PD-1",
    efficacy: 82,
    safety: 88,
    market_share: 30,
  },
  {
    name: "Tecentriq",
    company: "Roche",
    phase: "Marketed",
    mechanism: "PD-L1",
    efficacy: 80,
    safety: 92,
    market_share: 15,
  },
  {
    name: "Our Drug",
    company: "Self",
    phase: "Phase 3",
    mechanism: "Novel",
    efficacy: 88,
    safety: 95,
    market_share: 0,
  }, // Projected
];

export default function PipelineDetail() {
  const [match, params] = useRoute("/project/:taskId/pipeline/:pipelineIndex");
  const { formatAmount } = useCurrency();
  const { language } = useLanguage();

  const { data: tasks } = useQuery({
    queryKey: ["valuationTasks"],
    queryFn: api.getTasks,
  });

  const project = tasks?.find((t: any) => t.task_id === params?.taskId);
  const pipelineIndex = parseInt(params?.pipelineIndex || "0");
  const pipeline = project?.inputs?.pipelines?.[pipelineIndex];

  if (!project || !pipeline) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-xl font-semibold mb-2">未找到管线数据</h2>
            <Link href="/">
              <Button>返回首页</Button>
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Calculate rNPV for this pipeline
  const pipelineRNPV =
    pipeline.indications.reduce((sum: number, ind: any) => {
      const peakSales =
        ind.params.target_patients *
        ind.params.price_per_patient *
        (ind.params.peak_market_share / 100);
      const pos =
        ind.params.pos_p1 *
        ind.params.pos_p2 *
        ind.params.pos_p3 *
        ind.params.pos_nda;
      return sum + peakSales * pos * 3;
    }, 0) / 1000000;

  return (
    <DashboardLayout>
      <div className="flex flex-col h-screen overflow-hidden bg-background">
        {/* Header */}
        <div className="flex-none px-6 py-4 border-b bg-card/50 backdrop-blur z-10">
          <div className="flex items-center gap-4 mb-4">
            <Link href="/">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
                {pipeline.name}
                <Badge variant="secondary" className="text-sm font-normal">
                  {pipeline.indications[0]?.phase || "Pre-clinical"}
                </Badge>
              </h1>
              <div className="text-sm text-muted-foreground mt-1">
                所属项目: {project.inputs?.company_name || "未命名项目"}
              </div>
            </div>
            <div className="ml-auto flex items-center gap-6">
              <div className="text-right">
                <div className="text-xs text-muted-foreground">
                  管线估值 (rNPV)
                </div>
                <div className="text-2xl font-bold text-primary">
                  {formatUsdHumanByLanguage(pipelineRNPV * 1_000_000, language)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-muted-foreground">预计上市</div>
                <div className="text-xl font-semibold">
                  {pipeline.indications[0]?.params.launch_year || "N/A"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <ScrollArea className="flex-1">
          <div className="p-6 space-y-8 max-w-7xl mx-auto">
            {/* 1. Clinical Data Deep Dive */}
            <section>
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                临床试验详情 (Clinical Deep Dive)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      当前试验
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {MOCK_CLINICAL_DATA.trial_id}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {MOCK_CLINICAL_DATA.phase} • {MOCK_CLINICAL_DATA.status}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      主要终点
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-lg font-semibold">
                      {MOCK_CLINICAL_DATA.primary_endpoint}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Secondary:{" "}
                      {MOCK_CLINICAL_DATA.secondary_endpoints.join(", ")}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      入组进度
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-end gap-2">
                      <div className="text-2xl font-bold">
                        {MOCK_CLINICAL_DATA.enrollment}
                      </div>
                      <div className="text-sm text-muted-foreground mb-1">
                        patients enrolled
                      </div>
                    </div>
                    <div className="w-full bg-secondary h-2 rounded-full mt-2 overflow-hidden">
                      <div
                        className="bg-primary h-full rounded-full"
                        style={{ width: "65%" }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>Start: {MOCK_CLINICAL_DATA.start_date}</span>
                      <span>Est. End: {MOCK_CLINICAL_DATA.est_completion}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </section>

            {/* 2. Competitor Analysis */}
            <section>
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                竞品格局分析 (Competitive Landscape)
              </h2>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle>疗效 vs 安全性 (Efficacy vs Safety)</CardTitle>
                    <CardDescription>
                      基于临床数据的相对定位分析
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart
                        margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                      >
                        <CartesianGrid />
                        <XAxis
                          type="number"
                          dataKey="safety"
                          name="Safety Score"
                          unit=""
                          domain={[70, 100]}
                          label={{ value: "Safety Score", position: "bottom" }}
                        />
                        <YAxis
                          type="number"
                          dataKey="efficacy"
                          name="Efficacy Score"
                          unit=""
                          domain={[70, 100]}
                          label={{
                            value: "Efficacy Score",
                            angle: -90,
                            position: "left",
                          }}
                        />
                        <ZAxis
                          type="number"
                          dataKey="market_share"
                          range={[100, 1000]}
                          name="Market Share"
                        />
                        <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                        <Legend />
                        <Scatter
                          name="Competitors"
                          data={MOCK_COMPETITORS}
                          fill="#8884d8"
                        >
                          {MOCK_COMPETITORS.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={
                                entry.name === "Our Drug"
                                  ? "#ef4444"
                                  : "#3b82f6"
                              }
                            />
                          ))}
                        </Scatter>
                      </ScatterChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>竞品列表</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {MOCK_COMPETITORS.map((comp, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between p-2 rounded-lg border bg-card/50"
                        >
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              {comp.name}
                              {comp.name === "Our Drug" && (
                                <Badge className="h-5 text-[10px]">You</Badge>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {comp.company} • {comp.mechanism}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-bold">
                              {comp.phase}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Share: {comp.market_share}%
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </section>

            {/* 3. Detailed Valuation Model */}
            <section>
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <BarChart2 className="h-5 w-5 text-primary" />
                详细估值模型 (Valuation Model)
              </h2>
              <Tabs defaultValue="cashflow">
                <TabsList>
                  <TabsTrigger value="cashflow">现金流预测</TabsTrigger>
                  <TabsTrigger value="assumptions">关键假设</TabsTrigger>
                </TabsList>
                <TabsContent value="cashflow" className="mt-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              { year: "2024", revenue: 0, cost: -50, net: -50 },
                              { year: "2025", revenue: 0, cost: -80, net: -80 },
                              {
                                year: "2026",
                                revenue: 0,
                                cost: -120,
                                net: -120,
                              },
                              {
                                year: "2027",
                                revenue: 150,
                                cost: -60,
                                net: 90,
                              },
                              {
                                year: "2028",
                                revenue: 400,
                                cost: -80,
                                net: 320,
                              },
                              {
                                year: "2029",
                                revenue: 650,
                                cost: -100,
                                net: 550,
                              },
                              {
                                year: "2030",
                                revenue: 800,
                                cost: -120,
                                net: 680,
                              },
                            ]}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis dataKey="year" />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            <Bar
                              dataKey="revenue"
                              name="Revenue"
                              fill="#22c55e"
                            />
                            <Bar
                              dataKey="cost"
                              name="R&D/COGS"
                              fill="#ef4444"
                            />
                            <Bar
                              dataKey="net"
                              name="Net Cash Flow"
                              fill="#3b82f6"
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
                <TabsContent value="assumptions" className="mt-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                        {pipeline.indications.map((ind: any, i: number) => (
                          <React.Fragment key={i}>
                            <div className="space-y-1">
                              <div className="text-sm text-muted-foreground">
                                Target Patients
                              </div>
                              <div className="text-lg font-medium">
                                {ind.params.target_patients.toLocaleString()}
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="text-sm text-muted-foreground">
                                Price / Patient
                              </div>
                              <div className="text-lg font-medium">
                                {formatAmount(ind.params.price_per_patient)}
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="text-sm text-muted-foreground">
                                Peak Share
                              </div>
                              <div className="text-lg font-medium">
                                {ind.params.peak_market_share}%
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="text-sm text-muted-foreground">
                                Launch Year
                              </div>
                              <div className="text-lg font-medium">
                                {ind.params.launch_year}
                              </div>
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </section>
          </div>
        </ScrollArea>
      </div>
    </DashboardLayout>
  );
}
