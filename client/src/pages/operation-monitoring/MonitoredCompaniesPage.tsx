import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Eye, Building2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

export default function MonitoredCompaniesPage() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [companyId, setCompanyId] = useState("");
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null,
  );

  const { data, isLoading } = useQuery({
    queryKey: ["monitoring-companies"],
    queryFn: () => api.listMonitoredCompanies(),
  });

  const addMutation = useMutation({
    mutationFn: (payload: { companyId: string }) =>
      api.createMonitoredCompany(payload),
    onSuccess: async () => {
      setDialogOpen(false);
      setCompanyId("");
      await queryClient.invalidateQueries({ queryKey: ["monitoring-companies"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => api.removeMonitoredCompany(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["monitoring-companies"] });
    },
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("operationMonitoring.companies.title", "Monitored Companies")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "operationMonitoring.companies.subtitle",
              "Maintain monitored company lists with add, remove and detail view.",
            )}
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              {t("operationMonitoring.companies.add", "Add Company")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {t(
                  "operationMonitoring.companies.addTitle",
                  "Add Monitored Company",
                )}
              </DialogTitle>
              <DialogDescription>
                {t(
                  "operationMonitoring.companies.addDesc",
                  "Enter the company ID to monitor.",
                )}
              </DialogDescription>
            </DialogHeader>
            <Input
              value={companyId}
              onChange={(event) => setCompanyId(event.target.value)}
              placeholder={t(
                "operationMonitoring.companies.companyIdPlaceholder",
                "Company ID",
              )}
            />
            <DialogFooter>
              <Button
                onClick={() =>
                  addMutation.mutate({
                    companyId: companyId.trim(),
                  })
                }
                disabled={!companyId.trim() || addMutation.isPending}
              >
                {t("operationMonitoring.companies.addConfirm", "Confirm")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {t(
              "operationMonitoring.companies.listTitle",
              "Monitored Company List",
            )}{" "}
            ({data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.companies.loading", "Loading...")}
            </div>
          ) : (data?.items.length ?? 0) === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.companies.empty", "No monitored company")}
            </div>
          ) : (
            data?.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-blue-600" />
                    <span className="font-medium">{item.company.name}</span>
                    <Badge variant="secondary">{item.status}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("operationMonitoring.companies.companyId", "Company ID")}:{" "}
                    {item.companyId}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("operationMonitoring.companies.statsPrefix", "Alerts")}{" "}
                    {item._count?.alerts ?? 0}
                    {t("operationMonitoring.companies.statsMiddle", ", Risk Events")}{" "}
                    {item._count?.events ?? 0}
                    {t("operationMonitoring.companies.statsSuffix", "")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedCompanyId(item.id)}
                  >
                    <Eye className="mr-1 h-4 w-4" />
                    {t(
                      "operationMonitoring.companies.viewDetails",
                      "View Details",
                    )}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => removeMutation.mutate(item.id)}
                    disabled={removeMutation.isPending}
                  >
                    <Trash2 className="mr-1 h-4 w-4" />
                    {t("operationMonitoring.companies.remove", "Remove")}
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {selectedCompanyId ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {t("operationMonitoring.companies.detailsTitle", "Monitoring Details")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {t(
              "operationMonitoring.companies.selectedIdPrefix",
              "Selected monitoring record ID",
            )}
            : {selectedCompanyId}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

