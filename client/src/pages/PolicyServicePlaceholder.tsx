import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Landmark } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function PolicyServicePlaceholder() {
  const { t } = useLanguage();
  const { data } = useQuery({
    queryKey: ["policy-service-status"],
    queryFn: () => api.getPolicyServiceStatus(),
  });

  return (
    <div className="space-y-6 p-6">
      <Card>
        <CardHeader className="space-y-3">
          <Badge className="w-fit bg-amber-600 hover:bg-amber-600">
            {t("placeholders.policyService.badge", "政策服务子系统")}
          </Badge>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <Landmark className="h-6 w-6 text-amber-600" />
            {t("placeholders.policyService.title", "功能开发中")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            {data?.message ??
              t(
                "placeholders.policyService.desc1",
                "当前阶段优先完成四个核心业务子系统建设。",
              )}
          </p>
          <p>
            {t(
              "placeholders.policyService.desc2",
              "政策服务将提供个性化政策解读、智能匹配与申报辅助能力。",
            )}
          </p>
          <p>
            {t(
              "placeholders.policyService.desc3",
              "你可以先在产业态势、产业图谱、运行监测和产业招商模块完成分析与决策准备。",
            )}
          </p>
          {(data?.plannedCapabilities?.length ?? 0) > 0 ? (
            <ul className="list-disc space-y-1 pl-5">
              {data?.plannedCapabilities.map((capability) => (
                <li key={capability}>{capability}</li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
