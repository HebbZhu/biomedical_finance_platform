import type { ReferenceRegion } from "../../shared/schema";
import type { CompanyAnalysisDraft, RetrievalQuery } from "../providers/types";

const normalizeWhitespace = (value: string) =>
  value.replace(/\s+/g, " ").trim();

const slugify = (value: string) =>
  normalizeWhitespace(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const regionToHuman = (region: ReferenceRegion) => {
  if (region === "US") return "United States";
  if (region === "CN") return "China";
  return "Global";
};

type PlannerArgs = {
  companyName: string;
  region: ReferenceRegion;
  draft: CompanyAnalysisDraft;
  maxQueries?: number;
};

const baseCompanyQueries = (args: {
  companyName: string;
  region: ReferenceRegion;
}): RetrievalQuery[] => {
  const region = regionToHuman(args.region);
  return [
    {
      id: `company-overview-${slugify(args.companyName)}`,
      query: `${args.companyName} company profile pipeline R&D`,
      intent: "company_overview",
    },
    {
      id: `company-financial-${slugify(args.companyName)}`,
      query: `${args.companyName} annual report cash debt shares ${region}`,
      intent: "company_overview",
    },
  ];
};

const pipelineQueries = (args: {
  companyName: string;
  region: ReferenceRegion;
  pipelineName: string;
  indicationName: string;
}): RetrievalQuery[] => {
  const region = regionToHuman(args.region);
  const pipeline = normalizeWhitespace(args.pipelineName);
  const indication = normalizeWhitespace(args.indicationName);
  const idPrefix = `${slugify(pipeline || "pipeline")}-${slugify(indication || "indication")}`;

  return [
    {
      id: `${idPrefix}-trial`,
      query: `${args.companyName} ${pipeline} ${indication} clinical trial`,
      intent: "pipeline_trial",
      pipelineName: pipeline,
      indicationName: indication,
    },
    {
      id: `${idPrefix}-epidemiology`,
      query: `${indication} epidemiology prevalence incidence treated population ${region}`,
      intent: "indication_epidemiology",
      pipelineName: pipeline,
      indicationName: indication,
    },
    {
      id: `${idPrefix}-treatment`,
      query: `${indication} standard of care unmet need ${region}`,
      intent: "indication_treatment",
      pipelineName: pipeline,
      indicationName: indication,
    },
    {
      id: `${idPrefix}-pricing`,
      query: `${indication} annual treatment cost price per patient ${region}`,
      intent: "indication_pricing",
      pipelineName: pipeline,
      indicationName: indication,
    },
  ];
};

export const buildRetrievalQueries = (args: PlannerArgs) => {
  const dedup = new Set<string>();
  const queries: RetrievalQuery[] = [];
  const maxQueries = Math.max(6, Math.min(80, args.maxQueries ?? 48));

  const push = (query: RetrievalQuery) => {
    const key = query.query.toLowerCase();
    if (!key || dedup.has(key) || queries.length >= maxQueries) return;
    dedup.add(key);
    queries.push({
      ...query,
      query: normalizeWhitespace(query.query),
    });
  };

  for (const query of baseCompanyQueries({
    companyName: args.companyName,
    region: args.region,
  })) {
    push(query);
  }

  for (const pipeline of args.draft.pipelines ?? []) {
    const pipelineName = normalizeWhitespace(pipeline.name || "");
    if (!pipelineName) continue;

    for (const indication of pipeline.indications ?? []) {
      const indicationName = normalizeWhitespace(indication.name || "");
      if (!indicationName) continue;
      for (const query of pipelineQueries({
        companyName: args.companyName,
        region: args.region,
        pipelineName,
        indicationName,
      })) {
        push(query);
      }
    }
  }

  return queries;
};
