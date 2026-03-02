import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "react-i18next";
import { Building2, TrendingUp, MapPin, DollarSign, AlertTriangle, ChevronRight } from "lucide-react";
import { authedFetch } from "@/lib/auth";

interface Company {
  id: string;
  name: string;
  industry: string;
  region: string;
  stockCode?: string;
  companyStatus?: string;
  totalScore?: number;
}

const INDUSTRY_OPTIONS = [
  { value: "biotech", label: "生物技术" },
  { value: "pharma", label: "医药制造" },
  { value: "medical_device", label: "医疗器械" },
  { value: "cdmo", label: "CDMO" },
  { value: "cso", label: "CSO" },
  { value: "research", label: "科研服务" },
];

const FUNDING_STAGES = [
  { value: "seed", label: "种子轮" },
  { value: "series_a", label: "A轮" },
  { value: "series_b", label: "B轮" },
  { value: "series_c", label: "C轮" },
  { value: "ipo", label: "IPO" },
];

const REGIONS = [
  { value: "beijing", label: "北京" },
  { value: "shanghai", label: "上海" },
  { value: "guangdong", label: "广东" },
  { value: "jiangsu", label: "江苏" },
  { value: "zhejiang", label: "浙江" },
];

export default function IntelligencePage() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({
    industry: "",
    fundingStage: "",
    region: "",
    keyword: "",
  });

  const { data: companiesData, isLoading } = useQuery({
    queryKey: ["companies", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.keyword) params.append("search", filters.keyword);
      if (filters.industry) params.append("industry", filters.industry);
      
      const res = await authedFetch(`/api/v1/research/companies?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch companies");
      return res.json();
    },
  });

  const companies: Company[] = companiesData?.data?.companies || [];

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const getScoreColor = (score?: number) => {
    if (!score) return "text-gray-500";
    if (score >= 80) return "text-green-500";
    if (score >= 60) return "text-blue-500";
    if (score >= 40) return "text-yellow-500";
    return "text-red-500";
  };

  const getScoreGrade = (score?: number) => {
    if (!score) return "-";
    if (score >= 80) return "A";
    if (score >= 60) return "B";
    if (score >= 40) return "C";
    return "D";
  };

  return (
    <DashboardLayout>
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Building2 className="h-8 w-8" />
              {t('intelligence.title')}
            </h1>
            <p className="text-muted-foreground mt-1">
              {t('intelligence.description')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>{t('intelligence.filters')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">{t('intelligence.industry')}</label>
                <select
                  className="w-full p-2 border rounded-md"
                  value={filters.industry}
                  onChange={(e) => handleFilterChange("industry", e.target.value)}
                >
                  <option value="">{t('intelligence.all')}</option>
                  {INDUSTRY_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t('intelligence.fundingStage')}</label>
                <select
                  className="w-full p-2 border rounded-md"
                  value={filters.fundingStage}
                  onChange={(e) => handleFilterChange("fundingStage", e.target.value)}
                >
                  <option value="">{t('intelligence.all')}</option>
                  {FUNDING_STAGES.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t('intelligence.region')}</label>
                <select
                  className="w-full p-2 border rounded-md"
                  value={filters.region}
                  onChange={(e) => handleFilterChange("region", e.target.value)}
                >
                  <option value="">{t('intelligence.all')}</option>
                  {REGIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t('intelligence.keyword')}</label>
                <Input
                  placeholder={t('intelligence.searchPlaceholder')}
                  value={filters.keyword}
                  onChange={(e) => handleFilterChange("keyword", e.target.value)}
                />
              </div>

              <Button 
                className="w-full" 
                variant="outline"
                onClick={() => setFilters({ industry: "", fundingStage: "", region: "", keyword: "" })}
              >
                {t('intelligence.reset')}
              </Button>
            </CardContent>
          </Card>

          <div className="lg:col-span-3 space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardDescription>
                    {t('intelligence.totalCompanies')}: {companies.length}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="text-center py-8">{t('common.loading')}</div>
                ) : companies.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    {t('intelligence.noData')}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {companies.slice(0, 20).map((company) => (
                      <div
                        key={company.id}
                        className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="font-medium">{company.name}</p>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <span>{company.industry || '-'}</span>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {company.region || '-'}
                              </span>
                              {company.stockCode && (
                                <>
                                  <span>•</span>
                                  <Badge variant="outline">{company.stockCode}</Badge>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className={`text-2xl font-bold ${getScoreColor(company.totalScore)}`}>
                              {getScoreGrade(company.totalScore)}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {company.totalScore?.toFixed(1) || '-'}
                            </p>
                          </div>
                          <ChevronRight className="w-5 h-5 text-muted-foreground" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
