import express from "express";
import { Prisma } from "@prisma/client";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";

const router = express.Router();

const DEFAULT_PIPELINE_RELATION_TYPES = [
  "owns_pipeline",
  "treats",
  "targets",
] as const;

type GraphDirection = "outbound" | "inbound" | "both";
type HopDirection = "outbound" | "inbound";

type GraphNodeRef = {
  id: string;
  type: string;
};

type TemporalEdge = {
  id: string;
  relationType: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  validFrom: Date;
  validTo: Date | null;
  isCurrent: boolean;
  properties: Prisma.JsonValue | null;
};

type PathStep = {
  id: string;
  type: string;
  viaRelation?: string;
  viaDirection?: HopDirection;
};

type AdjacencyHop = {
  edgeId: string;
  relationType: string;
  direction: HopDirection;
  next: GraphNodeRef;
};

const nodeKey = (node: GraphNodeRef) => `${node.type}:${node.id}`;

const parsePositiveInt = (
  raw: unknown,
  fallbackValue: number,
  minValue: number,
  maxValue: number,
): number => {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallbackValue;
  const value = Math.floor(parsed);
  return Math.max(minValue, Math.min(maxValue, value));
};

const parseDirection = (
  raw: unknown,
  fallbackValue: GraphDirection = "both",
): GraphDirection => {
  if (raw === "outbound" || raw === "inbound" || raw === "both") return raw;
  return fallbackValue;
};

const parseBoolean = (raw: unknown): boolean | undefined => {
  if (raw === undefined) return undefined;
  const value = String(raw).trim().toLowerCase();
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
};

const parseDateQuery = (raw: unknown): Date | null => {
  if (raw === undefined) return null;
  const value = String(raw).trim();
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
};

