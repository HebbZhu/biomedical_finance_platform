import { v4 as uuidv4 } from "uuid";
import prisma from "../db/prisma";
import { ANALYSIS_MODEL_PROVIDERS, ANALYSIS_SOURCE_LIMIT } from "../config";
import type { ReferenceParamKey, ReferenceRegion } from "../../shared/schema";
import { getParamPromptSpec } from "./paramPromptLibrary";
import type { SourceMaterial } from "../providers/types";
import { log } from "../observability/logger";
import { persistSourceMaterials } from "./materialPersistence";
import { getParamModelProviders } from "../providers/paramModelProviders";

type GapItem = {
  region: ReferenceRegion;
  scopeLevel: "baseline" | "domain";
  indicationKey?: string;
  indicationName?: string;
  paramKey: ReferenceParamKey;
  suggestedQueries: string[];
};

const truncate = (text: string, max = 4000) =>
  text.length <= max ? text : `${text.slice(0, max)}...`;

const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
  timeoutMs = 1800,
) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const clinicalTrialsSearch = async (term: string, pageSize: number) => {
  const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(
    term,
  )}&pageSize=${encodeURIComponent(String(Math.max(1, Math.min(10, pageSize))))}`;
  const response = await fetchWithTimeout(url, { method: "GET" });
  if (!response.ok) return [];
  const payload = (await response.json()) as any;
  const rows = Array.isArray(payload?.studies) ? payload.studies : [];
  return rows as any[];
};

const wikipediaSearchTitle = async (term: string) => {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&format=json&srsearch=${encodeURIComponent(
    term,
  )}`;
  const response = await fetchWithTimeout(url, { method: "GET" });
  if (!response.ok) return null;
  const payload = (await response.json()) as any;
  const rows = payload?.query?.search;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const title = String(rows[0]?.title ?? "").trim();
  return title || null;
};

const wikipediaSummaryByTitle = async (title: string) => {
  const encoded = encodeURIComponent(title);
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`;
  const response = await fetchWithTimeout(url, { method: "GET" });
  if (!response.ok) return null;
  const payload = (await response.json()) as any;
  const extract = String(payload?.extract ?? "").trim();
  if (!extract) return null;
  return {
    title: String(payload?.title ?? title).trim(),
    sourceRef: String(payload?.content_urls?.desktop?.page ?? url).trim(),
    content: truncate(extract),
  };
};

const pubmedEsearch = async (term: string, retmax: number) => {
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${encodeURIComponent(
    String(Math.max(1, Math.min(10, retmax))),
  )}&term=${encodeURIComponent(term)}`;
  const response = await fetch(url, { method: "GET" });
  if (!response.ok) return [];
  const payload = (await response.json()) as any;
  const ids = payload?.esearchresult?.idlist;
  return Array.isArray(ids) ? (ids as string[]) : [];
};

