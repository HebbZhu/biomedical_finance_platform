import React from "react";
import {
  ResponsiveContainer,
  FunnelChart as RechartsFunnelChart,
  Funnel,
  LabelList,
  Tooltip,
  Cell,
} from "recharts";

interface FunnelChartProps {
  data: {
    stage: string;
    value: number;
    label: string;
  }[];
}

export function FunnelChart({ data }: FunnelChartProps) {
  // 预定义颜色
  const COLORS = [
    "hsl(var(--chart-1))",
    "hsl(var(--chart-2))",
    "hsl(var(--chart-3))",
    "hsl(var(--chart-4))",
    "hsl(var(--chart-5))",
  ];

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RechartsFunnelChart>
          <Tooltip
            formatter={(value: number) => [`${value.toFixed(1)}%`, "存活率"]}
            contentStyle={{
              backgroundColor: "hsl(var(--card))",
              borderColor: "hsl(var(--border))",
              color: "hsl(var(--foreground))",
            }}
          />
          <Funnel dataKey="value" data={data} isAnimationActive>
            <LabelList
              position="right"
              fill="hsl(var(--foreground))"
              stroke="none"
              dataKey="label"
            />
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={COLORS[index % COLORS.length]}
              />
            ))}
          </Funnel>
        </RechartsFunnelChart>
      </ResponsiveContainer>
      <div className="text-center text-sm text-muted-foreground mt-2">
        临床阶段存活率漏斗 (基于行业基准)
      </div>
    </div>
  );
}