const parseRelationTypes = (raw: unknown): string[] => {
  const parsed = String(raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (parsed.length === 0) return [...DEFAULT_PIPELINE_RELATION_TYPES];
  return Array.from(new Set(parsed));
};

const buildTemporalRelationWhere = (args: {
  tenantId: string;
  relationTypes: string[];
  isCurrent?: boolean;
  validAt?: Date;
}): Prisma.TemporalRelationWhereInput => {
  const where: Prisma.TemporalRelationWhereInput = {
    tenantId: args.tenantId,
    relationType: { in: args.relationTypes },
  };
  if (typeof args.isCurrent === "boolean") {
    where.isCurrent = args.isCurrent;
  }
  if (args.validAt) {
    where.AND = [
      { validFrom: { lte: args.validAt } },
      {
        OR: [{ validTo: null }, { validTo: { gt: args.validAt } }],
      },
    ];
  }
  return where;
};

const edgeSelect = {
  id: true,
  relationType: true,
  sourceType: true,
  sourceId: true,
  targetType: true,
  targetId: true,
  validFrom: true,
  validTo: true,
  isCurrent: true,
  properties: true,
} satisfies Prisma.TemporalRelationSelect;

const toObject = (value: Prisma.JsonValue | null): Record<string, unknown> => {
  if (!value || Array.isArray(value) || typeof value !== "object") return {};
  return value as Record<string, unknown>;
};

const resolveEntityCandidates = async (args: {
  tenantId: string;
  entityId: string;
  explicitType?: string;
  relationTypes: string[];
  isCurrent?: boolean;
  validAt?: Date;
}): Promise<GraphNodeRef[]> => {
  if (args.explicitType)
    return [{ id: args.entityId, type: args.explicitType }];

  const [company, drug, sourceTypes, targetTypes] = await Promise.all([
    prisma.company.findFirst({
      where: { tenantId: args.tenantId, id: args.entityId },
      select: { id: true },
    }),
    prisma.drug.findFirst({
      where: { tenantId: args.tenantId, id: args.entityId },
      select: { id: true },
    }),
    prisma.temporalRelation.findMany({
      where: {
        ...buildTemporalRelationWhere({
          tenantId: args.tenantId,
          relationTypes: args.relationTypes,
          isCurrent: args.isCurrent,
          validAt: args.validAt,
        }),
        sourceId: args.entityId,
      },
      select: { sourceType: true },
      distinct: ["sourceType"],
      take: 20,
    }),
    prisma.temporalRelation.findMany({
      where: {
        ...buildTemporalRelationWhere({
          tenantId: args.tenantId,
          relationTypes: args.relationTypes,
          isCurrent: args.isCurrent,
          validAt: args.validAt,
        }),
        targetId: args.entityId,
      },
      select: { targetType: true },
      distinct: ["targetType"],
      take: 20,
    }),
  ]);

  const typeSet = new Set<string>();
  if (company) typeSet.add("company");
  if (drug) typeSet.add("drug");
  for (const row of sourceTypes) typeSet.add(row.sourceType);
  for (const row of targetTypes) typeSet.add(row.targetType);

  const priority = ["company", "drug"];
  return Array.from(typeSet)
    .sort((a, b) => {
      const ai = priority.indexOf(a);
      const bi = priority.indexOf(b);
      if (ai >= 0 && bi >= 0) return ai - bi;
      if (ai >= 0) return -1;
      if (bi >= 0) return 1;
      return a.localeCompare(b);
    })
    .map((type) => ({ id: args.entityId, type }));
};

const buildAdjacency = (
  edges: TemporalEdge[],
  direction: GraphDirection,
): Map<string, AdjacencyHop[]> => {
  const map = new Map<string, AdjacencyHop[]>();
  const push = (key: string, hop: AdjacencyHop) => {
    const bucket = map.get(key);
    if (bucket) bucket.push(hop);
    else map.set(key, [hop]);
  };
  for (const edge of edges) {
    if (direction !== "inbound") {
      push(nodeKey({ id: edge.sourceId, type: edge.sourceType }), {
        edgeId: edge.id,
        relationType: edge.relationType,
        direction: "outbound",
        next: { id: edge.targetId, type: edge.targetType },
      });
    }
    if (direction !== "outbound") {
      push(nodeKey({ id: edge.targetId, type: edge.targetType }), {
        edgeId: edge.id,
        relationType: edge.relationType,
        direction: "inbound",
        next: { id: edge.sourceId, type: edge.sourceType },
      });
    }
  }
  return map;
};

const findShortestPaths = (
  adjacency: Map<string, AdjacencyHop[]>,
  from: GraphNodeRef,
  to: GraphNodeRef,
  maxDepth: number,
  pathLimit: number,
): Array<{ steps: PathStep[]; length: number }> => {
  const startKey = nodeKey(from);
  const endKey = nodeKey(to);
  if (startKey === endKey) {
    return [{ steps: [{ id: from.id, type: from.type }], length: 0 }];
  }

  const found: Array<{ steps: PathStep[]; length: number }> = [];
  let shortestLength: number | null = null;
  const queue: Array<{ key: string; steps: PathStep[] }> = [
    { key: startKey, steps: [{ id: from.id, type: from.type }] },
  ];
  const seenDepth = new Map<string, number>([[startKey, 0]]);

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    const currentDepth = current.steps.length - 1;

    if (shortestLength !== null && currentDepth > shortestLength) continue;
    if (currentDepth > maxDepth) continue;

    if (current.key === endKey) {
      found.push({ steps: current.steps, length: currentDepth });
      shortestLength = currentDepth;
      if (found.length >= pathLimit) break;
      continue;
    }

    if (currentDepth === maxDepth) continue;
    const hops = adjacency.get(current.key) ?? [];
    for (const hop of hops) {
      const nextKey = nodeKey(hop.next);
      const nextDepth = currentDepth + 1;
      const seen = seenDepth.get(nextKey);
      if (seen !== undefined && seen < nextDepth) continue;

      const inPath = current.steps.some(
        (step) => nodeKey({ id: step.id, type: step.type }) === nextKey,
      );
      if (inPath) continue;

      if (seen === undefined || nextDepth < seen) {
        seenDepth.set(nextKey, nextDepth);
      }
      queue.push({
        key: nextKey,
        steps: [
          ...current.steps,
          {
            id: hop.next.id,
            type: hop.next.type,
            viaRelation: hop.relationType,
            viaDirection: hop.direction,
          },
        ],
      });
    }
  }

  return found;
};

