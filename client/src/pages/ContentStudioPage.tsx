import React, { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import axios from "axios";

type Format =
  | "long_article"
  | "short_graphic_post"
  | "podcast_single_host"
  | "podcast_dual_host";

export default function ContentStudioPage() {
  const { toast } = useToast();
  const [topic, setTopic] = useState("NSCLC innovation landscape weekly brief");
  const [format, setFormat] = useState<Format>("long_article");
  const [mode, setMode] = useState<"research" | "disclosure">("research");
  const [materialText, setMaterialText] = useState(
    "FDA update|Regulatory update confirms trial endpoint acceptance|fda.gov\n" +
      "Company filing|Company announced phase III enrollment completion|investor relation",
  );

  const templates = useQuery({
    queryKey: ["content-templates"],
    queryFn: () => api.listContentTemplates(),
  });

  const workflowMutation = useMutation({
    mutationFn: api.runContentWorkflow,
    onError: (error: unknown) => {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : "Request failed";
      toast({
        title: "Workflow failed",
        description: message,
        variant: "destructive",
      });
    },
  });

  const sourceMaterials = useMemo(() => {
    return materialText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [title, excerpt, sourceRef] = line
          .split("|")
          .map((part) => part.trim());
        return {
          title: title || "source",
          excerpt: excerpt || title || "",
          sourceRef: sourceRef || undefined,
        };
      });
  }, [materialText]);

  return (
    <DashboardLayout>
      <div className="space-y-6 p-6">
        <div>
          <h1 className="text-2xl font-semibold">Content Studio Workflow</h1>
          <p className="text-sm text-muted-foreground">
            Run end-to-end pipeline: topic routing, drafting, claim check, and
            review decision.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Workflow Input</CardTitle>
              <CardDescription>
                Configure output format and source materials.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Topic</Label>
                <Input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Format</Label>
                  <select
                    className="w-full rounded border px-3 py-2 text-sm"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as Format)}
                  >
                    <option value="long_article">Long Article</option>
                    <option value="short_graphic_post">
                      Short Graphic Post
                    </option>
                    <option value="podcast_single_host">
                      Podcast Single Host
                    </option>
                    <option value="podcast_dual_host">Podcast Dual Host</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Mode</Label>
                  <select
                    className="w-full rounded border px-3 py-2 text-sm"
                    value={mode}
                    onChange={(e) =>
                      setMode(e.target.value as "research" | "disclosure")
                    }
                  >
                    <option value="research">Research</option>
                    <option value="disclosure">Disclosure</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>
                  Source Materials (title|excerpt|sourceRef per line)
                </Label>
                <Textarea
                  value={materialText}
                  onChange={(e) => setMaterialText(e.target.value)}
                  rows={6}
                />
              </div>
              <Button
                className="w-full"
                disabled={workflowMutation.isPending}
                onClick={() =>
                  workflowMutation.mutate({
                    topic,
                    format,
                    mode,
                    sourceMaterials,
                  })
                }
              >
                {workflowMutation.isPending ? "Running..." : "Run Workflow"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Template Catalog</CardTitle>
              <CardDescription>
                Current style templates available in backend.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {(templates.data ?? []).map((tpl) => (
                <div key={tpl.id} className="rounded border p-3">
                  <div className="flex items-center justify-between">
                    <div className="font-medium">{tpl.name}</div>
                    <Badge variant="outline">{tpl.format}</Badge>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {tpl.description}
                  </div>
                </div>
              ))}
              {(templates.data ?? []).length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No templates loaded.
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {workflowMutation.data ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Draft Output</CardTitle>
                <CardDescription>
                  Decision:{" "}
                  <Badge
                    variant={
                      workflowMutation.data.reviewDecision.pass
                        ? "default"
                        : "destructive"
                    }
                  >
                    {workflowMutation.data.reviewDecision.action}
                  </Badge>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded bg-muted p-3 text-xs">
                  {workflowMutation.data.finalDraft}
                </pre>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Claim Check Matrix</CardTitle>
                <CardDescription>
                  Support rate:{" "}
                  {workflowMutation.data.claimReview.summary.supportRate}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {(workflowMutation.data.claimReview.matrix ?? [])
                  .slice(0, 12)
                  .map((row) => (
                    <div key={row.id} className="rounded border p-2 text-xs">
                      <div className="font-medium">{row.id}</div>
                      <div className="mt-1">{row.claim}</div>
                      <div className="mt-1 text-muted-foreground">
                        status:{" "}
                        <span className="font-medium">{row.status}</span> ·
                        overlap: {row.bestTokenOverlap}
                      </div>
                      <div className="text-muted-foreground">
                        {row.recommendation}
                      </div>
                    </div>
                  ))}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
