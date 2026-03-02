import { useQuery } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";

type CompanyPanoramaPageProps = {
  params: {
    id: string;
  };
};

export default function CompanyPanoramaPage({ params }: CompanyPanoramaPageProps) {
  const { t } = useLanguage();
  const { data, isLoading } = useQuery({
    queryKey: ["investment-company-panorama", params.id],
    queryFn: () => api.getInvestmentCompanyPanorama(params.id),
  });

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("investmentAttraction.companyPanorama.title", "Company Panorama")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "investmentAttraction.companyPanorama.subtitle",
            "Display company basics, score, capital events and project relations.",
          )}
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-600" />
            {t("investmentAttraction.companyPanorama.detailsTitle", "Company Details")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("investmentAttraction.companyPanorama.loading", "Loading...")}
            </div>
          ) : (
            <pre className="overflow-auto rounded-md bg-muted p-3 text-xs">
              {JSON.stringify(data?.company ?? {}, null, 2)}
            </pre>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

