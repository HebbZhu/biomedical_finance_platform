import React, { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Building2, Plus, Search, Trash2 } from "lucide-react";
import { api, type Company } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from 'react-i18next';

export default function CompaniesPage() {
  const { toast } = useToast();
  const { t } = useTranslation();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newCompany, setNewCompany] = useState({
    name: "",
    industry: "",
    region: "",
    stockCode: "",
    businessScope: "",
    companyStatus: "" as "" | NonNullable<Company["companyStatus"]>,
  });

  const load = async () => {
    try {
      setLoading(true);
      const data = await api.listCompanies({ limit: 100 });
      setCompanies(data.companies);
    } catch {
      toast({
        title: t('companies.loadFailed'),
        description: t('companies.unableToLoad'),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.businessScope || "").toLowerCase().includes(q) ||
        (c.region || "").toLowerCase().includes(q),
    );
  }, [companies, search]);

  const missingFieldLabels = useMemo(() => ({
    unifiedCode: t('companies.fields.unifiedCode'),
    legalRepresentative: t('companies.fields.legalRepresentative'),
    establishmentDate: t('companies.fields.establishmentDate'),
    registeredCapital: t('companies.fields.registeredCapital'),
    businessScope: t('companies.fields.businessScope'),
    industry: t('companies.fields.industry'),
    region: t('companies.fields.region'),
    companyStatus: t('companies.fields.companyStatus'),
  }), [t]);

  const formatMissingFields = (fields: string[]) =>
    fields.map((field) => {
      const key = field as keyof typeof missingFieldLabels;
      return missingFieldLabels[key] ?? field;
    });

  const handleCreate = async () => {
    if (!newCompany.name.trim()) {
      toast({
        title: t('companies.missingName'),
        description: t('companies.nameRequired'),
        variant: "destructive",
      });
      return;
    }

    try {
      setCreating(true);
      await api.createCompany({
        name: newCompany.name.trim(),
        industry: newCompany.industry || undefined,
        region: newCompany.region || undefined,
        stockCode: newCompany.stockCode || undefined,
        businessScope: newCompany.businessScope || undefined,
        companyStatus: newCompany.companyStatus || undefined,
      });
      toast({ title: t('companies.created'), description: t('companies.companyCreated') });
      setDialogOpen(false);
      setNewCompany({
        name: "",
        industry: "",
        region: "",
        stockCode: "",
        businessScope: "",
        companyStatus: "",
      });
      await load();
    } catch {
      toast({
        title: t('companies.createFailed'),
        description: t('companies.unableToCreate'),
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteCompany(id);
      toast({ title: t('companies.deleted'), description: t('companies.companyRemoved') });
      await load();
    } catch {
      toast({
        title: t('companies.deleteFailed'),
        description: t('companies.unableToDelete'),
        variant: "destructive",
      });
    }
  };

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-6xl space-y-6 py-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="inline-flex items-center gap-2 text-2xl font-semibold">
              <Building2 className="h-6 w-6" />
              {t('companies.title')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('companies.description')}
            </p>
          </div>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                {t('companies.newCompany')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('companies.createCompany')}</DialogTitle>
                <DialogDescription>
                  {t('companies.createCompanyDescription')}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 py-2">
                <div className="space-y-1">
                  <Label htmlFor="name">{t('companies.name')} *</Label>
                  <Input
                    id="name"
                    value={newCompany.name}
                    onChange={(e) =>
                      setNewCompany((s) => ({ ...s, name: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="industry">{t('companies.industry')}</Label>
                  <Input
                    id="industry"
                    value={newCompany.industry}
                    onChange={(e) =>
                      setNewCompany((s) => ({ ...s, industry: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="region">{t('companies.region')}</Label>
                  <Input
                    id="region"
                    value={newCompany.region}
                    onChange={(e) =>
                      setNewCompany((s) => ({ ...s, region: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="stockCode">{t('companies.stockCode')}</Label>
                  <Input
                    id="stockCode"
                    value={newCompany.stockCode}
                    onChange={(e) =>
                      setNewCompany((s) => ({
                        ...s,
                        stockCode: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="companyStatus">{t('companies.companyStatus')}</Label>
                  <Input
                    id="companyStatus"
                    value={newCompany.companyStatus}
                    onChange={(e) =>
                      setNewCompany((s) => ({
                        ...s,
                        companyStatus: e.target.value as
                          | ""
                          | NonNullable<Company["companyStatus"]>,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="businessScope">{t('companies.businessScope')}</Label>
                  <Input
                    id="businessScope"
                    value={newCompany.businessScope}
                    onChange={(e) =>
                      setNewCompany((s) => ({
                        ...s,
                        businessScope: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                  disabled={creating}
                >
                  {t('common.cancel')}
                </Button>
                <Button onClick={handleCreate} disabled={creating}>
                  {creating ? t('common.loading') : t('common.create')}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
              <CardTitle>{t('companies.companyList')}</CardTitle>
              <CardDescription>{t('companies.total', { count: filtered.length })}</CardDescription>
            </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('companies.searchPlaceholder')}
              />
            </div>

            {loading ? (
              <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('companies.name')}</TableHead>
                      <TableHead>{t('companies.companyStatus')}</TableHead>
                      <TableHead>{t('companies.industry')}</TableHead>
                      <TableHead>{t('companies.region')}</TableHead>
                      <TableHead>{t('companies.dataQuality')}</TableHead>
                      <TableHead className="text-right">{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((company) => {
                      const dataQuality = company.data_quality;
                      const missingFields = dataQuality?.missing_fields ?? [];
                      const missingCount = missingFields.length;
                      const qualityLevel = dataQuality?.quality_level;
                      const qualityLabel = qualityLevel
                        ? t(`companies.qualityLevels.${qualityLevel}`)
                        : t('companies.qualityUnknown');
                      const qualityScore =
                        dataQuality?.quality_score != null
                          ? `${Math.round(dataQuality.quality_score * 100)}%`
                          : t('companies.qualityUnknown');
                      const source = dataQuality?.source || t('companies.qualityUnknown');
                      const updatedAt = dataQuality?.updated_at || t('companies.qualityUnknown');

                      const missingLabels =
                        missingCount > 0
                          ? formatMissingFields(missingFields)
                          : [t('companies.missingNone')];

                      const badgeVariant =
                        qualityLevel === "high"
                          ? "default"
                          : qualityLevel === "medium"
                            ? "secondary"
                            : "destructive";

                      return (
                      <TableRow key={company.id}>
                        <TableCell className="font-medium">
                          {company.name}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {company.companyStatus || "-"}
                          </Badge>
                        </TableCell>
                        <TableCell>{company.industry || "-"}</TableCell>
                        <TableCell>{company.region || "-"}</TableCell>
                        <TableCell>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="ghost" size="sm" className="px-2">
                                <Badge variant={badgeVariant}>
                                  {qualityLabel}
                                </Badge>
                                <span className="ml-2 text-xs text-muted-foreground">
                                  {missingCount > 0
                                    ? t('companies.missingCount', { count: missingCount })
                                    : t('companies.missingNone')}
                                </span>
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-72 space-y-2 text-sm">
                              <div>
                                <div className="text-xs uppercase text-muted-foreground">
                                  {t('companies.missingFields')}
                                </div>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {missingLabels.map((label) => (
                                    <Badge key={label} variant="outline">
                                      {label}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                              <div>
                                <div className="text-xs uppercase text-muted-foreground">
                                  {t('companies.dataSource')}
                                </div>
                                <div className="mt-1">{source}</div>
                              </div>
                              <div>
                                <div className="text-xs uppercase text-muted-foreground">
                                  {t('companies.updatedAt')}
                                </div>
                                <div className="mt-1">{updatedAt}</div>
                              </div>
                              <div>
                                <div className="text-xs uppercase text-muted-foreground">
                                  {t('companies.qualityScore')}
                                </div>
                                <div className="mt-1">{qualityScore}</div>
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDelete(company.id)}
                          >
                            <Trash2 className="mr-1 h-4 w-4" />
                            {t('common.delete')}
                          </Button>
                        </TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
