import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderKanban, MessageSquarePlus } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

const STATUS_ORDER: Array<
  "potential" | "contacting" | "negotiating" | "won" | "lost"
> = ["potential", "contacting", "negotiating", "won", "lost"];

export default function ProjectManagementPage() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [noteByProject, setNoteByProject] = useState<Record<string, string>>({});

  const statusMeta = useMemo(
    () =>
      STATUS_ORDER.map((status) => ({
        key: status,
        label: t(`investmentAttraction.status.${status}`, status),
      })),
    [t],
  );

  const { data, isLoading } = useQuery({
    queryKey: ["investment-projects"],
    queryFn: () => api.listInvestmentProjects(),
  });

  const updateStatusMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      status: "potential" | "contacting" | "negotiating" | "won" | "lost";
    }) => api.updateInvestmentProjectStatus(payload.id, payload.status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["investment-projects"] });
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: (payload: { id: string; message: string }) =>
      api.appendInvestmentProjectNote(payload.id, payload.message),
    onSuccess: async (_, variables) => {
      setNoteByProject((prev) => ({ ...prev, [variables.id]: "" }));
      await queryClient.invalidateQueries({ queryKey: ["investment-projects"] });
    },
  });

  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const status of STATUS_ORDER) {
      map[status] = [];
    }
    for (const item of data?.items ?? []) {
      if (!map[item.status]) {
        map[item.status] = [];
      }
      map[item.status].push(item);
    }
    return map;
  }, [data?.items]);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("investmentAttraction.projectManagement.title", "Project Management")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "investmentAttraction.projectManagement.subtitle",
            "Manage projects by status and support status update and communication notes.",
          )}
        </p>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t("investmentAttraction.projectManagement.loading", "Loading...")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
          {statusMeta.map((status) => (
            <Card key={status.key} className="min-h-[260px]">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <FolderKanban className="h-4 w-4 text-blue-600" />
                    {status.label}
                  </span>
                  <Badge variant="secondary">
                    {grouped[status.key]?.length ?? 0}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {(grouped[status.key] ?? []).map((project) => (
                  <div key={project.id} className="space-y-2 rounded-lg border p-3">
                    <p className="font-medium">{project.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {project.company.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "investmentAttraction.projectManagement.profileTemplatePrefix",
                        "Profile Template",
                      )}
                      : {project.profile.name}
                    </p>
                    <Select
                      value={project.status}
                      onValueChange={(value) =>
                        updateStatusMutation.mutate({
                          id: project.id,
                          status: value as
                            | "potential"
                            | "contacting"
                            | "negotiating"
                            | "won"
                            | "lost",
                        })
                      }
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue
                          placeholder={t(
                            "investmentAttraction.projectManagement.updateStatusPlaceholder",
                            "Update Status",
                          )}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {statusMeta.map((item) => (
                          <SelectItem key={item.key} value={item.key}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                      <Input
                        value={noteByProject[project.id] ?? ""}
                        onChange={(event) =>
                          setNoteByProject((prev) => ({
                            ...prev,
                            [project.id]: event.target.value,
                          }))
                        }
                        className="h-8"
                        placeholder={t(
                          "investmentAttraction.projectManagement.notePlaceholder",
                          "Communication Note",
                        )}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          addNoteMutation.mutate({
                            id: project.id,
                            message: noteByProject[project.id] ?? "",
                          })
                        }
                      >
                        <MessageSquarePlus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
