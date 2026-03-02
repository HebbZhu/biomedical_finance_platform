import React, { useState, useMemo } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
  Cell,
  ScatterChart,
  Scatter,
  ZAxis,
} from "recharts";
import { useLanguage } from "@/contexts/LanguageContext";

interface FinancialAnalysisCardProps {
  project: any;
}

export const FinancialAnalysisCard: React.FC<FinancialAnalysisCardProps> = ({
  project,
}) => {
  const [activeTab, setActiveTab] = useState<
    "cashflow" | "rnpv" | "sensitivity"
  >("cashflow");
  const { language } = useLanguage();

  // Extract data from project
  const pipelineResults = project.pipeline_results || [];

  // Backend stores most numeric outputs (cash flows, rNPV, sensitivity) in USD.
  // This card displays values in USD millions for readability.
  const toMillion = (usd: number) => usd / 1_000_000;

  const formatMillionAmount = (million: number, fractionDigits = 1) => {
    if (!Number.isFinite(million)) return "-";
    const abs = Math.abs(million);
    const sign = million < 0 ? "-" : "";
    if (language === "zh-CN") {
      if (abs >= 100) {
        return `${sign}$${(abs / 100).toLocaleString("zh-CN", {
          minimumFractionDigits: fractionDigits,
          maximumFractionDigits: fractionDigits,
        })}亿`;
      }
      return `${sign}$${abs.toLocaleString("zh-CN", {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      })}百万`;
    }
    return `${sign}$${abs.toLocaleString("en-US", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    })}M`;
  };

  const localizeSensitivityLabel = (label: string) => {
    if (language !== "zh-CN") return label;
    return label.replace(/^Price\s*/i, "定价 ").replace(/^Cost\s*/i, "成本 ");
  };

  // 1. Aggregate Cash Flows (Sum of all pipelines)
  const cashFlowData = useMemo(() => {
    if (!pipelineResults.length) return [];

    const yearMap: Record<string, number> = {};
    pipelineResults.forEach((p: any) => {
      if (p.cash_flows) {
        p.cash_flows.forEach((cf: any) => {
          const fcf = cf.freeCashFlow ?? cf.free_cash_flow ?? 0;
          yearMap[cf.year] = (yearMap[cf.year] || 0) + fcf;
        });
      }
    });

    const data = Object.entries(yearMap)
      .map(([year, value]) => ({
        year,
        value: Math.round(toMillion(value) * 100) / 100,
      }))
      .sort((a, b) => parseInt(a.year) - parseInt(b.year));

    return data;
  }, [pipelineResults]);

  // 2. Cumulative rNPV Data
  const rnpvData = useMemo(() => {
    if (!pipelineResults.length) return [];
    let cumulative = 0;
    return pipelineResults.map((p: any) => {
      cumulative += p.rnpv || 0;
      return {
        name: p.indication_name || p.pipeline_name,
        value: Math.round(toMillion(p.rnpv || 0) * 100) / 100,
        cumulative: Math.round(toMillion(cumulative) * 100) / 100,
      };
    });
  }, [pipelineResults]);

  // 3. Sensitivity Data (Aggregated or First Pipeline)
  const sensitivityData = useMemo(() => {
    if (!pipelineResults.length) return [];

    // Aggregate sensitivity analysis from all pipelines
    // This assumes all pipelines have the same sensitivity structure (Price/Cost factors)
    const aggregatedSensitivity: Record<
      string,
      { value: number; base: number }
    > = {};

    pipelineResults.forEach((p: any) => {
      if (p.sensitivity_analysis) {
        p.sensitivity_analysis.forEach((s: any) => {
          const key = `${s.parameter} ${s.change}`;
          if (!aggregatedSensitivity[key]) {
            aggregatedSensitivity[key] = { value: 0, base: 0 };
          }
          aggregatedSensitivity[key].value += s.rnpv || 0;
          aggregatedSensitivity[key].base += p.rnpv || 0;
        });
      }
    });

    return Object.entries(aggregatedSensitivity).map(([name, data]) => ({
      name: localizeSensitivityLabel(name),
      value: Math.round(toMillion(data.value) * 100) / 100,
      base: Math.round(toMillion(data.base) * 100) / 100,
    }));
  }, [language, pipelineResults]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base font-medium">
              财务预测与敏感性分析
            </CardTitle>
            <CardDescription>
              基于当前参数的未来现金流预测与风险分析
            </CardDescription>
          </div>
          <div className="flex bg-muted rounded-lg p-1">
            <Button
              variant={activeTab === "cashflow" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 text-xs"
              onClick={() => setActiveTab("cashflow")}
            >
              现金流预测
            </Button>
            <Button
              variant={activeTab === "rnpv" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 text-xs"
              onClick={() => setActiveTab("rnpv")}
            >
              管线贡献
            </Button>
            <Button
              variant={activeTab === "sensitivity" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 text-xs"
              onClick={() => setActiveTab("sensitivity")}
            >
              敏感性分析
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {!pipelineResults.length ? (
          <div className="text-sm text-muted-foreground py-10 text-center">
            暂无管线计算结果（请先完成估值计算）。
          </div>
        ) : (
          <div className="h-[300px] w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              {activeTab === "cashflow" ? (
                <AreaChart data={cashFlowData}>
                  <defs>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f0f0f0"
                  />
                  <XAxis
                    dataKey="year"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "#888" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) =>
                      formatMillionAmount(Number(value), 0)
                    }
                    tick={{ fontSize: 12, fill: "#888" }}
                  />
                  <Tooltip
                    formatter={(value: number) => [
                      formatMillionAmount(Number(value), 2),
                      "自由现金流",
                    ]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "none",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                    }}
                  />
                  <ReferenceLine y={0} stroke="#000" strokeOpacity={0.1} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorValue)"
                  />
                </AreaChart>
              ) : activeTab === "rnpv" ? (
                <BarChart data={rnpvData} layout="vertical">
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#f0f0f0"
                  />
                  <XAxis type="number" hide />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={100}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip
                    formatter={(value: number) => [
                      formatMillionAmount(Number(value), 2),
                      "rNPV",
                    ]}
                    cursor={{ fill: "transparent" }}
                  />
                  <Bar
                    dataKey="value"
                    fill="#3b82f6"
                    radius={[0, 4, 4, 0]}
                    barSize={30}
                  >
                    {rnpvData.map((_entry: any, index: number) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b"][
                            index % 4
                          ]
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <BarChart data={sensitivityData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f0f0f0"
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "#888" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    domain={["auto", "auto"]}
                    tickFormatter={(value) =>
                      formatMillionAmount(Number(value), 0)
                    }
                  />
                  <Tooltip
                    formatter={(value: number) => [
                      formatMillionAmount(Number(value), 2),
                      "rNPV",
                    ]}
                  />
                  <ReferenceLine
                    y={sensitivityData[0]?.base}
                    stroke="red"
                    strokeDasharray="3 3"
                    label={language === "zh-CN" ? "基准情景" : "Base Case"}
                  />
                  <Bar dataKey="value" fill="#8884d8" barSize={40}>
                    {sensitivityData.map((entry: any, index: number) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.value >= entry.base ? "#10b981" : "#ef4444"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
