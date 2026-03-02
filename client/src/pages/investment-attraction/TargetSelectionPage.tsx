import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Search, Building2, PlusCircle, Eye } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export default function TargetSelectionPage() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [selectedProfileId, setSelectedProfileId] = useState("");

  const { data: profileData } = useQuery({
    queryKey: ["investment-profiles"],
    queryFn: () => api.listInvestmentProfiles(),
  });

  useEffect(() => {
    if (!selectedProfileId && profileData?.items.length) {
      setSelectedProfileId(profileData.items[0].id);
    }
  }, [profileData, selectedProfileId]);

  const screeningMutation = useMutation({
    mutationFn: (profileId: string) =>
      api.runTargetScreening({ profileId, limit: 30 }),
  });

  const addProjectMutation = useMutation({
    mutationFn: (payload: {
      companyId: string;
      companyName: string;
      profileId: string;
    }) =>
      api.createInvestmentProject({
        name: `${payload.companyName} ${t(
          "investmentAttraction.targetSelection.projectNameSuffix",
          "Investment Project",
        )}`,
        companyId: payload.companyId,
        profileId: payload.profileId,
        managerId: "manager-default",
        status: "potential",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["investment-projects"] });
    },
  });

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t(
            "investmentAttraction.targetSelection.title",
            "Target Company Screening",
          )}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "investmentAttraction.targetSelection.subtitle",
            "Select a profile template, run screening, and add to projects directly.",
          )}
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row">
          <Select value={selectedProfileId} onValueChange={setSelectedProfileId}>
            <SelectTrigger className="w-full md:w-[320px]">
              <SelectValue
                placeholder={t(
                  "investmentAttraction.targetSelection.selectProfile",
                  "Select Profile Template",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              {(profileData?.items ?? []).map((profile) => (
                <SelectItem key={profile.id} value={profile.id}>
                  {profile.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={() => screeningMutation.mutate(selectedProfileId)}
            disabled={!selectedProfileId || screeningMutation.isPending}
          >
            <Search className="mr-2 h-4 w-4" />
            {t("investmentAttraction.targetSelection.start", "Start Screening")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("investmentAttraction.targetSelection.resultTitle", "Screening Results")}{" "}
            ({screeningMutation.data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {screeningMutation.isPending ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("investmentAttraction.targetSelection.running", "Screening...")}
            </div>
          ) : (screeningMutation.data?.items.length ?? 0) === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("investmentAttraction.targetSelection.empty", "No screening result")}
            </div>
          ) : (
            screeningMutation.data?.items.map((item) => (
              <div
                key={item.companyId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              >
                <div className="space-y-2">
                  <p className="flex items-center gap-2 font-medium">
                    <Building2 className="h-4 w-4 text-blue-600" />
                    {item.companyName}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {item.industry ? <Badge variant="outline">{item.industry}</Badge> : null}
                    {item.region ? <Badge variant="outline">{item.region}</Badge> : null}
                    <Badge className="bg-emerald-600 hover:bg-emerald-600">
                      {t("investmentAttraction.targetSelection.scorePrefix", "Score")}{" "}
                      {item.score}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {item.reasons.join(
                      t(
                        "investmentAttraction.targetSelection.reasonSeparator",
                        "; ",
                      ),
                    ) ||
                      t(
                        "investmentAttraction.targetSelection.noReason",
                        "No matching reason",
                      )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setLocation(
                        `/app/investment-attraction/company-panorama/${item.companyId}`,
                      )
                    }
                  >
                    <Eye className="mr-1 h-4 w-4" />
                    {t(
                      "investmentAttraction.targetSelection.viewPanorama",
                      "View Panorama",
                    )}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      addProjectMutation.mutate({
                        companyId: item.companyId,
                        companyName: item.companyName,
                        profileId: selectedProfileId,
                      })
                    }
                  >
                    <PlusCircle className="mr-1 h-4 w-4" />
                    {t(
                      "investmentAttraction.targetSelection.addProject",
                      "Add to Project",
                    )}
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

