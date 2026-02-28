import { AMINER_API_KEY, BOCHA_API_KEY, BOCHA_BASE_URL } from "../config";
import { aminerPaperQaSearch } from "./aminerClient";
import type { RetrievalQuery, SourceMaterial, SourceProvider } from "./types";

const truncate = (text: string, max = 3000) =>
  text.length <= max ? text : `${text.slice(0, max)}...`;

const normalize = (value: string) => value.trim().toLowerCase();

const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
  timeoutMs = 1800,
) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
};

const pickQueries = (args: {
  companyName: string;
  queries?: RetrievalQuery[];
  intent?: RetrievalQuery["intent"] | RetrievalQuery["intent"][];
  maxCount: number;
}) => {
  const intents = Array.isArray(args.intent)
    ? new Set(args.intent)
    : args.intent
      ? new Set([args.intent])
      : null;

  const dedup = new Set<string>();
  const picked: RetrievalQuery[] = [];
  for (const item of args.queries ?? []) {
    if (intents && !intents.has(item.intent)) continue;
    const key = normalize(item.query);
    if (!key || dedup.has(key)) continue;
    dedup.add(key);
    picked.push(item);
    if (picked.length >= args.maxCount) break;
  }

  if (picked.length > 0) return picked;

  return [
    {
      id: `fallback-${normalize(args.companyName).replace(/[^a-z0-9]+/g, "-")}`,
      query: args.companyName,
      intent: "company_overview" as const,
    },
  ];
};

class ClinicalTrialsSourceProvider implements SourceProvider {
  name = "clinicaltrials";

  private buildAliasQueries(companyName: string): string[] {
    const trimmed = companyName.trim();
    const aliases = new Set<string>([trimmed]);
    const knownAliases: Record<string, string[]> = {
      恒瑞医药: [
        "Hengrui",
        "Jiangsu Hengrui",
        "Hengrui Pharma",
        "Hengrui Medicine",
      ],
      百济神州: ["BeiGene"],
      信达生物: ["Innovent Biologics"],
      君实生物: ["Junshi Biosciences"],
    };

    for (const [key, values] of Object.entries(knownAliases)) {
      if (!trimmed.includes(key)) continue;
      for (const value of values) aliases.add(value);
    }

    if (trimmed.endsWith("医药")) aliases.add(trimmed.replace(/医药$/, ""));
    return Array.from(aliases).slice(0, 5);
  }