const buildNodeLabelMap = async (
  tenantId: string,
  nodes: GraphNodeRef[],
  edges: TemporalEdge[],
): Promise<Map<string, string>> => {
  const keySet = new Set<string>();
  const uniqueNodes: GraphNodeRef[] = [];
  for (const node of nodes) {
    const key = nodeKey(node);
    if (keySet.has(key)) continue;
    keySet.add(key);
    uniqueNodes.push(node);
  }

  const companyIds = uniqueNodes
    .filter((node) => node.type === "company")
    .map((node) => node.id);
  const drugIds = uniqueNodes
    .filter((node) => node.type === "drug")
    .map((node) => node.id);

  const [companies, drugs] = await Promise.all([
    companyIds.length > 0
      ? prisma.company.findMany({
          where: { tenantId, id: { in: companyIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    drugIds.length > 0
      ? prisma.drug.findMany({
          where: { tenantId, id: { in: drugIds } },
          select: { id: true, standardName: true },
        })
      : Promise.resolve([]),
  ]);

  const labels = new Map<string, string>();
  for (const company of companies) {
    labels.set(nodeKey({ id: company.id, type: "company" }), company.name);
  }
  for (const drug of drugs) {
    labels.set(nodeKey({ id: drug.id, type: "drug" }), drug.standardName);
  }

  for (const edge of edges) {
    const properties = toObject(edge.properties);
    if (edge.targetType === "indication") {
      const indicationName = properties.indicationName;
      if (typeof indicationName === "string" && indicationName.trim()) {
        labels.set(
          nodeKey({ id: edge.targetId, type: edge.targetType }),
          indicationName.trim(),
        );
      }
    }
    if (edge.targetType === "target") {
      const targetName = properties.targetName;
      if (typeof targetName === "string" && targetName.trim()) {
        labels.set(
          nodeKey({ id: edge.targetId, type: edge.targetType }),
          targetName.trim(),
        );
      }
    }
    if (edge.targetType === "drug") {
      const drugName = properties.drugName;
      if (typeof drugName === "string" && drugName.trim()) {
        labels.set(
          nodeKey({ id: edge.targetId, type: edge.targetType }),
          drugName.trim(),
        );
      }
    }
  }

  for (const node of uniqueNodes) {
    const key = nodeKey(node);
    if (!labels.has(key)) labels.set(key, `${node.type}:${node.id}`);
  }
  return labels;
};

router.get("/knowledge-graph/overview", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const [companies, drugs, clinicalTrials, transactions] = await Promise.all([
      prisma.company.count({ where: { tenantId: auth.tenantId } }),
      prisma.drug.count({ where: { tenantId: auth.tenantId } }),
      prisma.clinicalTrial.count({ where: { tenantId: auth.tenantId } }),
      prisma.transaction.count({ where: { tenantId: auth.tenantId } }),
    ]);

    return sendSuccess(res, {
      overview: {
        companies,
        drugs,
        clinicalTrials,
        transactions,
        totalEntities: companies + drugs + clinicalTrials + transactions,
      },
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to fetch knowledge graph overview",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/knowledge-graph/network", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const limit = Number(req.query.limit ?? 50);

    const [companies, drugs, trials, transactions, temporalRelations] =
      await Promise.all([
        prisma.company.findMany({
          where: { tenantId: auth.tenantId },
          take: limit,
        }),
        prisma.drug.findMany({
          where: { tenantId: auth.tenantId },
          take: limit,
        }),
        prisma.clinicalTrial.findMany({
          where: { tenantId: auth.tenantId },
          take: limit,
        }),
        prisma.transaction.findMany({
          where: { tenantId: auth.tenantId },
          take: limit,
        }),
        prisma.temporalRelation.findMany({
          where: { tenantId: auth.tenantId, isCurrent: true },
          orderBy: { createdAt: "desc" },
          take: Math.max(100, limit * 3),
        }),
      ]);

    const nodes: Array<{
      id: string;
      label: string;
      type: string;
      data?: unknown;
    }> = [];
    const links: Array<{
      source: string;
      target: string;
      type: string;
      label?: string;
    }> = [];
    const knownNodeIds = new Set<string>();

    for (const company of companies) {
      nodes.push({
        id: company.id,
        label: company.name,
        type: "company",
        data: company,
      });
      knownNodeIds.add(company.id);
    }
    for (const drug of drugs) {
      nodes.push({
        id: drug.id,
        label: drug.standardName,
        type: "drug",
        data: drug,
      });
      knownNodeIds.add(drug.id);
      links.push({
        source: drug.companyId,
        target: drug.id,
        type: "develops",
        label: "develops",
      });
    }
    for (const trial of trials) {
      const trialNodeId = `trial-${trial.id}`;
      nodes.push({
        id: trialNodeId,
        label: `${trial.phase} ${trial.indication}`,
        type: "clinicalTrial",
        data: trial,
      });
      knownNodeIds.add(trialNodeId);
      links.push({
        source: trial.drugId,
        target: trialNodeId,
        type: "tests",
        label: "tests",
      });
      links.push({
        source: trial.sponsorId,
        target: trialNodeId,
        type: "sponsors",
        label: "sponsors",
      });
    }
    for (const transaction of transactions) {
      const transactionNodeId = `trans-${transaction.id}`;
      nodes.push({
        id: transactionNodeId,
        label: transaction.transactionType,
        type: "transaction",
        data: transaction,
      });
      knownNodeIds.add(transactionNodeId);
      if (transaction.drugId)
        links.push({
          source: transaction.drugId,
          target: transactionNodeId,
          type: "involves",
          label: "involves",
        });
      if (transaction.sellerId)
        links.push({
          source: transaction.sellerId,
          target: transactionNodeId,
          type: "sells",
          label: "sells",
        });
      if (transaction.buyerId)
        links.push({
          source: transactionNodeId,
          target: transaction.buyerId,
          type: "buys",
          label: "buys",
        });
    }

    for (const relation of temporalRelations) {
      if (!knownNodeIds.has(relation.sourceId)) {
        nodes.push({
          id: relation.sourceId,
          label: `${relation.sourceType}:${relation.sourceId}`,
          type: relation.sourceType,
        });
        knownNodeIds.add(relation.sourceId);
      }
      if (!knownNodeIds.has(relation.targetId)) {
        nodes.push({
          id: relation.targetId,
          label: `${relation.targetType}:${relation.targetId}`,
          type: relation.targetType,
        });
        knownNodeIds.add(relation.targetId);
      }
      links.push({
        source: relation.sourceId,
        target: relation.targetId,
        type: relation.relationType,
        label: relation.relationType,
      });
    }

    return sendSuccess(res, { nodes, links });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to fetch knowledge graph network",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/knowledge-graph/entity/:id/relations", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const entityId = req.params.id;

    const company = await prisma.company.findFirst({
      where: { id: entityId, tenantId: auth.tenantId },
      include: {
        drugs: true,
        clinicalTrials: true,
        transactionsAsBuyer: true,
        transactionsAsSeller: true,
      },
    });

    if (company) {
      const temporalRelations = await prisma.temporalRelation.findMany({
        where: {
          tenantId: auth.tenantId,
          isCurrent: true,
          OR: [
            { sourceType: "company", sourceId: company.id },
            { targetType: "company", targetId: company.id },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 80,
      });
      const relations = [
        ...company.drugs.map((drug) => ({
          type: "develops",
          target: { id: drug.id, label: drug.standardName, type: "drug" },
        })),
        ...company.clinicalTrials.map((trial) => ({
          type: "sponsors",
          target: {
            id: `trial-${trial.id}`,
            label: `${trial.phase} ${trial.indication}`,
            type: "clinicalTrial",
          },
        })),
        ...company.transactionsAsBuyer.map((transaction) => ({
          type: "buys",
          target: {
            id: `trans-${transaction.id}`,
            label: transaction.transactionType,
            type: "transaction",
          },
        })),
        ...company.transactionsAsSeller.map((transaction) => ({
          type: "sells",
          target: {
            id: `trans-${transaction.id}`,
            label: transaction.transactionType,
            type: "transaction",
          },
        })),
        ...temporalRelations.map((relation) => {
          const outbound =
            relation.sourceType === "company" &&
            relation.sourceId === company.id;
          return {
            type: relation.relationType,
            target: {
              id: outbound ? relation.targetId : relation.sourceId,
              label: outbound
                ? `${relation.targetType}:${relation.targetId}`
                : `${relation.sourceType}:${relation.sourceId}`,
              type: outbound ? relation.targetType : relation.sourceType,
            },
          };
        }),
      ];
      return sendSuccess(res, {
        entity: { type: "company", data: company },
        relations,
      });
    }

    const drug = await prisma.drug.findFirst({
      where: { id: entityId, tenantId: auth.tenantId },
      include: { company: true, clinicalTrials: true, transactions: true },
    });

    if (drug) {
      const temporalRelations = await prisma.temporalRelation.findMany({
        where: {
          tenantId: auth.tenantId,
          isCurrent: true,
          OR: [
            { sourceType: "drug", sourceId: drug.id },
            { targetType: "drug", targetId: drug.id },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 120,
      });
      const relations = [
        ...(drug.company
          ? [
              {
                type: "developed_by",
                target: {
                  id: drug.company.id,
                  label: drug.company.name,
                  type: "company",
                },
              },
            ]
          : []),
        ...drug.clinicalTrials.map((trial) => ({
          type: "has_trial",
          target: {
            id: `trial-${trial.id}`,
            label: `${trial.phase} ${trial.indication}`,
            type: "clinicalTrial",
          },
        })),
        ...drug.transactions.map((transaction) => ({
          type: "in_transaction",
          target: {
            id: `trans-${transaction.id}`,
            label: transaction.transactionType,
            type: "transaction",
          },
        })),
        ...temporalRelations.map((relation) => {
          const outbound =
            relation.sourceType === "drug" && relation.sourceId === drug.id;
          return {
            type: relation.relationType,
            target: {
              id: outbound ? relation.targetId : relation.sourceId,
              label: outbound
                ? `${relation.targetType}:${relation.targetId}`
                : `${relation.sourceType}:${relation.sourceId}`,
              type: outbound ? relation.targetType : relation.sourceType,
            },
          };
        }),
      ];
      return sendSuccess(res, {
        entity: { type: "drug", data: drug },
        relations,
      });
    }

    return sendError(res, 404, "Entity not found", "NOT_FOUND");
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to fetch entity relations",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/knowledge-graph/paths", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const fromId = String(req.query.fromId ?? "").trim();
    const toId = String(req.query.toId ?? "").trim();
    if (!fromId || !toId) {
      return sendError(res, 400, "fromId and toId are required", "BAD_REQUEST");
    }

    const validAt = parseDateQuery(req.query.validAt);
    if (req.query.validAt !== undefined && !validAt) {
      return sendError(
        res,
        400,
        "validAt must be a valid date string",
        "BAD_REQUEST",
      );
    }

    const maxDepth = parsePositiveInt(req.query.maxDepth, 3, 1, 6);
    const pathLimit = parsePositiveInt(req.query.pathLimit, 10, 1, 50);
    const direction = parseDirection(req.query.direction, "both");
    const relationTypes = parseRelationTypes(req.query.relationTypes);
    const isCurrent = parseBoolean(req.query.isCurrent);
    const resolvedIsCurrent = isCurrent === undefined ? true : isCurrent;

    const [fromCandidates, toCandidates, edges] = await Promise.all([
      resolveEntityCandidates({
        tenantId: auth.tenantId,
        entityId: fromId,
        explicitType: req.query.fromType
          ? String(req.query.fromType)
          : undefined,
        relationTypes,
        isCurrent: resolvedIsCurrent,
        validAt: validAt ?? undefined,
      }),
      resolveEntityCandidates({
        tenantId: auth.tenantId,
        entityId: toId,
        explicitType: req.query.toType ? String(req.query.toType) : undefined,
        relationTypes,
        isCurrent: resolvedIsCurrent,
        validAt: validAt ?? undefined,
      }),
      prisma.temporalRelation.findMany({
        where: buildTemporalRelationWhere({
          tenantId: auth.tenantId,
          relationTypes,
          isCurrent: resolvedIsCurrent,
          validAt: validAt ?? undefined,
        }),
        select: edgeSelect,
        orderBy: { createdAt: "desc" },
        take: 50000,
      }) as Promise<TemporalEdge[]>,
    ]);

    if (fromCandidates.length === 0 || toCandidates.length === 0) {
      return sendSuccess(res, {
        paths: [],
        totalFound: 0,
        maxDepth,
        relationTypes,
      });
    }

    const adjacency = buildAdjacency(edges, direction);
    const collected: Array<{ steps: PathStep[]; length: number }> = [];
    const signatureSet = new Set<string>();

    for (const from of fromCandidates) {
      for (const to of toCandidates) {
        if (collected.length >= pathLimit) break;
        const local = findShortestPaths(
          adjacency,
          from,
          to,
          maxDepth,
          pathLimit - collected.length,
        );
        for (const path of local) {
          const signature = path.steps
            .map(
              (step) =>
                `${step.type}:${step.id}:${step.viaRelation ?? ""}:${step.viaDirection ?? ""}`,
            )
            .join("->");
          if (signatureSet.has(signature)) continue;
          signatureSet.add(signature);
          collected.push(path);
        }
      }
      if (collected.length >= pathLimit) break;
    }

    const pathNodes = collected.flatMap((path) =>
      path.steps.map((step) => ({ id: step.id, type: step.type })),
    );
    const labelMap = await buildNodeLabelMap(auth.tenantId, pathNodes, edges);

    const paths = collected
      .sort((a, b) => a.length - b.length)
      .slice(0, pathLimit)
      .map((path) => ({
        steps: path.steps.map((step, index) => {
          const item: Record<string, unknown> = {
            id: step.id,
            type: step.type,
            label: labelMap.get(nodeKey({ id: step.id, type: step.type })),
          };
          if (index > 0 && step.viaRelation) {
            item.relation = step.viaRelation;
            item.relationDirection = step.viaDirection;
          }
          return item;
        }),
        length: path.length,
      }));

    return sendSuccess(res, {
      paths,
      totalFound: paths.length,
      maxDepth,
      relationTypes,
      direction,
      fromCandidates,
      toCandidates,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to search paths",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/knowledge-graph/subgraph", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const entityId = String(req.query.entityId ?? "").trim();
    if (!entityId)
      return sendError(res, 400, "entityId is required", "BAD_REQUEST");

    const validAt = parseDateQuery(req.query.validAt);
    if (req.query.validAt !== undefined && !validAt) {
      return sendError(
        res,
        400,
        "validAt must be a valid date string",
        "BAD_REQUEST",
      );
    }

    const depth = parsePositiveInt(req.query.depth, 2, 1, 6);
    const nodeLimit = parsePositiveInt(req.query.nodeLimit, 600, 50, 3000);
    const direction = parseDirection(req.query.direction, "both");
    const relationTypes = parseRelationTypes(req.query.relationTypes);
    const isCurrent = parseBoolean(req.query.isCurrent);
    const resolvedIsCurrent = isCurrent === undefined ? true : isCurrent;

    const [centerCandidates, edges] = await Promise.all([
      resolveEntityCandidates({
        tenantId: auth.tenantId,
        entityId,
        explicitType: req.query.entityType
          ? String(req.query.entityType)
          : undefined,
        relationTypes,
        isCurrent: resolvedIsCurrent,
        validAt: validAt ?? undefined,
      }),
      prisma.temporalRelation.findMany({
        where: buildTemporalRelationWhere({
          tenantId: auth.tenantId,
          relationTypes,
          isCurrent: resolvedIsCurrent,
          validAt: validAt ?? undefined,
        }),
        select: edgeSelect,
        orderBy: { createdAt: "desc" },
        take: 50000,
      }) as Promise<TemporalEdge[]>,
    ]);

    const center = centerCandidates[0];
    if (!center) {
      return sendError(
        res,
        404,
        "Center entity not found in graph",
        "NOT_FOUND",
      );
    }

    const adjacency = buildAdjacency(edges, direction);
    const edgeById = new Map(edges.map((edge) => [edge.id, edge] as const));
    const visitedDepth = new Map<string, number>([[nodeKey(center), 0]]);
    const queue: Array<GraphNodeRef> = [center];
    const selectedEdgeIds = new Set<string>();

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) break;
      const currentKey = nodeKey(current);
      const currentDepth = visitedDepth.get(currentKey) ?? 0;
      if (currentDepth >= depth) continue;

      const hops = adjacency.get(currentKey) ?? [];
      for (const hop of hops) {
        const next = hop.next;
        const nextKey = nodeKey(next);
        const nextDepth = currentDepth + 1;
        if (nextDepth > depth) continue;

        if (!visitedDepth.has(nextKey)) {
          if (visitedDepth.size >= nodeLimit) continue;
          visitedDepth.set(nextKey, nextDepth);
          queue.push(next);
        }

        if (visitedDepth.has(nextKey)) {
          selectedEdgeIds.add(hop.edgeId);
        }
      }
    }

    const nodesRef: GraphNodeRef[] = Array.from(visitedDepth.keys()).map(
      (key) => {
        const idx = key.indexOf(":");
        return { type: key.slice(0, idx), id: key.slice(idx + 1) };
      },
    );
    const selectedEdges = Array.from(selectedEdgeIds)
      .map((id) => edgeById.get(id))
      .filter((edge): edge is TemporalEdge => Boolean(edge));
    const labelMap = await buildNodeLabelMap(
      auth.tenantId,
      nodesRef,
      selectedEdges,
    );

    const nodes = nodesRef.map((node) => ({
      id: node.id,
      label: labelMap.get(nodeKey(node)) ?? `${node.type}:${node.id}`,
      type: node.type,
      data: { distance: visitedDepth.get(nodeKey(node)) ?? 0 },
    }));
    const links = selectedEdges.map((edge) => ({
      source: edge.sourceId,
      target: edge.targetId,
      type: edge.relationType,
      label: edge.relationType,
      data: {
        sourceType: edge.sourceType,
        targetType: edge.targetType,
        validFrom: edge.validFrom.toISOString(),
        validTo: edge.validTo?.toISOString(),
        isCurrent: edge.isCurrent,
      },
    }));

    return sendSuccess(res, {
      centerEntity: {
        id: center.id,
        type: center.type,
        label: labelMap.get(nodeKey(center)) ?? `${center.type}:${center.id}`,
      },
      nodes,
      links,
      depth,
      relationTypes,
      direction,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to fetch subgraph",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/knowledge-graph/search", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const q = String(req.query.q ?? "").trim();
    const type = String(req.query.type ?? "");
    const limit = Number(req.query.limit ?? 20);
    if (!q)
      return sendError(res, 400, "Search query q is required", "BAD_REQUEST");

    const results: Array<{
      id: string;
      type: string;
      label: string;
      data: unknown;
    }> = [];

    if (!type || type === "company") {
      const companies = await prisma.company.findMany({
        where: {
          tenantId: auth.tenantId,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { normalizedName: { contains: q, mode: "insensitive" } },
          ],
        },
        take: limit,
      });
      results.push(
        ...companies.map((company) => ({
          id: company.id,
          type: "company",
          label: company.name,
          data: company,
        })),
      );
    }

    if (!type || type === "drug") {
      const drugs = await prisma.drug.findMany({
        where: {
          tenantId: auth.tenantId,
          OR: [
            { standardName: { contains: q, mode: "insensitive" } },
            { aliases: { hasSome: [q] } },
          ],
        },
        take: limit,
      });
      results.push(
        ...drugs.map((drug) => ({
          id: drug.id,
          type: "drug",
          label: drug.standardName,
          data: drug,
        })),
      );
    }

    return sendSuccess(res, {
      results: results.slice(0, limit),
      total: results.length,
      query: q,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to search entities",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
