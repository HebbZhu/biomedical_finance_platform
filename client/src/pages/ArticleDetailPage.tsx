import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "wouter";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  Trash2,
} from "lucide-react";
import { api, type Article } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

const statusVariant = (status: Article["status"]) => {
  if (status === "published") return "default" as const;
  if (status === "archived") return "secondary" as const;
  return "outline" as const;
};

export default function ArticleDetailPage() {
  const [, setLocation] = useLocation();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [article, setArticle] = useState<Article | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const data = await api.getArticle(id);
        setArticle(data);
      } catch {
        toast({
          title: "Load failed",
          description: "Unable to load article",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [id, toast]);

  const meta = useMemo(() => {
    if (!article) return { created: "-", updated: "-", publishDate: "-" };
    const created = article.createdAt
      ? new Date(article.createdAt).toLocaleString()
      : "-";
    const updated = article.updatedAt
      ? new Date(article.updatedAt).toLocaleString()
      : "-";
    const publishDate = article.publishDate
      ? new Date(article.publishDate).toLocaleString()
      : "-";
    return { created, updated, publishDate };
  }, [article]);

  const goBack = () => setLocation("/app/articles");

  const handleDelete = async () => {
    if (!id) return;
    try {
      setDeleting(true);
      await api.deleteArticle(id);
      toast({ title: "Deleted", description: "Article removed" });
      setLocation("/app/articles");
    } catch {
      toast({
        title: "Delete failed",
        description: "Unable to delete article",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="container mx-auto max-w-5xl py-8">Loading...</div>
      </DashboardLayout>
    );
  }

  if (!article) {
    return (
      <DashboardLayout>
        <div className="container mx-auto max-w-5xl py-8 space-y-4">
          <p>Article not found.</p>
          <Button onClick={goBack}>Back</Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-5xl space-y-6 py-6">
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" onClick={goBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleting}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {deleting ? "Deleting..." : "Delete"}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  {article.title}
                </CardTitle>
                <CardDescription>ID: {article.id}</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={statusVariant(article.status)}>
                  {article.status}
                </Badge>
                <Badge variant="outline">{article.sourceType}</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="text-sm">
                <p className="text-muted-foreground">Created</p>
                <p className="inline-flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {meta.created}
                </p>
              </div>
              <div className="text-sm">
                <p className="text-muted-foreground">Updated</p>
                <p className="inline-flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {meta.updated}
                </p>
              </div>
              <div className="text-sm">
                <p className="text-muted-foreground">Publish Date</p>
                <p>{meta.publishDate}</p>
              </div>
            </div>

            {article.author ? (
              <p className="text-sm">
                <span className="text-muted-foreground">Author: </span>
                {article.author}
              </p>
            ) : null}

            {article.url ? (
              <a
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                <ExternalLink className="h-4 w-4" />
                Source link
              </a>
            ) : null}

            {article.summary ? (
              <>
                <Separator />
                <div>
                  <p className="mb-1 text-sm text-muted-foreground">Summary</p>
                  <p className="text-sm">{article.summary}</p>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Content</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[60vh] rounded border">
              <div className="p-4 whitespace-pre-wrap text-sm leading-6">
                {article.content || "No content"}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