  async collect(args: {
    companyName: string;
    maxItems: number;
    queries?: RetrievalQuery[];
  }) {
    const pageSize = Math.max(1, Math.min(10, args.maxItems));
    const seenStudyIds = new Set<string>();
    const studies: Array<{ row: any; query: RetrievalQuery }> = [];

    const queryPool = pickQueries({
      companyName: args.companyName,
      queries: args.queries,
      intent: ["pipeline_trial", "company_overview"],
      maxCount: 8,
    });

    const aliasQueries = this.buildAliasQueries(args.companyName).map(
      (query, index) => ({
        id: `alias-${index}`,
        query,
        intent: "company_overview" as const,
      }),
    );

    const mergedQueries = [...queryPool, ...aliasQueries].slice(0, 10);

    for (const queryItem of mergedQueries) {
      const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(
        queryItem.query,
      )}&pageSize=${pageSize}`;
      const response = await fetch(url, { method: "GET" });
      if (!response.ok) continue;

      const payload = (await response.json()) as any;
      const rows = Array.isArray(payload?.studies) ? payload.studies : [];
      for (const row of rows) {
        const nctId = String(
          row?.protocolSection?.identificationModule?.nctId ?? "",
        ).trim();
        if (!nctId || seenStudyIds.has(nctId)) continue;
        seenStudyIds.add(nctId);
        studies.push({ row, query: queryItem });
        if (studies.length >= args.maxItems) break;
      }
      if (studies.length >= args.maxItems) break;
    }

    return studies.slice(0, args.maxItems).map(({ row, query }) => {
      const protocol = row?.protocolSection ?? {};
      const idModule = protocol?.identificationModule ?? {};
      const descModule = protocol?.descriptionModule ?? {};
      const conditionModule = protocol?.conditionsModule ?? {};
      const sponsorModule = protocol?.sponsorCollaboratorsModule ?? {};

      const nctId = String(idModule?.nctId ?? "").trim();
      const officialTitle =
        String(idModule?.officialTitle ?? "").trim() ||
        String(idModule?.briefTitle ?? "").trim() ||
        nctId ||
        "Clinical Trial";
      const summary = String(descModule?.briefSummary ?? "").trim();
      const conditions = Array.isArray(conditionModule?.conditions)
        ? conditionModule.conditions.join(", ")
        : "";
      const sponsor = String(sponsorModule?.leadSponsor?.name ?? "").trim();

      const sourceRef = nctId
        ? `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`
        : `https://clinicaltrials.gov/search?term=${encodeURIComponent(query.query)}`;

      return {
        title: officialTitle,
        provider: this.name,
        sourceRef,
        sourceType: "regulatory" as const,
        confidence: 0.58,
        queryId: query.id,
        queryIntent: query.intent,
        pipelineName: query.pipelineName,
        indicationName: query.indicationName,
        requestPreview: JSON.stringify({
          method: "GET",
          endpoint: "https://clinicaltrials.gov/api/v2/studies",
          query: query.query,
        }),
        requestSnapshot: {
          method: "GET",
          endpoint: "https://clinicaltrials.gov/api/v2/studies",
          query: query.query,
        },
        responsePreview: truncate(
          JSON.stringify({
            nct_id: nctId,
            title: officialTitle,
            conditions,
          }),
        ),
        responseSnapshot: {
          nct_id: nctId,
          title: officialTitle,
          brief_summary: summary,
          conditions,
          sponsor,
        },
        retrievedAt: new Date().toISOString(),
        content: truncate(
          [
            `Query: ${query.query}`,
            summary,
            conditions ? `Conditions: ${conditions}` : "",
            sponsor ? `Sponsor: ${sponsor}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        ),
      } satisfies SourceMaterial;
    });
  }
}

class AMinerPaperQaSourceProvider implements SourceProvider {
  name = "aminer_paper_qa";

  async collect(args: {
    companyName: string;
    maxItems: number;
    queries?: RetrievalQuery[];
  }) {
    const size = Math.max(1, Math.min(20, args.maxItems));
    const queryPool = pickQueries({
      companyName: args.companyName,
      queries: args.queries,
      intent: [
        "pipeline_trial",
        "indication_treatment",
        "indication_epidemiology",
        "company_overview",
      ],
      maxCount: 5,
    });

    const materials: SourceMaterial[] = [];
    for (const queryItem of queryPool) {
      let payload: Awaited<ReturnType<typeof aminerPaperQaSearch>> | null =
        null;
      const topicHigh =
        queryItem.intent === "pipeline_trial"
          ? [
              [args.companyName],
              ["clinical trial", "pipeline", "适应症", "药物"],
            ]
          : undefined;

      try {
        payload = await aminerPaperQaSearch({
          query: queryItem.query,
          size,
          useTopic: Boolean(topicHigh),
          topicHigh,
        });
      } catch {
        try {
          payload = await aminerPaperQaSearch({
            query: queryItem.query,
            size,
          });
        } catch {
          payload = null;
        }
      }
      if (!payload) continue;

      const total =
        typeof payload?.total === "number" ? payload.total : undefined;
      const rows = Array.isArray(payload?.data) ? payload.data : [];

      materials.push({
        title: `AMiner paper QA: ${queryItem.query}`,
        provider: this.name,
        sourceRef: "aminer:paper_qa_search",
        sourceType: "paper",
        confidence: 0.56,
        queryId: queryItem.id,
        queryIntent: queryItem.intent,
        pipelineName: queryItem.pipelineName,
        indicationName: queryItem.indicationName,
        requestPreview: JSON.stringify({
          method: "POST",
          endpoint: "aminer:paper_qa_search",
          query: queryItem.query,
        }),
        requestSnapshot: {
          method: "POST",
          endpoint: "aminer:paper_qa_search",
          query: queryItem.query,
          use_topic: Boolean(topicHigh),
          topic_high: topicHigh,
        },
        responsePreview: truncate(
          JSON.stringify({
            total,
            returned: rows.length,
          }),
        ),
        responseSnapshot: {
          total,
          returned: rows.length,
        },
        retrievedAt: new Date().toISOString(),
        content: truncate(
          [
            `Query: ${queryItem.query}`,
            total != null ? `Total: ${total}` : "",
            `Returned: ${rows.length}`,
          ]
            .filter(Boolean)
            .join("\n"),
        ),
      });

      for (const row of rows.slice(
        0,
        Math.max(0, args.maxItems - materials.length),
      )) {
        const title = String(
          row.title_zh ?? row.title ?? "AMiner Paper",
        ).trim();
        const year = typeof row.year === "number" ? row.year : undefined;
        const id = String(row.id ?? "").trim();
        const doi = String(row.doi ?? "").trim();
        const sourceRef = doi
          ? `doi:${doi}`
          : id
            ? `aminer:${id}`
            : "aminer:paper_qa_search";

        materials.push({
          title,
          provider: this.name,
          sourceRef,
          sourceType: "paper",
          confidence: 0.61,
          queryId: queryItem.id,
          queryIntent: queryItem.intent,
          pipelineName: queryItem.pipelineName,
          indicationName: queryItem.indicationName,
          requestPreview: JSON.stringify({
            method: "POST",
            endpoint: "aminer:paper_qa_search",
            query: queryItem.query,
          }),
          requestSnapshot: {
            method: "POST",
            endpoint: "aminer:paper_qa_search",
            query: queryItem.query,
          },
          responsePreview: truncate(
            JSON.stringify({
              title,
              year,
              doi,
              id,
            }),
          ),
          responseSnapshot: {
            title,
            year,
            doi,
            id,
          },
          retrievedAt: new Date().toISOString(),
          content: truncate(
            [
              `Title: ${title}`,
              year ? `Year: ${year}` : "",
              doi ? `DOI: ${doi}` : "",
              id ? `AMiner ID: ${id}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
          ),
          publishedYear: year,
        });
        if (materials.length >= args.maxItems) break;
      }
      if (materials.length >= args.maxItems) break;
    }

    return materials.slice(0, args.maxItems);
  }
}

