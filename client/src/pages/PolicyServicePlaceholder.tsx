import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Landmark } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

export default function PolicyServicePlaceholder() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6 p-6">
      <Card>
        <CardHeader className="space-y-3">
          <Badge className="w-fit bg-amber-600 hover:bg-amber-600">
            {t("placeholders.policyService.badge", "Policy Service Subsystem")}
          </Badge>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <Landmark className="h-6 w-6 text-amber-600" />
            {t("placeholders.policyService.title", "Feature in development")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            {t(
              "placeholders.policyService.desc1",
              "This phase prioritizes the four core business subsystems.",
            )}
          </p>
          <p>
            {t(
              "placeholders.policyService.desc2",
              "Policy service will provide personalized policy interpretation, matching, and application assistance.",
            )}
          </p>
          <p>
            {t(
              "placeholders.policyService.desc3",
              "You can first complete data analysis and decision preparation in Industry Status, Industry Map, Operation Monitoring, and Investment Attraction.",
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

