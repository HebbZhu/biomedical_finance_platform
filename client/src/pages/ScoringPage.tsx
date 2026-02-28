import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { Search, TrendingUp, Star, BarChart3, RefreshCw, Building2, Award, Activity } from "lucide-react";

interface ScoreDimension {
  name: string;
  score: number;
  weight: number;
  details: string;
  evidence: Record<string, any>;
}

interface CompanyScore {
  companyId: string;
  companyName: string;
  totalScore: number;
  dimensions: ScoreDimension[];
  rank?: number;
  percentile?: number;
  generatedAt: string;
}

interface LeaderboardEntry {
  rank: number;
  companyId: string;
  companyName: string;
  totalScore: number;
  dimensions: { name: string; score: number }[];
}

export default function ScoringPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [searchCompany, setSearchCompany] = useState("");
  const [selectedCompany, setSelectedCompany] = useState<CompanyScore | null>(null);

  const { data: leaderboardData, isLoading: leaderboardLoading, refetch: refetchLeaderboard } = useQuery({
    queryKey: ["scoring-leaderboard"],
    queryFn: async () => {
      const res = await fetch("/api/scoring/scores/leaderboard?limit=20", {
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Failed to fetch leaderboard");
      return res.json();
    },
    enabled: true,
  });

  const { data: topData, isLoading: topLoading } = useQuery({
    queryKey: ["scoring-top"],
    queryFn: async () => {
      const res = await fetch("/api/scoring/scores/top?limit=10", {
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Failed to fetch top opportunities");
      return res.json();
    },
    enabled: true,
  });

  const getScoreGrade = (score: number): { grade: string; color: string } => {
    if (score >= 80) return { grade: "A", color: "text-green-500" };
    if (score >= 60) return { grade: "B", color: "text-blue-500" };
    if (score >= 40) return { grade: "C", color: "text-yellow-500" };
    return { grade: "D", color: "text-red-500" };
  };

  const getScoreLabel = (score: number): string => {
    if (score >= 80) return t('scoring.excellent');
    if (score >= 60) return t('scoring.good');
    if (score >= 40) return t('scoring.fair');
    return t('scoring.poor');
  };

  const handleSearch = async () => {
    if (!searchCompany.trim()) return;
    
    try {
      const res = await fetch(`/api/scoring/scores/company/${searchCompany}`, {
        headers: { "Content-Type": "application/json" },
      });
      
      if (!res.ok) {
        toast({
          title: t('scoring.searchFailed'),
          description: t('scoring.companyNotFound'),
          variant: "destructive",
        });
        return;
      }
      
      const data = await res.json();
      setSelectedCompany(data.data);
    } catch {
      toast({
        title: t('scoring.searchFailed'),
        description: t('scoring.tryAgain'),
        variant: "destructive",
      });
    }
  };

  const leaderboard: LeaderboardEntry[] = leaderboardData?.data?.leaderboard || [];
  const topOpportunities: CompanyScore[] = topData?.data?.opportunities || [];

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <TrendingUp className="h-8 w-8" />
            {t('scoring.title')}
          </h1>
          <p className="text-muted-foreground mt-1">
            {t('scoring.description')}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetchLeaderboard()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t('common.refresh')}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t('scoring.totalCompanies')}</CardDescription>
            <CardTitle className="text-4xl">{leaderboard.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t('scoring.averageScore')}</CardDescription>
            <CardTitle className="text-4xl">
              {leaderboard.length > 0 
                ? Math.round(leaderboard.reduce((sum: number, e: LeaderboardEntry) => sum + e.totalScore, 0) / leaderboard.length)
                : 0}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t('scoring.gradeA')}</CardDescription>
            <CardTitle className="text-4xl text-green-500">
              {leaderboard.filter((e: LeaderboardEntry) => e.totalScore >= 80).length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Star className="h-5 w-5" />
              {t('scoring.topOpportunities')}
            </CardTitle>
            <CardDescription>
              {t('scoring.topOpportunitiesDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {topLoading ? (
              <div className="text-center py-8">{t('common.loading')}</div>
            ) : topOpportunities.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {t('scoring.noData')}
              </div>
            ) : (
              <div className="space-y-3">
                {topOpportunities.map((company, idx) => {
                  const { grade, color } = getScoreGrade(company.totalScore);
                  return (
                    <div
                      key={company.companyId}
                      className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent/50 cursor-pointer transition-colors"
                      onClick={() => setSelectedCompany(company)}
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant={idx < 3 ? "default" : "secondary"} className="w-8 justify-center">
                          {idx + 1}
                        </Badge>
                        <div>
                          <p className="font-medium">{company.companyName}</p>
                          <p className="text-xs text-muted-foreground">
                            {t('scoring.percentile')}: {company.percentile}%
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-2xl font-bold ${color}`}>{grade}</div>
                        <p className="text-xs text-muted-foreground">
                          {company.totalScore.toFixed(1)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              {t('scoring.leaderboard')}
            </CardTitle>
            <CardDescription>
              {t('scoring.leaderboardDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {leaderboardLoading ? (
                <div className="text-center py-8">{t('common.loading')}</div>
              ) : leaderboard.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t('scoring.noData')}
                </div>
              ) : (
                leaderboard.slice(0, 10).map((entry: LeaderboardEntry) => {
                  const { grade, color } = getScoreGrade(entry.totalScore);
                  return (
                    <div key={entry.companyId} className="flex items-center gap-3">
                      <div className="w-8 text-center font-bold text-muted-foreground">
                        #{entry.rank}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-medium">{entry.companyName}</span>
                          <span className={`font-bold ${color}`}>{entry.totalScore.toFixed(1)}</span>
                        </div>
                        <Progress value={entry.totalScore} className="h-2" />
                      </div>
                      <Badge variant="outline" className={color}>{grade}</Badge>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            {t('scoring.searchCompany')}
          </CardTitle>
          <CardDescription>
            {t('scoring.searchCompanyDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder={t('scoring.enterCompanyId')}
              value={searchCompany}
              onChange={(e) => setSearchCompany(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <Button onClick={handleSearch}>{t('scoring.search')}</Button>
          </div>

          {selectedCompany && (
            <div className="mt-6 p-6 border rounded-lg bg-card">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h3 className="text-2xl font-bold flex items-center gap-2">
                    <Building2 className="h-6 w-6" />
                    {selectedCompany.companyName}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t('scoring.generatedAt')}: {new Date(selectedCompany.generatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <div className={`text-5xl font-bold ${getScoreGrade(selectedCompany.totalScore).color}`}>
                    {getScoreGrade(selectedCompany.totalScore).grade}
                  </div>
                  <p className="text-lg font-semibold mt-1">
                    {selectedCompany.totalScore.toFixed(1)} / 100
                  </p>
                  <Badge variant="outline" className="mt-1">
                    {getScoreLabel(selectedCompany.totalScore)}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {selectedCompany.dimensions.map((dim, idx) => {
                  const dimGrade = getScoreGrade(dim.score);
                  return (
                    <div key={idx} className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-sm">{dim.name}</span>
                        <Award className={`h-4 w-4 ${dimGrade.color}`} />
                      </div>
                      <div className="text-2xl font-bold mb-1">{dim.score.toFixed(0)}</div>
                      <Progress value={dim.score} className="h-1 mb-2" />
                      <p className="text-xs text-muted-foreground">{dim.details}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            {t('scoring.gradingCriteria')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 border rounded-lg text-center">
              <div className="text-3xl font-bold text-green-500 mb-1">A</div>
              <p className="text-sm text-muted-foreground">{t('scoring.excellent')}</p>
              <p className="text-xs text-muted-foreground">80-100</p>
            </div>
            <div className="p-4 border rounded-lg text-center">
              <div className="text-3xl font-bold text-blue-500 mb-1">B</div>
              <p className="text-sm text-muted-foreground">{t('scoring.good')}</p>
              <p className="text-xs text-muted-foreground">60-79</p>
            </div>
            <div className="p-4 border rounded-lg text-center">
              <div className="text-3xl font-bold text-yellow-500 mb-1">C</div>
              <p className="text-sm text-muted-foreground">{t('scoring.fair')}</p>
              <p className="text-xs text-muted-foreground">40-59</p>
            </div>
            <div className="p-4 border rounded-lg text-center">
              <div className="text-3xl font-bold text-red-500 mb-1">D</div>
              <p className="text-sm text-muted-foreground">{t('scoring.poor')}</p>
              <p className="text-xs text-muted-foreground">0-39</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