class BochaWebSearchSourceProvider implements SourceProvider {
  name = "bocha_web_search";

  private normalizeResultRows(payload: any): any[] {
    const candidatePaths = [
      payload?.data?.webPages?.value,
      payload?.data?.results,
      payload?.data?.items,
      payload?.data?.value,
      payload?.results,
      payload?.items,
      payload?.webPages?.value,
    ];

    for (const candidate of candidatePaths) {
      if (Array.isArray(candidate)) return candidate;
    }
    return [];
  }

  private isRelevant(args: {
    companyName: string;
    query: RetrievalQuery;
    title: string;
    url: string;
    snippet: string;
  }) {
    const company = normalize(args.companyName);
    const haystack =
      `${args.title}\n${args.url}\n${args.snippet}`.toLowerCase();

    if (
      args.query.intent === "company_overview" ||
      args.query.intent === "pipeline_trial"
    ) {
      return haystack.includes(company);
    }

    const indication = normalize(args.query.indicationName ?? "");
    if (indication && haystack.includes(indication)) return true;
    return /\b(prevalence|incidence|epidemiology|patients?|treatment|standard of care)\b/i.test(
      haystack,
    );
  }

  async collect(args: {
    companyName: string;
    maxItems: number;
    queries?: RetrievalQuery[];
  }) {
    if (!BOCHA_API_KEY) return [];

    const queryPool = pickQueries({
      companyName: args.companyName,
      queries: args.queries,
      intent: [
        "company_overview",
        "pipeline_trial",
        "indication_epidemiology",
        "indication_treatment",
        "indication_pricing",
      ],
      maxCount: 6,
    });

    const endpoint = BOCHA_BASE_URL;
    const materials: SourceMaterial[] = [];
    const seenRefs = new Set<string>();

    for (const queryItem of queryPool) {
      const body = {
        query: queryItem.query,
        summary: true,
        count: Math.max(1, Math.min(5, args.maxItems)),
        freshness: "noLimit",
      };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${BOCHA_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        continue;
      }

      const payload = (await response.json()) as any;
      const rows = this.normalizeResultRows(payload);

      for (const row of rows) {
        const title = String(
          row?.name ?? row?.title ?? "Bocha Search Result",
        ).trim();
        const sourceRef =
          String(row?.url ?? row?.link ?? endpoint).trim() || endpoint;
        const snippet = String(
          row?.summary ??
            row?.snippet ??
            row?.description ??
            row?.content ??
            "",
        ).trim();
        if (seenRefs.has(sourceRef)) continue;
        if (
          !this.isRelevant({
            companyName: args.companyName,
            query: queryItem,
            title,
            url: sourceRef,
            snippet,
          })
        ) {
          continue;
        }
        seenRefs.add(sourceRef);
        materials.push({
          title,
          provider: this.name,
          sourceRef,
          sourceType: "report",
          confidence: 0.53,
          queryId: queryItem.id,
          queryIntent: queryItem.intent,
          pipelineName: queryItem.pipelineName,
          indicationName: queryItem.indicationName,
          requestPreview: JSON.stringify({
            method: "POST",
            endpoint,
            body,
          }),
          requestSnapshot: {
            method: "POST",
            endpoint,
            body,
          },
          responsePreview: truncate(
            JSON.stringify({
              title,
              sourceRef,
              siteName: row?.siteName,
              datePublished: row?.datePublished,
            }),
          ),
          responseSnapshot: {
            title,
            sourceRef,
            snippet,
            siteName: row?.siteName,
            datePublished: row?.datePublished,
          },
          retrievedAt: new Date().toISOString(),
          content: truncate(
            [
              `Query: ${queryItem.query}`,
              snippet,
              row?.siteName ? `Site: ${row.siteName}` : "",
              row?.datePublished ? `Published: ${row.datePublished}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
          ),
        });
        if (materials.length >= args.maxItems) break;
      }
      if (materials.length >= args.maxItems) break;
    }

    return materials.slice(0, args.maxItems);
  }
}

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
    content: truncate(extract, 1800),
  };
};

class WikipediaSourceProvider implements SourceProvider {
  name = "wikipedia";

  async collect(args: {
    companyName: string;
    maxItems: number;
    queries?: RetrievalQuery[];
  }) {
    const queryPool = pickQueries({
      companyName: args.companyName,
      queries: args.queries,
      intent: [
        "indication_epidemiology",
        "indication_treatment",
        "indication_pricing",
        "pipeline_trial",
        "company_overview",
      ],
      maxCount: 2,
    });

    const materials: SourceMaterial[] = [];
    const seenRefs = new Set<string>();

    for (const queryItem of queryPool) {
      const topicCandidates = [
        queryItem.indicationName,
        queryItem.pipelineName,
        queryItem.query,
        args.companyName,
      ]
        .map((item) => String(item ?? "").trim())
        .filter(Boolean)
        .slice(0, 2);

      let summary: {
        title: string;
        sourceRef: string;
        content: string;
      } | null = null;
      for (const topic of topicCandidates) {
        try {
          const title = await wikipediaSearchTitle(topic);
          if (!title) continue;
          const current = await wikipediaSummaryByTitle(title);
          if (!current) continue;
          summary = current;
          break;
        } catch {
          continue;
        }
      }
      if (!summary) continue;
      if (seenRefs.has(summary.sourceRef)) continue;
      seenRefs.add(summary.sourceRef);

      materials.push({
        title: summary.title,
        provider: this.name,
        sourceRef: summary.sourceRef,
        sourceType: "report",
        confidence: 0.46,
        queryId: queryItem.id,
        queryIntent: queryItem.intent,
        pipelineName: queryItem.pipelineName,
        indicationName: queryItem.indicationName,
        requestPreview: JSON.stringify({
          query: queryItem.query,
          topic_candidates: topicCandidates,
        }),
        requestSnapshot: {
          query: queryItem.query,
          topic_candidates: topicCandidates,
        },
        responsePreview: truncate(
          JSON.stringify({
            title: summary.title,
            sourceRef: summary.sourceRef,
          }),
        ),
        responseSnapshot: {
          title: summary.title,
          sourceRef: summary.sourceRef,
          content: summary.content,
        },
        retrievedAt: new Date().toISOString(),
        content: truncate(`Query: ${queryItem.query}\n${summary.content}`),
      });
      if (materials.length >= args.maxItems) break;
    }

    return materials.slice(0, args.maxItems);
  }
}

const pubmedEsearch = async (query: string, retmax: number) => {
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${encodeURIComponent(
    String(Math.max(1, Math.min(10, retmax))),
  )}&term=${encodeURIComponent(query)}`;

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
  if (pmids.length === 0) {
    return [] as Array<{
      title: string;
      year?: number;
      abstract: string;
      sourceRef: string;
    }>;
  }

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

class PubMedDiseaseSourceProvider implements SourceProvider {
  name = "pubmed_epidemiology";

  async collect(args: {
    companyName: string;
    maxItems: number;
    queries?: RetrievalQuery[];
  }) {
    const queryPool = pickQueries({
      companyName: args.companyName,
      queries: args.queries,
      intent: [
        "indication_epidemiology",
        "indication_treatment",
        "indication_pricing",
        "pipeline_trial",
      ],
      maxCount: 6,
    });

    const materials: SourceMaterial[] = [];
    const seenRefs = new Set<string>();

    for (const queryItem of queryPool) {
      const pmids = await pubmedEsearch(queryItem.query, 4);
      const rows = await pubmedEfetch(pmids);

      for (const row of rows) {
        if (seenRefs.has(row.sourceRef)) continue;
        seenRefs.add(row.sourceRef);
        materials.push({
          title: row.title,
          provider: this.name,
          sourceRef: row.sourceRef,
          sourceType: "paper",
          confidence: 0.62,
          queryId: queryItem.id,
          queryIntent: queryItem.intent,
          pipelineName: queryItem.pipelineName,
          indicationName: queryItem.indicationName,
          requestPreview: JSON.stringify({
            method: "GET",
            endpoint: "pubmed:esearch+efetch",
            query: queryItem.query,
          }),
          requestSnapshot: {
            method: "GET",
            endpoint: "pubmed:esearch+efetch",
            query: queryItem.query,
          },
          responsePreview: truncate(
            JSON.stringify({
              title: row.title,
              year: row.year,
              sourceRef: row.sourceRef,
            }),
          ),
          responseSnapshot: {
            title: row.title,
            year: row.year,
            sourceRef: row.sourceRef,
            abstract: row.abstract,
          },
          retrievedAt: new Date().toISOString(),
          content: truncate(
            [`Query: ${queryItem.query}`, row.abstract].join("\n"),
          ),
          publishedYear: row.year,
        });
        if (materials.length >= args.maxItems) break;
      }
      if (materials.length >= args.maxItems) break;
    }

    return materials.slice(0, args.maxItems);
  }
}

export const getSourceProviders = (): SourceProvider[] => {
  const providers: SourceProvider[] = [
    new PubMedDiseaseSourceProvider(),
    new WikipediaSourceProvider(),
    new ClinicalTrialsSourceProvider(),
  ];
  if (AMINER_API_KEY) {
    providers.unshift(new AMinerPaperQaSourceProvider());
  }
  if (BOCHA_API_KEY) {
    providers.unshift(new BochaWebSearchSourceProvider());
  }
  return providers;
};
