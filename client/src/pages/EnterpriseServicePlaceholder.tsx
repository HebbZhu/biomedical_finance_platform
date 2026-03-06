import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Briefcase } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function EnterpriseServicePlaceholder() {
  const { t } = useLanguage();
  const { data } = useQuery({
    queryKey: ["enterprise-service-status"],
    queryFn: () => api.getEnterpriseServiceStatus(),
  });

  return (
    <div className="space-y-6 p-6">
      <Card>
        <CardHeader className="space-y-3">
          <Badge className="w-fit bg-blue-600 hover:bg-blue-600">
            {t(
              "placeholders.enterpriseService.badge",
              "企业服务子系统",
            )}
          </Badge>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <Briefcase className="h-6 w-6 text-blue-600" />
            {t("placeholders.enterpriseService.title", "功能开发中")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            {data?.message ??
              t(
                "placeholders.enterpriseService.desc1",
                "企业服务将在后续阶段提供政企协同能力。",
              )}
          </p>
          <p>
            {t(
              "placeholders.enterpriseService.desc2",
              "规划能力包括企业诉求提交、政策通知、资源匹配和进度跟踪。",
            )}
          </p>
          <p>
            {t(
              "placeholders.enterpriseService.desc3",
              "当前阶段请先使用运行监测与产业招商模块构建企业画像与招商线索。",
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
