import { randomUUID } from "node:crypto";
import type {
  CreateRelationInput,
  CreateVersionInput,
  EventChainOptions,
  EventChainResult,
  RelationQueryOptions,
  TemporalServiceResponse,
  UpdateRelationInput,
  UpdateVersionInput,
  VersionQueryOptions,
} from "./types";

type VersionRow = {
  id: string;
  tenantId: string;
  entityType: string;
  entityId: string;
  validFrom: Date;
  validTo?: Date;
  isCurrent: boolean;
  changes: Record<string, any>;
  source?: string;
  sourceRef?: string;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
};

type RelationRow = {
  id: string;
  tenantId: string;
  relationType: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  validFrom: Date;
  validTo?: Date;
  isCurrent: boolean;
  properties: Record<string, any>;
  source?: string;
  sourceRef?: string;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
};

class TemporalGraphService {
  private versions: VersionRow[] = [];
  private relations: RelationRow[] = [];

  async createVersion(
    input: CreateVersionInput,
    tenantId: string,
  ): Promise<TemporalServiceResponse<VersionRow>> {
    const row: VersionRow = {
      id: randomUUID(),
      tenantId,
      entityType: input.entityType,
      entityId: input.entityId,
      validFrom: new Date(input.validFrom),
      isCurrent: true,
      changes: input.changes ?? {},
      source: input.source,
      sourceRef: input.sourceRef,
      createdBy: input.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.versions
      .filter(
        (v) =>
          v.tenantId === tenantId &&
          v.entityType === row.entityType &&
          v.entityId === row.entityId &&
          v.isCurrent,
      )
      .forEach((v) => {
        v.isCurrent = false;
        v.validTo = row.validFrom;
        v.updatedAt = new Date();
      });
    this.versions.push(row);
    return { success: true, data: row };
  }

  async updateVersion(
    input: UpdateVersionInput,
  ): Promise<TemporalServiceResponse<VersionRow>> {
    const row = this.versions.find((v) => v.id === input.id);
    if (!row) return { success: false, error: "Version not found" };
    if (input.validTo !== undefined) row.validTo = new Date(input.validTo);
    if (input.isCurrent !== undefined) row.isCurrent = input.isCurrent;
    if (input.changes !== undefined) row.changes = input.changes;
    row.updatedAt = new Date();
    return { success: true, data: row };
  }

  async getVersions(
    options: VersionQueryOptions,
    tenantId: string,
  ): Promise<TemporalServiceResponse<VersionRow[]>> {
    let items = this.versions.filter((v) => v.tenantId === tenantId);
    if (options.entityType)
      items = items.filter((v) => v.entityType === options.entityType);
    if (options.entityId)
      items = items.filter((v) => v.entityId === options.entityId);
    if (options.isCurrent !== undefined)
      items = items.filter((v) => v.isCurrent === options.isCurrent);
    if (options.validAt) {
      const t = options.validAt.getTime();
      items = items.filter((v) => {
        const from = v.validFrom.getTime();
        const to = v.validTo?.getTime();
        return from <= t && (to == null || t < to);
      });
    }
    const offset = options.offset ?? 0;
    const limit = options.limit ?? items.length;
    return { success: true, data: items.slice(offset, offset + limit) };
  }

  async getVersionHistory(
    entityType: string,
    entityId: string,
    tenantId: string,
  ): Promise<TemporalServiceResponse<any>> {
    const versions = this.versions
      .filter(
        (v) =>
          v.tenantId === tenantId &&
          v.entityType === entityType &&
          v.entityId === entityId,
      )
      .sort((a, b) => b.validFrom.getTime() - a.validFrom.getTime());
    return {
      success: true,
      data: {
        entityType,
        entityId,
        versions,
        currentVersion: versions.find((v) => v.isCurrent),
      },
    };
  }

  async createRelation(
    input: CreateRelationInput,
    tenantId: string,
  ): Promise<TemporalServiceResponse<RelationRow>> {
    const row: RelationRow = {
      id: randomUUID(),
      tenantId,
      relationType: input.relationType,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      targetType: input.targetType,
      targetId: input.targetId,
      validFrom: new Date(input.validFrom),
      isCurrent: true,
      properties: input.properties ?? {},
      source: input.source,
      sourceRef: input.sourceRef,
      createdBy: input.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.relations
      .filter(
        (r) =>
          r.tenantId === tenantId &&
          r.relationType === row.relationType &&
          r.sourceType === row.sourceType &&
          r.sourceId === row.sourceId &&
          r.targetType === row.targetType &&
          r.targetId === row.targetId &&
          r.isCurrent,
      )
      .forEach((r) => {
        r.isCurrent = false;
        r.validTo = row.validFrom;
        r.updatedAt = new Date();
      });
    this.relations.push(row);
    return { success: true, data: row };
  }

  async updateRelation(
    input: UpdateRelationInput,
  ): Promise<TemporalServiceResponse<RelationRow>> {
    const row = this.relations.find((r) => r.id === input.id);
    if (!row) return { success: false, error: "Relation not found" };
    if (input.validTo !== undefined) row.validTo = new Date(input.validTo);
    if (input.isCurrent !== undefined) row.isCurrent = input.isCurrent;
    if (input.properties !== undefined) row.properties = input.properties;
    row.updatedAt = new Date();
    return { success: true, data: row };
  }

  async getRelations(
    options: RelationQueryOptions,
    tenantId: string,
  ): Promise<TemporalServiceResponse<RelationRow[]>> {
    let items = this.relations.filter((r) => r.tenantId === tenantId);
    if (options.relationType)
      items = items.filter((r) => r.relationType === options.relationType);
    if (options.sourceType)
      items = items.filter((r) => r.sourceType === options.sourceType);
    if (options.sourceId)
      items = items.filter((r) => r.sourceId === options.sourceId);
    if (options.targetType)
      items = items.filter((r) => r.targetType === options.targetType);
    if (options.targetId)
      items = items.filter((r) => r.targetId === options.targetId);
    if (options.isCurrent !== undefined)
      items = items.filter((r) => r.isCurrent === options.isCurrent);
    if (options.validAt) {
      const t = options.validAt.getTime();
      items = items.filter((r) => {
        const from = r.validFrom.getTime();
        const to = r.validTo?.getTime();
        return from <= t && (to == null || t < to);
      });
    }
    const offset = options.offset ?? 0;
    const limit = options.limit ?? items.length;
    return { success: true, data: items.slice(offset, offset + limit) };
  }

  async getRelationHistory(
    relationType: string,
    sourceType: string,
    sourceId: string,
    targetType: string,
    targetId: string,
    tenantId: string,
  ): Promise<TemporalServiceResponse<any>> {
    const versions = this.relations
      .filter(
        (r) =>
          r.tenantId === tenantId &&
          r.relationType === relationType &&
          r.sourceType === sourceType &&
          r.sourceId === sourceId &&
          r.targetType === targetType &&
          r.targetId === targetId,
      )
      .sort((a, b) => b.validFrom.getTime() - a.validFrom.getTime());

    return {
      success: true,
      data: {
        relationType,
        sourceType,
        sourceId,
        targetType,
        targetId,
        versions,
        currentVersion: versions.find((v) => v.isCurrent),
      },
    };
  }

  async getRelationsAtTime(
    time: Date,
    options: Omit<RelationQueryOptions, "validAt">,
    tenantId: string,
  ): Promise<TemporalServiceResponse<RelationRow[]>> {
    return this.getRelations({ ...options, validAt: time }, tenantId);
  }

  async getEventChain(
    entityType: string,
    entityId: string,
    options: EventChainOptions,
    tenantId: string,
  ): Promise<TemporalServiceResponse<EventChainResult>> {
    const maxDepth = Math.max(1, Math.min(6, Number(options.depth ?? 2)));
    const direction = options.direction ?? "both";
    const relationTypes =
      Array.isArray(options.relationTypes) && options.relationTypes.length > 0
        ? new Set(options.relationTypes)
        : null;

    const relationMatchesFilter = (row: RelationRow) => {
      if (row.tenantId !== tenantId) return false;
      if (relationTypes && !relationTypes.has(row.relationType)) return false;
      if (
        options.isCurrent !== undefined &&
        row.isCurrent !== options.isCurrent
      )
        return false;
      if (options.validAt) {
        const t = options.validAt.getTime();
        const from = row.validFrom.getTime();
        const to = row.validTo?.getTime();
        if (!(from <= t && (to == null || t < to))) return false;
      }
      return true;
    };

    const key = (type: string, id: string) => `${type}:${id}`;
    const seedKey = key(entityType, entityId);
    const visited = new Set<string>([seedKey]);
    const nodes = new Map<
      string,
      { entityType: string; entityId: string; distance: number }
    >();
    const edges = new Map<string, RelationRow>();

    nodes.set(seedKey, { entityType, entityId, distance: 0 });
    let frontier: Array<{ type: string; id: string; depth: number }> = [
      { type: entityType, id: entityId, depth: 0 },
    ];

    while (frontier.length > 0) {
      const nextFrontier: Array<{ type: string; id: string; depth: number }> =
        [];
      for (const current of frontier) {
        if (current.depth >= maxDepth) continue;
        const relatedRows = this.relations.filter((row) => {
          if (!relationMatchesFilter(row)) return false;
          const outboundMatch =
            row.sourceType === current.type && row.sourceId === current.id;
          const inboundMatch =
            row.targetType === current.type && row.targetId === current.id;
          if (direction === "outbound") return outboundMatch;
          if (direction === "inbound") return inboundMatch;
          return outboundMatch || inboundMatch;
        });

        for (const row of relatedRows) {
          edges.set(row.id, row);

          const candidates: Array<{ type: string; id: string }> = [];
          if (
            direction !== "inbound" &&
            row.sourceType === current.type &&
            row.sourceId === current.id
          ) {
            candidates.push({ type: row.targetType, id: row.targetId });
          }
          if (
            direction !== "outbound" &&
            row.targetType === current.type &&
            row.targetId === current.id
          ) {
            candidates.push({ type: row.sourceType, id: row.sourceId });
          }
          if (direction === "both") {
            if (
              row.sourceType !== current.type ||
              row.sourceId !== current.id
            ) {
              candidates.push({ type: row.sourceType, id: row.sourceId });
            }
            if (
              row.targetType !== current.type ||
              row.targetId !== current.id
            ) {
              candidates.push({ type: row.targetType, id: row.targetId });
            }
          }

          for (const candidate of candidates) {
            const candidateKey = key(candidate.type, candidate.id);
            if (visited.has(candidateKey)) continue;
            visited.add(candidateKey);
            nodes.set(candidateKey, {
              entityType: candidate.type,
              entityId: candidate.id,
              distance: current.depth + 1,
            });
            nextFrontier.push({
              type: candidate.type,
              id: candidate.id,
              depth: current.depth + 1,
            });
          }
        }
      }
      frontier = nextFrontier;
    }

    return {
      success: true,
      data: {
        seed: { entityType, entityId },
        depth: maxDepth,
        direction,
        relationTypes: relationTypes ? Array.from(relationTypes) : undefined,
        nodes: Array.from(nodes.values()).map((node) => ({
          id: `${node.entityType}:${node.entityId}`,
          entityType: node.entityType,
          entityId: node.entityId,
          distance: node.distance,
        })),
        edges: Array.from(edges.values()).map((row) => ({
          id: row.id,
          relationType: row.relationType,
          sourceType: row.sourceType,
          sourceId: row.sourceId,
          targetType: row.targetType,
          targetId: row.targetId,
          validFrom: row.validFrom.toISOString(),
          validTo: row.validTo?.toISOString(),
          isCurrent: row.isCurrent,
        })),
      },
    };
  }

  async compareVersions(
    entityType: string,
    entityId: string,
    version1: number,
    version2: number,
    tenantId: string,
  ): Promise<TemporalServiceResponse<any>> {
    const versions = this.versions
      .filter(
        (v) =>
          v.tenantId === tenantId &&
          v.entityType === entityType &&
          v.entityId === entityId,
      )
      .sort((a, b) => a.validFrom.getTime() - b.validFrom.getTime());
    const left = versions[version1 - 1];
    const right = versions[version2 - 1];
    if (!left || !right)
      return { success: false, error: "Version index out of range" };

    const keys = new Set([
      ...Object.keys(left.changes ?? {}),
      ...Object.keys(right.changes ?? {}),
    ]);
    const diff: Array<{ key: string; from: any; to: any }> = [];
    for (const key of keys) {
      const from = (left.changes ?? {})[key];
      const to = (right.changes ?? {})[key];
      if (JSON.stringify(from) !== JSON.stringify(to)) {
        diff.push({ key, from, to });
      }
    }

    return {
      success: true,
      data: {
        entityType,
        entityId,
        version1,
        version2,
        diff,
      },
    };
  }
}

export const temporalGraphService = new TemporalGraphService();