const stripXml = (value: string) =>
  value
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const pubmedEfetch = async (pmids: string[]) => {
  if (pmids.length === 0)
    return [] as Array<{
      title: string;
      year?: number;
      abstract: string;
      sourceRef: string;
    }>;

  const ids = pmids.slice(0, 10).join(",");
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&id=${encodeURIComponent(
    ids,
  )}`;
  const response = await fetch(url, { method: "GET" });
  if (!response.ok) return [];
  const xml = await response.text();

  const articles = xml.split("<PubmedArticle>").slice(1);
  return articles
    .map((chunk) => {
      const titleMatch = chunk.match(
        /<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/,
      );
      const title = titleMatch ? stripXml(titleMatch[1]) : "PubMed Article";

      const yearMatch = chunk.match(/<Year>(\d{4})<\/Year>/);
      const year = yearMatch ? Number(yearMatch[1]) : undefined;

      const abstractMatches: string[] = [];
      const abstractRegex = /<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g;
      let abstractMatch: RegExpExecArray | null;
      while ((abstractMatch = abstractRegex.exec(chunk)) !== null) {
        abstractMatches.push(stripXml(abstractMatch[1] ?? ""));
      }
      const abstract = abstractMatches.join(" ").trim();

      const pmidMatch = chunk.match(/<PMID[^>]*>(\d+)<\/PMID>/);
      const pmid = pmidMatch?.[1] ?? "";
      const sourceRef = pmid
        ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
        : "https://pubmed.ncbi.nlm.nih.gov/";

      return { title, year, abstract, sourceRef };
    })
    .filter((item) => item.abstract.length > 0);
};

const collectMaterialsForGaps = async (args: {
  companyName: string;
  gaps: GapItem[];
  maxItems: number;
}) => {
  const materials: SourceMaterial[] = [];

  // Task context keeps the run auditable even if network sources fail.
  materials.push({
    title: `${args.companyName} gap fill task context`,
    provider: "internal",
    sourceRef: "internal://gap_fill/context",
    sourceType: "other",
    confidence: 1,
    content: `Company selected: ${args.companyName}. Selected gaps: ${args.gaps.length}.`,
  });

  const queries = Array.from(
    new Set(
      args.gaps
        .flatMap((gap) => gap.suggestedQueries.slice(0, 1))
        .map((q) => q.trim())
        .filter(Boolean),
    ),
  ).slice(0, 8);

  for (const query of queries) {
    try {
      const pmids = await pubmedEsearch(query, 5);
      const fetched = await pubmedEfetch(pmids);
      for (const item of fetched) {
        materials.push({
          title: item.title,
          provider: "pubmed",
          sourceRef: item.sourceRef,
          sourceType: "paper",
          confidence: 0.6,
          content: truncate(item.abstract),
          publishedYear: item.year,
        });
      }
    } catch (err) {
      log("warn", "gap_fill_pubmed_failed", {
        query,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    try {
      const studies = await clinicalTrialsSearch(query, 3);
      for (const study of studies) {
        const protocol = study?.protocolSection ?? {};
        const idModule = protocol?.identificationModule ?? {};
        const descModule = protocol?.descriptionModule ?? {};
        const conditionModule = protocol?.conditionsModule ?? {};
        const nctId = String(idModule?.nctId ?? "").trim();
        const title =
          String(idModule?.officialTitle ?? "").trim() ||
          String(idModule?.briefTitle ?? "").trim() ||
          "Clinical Trial";
        const summary = String(descModule?.briefSummary ?? "").trim();
        const conditions = Array.isArray(conditionModule?.conditions)
          ? conditionModule.conditions.join(", ")
          : "";
        materials.push({
          title,
          provider: "clinicaltrials",
          sourceRef: nctId
            ? `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`
            : `https://clinicaltrials.gov/search?term=${encodeURIComponent(query)}`,
          sourceType: "regulatory",
          confidence: 0.56,
          content: truncate(
            [
              `Query: ${query}`,
              summary,
              conditions ? `Conditions: ${conditions}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
          ),
        });
        if (materials.length >= args.maxItems) break;
      }
    } catch (err) {
      log("warn", "gap_fill_clinicaltrials_failed", {
        query,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    if (materials.length >= args.maxItems) break;
  }

  const topics = Array.from(
    new Set(
      args.gaps
        .map((gap) => gap.indicationName)
        .filter((name): name is string => Boolean(name && name.trim())),
    ),
  ).slice(0, 4);
  for (const topic of topics) {
    try {
      const title = await wikipediaSearchTitle(topic);
      if (!title) continue;
      const summary = await wikipediaSummaryByTitle(title);
      if (!summary) continue;
      materials.push({
        title: summary.title,
        provider: "wikipedia",
        sourceRef: summary.sourceRef,
        sourceType: "report",
        confidence: 0.42,
        content: truncate(`Query: ${topic}\n${summary.content}`),
      });
      if (materials.length >= args.maxItems) break;
    } catch (err) {
      log("warn", "gap_fill_wikipedia_failed", {
        topic,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return materials.slice(0, Math.max(1, args.maxItems));
};

export const runGapFill = async (args: {
  taskId: string;
  tenantId: string;
  companyName: string;
  region: ReferenceRegion;
  gaps: GapItem[];
  onProgress?: (progress: number, step: string) => Promise<void>;
}) => {
  await args.onProgress?.(15, "collecting_sources");
  const materials = await collectMaterialsForGaps({
    companyName: args.companyName,
    gaps: args.gaps,
    maxItems: Math.max(6, ANALYSIS_SOURCE_LIMIT),
  });

  await args.onProgress?.(35, "persisting_sources");
  const persisted = await persistSourceMaterials({
    tenantId: args.tenantId,
    taskId: args.taskId,
    taskKind: "gap_fill",
    materials,
  });

  const providers = getParamModelProviders(ANALYSIS_MODEL_PROVIDERS);

  await args.onProgress?.(55, "extracting_parameters");
  const docBySourceRef = new Map<string, string>();
  persisted.forEach((doc) => {
    if (doc.sourceRef) docBySourceRef.set(doc.sourceRef, doc.id);
  });

  const created: Array<{
    id: string;
    paramKey: string;
    indicationName?: string;
    confidence: number;
  }> = [];
  const skipped: Array<{
    paramKey: string;
    indicationName?: string;
    reason: string;
  }> = [];

  for (const gap of args.gaps) {
    const spec = getParamPromptSpec(gap.paramKey);
    const prompt = spec.buildExtractionPrompt({
      companyName: args.companyName,
      indicationName: gap.indicationName,
      region: gap.region,
    });

    const settled = await Promise.allSettled(
      providers.map((provider) =>
        provider.extract({
          prompt,
          expectedUnit: spec.expectedUnit,
          materials,
        }),
      ),
    );

    const successes = settled
      .map((result) => (result.status === "fulfilled" ? result.value : null))
      .filter((value): value is NonNullable<typeof value> => Boolean(value))
      .sort((a, b) => b.confidence - a.confidence);

    if (successes.length === 0) {
      skipped.push({
        paramKey: gap.paramKey,
        indicationName: gap.indicationName,
        reason: "No model provider succeeded",
      });
      continue;
    }

    const best = successes[0];
    if (
      !(Number.isFinite(best.valueNumber) && best.valueNumber > 0) ||
      best.confidence < 0.35
    ) {
      skipped.push({
        paramKey: gap.paramKey,
        indicationName: gap.indicationName,
        reason: `Low confidence or non-positive value (value=${best.valueNumber}, conf=${best.confidence})`,
      });
      continue;
    }

    const evidenceSourceRef = best.evidence?.sourceRef;
    const evidenceDocId = evidenceSourceRef
      ? docBySourceRef.get(evidenceSourceRef)
      : undefined;
    const fallbackDocId = persisted[0]?.id;
    const linkedDocId = evidenceDocId ?? fallbackDocId;

    if (!linkedDocId) {
      skipped.push({
        paramKey: gap.paramKey,
        indicationName: gap.indicationName,
        reason: "No persisted document to link evidence",
      });
      continue;
    }

    const version = `gapfill-${args.taskId.slice(0, 8)}`;
    const effectiveDate = new Date();

    const param = await prisma.referenceParam.create({
      data: {
        tenantId: args.tenantId,
        scopeLevel: gap.scopeLevel,
        region: gap.region,
        paramKey: gap.paramKey,
        therapeuticArea: null,
        indicationKey: gap.indicationKey ?? null,
        indicationName: gap.indicationName ?? null,
        modality: null,
        projectId: null,
        assetKey: null,
        relationType:
          gap.indicationKey || gap.indicationName ? "pipeline" : "company",
        pipelineName: null,
        valueNumber: best.valueNumber,
        unit: best.unit || spec.expectedUnit,
        version,
        effectiveDate,
        sourceType: "ai",
        sourceRef: `gap_fill_task:${args.taskId}`,
        logicType: "model_estimate",
        logicSummary: "基于证据材料与参数问题进行模型估计，并输出置信度",
        formulaExpression:
          "value = model_estimate(question, evidence); confidence = provider_confidence",
        formulaInputs: {
          provider: best.provider,
          evidence_source_ref: best.evidence?.sourceRef ?? null,
          estimated_unit: best.unit || spec.expectedUnit,
        },
        confidence: best.confidence,
        notes: truncate(`provider=${best.provider}\n${best.reasoning}`, 900),
        evidenceDocumentId: linkedDocId,
        status: "pending",
        createdBy: `gap_fill:${args.taskId}`,
      },
    });

    if (best.evidence?.quote) {
      await prisma.documentSnippet.create({
        data: {
          id: uuidv4(),
          tenantId: args.tenantId,
          documentId: linkedDocId,
          content: truncate(best.evidence.quote, 1000),
          extractionMethod: "ai",
          createdBy: `gap_fill:${args.taskId}`,
        },
      });
    }

    created.push({
      id: param.id,
      paramKey: gap.paramKey,
      indicationName: gap.indicationName,
      confidence: best.confidence,
    });
  }

  await args.onProgress?.(90, "finalizing");
  return {
    task_id: args.taskId,
    company_name: args.companyName,
    region: args.region,
    created_count: created.length,
    skipped_count: skipped.length,
    created,
    skipped,
  };
};
