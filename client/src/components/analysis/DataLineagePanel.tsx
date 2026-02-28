import React, { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";

const text = (value: unknown) => (typeof value === "string" ? value : "");
const norm = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

export default function DataLineagePanel({ report }: { report: any }) {
  const lineage = report?.data_lineage;
  if (!lineage) {
    return (
      <div className="text-xs text-muted-foreground">
        No structured data lineage recorded.
      </div>
    );
  }

  const retrieval = lineage?.retrieval ?? {};
  const evidence = lineage?.evidence ?? {};
  const extraction = lineage?.extraction ?? {};
  const arbitration = lineage?.arbitration ?? {};
  const reviewQueue = lineage?.review_queue ?? {};
  const snapshots = lineage?.snapshots ?? {};
  const taskId = String(lineage?.task_id ?? "");

  const [pipelineFilter, setPipelineFilter] = useState("");
  const [indicationFilter, setIndicationFilter] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [paramKeyFilter, setParamKeyFilter] = useState("");

  const filterOptions = useMemo(() => {
    const pipelines = new Set<string>();
    const indications = new Set<string>();
    const providers = new Set<string>();
    const paramKeys = new Set<string>();

    for (const q of retrieval.queries || []) {
      if (q.pipeline) pipelines.add(String(q.pipeline));
      if (q.indication) indications.add(String(q.indication));
    }
    for (const m of evidence.materials || []) {
      if (m.pipeline) pipelines.add(String(m.pipeline));
      if (m.indication) indications.add(String(m.indication));
      if (m.provider) providers.add(String(m.provider));
    }
    for (const run of extraction.runs || []) {
      if (run.provider) providers.add(String(run.provider));
    }
    for (const entry of arbitration.entries || []) {
      if (entry.pipeline) pipelines.add(String(entry.pipeline));
      if (entry.indication) indications.add(String(entry.indication));
      if (entry.paramKey) paramKeys.add(String(entry.paramKey));
      if (entry?.chosen?.provider) providers.add(String(entry.chosen.provider));
    }
    for (const p of reviewQueue.pending_params || []) {
      if (p.pipeline) pipelines.add(String(p.pipeline));
      if (p.indication) indications.add(String(p.indication));
      if (p.paramKey) paramKeys.add(String(p.paramKey));
    }

    return {
      pipelines: Array.from(pipelines).sort(),
      indications: Array.from(indications).sort(),
      providers: Array.from(providers).sort(),
      paramKeys: Array.from(paramKeys).sort(),
    };
  }, [
    retrieval.queries,
    evidence.materials,
    extraction.runs,
    arbitration.entries,
    reviewQueue.pending_params,
  ]);

  const matches = (args: {
    pipeline?: unknown;
    indication?: unknown;
    provider?: unknown;
    paramKey?: unknown;
  }) => {
    if (pipelineFilter && norm(args.pipeline) !== norm(pipelineFilter))
      return false;
    if (indicationFilter && norm(args.indication) !== norm(indicationFilter))
      return false;
    if (providerFilter && norm(args.provider) !== norm(providerFilter))
      return false;
    if (paramKeyFilter && norm(args.paramKey) !== norm(paramKeyFilter))
      return false;
    return true;
  };

  const filteredRetrieval = (retrieval.queries || []).filter((q: any) =>
    matches({ pipeline: q.pipeline, indication: q.indication }),
  );
  const filteredEvidence = (evidence.materials || []).filter((m: any) =>
    matches({
      pipeline: m.pipeline,
      indication: m.indication,
      provider: m.provider,
    }),
  );
  const filteredExtraction = (extraction.runs || []).filter((run: any) =>
    matches({ provider: run.provider }),
  );
  const filteredArbitration = (arbitration.entries || []).filter((entry: any) =>
    matches({
      pipeline: entry.pipeline,
      indication: entry.indication,
      provider: entry?.chosen?.provider,
      paramKey: entry.paramKey,
    }),
  );
  const filteredPending = (reviewQueue.pending_params || []).filter((p: any) =>
    matches({
      pipeline: p.pipeline,
      indication: p.indication,
      paramKey: p.paramKey,
    }),
  );
  const filteredSnapshots = (snapshots.manifest || []).filter((s: any) =>
    matches({
      pipeline: s.pipeline,
      indication: s.indication,
      provider: s.provider,
    }),
  );

  return (
    <div className="space-y-2">
      <div className="font-semibold">Data Lineage</div>
      <div className="rounded border bg-muted/20 p-2 text-xs">
        <div>
          version={lineage.version} generated_at={lineage.generated_at}
        </div>
        <div>
          task_id={lineage.task_id} company={lineage.company_name}
        </div>
      </div>

      <div className="rounded border bg-muted/20 p-2">
        <div className="mb-2 text-xs font-medium">Filters</div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
          <select
            className="h-8 rounded border bg-background px-2 text-xs"
            value={pipelineFilter}
            onChange={(e) => setPipelineFilter(e.target.value)}
          >
            <option value="">pipeline: all</option>
            {filterOptions.pipelines.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <select
            className="h-8 rounded border bg-background px-2 text-xs"
            value={indicationFilter}
            onChange={(e) => setIndicationFilter(e.target.value)}
          >
            <option value="">indication: all</option>
            {filterOptions.indications.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <select
            className="h-8 rounded border bg-background px-2 text-xs"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
          >
            <option value="">provider: all</option>
            {filterOptions.providers.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <select
            className="h-8 rounded border bg-background px-2 text-xs"
            value={paramKeyFilter}
            onChange={(e) => setParamKeyFilter(e.target.value)}
          >
            <option value="">paramKey: all</option>
            {filterOptions.paramKeys.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
      </div>

      <details className="rounded border bg-muted/20 p-2" open>
        <summary className="cursor-pointer text-sm font-medium">
          Retrieval ({filteredRetrieval.length}/{retrieval.query_count ?? 0})
        </summary>
        <div className="mt-2 space-y-1 text-xs">
          {filteredRetrieval.slice(0, 30).map((q: any) => (
            <div key={q.query_id} className="rounded border p-2">
              <div className="font-medium">{q.query}</div>
              <div className="text-muted-foreground">
                id={q.query_id} intent={q.intent}
                {q.pipeline ? ` pipeline=${q.pipeline}` : ""}
                {q.indication ? ` indication=${q.indication}` : ""}
              </div>
            </div>
          ))}
        </div>
      </details>

      <details className="rounded border bg-muted/20 p-2">
        <summary className="cursor-pointer text-sm font-medium">
          Evidence ({filteredEvidence.length}/
          {evidence.source_material_count ?? 0})
        </summary>
        <div className="mt-2 space-y-1 text-xs">
          {filteredEvidence.slice(0, 40).map((m: any) => (
            <div key={m.material_id} className="rounded border p-2">
              <div className="font-medium break-all">{m.source_ref}</div>
              <div className="text-muted-foreground">
                provider={m.provider} type={m.source_type} query={m.query_id}
                {m.evidence_document_id ? ` doc=${m.evidence_document_id}` : ""}
              </div>
              {m.request_preview ? (
                <pre className="mt-1 max-h-20 overflow-auto whitespace-pre-wrap rounded bg-background p-2">
                  {text(m.request_preview)}
                </pre>
              ) : null}
            </div>
          ))}
        </div>
      </details>

      <details className="rounded border bg-muted/20 p-2">
        <summary className="cursor-pointer text-sm font-medium">
          Extraction ({filteredExtraction.length}/{extraction.model_count ?? 0})
        </summary>
        <div className="mt-2 space-y-1 text-xs">
          {filteredExtraction.map((run: any) => (
            <div key={run.provider} className="rounded border p-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-medium">{run.provider}</div>
                <div className="flex items-center gap-2">
                  {run.selected ? <Badge>selected</Badge> : null}
                  <Badge variant="secondary">
                    {run.parse_status || "parsed"}
                  </Badge>
                </div>
              </div>
              <div className="text-muted-foreground">
                confidence=
                {typeof run.confidence === "number"
                  ? run.confidence.toFixed(2)
                  : "-"}
              </div>
            </div>
          ))}
        </div>
      </details>

      <details className="rounded border bg-muted/20 p-2">
        <summary className="cursor-pointer text-sm font-medium">
          Snapshots ({filteredSnapshots.length}/{snapshots.count ?? 0})
        </summary>
        <div className="mt-2 space-y-1 text-xs">
          {filteredSnapshots.slice(0, 60).map((item: any) => (
            <div key={item.snapshot_id} className="rounded border p-2">
              <div className="font-medium">
                {item.snapshot_id} / {item.kind} / {item.provider || "unknown"}
              </div>
              <div className="text-muted-foreground">
                {item.query_id ? `query=${item.query_id} ` : ""}
                {item.pipeline ? `pipeline=${item.pipeline} ` : ""}
                {item.indication ? `indication=${item.indication} ` : ""}
                {item.created_at}
              </div>
              {taskId ? (
                <a
                  className="text-primary underline underline-offset-4"
                  href={api.analysisSnapshotDownloadUrl(
                    taskId,
                    item.snapshot_id,
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  Download raw JSON snapshot
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </details>

      <details className="rounded border bg-muted/20 p-2">
        <summary className="cursor-pointer text-sm font-medium">
          Arbitration (filtered={filteredArbitration.length}, high=
          {arbitration.high_conflict_count ?? 0})
        </summary>
        <div className="mt-2 space-y-1 text-xs">
          {filteredArbitration.slice(0, 40).map((entry: any, idx: number) => (
            <div
              key={`${entry.pipeline}-${entry.indication}-${entry.paramKey}-${idx}`}
              className="rounded border p-2"
            >
              <div className="font-medium">
                {entry.pipeline} / {entry.indication} / {entry.paramKey}
              </div>
              <div className="text-muted-foreground">
                conflict={entry.conflictLevel} spread={entry.spreadRatio}
              </div>
            </div>
          ))}
        </div>
      </details>

      <details className="rounded border bg-muted/20 p-2">
        <summary className="cursor-pointer text-sm font-medium">
          Pending Review ({filteredPending.length}/
          {reviewQueue.pending_param_count ?? 0})
        </summary>
        <div className="mt-2 space-y-1 text-xs">
          {filteredPending.slice(0, 50).map((p: any) => (
            <div key={p.id} className="rounded border p-2">
              <div className="font-medium">{p.paramKey}</div>
              <div className="text-muted-foreground">
                {p.pipeline} / {p.indication} value={p.value} conf=
                {p.confidence}
              </div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
