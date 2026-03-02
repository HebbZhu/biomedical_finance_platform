import { useEffect, useMemo, useState } from "react";
import PlatformLayout from "@/components/layout/PlatformLayout";
import {
  api,
  type ClinicalTrialsIngestionHealth,
  type SuperAdminAuditLogRow,
  type SuperAdminApiKeyRow,
  type SuperAdminConfigPayload,
  type SuperAdminOverview,
  type SuperAdminSearchResults,
  type SuperAdminTenantRow,
  type SuperAdminUserRow,
  type Tier1ServiceHealth,
} from "@/lib/api";
import { PLATFORM_TENANT_ID_KEY } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const NumberCard = ({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) => (
  <Card>
    <CardContent className="p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </CardContent>
  </Card>
);

export default function PlatformSuperAdminPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [overview, setOverview] = useState<SuperAdminOverview | null>(null);
  const [tenants, setTenants] = useState<SuperAdminTenantRow[]>([]);
  const [users, setUsers] = useState<SuperAdminUserRow[]>([]);
  const [apiKeys, setApiKeys] = useState<SuperAdminApiKeyRow[]>([]);
  const [config, setConfig] = useState<SuperAdminConfigPayload | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string>(
    () => localStorage.getItem(PLATFORM_TENANT_ID_KEY) || "",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [searchTenantId, setSearchTenantId] = useState<string>("");
  const [searchResults, setSearchResults] =
    useState<SuperAdminSearchResults | null>(null);
  const [configUpdatesText, setConfigUpdatesText] = useState(
    '{\n  "AUTH_REQUIRED": true\n}',
  );
  const [configNote, setConfigNote] = useState("");
  const [auditLogs, setAuditLogs] = useState<SuperAdminAuditLogRow[]>([]);
  const [auditActionFilter, setAuditActionFilter] = useState("");
  const [pendingApiKeyId, setPendingApiKeyId] = useState<string | null>(null);
  const [ctHealth, setCtHealth] = useState<ClinicalTrialsIngestionHealth | null>(
    null,
  );
  const [ctDrugNames, setCtDrugNames] = useState("pembrolizumab, MK-3475");
  const [ctSubmitting, setCtSubmitting] = useState(false);
  const [tier1Health, setTier1Health] = useState<Tier1ServiceHealth[]>([]);
  const [tier1Busy, setTier1Busy] = useState(false);
  const [pubmedNctIds, setPubmedNctIds] = useState("NCT01234567");
  const [targetSymbols, setTargetSymbols] = useState("EGFR, PDCD1");
  const [chemblDrugNames, setChemblDrugNames] = useState("pembrolizumab");
  const [epiIndicators, setEpiIndicators] = useState("WHOSIS_000001");

  const load = async (q?: string) => {
    try {
      setLoading(true);
      const [
        overviewData,
        tenantData,
        userData,
        apiKeyData,
        configData,
        auditData,
        ctHealthData,
        tier1HealthData,
      ] = await Promise.all([
        api.getSuperAdminOverview(),
        api.listSuperAdminTenants({ limit: 100, q }),
        api.listSuperAdminUsers({ limit: 100, q }),
        api.listSuperAdminApiKeys({ limit: 100, q, revoked: "all" }),
        api.getSuperAdminConfig(),
        api.listSuperAdminAuditLogs({ limit: 100 }),
        api.getClinicalTrialsIngestionHealth(),
        api.getTier1IngestionHealth(),
      ]);
      setOverview(overviewData);
      setTenants(tenantData.tenants);
      setUsers(userData.users);
      setApiKeys(apiKeyData.apiKeys);
      setConfig(configData);
      setAuditLogs(auditData.logs);
      setCtHealth(ctHealthData);
      setTier1Health(tier1HealthData.services);
    } catch (error) {
      toast({
        title: "Failed to load super admin dashboard",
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

  const founderUsers = useMemo(
    () => users.filter((item) => item.isFounder),
    [users],
  );

  const handleSwitchTenant = async (tenantId: string) => {
    try {
      const switched = await api.switchSuperAdminTenant({ tenantId });
      localStorage.setItem(PLATFORM_TENANT_ID_KEY, switched.tenant.id);
      setSelectedTenantId(switched.tenant.id);
      setSearchTenantId(switched.tenant.id);
      toast({
        title: "Tenant context switched",
        description: `${switched.tenant.name} (${switched.tenant.id})`,
      });
    } catch (error) {
      toast({
        title: "Failed to switch tenant",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const handleSearch = async () => {
    const q = searchTerm.trim();
    if (!q) return;
    try {
      const result = await api.searchSuperAdminData({
        q,
        tenantId: searchTenantId.trim() || undefined,
        limit: 40,
      });
      setSearchResults(result);
    } catch (error) {
      toast({
        title: "Cross-tenant search failed",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const handleRevokeApiKey = async (id: string) => {
    try {
      setPendingApiKeyId(id);
      await api.revokeSuperAdminApiKey(id);
      toast({ title: "API key revoked" });
      await load(keyword.trim() || undefined);
    } catch (error) {
      toast({
        title: "Failed to revoke API key",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setPendingApiKeyId(null);
    }
  };

  const handleReissueApiKey = async (id: string, previousName: string) => {
    try {
      setPendingApiKeyId(id);
      const rename = window.prompt(
        "New key name (optional)",
        `${previousName}-reissued`,
      );
      const result = await api.reissueSuperAdminApiKey(id, {
        name: rename?.trim() || undefined,
        revokeOld: true,
      });
      toast({
        title: "API key reissued",
        description: `New key: ${result.rawKey.slice(0, 18)}... (save immediately)`,
      });
      await load(keyword.trim() || undefined);
    } catch (error) {
      toast({
        title: "Failed to reissue API key",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setPendingApiKeyId(null);
    }
  };

  const handleUpdateConfig = async () => {
    try {
      const parsed = JSON.parse(configUpdatesText) as Record<
        string,
        string | number | boolean | string[]
      >;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("updates must be an object");
      }
      const result = await api.updateSuperAdminConfig({
        updates: parsed,
        note: configNote.trim() || undefined,
      });
      setConfig(result.snapshot);
      toast({ title: "Runtime config updated" });
    } catch (error) {
      toast({
        title: "Failed to update config",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const handleReloadAuditLogs = async () => {
    try {
      const data = await api.listSuperAdminAuditLogs({
        limit: 100,
        tenantId: selectedTenantId || undefined,
        action: auditActionFilter.trim() || undefined,
      });
      setAuditLogs(data.logs);
    } catch (error) {
      toast({
        title: "Failed to load audit logs",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const handleRefreshClinicalTrialsHealth = async () => {
    try {
      const health = await api.getClinicalTrialsIngestionHealth();
      setCtHealth(health);
      toast({ title: "ClinicalTrials ingestion health refreshed" });
    } catch (error) {
      toast({
        title: "Failed to refresh ClinicalTrials ingestion health",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const handleSubmitClinicalTrialsBackfill = async () => {
    const drugNames = ctDrugNames
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (drugNames.length === 0) {
      toast({
        title: "Please provide at least one drug name",
        variant: "destructive",
      });
      return;
    }

    try {
      setCtSubmitting(true);
      const result = await api.submitClinicalTrialsDrugBackfill({ drugNames });
      toast({
        title: "Backfill accepted",
        description: result.message,
      });
    } catch (error) {
      toast({
        title: "Failed to submit backfill",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setCtSubmitting(false);
    }
  };

  const handleRefreshTier1Health = async () => {
    try {
      const data = await api.getTier1IngestionHealth();
      setTier1Health(data.services);
      toast({
        title: data.allConnected
          ? "Tier1 services healthy"
          : "Tier1 services partially unavailable",
      });
    } catch (error) {
      toast({
        title: "Failed to refresh Tier1 health",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const runTier1Action = async (action: () => Promise<{ status: string; message: string }>) => {
    try {
      setTier1Busy(true);
      const result = await action();
      toast({ title: "Accepted", description: result.message });
    } catch (error) {
      toast({
        title: "Tier1 task failed",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setTier1Busy(false);
    }
  };

  return (
    <PlatformLayout>
      <div className="space-y-6 p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Super Admin Console</h1>
            <p className="text-sm text-muted-foreground">
              Cross-tenant visibility for data layer, API keys, runtime config, and module operations.
            </p>
            <div className="mt-1 text-xs text-muted-foreground">
              Current context tenant: {selectedTenantId || "not selected"}
            </div>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Search tenant/email/key"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              className="w-64"
            />
            <Button
              variant="outline"
              onClick={() => void load(keyword.trim() || undefined)}
            >
              Search
            </Button>
            <Button onClick={() => void load(keyword.trim() || undefined)}>
              Refresh
            </Button>
          </div>
        </div>

        {loading || !overview ? (
          <Card>
            <CardContent className="p-6 text-sm text-muted-foreground">
              Loading super admin data...
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
              <NumberCard label="Tenants" value={overview.totals.tenantTotal} />
              <NumberCard
                label="Active Tenants"
                value={overview.totals.activeTenantTotal}
              />
              <NumberCard label="Users" value={overview.totals.userTotal} />
              <NumberCard label="API Keys" value={overview.totals.apiKeyTotal} />
              <NumberCard
                label="Active API Keys"
                value={overview.totals.activeApiKeyTotal}
              />
            </div>

            <Tabs defaultValue="tenants" className="space-y-4">
              <TabsList>
                <TabsTrigger value="tenants">Tenants</TabsTrigger>
                <TabsTrigger value="users">Users</TabsTrigger>
                <TabsTrigger value="search">Cross-Tenant Search</TabsTrigger>
                <TabsTrigger value="api-keys">API Keys</TabsTrigger>
                <TabsTrigger value="clinicaltrials">ClinicalTrials</TabsTrigger>
                <TabsTrigger value="tier1">Tier1 Sources</TabsTrigger>
                <TabsTrigger value="config">Config</TabsTrigger>
                <TabsTrigger value="audit">Audit Logs</TabsTrigger>
              </TabsList>

              <TabsContent value="tenants">
                <Card>
                  <CardHeader>
                    <CardTitle>Tenant Inventory</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {tenants.map((tenant) => (
                      <div
                        key={tenant.id}
                        className="grid gap-2 rounded border p-3 text-sm md:grid-cols-6"
                      >
                        <div className="font-medium">{tenant.name}</div>
                        <div className="text-muted-foreground">{tenant.id}</div>
                        <div>Status: {tenant.status}</div>
                        <div>
                          Users/API Keys: {tenant.counts.users}/{tenant.counts.apiKeys}
                        </div>
                        <div>
                          Docs/Sessions: {tenant.counts.documents}/{tenant.counts.knowledgeChatSessions}
                        </div>
                        <div>
                          <Button
                            size="sm"
                            variant={selectedTenantId === tenant.id ? "default" : "outline"}
                            onClick={() => void handleSwitchTenant(tenant.id)}
                          >
                            {selectedTenantId === tenant.id ? "Current Tenant" : "Switch"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="users">
                <Card>
                  <CardHeader>
                    <CardTitle>Global Users ({users.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {founderUsers.length > 0 ? (
                      <div className="rounded border bg-muted/40 p-3 text-sm">
                        Founder accounts: {founderUsers.map((u) => u.email).join(", ")}
                      </div>
                    ) : null}
                    {users.map((user) => (
                      <div
                        key={user.id}
                        className="grid gap-2 rounded border p-3 text-sm md:grid-cols-5"
                      >
                        <div className="font-medium">{user.name}</div>
                        <div>{user.email}</div>
                        <div>Tenant: {user.tenant.name}</div>
                        <div>Role: {user.role?.name ?? "analyst"}</div>
                        <div>{user.isFounder ? "Founder" : user.status}</div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="search">
                <Card>
                  <CardHeader>
                    <CardTitle>Cross-Tenant Data Search</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-2 md:grid-cols-3">
                      <Input
                        placeholder="Search keyword (company/drug/trial/transaction)"
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                      />
                      <Input
                        placeholder="Tenant ID (optional)"
                        value={searchTenantId}
                        onChange={(event) => setSearchTenantId(event.target.value)}
                      />
                      <Button onClick={() => void handleSearch()}>Search</Button>
                    </div>

                    {searchResults ? (
                      <div className="space-y-3 text-sm">
                        <div className="rounded border p-3">
                          <div className="font-medium">
                            Companies ({searchResults.results.companies.length})
                          </div>
                          {searchResults.results.companies.map((item) => (
                            <div key={item.id} className="text-muted-foreground">
                              {item.label} | {item.tenantId}
                            </div>
                          ))}
                        </div>
                        <div className="rounded border p-3">
                          <div className="font-medium">
                            Drugs ({searchResults.results.drugs.length})
                          </div>
                          {searchResults.results.drugs.map((item) => (
                            <div key={item.id} className="text-muted-foreground">
                              {item.label} | {item.tenantId}
                            </div>
                          ))}
                        </div>
                        <div className="rounded border p-3">
                          <div className="font-medium">
                            Clinical Trials ({searchResults.results.clinicalTrials.length})
                          </div>
                          {searchResults.results.clinicalTrials.map((item) => (
                            <div key={item.id} className="text-muted-foreground">
                              {item.label} | {item.phase ?? "NA"} | {item.tenantId}
                            </div>
                          ))}
                        </div>
                        <div className="rounded border p-3">
                          <div className="font-medium">
                            Transactions ({searchResults.results.transactions.length})
                          </div>
                          {searchResults.results.transactions.map((item) => (
                            <div key={item.id} className="text-muted-foreground">
                              {item.label} | {item.tenantId}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded border p-3 text-sm text-muted-foreground">
                        Enter a keyword and run search.
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="api-keys">
                <Card>
                  <CardHeader>
                    <CardTitle>Global API Keys ({apiKeys.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {apiKeys.map((key) => (
                      <div
                        key={key.id}
                        className="grid gap-2 rounded border p-3 text-sm md:grid-cols-7"
                      >
                        <div className="font-medium">{key.name}</div>
                        <div>{key.tenant.name}</div>
                        <div>Role: {key.role}</div>
                        <div>Hash: {key.keyHashPrefix}</div>
                        <div>Last Used: {key.lastUsedAt ?? "-"}</div>
                        <div>
                          {key.revokedAt ? (
                            <Badge variant="secondary">Revoked</Badge>
                          ) : (
                            <Badge>Active</Badge>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={Boolean(key.revokedAt) || pendingApiKeyId === key.id}
                            onClick={() => void handleRevokeApiKey(key.id)}
                          >
                            Revoke
                          </Button>
                          <Button
                            size="sm"
                            disabled={pendingApiKeyId === key.id}
                            onClick={() => void handleReissueApiKey(key.id, key.name)}
                          >
                            Reissue
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="clinicaltrials">
                <Card>
                  <CardHeader>
                    <CardTitle>ClinicalTrials.gov Ingestion Control</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div className="rounded border p-3">
                      <div className="font-medium">Ingestion Service Health</div>
                      <div>Connected: {String(ctHealth?.connected ?? false)}</div>
                      <div>Base URL: {ctHealth?.baseUrl ?? "-"}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        Upstream: {ctHealth ? JSON.stringify(ctHealth.upstream) : "-"}
                      </div>
                      <Button
                        className="mt-3"
                        variant="outline"
                        onClick={() => void handleRefreshClinicalTrialsHealth()}
                      >
                        Refresh Health
                      </Button>
                    </div>

                    <div className="rounded border p-3 space-y-2">
                      <div className="font-medium">Submit Drug Backfill</div>
                      <div className="text-xs text-muted-foreground">
                        Use comma-separated drug names. The task is accepted immediately and runs in background.
                      </div>
                      <Textarea
                        value={ctDrugNames}
                        onChange={(event) => setCtDrugNames(event.target.value)}
                        className="min-h-[90px]"
                      />
                      <Button
                        disabled={ctSubmitting}
                        onClick={() => void handleSubmitClinicalTrialsBackfill()}
                      >
                        {ctSubmitting ? "Submitting..." : "Submit Backfill"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="tier1">
                <Card>
                  <CardHeader>
                    <CardTitle>Tier1 Data Source Controls</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div className="rounded border p-3">
                      <div className="mb-2 font-medium">Service Health</div>
                      <div className="space-y-2">
                        {tier1Health.map((item) => (
                          <div key={item.key} className="flex items-center justify-between rounded border p-2">
                            <div>{item.key}</div>
                            <Badge variant={item.connected ? "default" : "destructive"}>
                              {item.connected ? "connected" : "down"}
                            </Badge>
                          </div>
                        ))}
                      </div>
                      <Button
                        className="mt-3"
                        variant="outline"
                        onClick={() => void handleRefreshTier1Health()}
                      >
                        Refresh Tier1 Health
                      </Button>
                    </div>

                    <div className="rounded border p-3 space-y-2">
                      <div className="font-medium">openFDA</div>
                      <div className="flex gap-2">
                        <Button
                          disabled={tier1Busy}
                          onClick={() =>
                            void runTier1Action(() =>
                              api.triggerOpenfdaFaersBackfill({ limit: 200 }),
                            )
                          }
                        >
                          Sync FAERS
                        </Button>
                        <Button
                          variant="outline"
                          disabled={tier1Busy}
                          onClick={() =>
                            void runTier1Action(() =>
                              api.triggerOpenfdaRecallBackfill({ limit: 200 }),
                            )
                          }
                        >
                          Sync Recalls
                        </Button>
                      </div>
                    </div>

                    <div className="rounded border p-3 space-y-2">
                      <div className="font-medium">PubMed by NCT IDs</div>
                      <Input
                        value={pubmedNctIds}
                        onChange={(event) => setPubmedNctIds(event.target.value)}
                        placeholder="NCT IDs, comma separated"
                      />
                      <Button
                        disabled={tier1Busy}
                        onClick={() =>
                          void runTier1Action(() =>
                            api.triggerPubmedBackfill({
                              nctIds: pubmedNctIds
                                .split(",")
                                .map((item) => item.trim())
                                .filter(Boolean),
                            }),
                          )
                        }
                      >
                        Sync Publications
                      </Button>
                    </div>

                    <div className="rounded border p-3 space-y-2">
                      <div className="font-medium">OpenTargets by Symbols</div>
                      <Input
                        value={targetSymbols}
                        onChange={(event) => setTargetSymbols(event.target.value)}
                        placeholder="Target symbols, comma separated"
                      />
                      <Button
                        disabled={tier1Busy}
                        onClick={() =>
                          void runTier1Action(() =>
                            api.triggerOpentargetsBackfill({
                              targetSymbols: targetSymbols
                                .split(",")
                                .map((item) => item.trim())
                                .filter(Boolean),
                              limit: 25,
                            }),
                          )
                        }
                      >
                        Sync Associations
                      </Button>
                    </div>

                    <div className="rounded border p-3 space-y-2">
                      <div className="font-medium">ChEMBL by Drug Names</div>
                      <Input
                        value={chemblDrugNames}
                        onChange={(event) => setChemblDrugNames(event.target.value)}
                        placeholder="Drug names, comma separated"
                      />
                      <Button
                        disabled={tier1Busy}
                        onClick={() =>
                          void runTier1Action(() =>
                            api.triggerChemblBackfill({
                              drugNames: chemblDrugNames
                                .split(",")
                                .map((item) => item.trim())
                                .filter(Boolean),
                              limit: 100,
                            }),
                          )
                        }
                      >
                        Sync Activities
                      </Button>
                    </div>

                    <div className="rounded border p-3 space-y-2">
                      <div className="font-medium">WHO GHO Indicators</div>
                      <Input
                        value={epiIndicators}
                        onChange={(event) => setEpiIndicators(event.target.value)}
                        placeholder="Indicator codes, comma separated"
                      />
                      <Button
                        disabled={tier1Busy}
                        onClick={() =>
                          void runTier1Action(() =>
                            api.triggerEpidbBackfill({
                              indicatorCodes: epiIndicators
                                .split(",")
                                .map((item) => item.trim())
                                .filter(Boolean),
                              limit: 200,
                            }),
                          )
                        }
                      >
                        Sync Epidemiology
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="config">
                <Card>
                  <CardHeader>
                    <CardTitle>Runtime Configuration Snapshot</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div className="rounded border p-3">
                      <div>NODE_ENV: {config?.runtime.nodeEnv}</div>
                      <div>AUTH_REQUIRED: {String(config?.runtime.authRequired)}</div>
                      <div>DEFAULT_TENANT: {config?.runtime.defaultTenantName}</div>
                      <div>
                        FOUNDERS: {config?.runtime.founderEmails.join(", ") || "-"}
                      </div>
                    </div>
                    <div className="rounded border p-3">
                      <div>Providers: {config?.modelProviders.providers.join(", ")}</div>
                      <div>OpenAI: {config?.modelProviders.openai.model}</div>
                      <div>Qwen: {config?.modelProviders.qwen.model}</div>
                      <div>Bocha: {config?.modelProviders.bocha.baseUrl}</div>
                    </div>
                    <div className="rounded border p-3">
                      <div>Database: {config?.infra.databaseUrlMasked ?? "-"}</div>
                      <div>RabbitMQ Set: {String(config?.infra.rabbitMqUrlSet)}</div>
                      <div>Upload Dir: {config?.infra.uploadDir}</div>
                      <div>Port: {config?.infra.port}</div>
                      <div>
                        CT Ingestion URL: {config?.infra.clinicaltrialsIngestionBaseUrl ?? "-"}
                      </div>
                      <div>
                        CT Timeout: {config?.infra.clinicaltrialsIngestionTimeoutMs ?? "-"}
                      </div>
                      <div>
                        Storage Service URL: {config?.infra.storageServiceBaseUrl ?? "-"}
                      </div>
                      <div>
                        Storage Timeout: {config?.infra.storageServiceTimeoutMs ?? "-"}
                      </div>
                      <div>
                        openFDA URL: {config?.infra.openfdaIngestionBaseUrl ?? "-"}
                      </div>
                      <div>
                        PubMed URL: {config?.infra.pubmedIngestionBaseUrl ?? "-"}
                      </div>
                      <div>
                        OpenTargets URL: {config?.infra.opentargetsIngestionBaseUrl ?? "-"}
                      </div>
                      <div>
                        ChEMBL URL: {config?.infra.chemblIngestionBaseUrl ?? "-"}
                      </div>
                      <div>
                        WHO GHO URL: {config?.infra.epidbIngestionBaseUrl ?? "-"}
                      </div>
                      <div>
                        Tier1 Timeout: {config?.infra.tier1IngestionTimeoutMs ?? "-"}
                      </div>
                    </div>
                    <div className="rounded border p-3">
                      <div className="mb-2 font-medium">Supported Override Keys</div>
                      <div className="flex flex-wrap gap-2">
                        {config?.supportedKeys?.map((key) => (
                          <Badge key={key} variant="outline">
                            {key}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="rounded border p-3 space-y-2">
                      <div className="font-medium">Apply Runtime Config Updates (JSON)</div>
                      <Textarea
                        value={configUpdatesText}
                        onChange={(event) => setConfigUpdatesText(event.target.value)}
                        className="min-h-[140px] font-mono text-xs"
                      />
                      <Input
                        placeholder="Audit note (optional)"
                        value={configNote}
                        onChange={(event) => setConfigNote(event.target.value)}
                      />
                      <Button onClick={() => void handleUpdateConfig()}>
                        Apply Config Update
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="audit">
                <Card>
                  <CardHeader>
                    <CardTitle>Super Admin Audit Logs</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-2 md:grid-cols-3">
                      <Input
                        placeholder="Action filter (optional)"
                        value={auditActionFilter}
                        onChange={(event) => setAuditActionFilter(event.target.value)}
                      />
                      <Input
                        placeholder="Tenant filter from current context"
                        value={selectedTenantId}
                        onChange={(event) => setSelectedTenantId(event.target.value)}
                      />
                      <Button onClick={() => void handleReloadAuditLogs()}>
                        Reload Logs
                      </Button>
                    </div>
                    <div className="space-y-2 text-sm">
                      {auditLogs.map((log) => (
                        <div key={log.id} className="rounded border p-3">
                          <div className="font-medium">
                            {log.action} | {log.tenantId}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {log.actorName ?? "system"} | {log.createdAt}
                          </div>
                          <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </PlatformLayout>
  );
}
