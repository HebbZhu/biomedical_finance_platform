import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness, Building2, Target, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";

export default function InvestmentDashboardPage() {
  const { t } = useLanguage();

  const overviewQuery = useQuery({
    queryKey: ["investment-attraction-overview"],
    queryFn: () => api.getInvestmentAttractionOverview(),
  });

  const projectsQuery = useQuery({
    queryKey: ["investment-dashboard-projects"],
    queryFn: () => api.listInvestmentProjects(),
  });

  const wonCount = useMemo(() => {
    const row = overviewQuery.data?.statusDistribution.find((item) => item.status === "won");
    return row?.count ?? 0;
  }, [overviewQuery.data?.statusDistribution]);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("investmentAttraction.dashboard.title", "招商概览")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "investmentAttraction.dashboard.subtitle",
            "统一查看画像规模、项目进展与转化结果，支撑招商执行决策。",
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4 text-blue-600" />
              {t("investmentAttraction.dashboard.profileCount", "画像模板数")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold text-blue-600">
              {overviewQuery.data?.profileCount ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BriefcaseBusiness className="h-4 w-4 text-emerald-600" />
              {t("investmentAttraction.dashboard.projectCount", "招商项目数")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold text-emerald-600">
              {overviewQuery.data?.projectCount ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-purple-600" />
              {t("investmentAttraction.dashboard.wonCount", "已转化项目")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold text-purple-600">{wonCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {t("investmentAttraction.dashboard.statusDistribution", "项目状态分布")}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overviewQuery.data?.statusDistribution ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="status" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {t("investmentAttraction.dashboard.latestProjects", "最新项目")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(projectsQuery.data?.items.length ?? 0) === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t("investmentAttraction.dashboard.noProjects", "暂无招商项目")}
              </p>
            ) : (
              projectsQuery.data?.items.slice(0, 8).map((project) => (
                <div key={project.id} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium">{project.name}</p>
                      <p className="text-xs text-muted-foreground">
                        <Building2 className="mr-1 inline h-3 w-3" />
                        {project.company.name}
                      </p>
                    </div>
                    <Badge variant="secondary">{project.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("investmentAttraction.dashboard.profileLabel", "画像")}: {project.profile.name}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
