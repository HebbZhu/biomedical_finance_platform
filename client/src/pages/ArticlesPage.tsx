import React, { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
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
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Eye, Trash2, FileText } from "lucide-react";
import { api, type Article } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from 'react-i18next';

const statusVariant = (status: Article["status"]) => {
  if (status === "published") return "default" as const;
  if (status === "archived") return "secondary" as const;
  return "outline" as const;
};

export default function ArticlesPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [articles, setArticles] = useState<Article[]>([]);
  const [search, setSearch] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      const data = await api.listArticles({ limit: 100 });
      setArticles(data.articles);
    } catch {
      toast({
        title: t('articles.loadFailed'),
        description: t('articles.unableToLoad'),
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
    if (!q) return articles;
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.summary || "").toLowerCase().includes(q),
    );
  }, [articles, search]);

  const handleDelete = async (id: string) => {
    try {
      await api.deleteArticle(id);
      toast({ title: t('articles.deleted'), description: t('articles.articleRemoved') });
      await load();
    } catch {
      toast({
        title: t('articles.deleteFailed'),
        description: t('articles.unableToDelete'),
        variant: "destructive",
      });
    }
  };

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-6xl space-y-6 py-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold inline-flex items-center gap-2">
              <FileText className="h-6 w-6" />
              {t('articles.title')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('articles.description')}
            </p>
          </div>
          <Button onClick={() => setLocation("/app/articles/new")}>
            {t('articles.newArticle')}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('articles.articleList')}</CardTitle>
            <CardDescription>{t('articles.total', { count: filtered.length })}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('articles.searchPlaceholder')}
              />
            </div>

            {loading ? (
              <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('articles.title')}</TableHead>
                      <TableHead>{t('articles.source')}</TableHead>
                      <TableHead>{t('articles.status')}</TableHead>
                      <TableHead>{t('articles.publishDate')}</TableHead>
                      <TableHead className="text-right">{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((article) => (
                      <TableRow key={article.id}>
                        <TableCell className="max-w-[420px] truncate font-medium">
                          {article.title}
                        </TableCell>
                        <TableCell>{article.sourceType}</TableCell>
                        <TableCell>
                          <Badge variant={statusVariant(article.status)}>
                            {article.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {article.publishDate
                            ? new Date(article.publishDate).toLocaleDateString()
                            : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setLocation(`/app/articles/${article.id}`)
                              }
                            >
                              <Eye className="mr-1 h-4 w-4" />
                              {t('common.view')}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDelete(article.id)}
                            >
                              <Trash2 className="mr-1 h-4 w-4" />
                              {t('common.delete')}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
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
