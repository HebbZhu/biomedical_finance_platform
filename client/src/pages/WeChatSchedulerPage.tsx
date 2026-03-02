import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PlatformLayout from "@/components/layout/PlatformLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from 'react-i18next';
import axios from "axios";

const formatUtcTime = (hour: number, minute: number) =>
  `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} UTC`;

const toLocal = (iso?: string) => (iso ? new Date(iso).toLocaleString() : "-");

type WeChatGroupLite = {
  id: string;
  name: string;
  ghids?: string[];
};

export default function WeChatSchedulerPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [form, setForm] = useState({
    name: "WeChat Daily Source",
    ghid: "",
    apiUrl: "",
    apiKey: "",
    hourUTC: 2,
    minuteUTC: 0,
    enabled: true,
    groupIds: [] as string[],
  });

  const schedulesQuery = useQuery({
    queryKey: ["wechat-schedules"],
    queryFn: () => api.listWeChatSchedules(),
  });

  const groupsQuery = useQuery({
    queryKey: ["wechat-groups"],
    queryFn: () => api.listWeChatGroups(),
  });

  const runsQuery = useQuery({
    queryKey: ["wechat-schedule-runs"],
    queryFn: () => api.listWeChatScheduleRuns(100),
  });

  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["wechat-schedules"] }),
      queryClient.invalidateQueries({ queryKey: ["wechat-schedule-runs"] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: api.configureWeChatSchedule,
    onSuccess: async () => {
      toast({
        title: t('wechatScheduler.scheduleSaved'),
        description: t('wechatScheduler.dailyScheduleConfigured'),
      });
      await refreshAll();
    },
    onError: (error: unknown) => {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : undefined;
      toast({
        title: t('common.failed'),
        description: message ?? t('wechatScheduler.saveFailed'),
        variant: "destructive",
      });
    },
  });

  const runNowMutation = useMutation({
    mutationFn: (scheduleTaskId: string) =>
      api.runWeChatScheduleNow(scheduleTaskId),
    onSuccess: async () => {
      toast({ title: t('wechatScheduler.triggered'), description: t('wechatScheduler.scheduleRunStarted') });
      await refreshAll();
    },
    onError: (error: unknown) => {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : undefined;
      toast({
        title: t('common.failed'),
        description: message ?? t('wechatScheduler.runFailed'),
        variant: "destructive",
      });
    },
  });

  const activeCount = useMemo(
    () =>
      (schedulesQuery.data ?? []).filter((item) => item.schedule.enabled)
        .length,
    [schedulesQuery.data],
  );

  return (
    <PlatformLayout>
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">{t('wechatScheduler.title')}</h1>
            <p className="text-sm text-muted-foreground">
              {t('wechatScheduler.description')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">
              {t('wechatScheduler.schedules')}: {(schedulesQuery.data ?? []).length}
            </Badge>
            <Badge variant="outline">{t('wechatScheduler.enabled')}: {activeCount}</Badge>
            <Button variant="outline" onClick={refreshAll}>
              {t('common.refresh')}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t('wechatScheduler.createUpdateSchedule')}</CardTitle>
              <CardDescription>
                {t('wechatScheduler.configureSourceTime')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>{t('common.name')}</Label>
                <Input
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('wechatScheduler.hourUTC')}</Label>
                  <Input
                    type="number"
                    min={0}
                    max={23}
                    value={form.hourUTC}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        hourUTC: Math.max(
                          0,
                          Math.min(23, Number(e.target.value) || 0),
                        ),
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t('wechatScheduler.minuteUTC')}</Label>
                  <Input
                    type="number"
                    min={0}
                    max={59}
                    value={form.minuteUTC}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        minuteUTC: Math.max(
                          0,
                          Math.min(59, Number(e.target.value) || 0),
                        ),
                      }))
                    }
                  />
                </div>
              </div>
              {(groupsQuery.data ?? []).length > 0 && (
                <div className="space-y-2">
                  <Label>{t('wechatScheduler.selectGroups')}</Label>
                  <div className="space-y-2 rounded-md border p-3">
                    {(groupsQuery.data as WeChatGroupLite[]).map((group) => (
                      <label
                        key={group.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <Checkbox
                          checked={form.groupIds.includes(group.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setForm((prev) => ({
                                ...prev,
                                groupIds: [...prev.groupIds, group.id],
                              }));
                            } else {
                              setForm((prev) => ({
                                ...prev,
                                groupIds: prev.groupIds.filter(
                                  (id) => id !== group.id,
                                ),
                              }));
                            }
                          }}
                        />
                        {group.name}
                        {group.ghids?.length !== undefined && (
                          <span className="text-xs text-muted-foreground">
                            ({group.ghids.length} {t('wechatScheduler.accounts')})
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t('wechatScheduler.selectGroupsHint')}
                  </p>
                </div>
              )}
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                />
                {t('wechatScheduler.enableDailySchedule')}
              </label>
              <Button
                onClick={() => createMutation.mutate(form)}
                disabled={createMutation.isPending}
                className="w-full"
              >
                {createMutation.isPending ? t('common.saving') : t('wechatScheduler.saveSchedule')}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('wechatScheduler.configuredSchedules')}</CardTitle>
              <CardDescription>{t('wechatScheduler.runNowInspect')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(schedulesQuery.data ?? []).map((item) => (
                <div
                  key={item.scheduleTaskId}
                  className="rounded-md border p-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium">{item.dataSource.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.dataSource.ghid} 路{
                          formatUtcTime(
                            item.schedule.hourUTC,
                            item.schedule.minuteUTC,
                          )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          item.schedule.enabled ? "default" : "secondary"
                        }
                      >
                        {item.schedule.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={runNowMutation.isPending}
                        onClick={() =>
                          runNowMutation.mutate(item.scheduleTaskId)
                        }
                      >
                        {t('wechatScheduler.runNow')}
                      </Button>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {t('wechatScheduler.lastRunDate')}: {item.schedule.lastRunDate ?? "-"} 路 {t('wechatScheduler.lastSync')}: {toLocal(item.dataSource.lastSyncAt)}
                  </div>
                  {item.errorMessage ? (
                    <div className="mt-2 text-xs text-red-500">
                      {t('common.error')}: {item.errorMessage}
                    </div>
                  ) : null}
                </div>
              ))}
              {(schedulesQuery.data ?? []).length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  {t('wechatScheduler.noSchedules')}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('wechatScheduler.recentRuns')}</CardTitle>
            <CardDescription>
              {t('wechatScheduler.operationalTrace')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {(runsQuery.data ?? []).slice(0, 20).map((run) => (
              <div key={run.runTaskId} className="rounded border p-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium">{run.dataSourceName}</div>
                    <div className="text-xs text-muted-foreground">
                      {run.runTaskId}
                    </div>
                  </div>
                  <Badge
                    variant={
                      run.status === "completed"
                        ? "default"
                        : run.status === "failed"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {run.status}
                  </Badge>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {t('wechatScheduler.fetchedProcessedFailed')}: {run.totalItems}/
                  {run.processedItems}/{run.failedItems}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t('wechatScheduler.start')}: {toLocal(run.startedAt)} 路 {t('wechatScheduler.end')}:{
                    toLocal(run.completedAt)
                  }
                </div>
                {run.errorMessage ? (
                  <div className="mt-1 text-xs text-red-500">
                    {run.errorMessage}
                  </div>
                ) : null}
              </div>
            ))}
            {(runsQuery.data ?? []).length === 0 ? (
              <div className="text-sm text-muted-foreground">{t('wechatScheduler.noRuns')}</div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}

