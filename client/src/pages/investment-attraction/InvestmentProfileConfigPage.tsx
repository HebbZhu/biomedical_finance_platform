import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Target } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

export default function InvestmentProfileConfigPage() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [industries, setIndustries] = useState("");
  const [regions, setRegions] = useState("");
  const [minEmployees, setMinEmployees] = useState("");
  const [maxEmployees, setMaxEmployees] = useState("");
  const [stages, setStages] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["investment-profiles"],
    queryFn: () => api.listInvestmentProfiles(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.createInvestmentProfile({
        name: name.trim(),
        criteria: {
          industries: industries
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          regions: regions
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          financingStages: stages
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          minEmployees: minEmployees ? Number(minEmployees) : undefined,
          maxEmployees: maxEmployees ? Number(maxEmployees) : undefined,
        },
        weights: {
          industry: 0.4,
          region: 0.2,
          stage: 0.2,
          scale: 0.2,
        },
      }),
    onSuccess: async () => {
      setDialogOpen(false);
      setName("");
      setIndustries("");
      setRegions("");
      setMinEmployees("");
      setMaxEmployees("");
      setStages("");
      await queryClient.invalidateQueries({ queryKey: ["investment-profiles"] });
    },
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t(
              "investmentAttraction.profileConfig.title",
              "Investment Profile Configuration",
            )}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "investmentAttraction.profileConfig.subtitle",
              "Manage profile templates across industry chain, region, company size and financing stage.",
            )}
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              {t("investmentAttraction.profileConfig.create", "Create Profile")}
            </Button>
          </DialogTrigger>
          <DialogContent className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {t(
                  "investmentAttraction.profileConfig.createTitle",
                  "Create Investment Profile",
                )}
              </DialogTitle>
            </DialogHeader>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t(
                "investmentAttraction.profileConfig.namePlaceholder",
                "Profile name",
              )}
            />
            <Input
              value={industries}
              onChange={(event) => setIndustries(event.target.value)}
              placeholder={t(
                "investmentAttraction.profileConfig.industryPlaceholder",
                "Target industries (comma-separated)",
              )}
            />
            <Input
              value={regions}
              onChange={(event) => setRegions(event.target.value)}
              placeholder={t(
                "investmentAttraction.profileConfig.regionPlaceholder",
                "Target regions (comma-separated)",
              )}
            />
            <Input
              value={stages}
              onChange={(event) => setStages(event.target.value)}
              placeholder={t(
                "investmentAttraction.profileConfig.stagePlaceholder",
                "Financing stages (comma-separated)",
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                value={minEmployees}
                onChange={(event) => setMinEmployees(event.target.value)}
                placeholder={t(
                  "investmentAttraction.profileConfig.minScalePlaceholder",
                  "Minimum company size",
                )}
              />
              <Input
                value={maxEmployees}
                onChange={(event) => setMaxEmployees(event.target.value)}
                placeholder={t(
                  "investmentAttraction.profileConfig.maxScalePlaceholder",
                  "Maximum company size",
                )}
              />
            </div>
            <DialogFooter>
              <Button
                onClick={() => createMutation.mutate()}
                disabled={!name.trim() || createMutation.isPending}
              >
                {t("investmentAttraction.profileConfig.save", "Save Profile")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("investmentAttraction.profileConfig.listTitle", "Profile Templates")}{" "}
            ({data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("investmentAttraction.profileConfig.loading", "Loading...")}
            </div>
          ) : (data?.items.length ?? 0) === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("investmentAttraction.profileConfig.empty", "No templates")}
            </div>
          ) : (
            data?.items.map((profile) => (
              <div key={profile.id} className="rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-2">
                    <p className="font-medium">{profile.name}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge variant="outline">
                        {t(
                          "investmentAttraction.profileConfig.projectCountPrefix",
                          "Projects",
                        )}{" "}
                        {profile._count?.projects ?? 0}
                      </Badge>
                      <Badge variant="secondary">
                        <Target className="mr-1 h-3 w-3" />
                        {t(
                          "investmentAttraction.profileConfig.templateTag",
                          "Profile Template",
                        )}
                      </Badge>
                    </div>
                  </div>
                </div>
                <pre className="mt-3 overflow-auto rounded-md bg-muted p-2 text-xs">
                  {JSON.stringify(profile.criteria, null, 2)}
                </pre>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

