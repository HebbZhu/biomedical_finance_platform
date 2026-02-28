import React from "react";
import { Badge } from "@/components/ui/badge";

type PreviewItem = {
  provider?: string;
  model?: string;
  endpoint?: string;
  system_prompt?: string;
  user_prompt?: string;
  prompt_scope?: {
    focus?: string;
    sections?: string[];
    constraints?: string[];
  };
  source_list?: Array<{
    title?: string;
    provider?: string;
    source_ref?: string;
    source_type?: string;
    published_year?: number;
    query_id?: string;
    query_intent?: string;
    pipeline_name?: string;
    indication_name?: string;
    content_preview?: string;
  }>;
  status?: string;
  confidence?: number;
  error?: string;
};

const text = (value: unknown) => (typeof value === "string" ? value : "");

export default function ModelInputPreviewPanel({ report }: { report: any }) {
  const previews = Array.isArray(report?.model_input_preview)
    ? (report.model_input_preview as PreviewItem[])
    : [];

  if (previews.length === 0) {
    return (
      <div className="text-xs text-muted-foreground">
        No model input preview recorded.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="font-semibold">Model Input Preview</div>
      {previews.map((item, index) => {
        const sources = Array.isArray(item.source_list) ? item.source_list : [];
        return (
          <details
            key={`${item.provider ?? "provider"}-${index}`}
            className="rounded-md border bg-muted/20 p-2"
            open={index === 0}
          >
            <summary className="cursor-pointer list-none">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium">
                  {item.provider ?? "unknown"}
                  {item.model ? ` (${item.model})` : ""}
                </div>
                <div className="flex items-center gap-2">
                  {typeof item.confidence === "number" ? (
                    <span className="text-[11px] text-muted-foreground">
                      confidence={item.confidence.toFixed(2)}
                    </span>
                  ) : null}
                  {item.status ? (
                    <Badge
                      variant={
                        item.status === "success" ? "default" : "secondary"
                      }
                    >
                      {item.status}
                    </Badge>
                  ) : null}
                </div>
              </div>
            </summary>

            <div className="mt-2 space-y-2 text-xs">
              {item.endpoint ? (
                <div className="text-muted-foreground break-all">
                  endpoint: {item.endpoint}
                </div>
              ) : null}
              {item.error ? (
                <div className="text-red-600 break-words">{item.error}</div>
              ) : null}

              <div className="space-y-1">
                <div className="font-medium">System Prompt</div>
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded bg-background p-2">
                  {text(item.system_prompt)}
                </pre>
              </div>

              <div className="space-y-1">
                <div className="font-medium">User Prompt</div>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-background p-2">
                  {text(item.user_prompt)}
                </pre>
              </div>

              {item.prompt_scope ? (
                <div className="space-y-1">
                  <div className="font-medium">Prompt Scope</div>
                  <div className="rounded bg-background p-2">
                    <div>focus: {item.prompt_scope.focus || "-"}</div>
                    <div>
                      sections:{" "}
                      {(item.prompt_scope.sections || []).join(", ") || "-"}
                    </div>
                    <div>
                      constraints:{" "}
                      {(item.prompt_scope.constraints || []).join(" | ") || "-"}
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="space-y-1">
                <div className="font-medium">Sources ({sources.length})</div>
                <div className="space-y-1">
                  {sources.map((source, sourceIndex) => (
                    <div
                      key={`${source.title ?? "source"}-${sourceIndex}`}
                      className="rounded border p-2"
                    >
                      <div className="font-medium">
                        {source.title ?? "Untitled Source"}
                      </div>
                      <div className="text-muted-foreground break-all">
                        {source.provider ? `provider=${source.provider} ` : ""}
                        {source.source_type
                          ? `type=${source.source_type} `
                          : ""}
                        {source.published_year
                          ? `year=${source.published_year} `
                          : ""}
                        {source.query_intent
                          ? `intent=${source.query_intent} `
                          : ""}
                        {source.pipeline_name
                          ? `pipeline=${source.pipeline_name} `
                          : ""}
                        {source.indication_name
                          ? `indication=${source.indication_name} `
                          : ""}
                        {source.source_ref ?? ""}
                      </div>
                      {source.content_preview ? (
                        <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap rounded bg-background p-2">
                          {source.content_preview}
                        </pre>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </details>
        );
      })}
    </div>
  );
}
