import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "react-i18next";
import { TrendingUp, TrendingDown, Minus, Flame, RefreshCw, ArrowRight, BarChart3 } from "lucide-react";

interface HotspotTopic {
  id: string;
  topic: string;
  category: string;
  热度: number;
  trend: "rising" | "stable" | "declining";
  relatedEntities: {
    companies: string[];
    drugs: string[];
    indications: string[];
  };
  sourceArticles: string[];
}

export default function HotspotsPage() {
  const { t } = useTranslation();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const { data: hotspotsData, isLoading: hotspotsLoading, refetch: refetchHotspots } = useQuery({
    queryKey: ["hotspots"],
    queryFn: async () => {
      const res = await fetch("/api/hotspot/hotspots?limit=20", {
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Failed to fetch hotspots");
      return res.json();
    },
  });

  const { data: trendingData, isLoading: trendingLoading } = useQuery({
    queryKey: ["trending"],
    queryFn: async () => {
      const res = await fetch("/api/hotspot/hotspots/trending?limit=10", {
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Failed to fetch trending");
      return res.json();
    },
  });

  const { data: categoriesData } = useQuery({
    queryKey: ["hotspot-categories"],
    queryFn: async () => {
      const res = await fetch("/api/hotspot/hotspots/categories", {
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Failed to fetch categories");
      return res.json();
    },
  });

  const getTrendIcon = (trend: string) => {
    if (trend === "rising") return <TrendingUp className="h-4 w-4 text-green-500" />;
    if (trend === "declining") return <TrendingDown className="h-4 w-4 text-red-500" />;
    return <Minus className="h-4 w-4 text-gray-500" />;
  };

  const getTrendColor = (trend: string) => {
    if (trend === "rising") return "bg-green-100 text-green-800";
    if (trend === "declining") return "bg-red-100 text-red-800";
    return "bg-gray-100 text-gray-800";
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      "临床进展": "bg-blue-100 text-blue-800",
      "融资并购": "bg-purple-100 text-purple-800",
      "政策监管": "bg-yellow-100 text-yellow-800",
      "技术突破": "bg-pink-100 text-pink-800",
      "市场动态": "bg-green-100 text-green-800",
      "合作授权": "bg-orange-100 text-orange-800",
      "研发管线": "bg-indigo-100 text-indigo-800",
      "新药上市": "bg-red-100 text-red-800",
    };
    return colors[category] || "bg-gray-100 text-gray-800";
  };

  const hotspots: HotspotTopic[] = hotspotsData?.data?.hotspots || [];
  const trending: HotspotTopic[] = trendingData?.data?.trending || [];
  const categories = categoriesData?.data?.distribution || {};

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Flame className="h-8 w-8 text-orange-500" />
            {t('hotspots.title')}
          </h1>
          <p className="text-muted-foreground mt-1">
            {t('hotspots.description')}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetchHotspots()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t('common.refresh')}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t('hotspots.totalTopics')}</CardDescription>
            <CardTitle className="text-4xl">{hotspots.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t('hotspots.trendingNow')}</CardDescription>
            <CardTitle className="text-4xl text-green-500">{trending.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t('hotspots.categories')}</CardDescription>
            <CardTitle className="text-4xl">{Object.keys(categories).length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t('hotspots.totalArticles')}</CardDescription>
            <CardTitle className="text-4xl">
              {hotspots.reduce((sum, h) => sum + h.热度, 0)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">{t('hotspots.all')}</TabsTrigger>
          <TabsTrigger value="trending">{t('hotspots.trending')}</TabsTrigger>
          <TabsTrigger value="categories">{t('hotspots.byCategory')}</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-4">
          {hotspotsLoading ? (
            <div className="text-center py-8">{t('common.loading')}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hotspots.map((hotspot) => (
                <Card key={hotspot.id} className="hover:shadow-md transition-shadow">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-lg">{hotspot.topic}</CardTitle>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge className={getCategoryColor(hotspot.category)}>
                            {hotspot.category}
                          </Badge>
                          <Badge className={getTrendColor(hotspot.trend)}>
                            {getTrendIcon(hotspot.trend)}
                            <span className="ml-1">{t(`hotspots.trends.${hotspot.trend}`)}</span>
                          </Badge>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-3xl font-bold text-orange-500">{hotspot.热度}</div>
                        <p className="text-xs text-muted-foreground">{t('hotspots.articles')}</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {hotspot.relatedEntities.companies.length > 0 && (
                      <div className="mt-2">
                        <p className="text-xs text-muted-foreground mb-1">{t('hotspots.relatedCompanies')}</p>
                        <div className="flex flex-wrap gap-1">
                          {hotspot.relatedEntities.companies.slice(0, 3).map((company, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {company}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {hotspot.relatedEntities.drugs.length > 0 && (
                      <div className="mt-2">
                        <p className="text-xs text-muted-foreground mb-1">{t('hotspots.relatedDrugs')}</p>
                        <div className="flex flex-wrap gap-1">
                          {hotspot.relatedEntities.drugs.slice(0, 3).map((drug, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {drug}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="trending" className="space-y-4">
          {trendingLoading ? (
            <div className="text-center py-8">{t('common.loading')}</div>
          ) : (
            <div className="space-y-3">
              {trending.map((topic, idx) => (
                <Card key={topic.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Badge variant="default" className="w-8 justify-center">
                          {idx + 1}
                        </Badge>
                        <div>
                          <p className="font-medium text-lg">{topic.topic}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge className={getCategoryColor(topic.category)}>
                              {topic.category}
                            </Badge>
                            <span className="text-sm text-muted-foreground">
                              {topic.热度} {t('hotspots.articles')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-5 w-5 text-green-500" />
                        <span className="text-green-500 font-semibold">{t('hotspots.rising')}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(categories).map(([category, count]) => (
              <Card 
                key={category} 
                className={`cursor-pointer hover:shadow-md transition-shadow ${
                  selectedCategory === category ? "ring-2 ring-primary" : ""
                }`}
                onClick={() => setSelectedCategory(category)}
              >
                <CardHeader className="pb-2">
                  <Badge className={getCategoryColor(category)}>{category}</Badge>
                  <CardTitle className="text-3xl mt-2">{count as number}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{t('hotspots.topics')}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
