import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Plus, Pencil, Trash2, Power } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

type Severity = "low" | "medium" | "high";

export default function AlertRulesPage() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [ruleType, setRuleType] = useState("threshold");
  const [metric, setMetric] = useState("risk_score");
  const [operator, setOperator] = useState(">");
  const [value, setValue] = useState("80");
  const [severity, setSeverity] = useState<Severity>("medium");

  const { data, isLoading } = useQuery({
    queryKey: ["monitoring-alert-rules"],
    queryFn: () => api.listMonitoringAlertRules(),
  });

  const resetForm = () => {
    setEditId(null);
    setName("");
    setRuleType("threshold");
    setMetric("risk_score");
    setOperator(">");
    setValue("80");
    setSeverity("medium");
  };

  const createMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      severity: Severity;
      conditions: Record<string, unknown>;
    }) => api.createMonitoringAlertRule(payload),
    onSuccess: async () => {
      setDialogOpen(false);
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["monitoring-alert-rules"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      name: string;
      severity: Severity;
      conditions: Record<string, unknown>;
    }) =>
      api.updateMonitoringAlertRule(payload.id, {
        name: payload.name,
        severity: payload.severity,
        conditions: payload.conditions,
      }),
    onSuccess: async () => {
      setDialogOpen(false);
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["monitoring-alert-rules"] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (payload: { id: string; isActive: boolean }) =>
      api.updateMonitoringAlertRule(payload.id, { isActive: payload.isActive }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["monitoring-alert-rules"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteMonitoringAlertRule(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["monitoring-alert-rules"] });
    },
  });

  const submitRule = () => {
    const payload = {
      name: name.trim(),
      severity,
      conditions: {
        ruleType,
        metric,
        operator,
        value: Number(value),
      },
    };

    if (!payload.name) return;
    if (editId) {
      updateMutation.mutate({ ...payload, id: editId });
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("operationMonitoring.alertRules.title", "预警规则配置")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "operationMonitoring.alertRules.subtitle",
              "统一管理规则名称、触发条件、严重等级和启停状态。",
            )}
          </p>
        </div>
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) {
              resetForm();
            }
          }}
        >
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              {t("operationMonitoring.alertRules.create", "新建规则")}
            </Button>
          </DialogTrigger>
          <DialogContent className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editId
                  ? t("operationMonitoring.alertRules.edit", "编辑规则")
                  : t("operationMonitoring.alertRules.createTitle", "创建规则")}
              </DialogTitle>
            </DialogHeader>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t(
                "operationMonitoring.alertRules.ruleNamePlaceholder",
                "规则名称",
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select value={ruleType} onValueChange={setRuleType}>
                <SelectTrigger>
                  <SelectValue
                    placeholder={t(
                      "operationMonitoring.alertRules.ruleTypePlaceholder",
                      "规则类型",
                    )}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="threshold">
                    {t(
                      "operationMonitoring.alertRules.ruleTypeThreshold",
                      "阈值规则",
                    )}
                  </SelectItem>
                  <SelectItem value="anomaly">
                    {t(
                      "operationMonitoring.alertRules.ruleTypeAnomaly",
                      "异常规则",
                    )}
                  </SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={severity}
                onValueChange={(next) => setSeverity(next as Severity)}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={t(
                      "operationMonitoring.alertRules.severityPlaceholder",
                      "严重等级",
                    )}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">
                    {t("operationMonitoring.common.severityLow", "低")}
                  </SelectItem>
                  <SelectItem value="medium">
                    {t("operationMonitoring.common.severityMedium", "中")}
                  </SelectItem>
                  <SelectItem value="high">
                    {t("operationMonitoring.common.severityHigh", "高")}
                  </SelectItem>
                </SelectContent>
              </Select>

              <Input
                value={metric}
                onChange={(event) => setMetric(event.target.value)}
                placeholder={t(
                  "operationMonitoring.alertRules.metricPlaceholder",
                  "指标名称",
                )}
              />
              <Input
                value={operator}
                onChange={(event) => setOperator(event.target.value)}
                placeholder={t(
                  "operationMonitoring.alertRules.operatorPlaceholder",
                  "比较符",
                )}
              />
              <Input
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder={t(
                  "operationMonitoring.alertRules.thresholdPlaceholder",
                  "阈值",
                )}
              />
            </div>
            <DialogFooter>
              <Button
                onClick={submitRule}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {t("operationMonitoring.alertRules.save", "保存")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("operationMonitoring.alertRules.listTitle", "规则列表")} (
            {data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.alertRules.loading", "加载中...")}
            </div>
          ) : (data?.items.length ?? 0) === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.alertRules.empty", "暂无规则")}
            </div>
          ) : (
            data?.items.map((rule) => (
              <div
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-amber-500" />
                    <span className="font-medium">{rule.name}</span>
                    <Badge variant="secondary">{rule.severity}</Badge>
                    <Badge variant={rule.isActive ? "default" : "outline"}>
                      {rule.isActive
                        ? t("operationMonitoring.common.statusEnabled", "启用")
                        : t("operationMonitoring.common.statusDisabled", "停用")}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("operationMonitoring.alertRules.conditions", "触发条件")}:
                    {" "}
                    {JSON.stringify(rule.conditions)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditId(rule.id);
                      setName(rule.name);
                      setSeverity(rule.severity as Severity);
                      const conditions = rule.conditions as Record<string, unknown>;
                      setRuleType(String(conditions.ruleType ?? "threshold"));
                      setMetric(String(conditions.metric ?? "risk_score"));
                      setOperator(String(conditions.operator ?? ">"));
                      setValue(String(conditions.value ?? "80"));
                      setDialogOpen(true);
                    }}
                  >
                    <Pencil className="mr-1 h-4 w-4" />
                    {t("operationMonitoring.alertRules.actionEdit", "编辑")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      toggleMutation.mutate({
                        id: rule.id,
                        isActive: !rule.isActive,
                      })
                    }
                  >
                    <Power className="mr-1 h-4 w-4" />
                    {rule.isActive
                      ? t("operationMonitoring.alertRules.actionDisable", "停用")
                      : t("operationMonitoring.alertRules.actionEnable", "启用")}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => deleteMutation.mutate(rule.id)}
                  >
                    <Trash2 className="mr-1 h-4 w-4" />
                    {t("operationMonitoring.alertRules.actionDelete", "删除")}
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
