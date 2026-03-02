import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Star, RefreshCw, Building2 } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";

export default function CompanyScoringPage() {
  const { t } = useLanguage();
  const [companyId, setCompanyId] = useState("");
  const [submittedCompanyId, setSubmittedCompanyId] = useState("");

  const { data, isFetching, refetch } = useQuery({
    queryKey: ["industry-company-scoring", submittedCompanyId],
    queryFn: () => api.getIndustryCompanyScore(submittedCompanyId),
    enabled: false,
  });

  const handleSearch = async () => {
    const value = companyId.trim();
    if (!value) return;
    setSubmittedCompanyId(value);
    await refetch();
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t(
            "industryStatus.scoring.title",
            "Company Competitiveness Scoring",
          )}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "industryStatus.scoring.subtitle",
            "Enter a company ID to view multi-dimensional score breakdowns.",
          )}
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={companyId}
              onChange={(event) => setCompanyId(event.target.value)}
              placeholder={t(
                "industryStatus.scoring.placeholder",
                "Enter company ID",
              )}
              className="pl-9"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void handleSearch();
                }
              }}
            />
          </div>
          <Button onClick={() => void handleSearch()} disabled={isFetching}>
            {isFetching ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                {t("industryStatus.scoring.searching", "Searching...")}
              </>
            ) : (
              t("industryStatus.scoring.search", "Search Score")
            )}
          </Button>
        </CardContent>
      </Card>

      {data ? (
        <Card>
          <CardHeader className="space-y-3">
            <CardTitle className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-blue-600" />
                {data.companyName}
              </span>
              <Badge className="bg-blue-600 hover:bg-blue-600">
                {t("industryStatus.scoring.totalScore", "Total Score")}{" "}
                {data.totalScore.toFixed(1)}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.dimensions.map((dimension) => (
              <div key={dimension.name} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <Star className="h-4 w-4 text-amber-500" />
                    {dimension.name}
                  </span>
                  <span>
                    {dimension.score.toFixed(1)} / 100 (
                    {t("industryStatus.scoring.weight", "Weight")}{" "}
                    {(dimension.weight * 100).toFixed(0)}%)
                  </span>
                </div>
                <Progress value={dimension.score} />
                {dimension.description ? (
                  <p className="text-xs text-muted-foreground">
                    {dimension.description}
                  </p>
                ) : null}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              {t("industryStatus.scoring.generatedAt", "Generated At")}:{" "}
              {new Date(data.generatedAt).toLocaleString()}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t(
              "industryStatus.scoring.empty",
              "No scoring result yet. Enter a company ID and search.",
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

