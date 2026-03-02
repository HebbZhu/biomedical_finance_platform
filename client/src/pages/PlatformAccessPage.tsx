import React, { useEffect, useMemo, useState } from "react";
import PlatformLayout from "@/components/layout/PlatformLayout";
import { api, type PlatformCapabilityMeta, type PlatformRoleCapabilityItem } from "@/lib/api";
import type { AuthCapability } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

type CapabilityMap = Record<string, Set<AuthCapability>>;

const sortCaps = (caps: AuthCapability[]) =>
  [...caps].sort((a, b) => a.localeCompare(b));

const toCapabilityMap = (roles: PlatformRoleCapabilityItem[]): CapabilityMap => {
  const map: CapabilityMap = {};
  for (const role of roles) {
    map[role.name] = new Set(sortCaps(role.capabilities));
  }
  return map;
};

export default function PlatformAccessPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState<string>("");
  const [roles, setRoles] = useState<PlatformRoleCapabilityItem[]>([]);
  const [capabilityMeta, setCapabilityMeta] = useState<PlatformCapabilityMeta[]>([]);
  const [draftMap, setDraftMap] = useState<CapabilityMap>({});

  const load = async () => {
    try {
      setLoading(true);
      const data = await api.getPlatformRoleCapabilities();
      setRoles(data.roles);
      setCapabilityMeta(data.capabilities);
      setDraftMap(toCapabilityMap(data.roles));
    } catch (error) {
      toast({
        title: "Failed to load capability matrix",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const roleList = useMemo(
    () => [...roles].sort((a, b) => a.name.localeCompare(b.name)),
    [roles],
  );

  const toggleCapability = (
    roleName: "admin" | "analyst",
    capability: AuthCapability,
    checked: boolean,
  ) => {
    setDraftMap((prev) => {
      const current = new Set(prev[roleName] ?? []);

      if (checked) {
        current.add(capability);
        if (capability !== "platform.access") {
          current.add("platform.access");
        }
      } else {
        current.delete(capability);
        if (capability === "platform.access") {
          current.delete("governance.review");
          current.delete("scheduler.manage");
          current.delete("analytics.view");
          current.delete("access.manage");
        }
      }

      return {
        ...prev,
        [roleName]: current,
      };
    });
  };

  const saveRole = async (role: PlatformRoleCapabilityItem) => {
    const roleName = role.name;
    const nextCaps = sortCaps(Array.from(draftMap[roleName] ?? []));
    try {
      setSavingRole(roleName);
      await api.updatePlatformRoleCapabilities(roleName, {
        capabilities: nextCaps,
      });
      toast({
        title: `Saved capabilities for ${roleName}`,
      });
      await load();
    } catch (error) {
      toast({
        title: `Failed to save ${roleName}`,
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setSavingRole("");
    }
  };

  return (
    <PlatformLayout>
      <div className="space-y-6 p-6">
        <div>
          <h1 className="text-2xl font-semibold">Role Capability Matrix</h1>
          <p className="text-sm text-muted-foreground">
            Manage platform permissions by role. Changes apply immediately to
            newly authenticated sessions.
          </p>
        </div>

        {loading ? (
          <Card>
            <CardContent className="p-6 text-sm text-muted-foreground">
              Loading capability matrix...
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {roleList.map((role) => {
              const draft = draftMap[role.name] ?? new Set<AuthCapability>();
              const isSaving = savingRole === role.name;
              return (
                <Card key={role.name}>
                  <CardHeader className="space-y-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="capitalize">{role.name}</CardTitle>
                      <Badge variant="outline">{draft.size} capabilities</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {role.description || "No description"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Updated: {role.updatedAt || "-"}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      {capabilityMeta.map((meta) => (
                        <label
                          key={`${role.name}-${meta.key}`}
                          className="flex cursor-pointer items-start gap-3 rounded border p-3"
                        >
                          <Checkbox
                            checked={draft.has(meta.key)}
                            onCheckedChange={(checked) =>
                              toggleCapability(
                                role.name,
                                meta.key,
                                Boolean(checked),
                              )
                            }
                          />
                          <div className="space-y-1">
                            <div className="text-sm font-medium">{meta.label}</div>
                            <div className="text-xs text-muted-foreground">
                              {meta.description}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {meta.key}
                            </div>
                          </div>
                        </label>
                      ))}
                    </div>

                    <Button
                      onClick={() => void saveRole(role)}
                      disabled={isSaving}
                      className="w-full"
                    >
                      {isSaving ? "Saving..." : `Save ${role.name}`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PlatformLayout>
  );
}
