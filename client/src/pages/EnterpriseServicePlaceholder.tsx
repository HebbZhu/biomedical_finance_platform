import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Briefcase } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

export default function EnterpriseServicePlaceholder() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6 p-6">
      <Card>
        <CardHeader className="space-y-3">
          <Badge className="w-fit bg-blue-600 hover:bg-blue-600">
            {t(
              "placeholders.enterpriseService.badge",
              "Enterprise Service Subsystem",
            )}
          </Badge>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <Briefcase className="h-6 w-6 text-blue-600" />
            {t("placeholders.enterpriseService.title", "Feature in development")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            {t(
              "placeholders.enterpriseService.desc1",
              "Enterprise service will provide government-enterprise collaboration capabilities in a later phase.",
            )}
          </p>
          <p>
            {t(
              "placeholders.enterpriseService.desc2",
              "Planned features include request submission, policy notifications, resource matching, and progress tracking.",
            )}
          </p>
          <p>
            {t(
              "placeholders.enterpriseService.desc3",
              "For now, use Operation Monitoring and Investment Attraction to build company profiles and leads.",
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

