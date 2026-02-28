import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

interface BassCurveChartProps {
  launchYear: number;
  peakSales: number;
  p?: number; // Innovation coefficient (optional, default 0.03)
  q?: number; // Imitation coefficient (optional, default 0.38)
}

export function BassCurveChart({
  launchYear,
  peakSales,
  p = 0.03,
  q = 0.38,
}: BassCurveChartProps) {
  const data = useMemo(() => {
    const points = [];
    for (let t = 1; t <= 15; t++) {
      // Bass Model Formula: F(t) = (1 - e^-(p+q)t) / (1 + (q/p)e^-(p+q)t)
      const exponent = Math.exp(-(p + q) * t);
      const adoption = (1 - exponent) / (1 + (q / p) * exponent);

      points.push({
        year: launchYear + t - 1,
        revenue: peakSales * adoption,
        adoption: adoption * 100,
      });
    }
    return points;
  }, [launchYear, peakSales, p, q]);

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="year"
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
          />
          <YAxis
            yAxisId="left"
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            tickFormatter={(value) => `$${(value / 1000000).toFixed(0)}M`}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            tickFormatter={(value) => `${value}%`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "hsl(var(--card))",
              borderColor: "hsl(var(--border))",
              color: "hsl(var(--foreground))",
            }}
            formatter={(value: number, name: string) => {
              if (name === "revenue")
                return [`$${(value / 1000000).toFixed(1)}M`, "预测收入"];
              return [`${value.toFixed(1)}%`, "市场渗透率"];
            }}
          />
          <Legend />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="revenue"
            name="revenue"
            stroke="hsl(var(--primary))"
            strokeWidth={2}
            dot={false}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="adoption"
            name="adoption"
            stroke="hsl(var(--chart-2))"
            strokeWidth={2}
            strokeDasharray="5 5"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <div className="text-center text-sm text-muted-foreground mt-2">
        S 型市场增长曲线 (Bass Diffusion Model)
      </div>
    </div>
  );
}
