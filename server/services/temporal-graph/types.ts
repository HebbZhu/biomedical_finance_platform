import { TemporalVersion, TemporalRelation } from "@prisma/client";

// 时序版本管理类型
export interface CreateVersionInput {
  entityType: string;
  entityId: string;
  validFrom: Date;
  changes: Record<string, any>;
  source?: string;
  sourceRef?: string;
  createdBy?: string;
}

export interface UpdateVersionInput {
  id: string;
  validTo?: Date;
  isCurrent?: boolean;
  changes?: Record<string, any>;
}

export interface VersionQueryOptions {
  entityType?: string;
  entityId?: string;
  validAt?: Date;
  isCurrent?: boolean;
  limit?: number;
  offset?: number;
}

// 时序关系管理类型
export interface CreateRelationInput {
  relationType: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  validFrom: Date;
  properties?: Record<string, any>;
  source?: string;
  sourceRef?: string;
  createdBy?: string;
}

export interface UpdateRelationInput {
  id: string;
  validTo?: Date;
  isCurrent?: boolean;
  properties?: Record<string, any>;
}

export interface RelationQueryOptions {
  relationType?: string;
  sourceType?: string;
  sourceId?: string;
  targetType?: string;
  targetId?: string;
  validAt?: Date;
  isCurrent?: boolean;
  limit?: number;
  offset?: number;
}

export interface EventChainOptions {
  depth?: number;
  direction?: "outbound" | "inbound" | "both";
  relationTypes?: string[];
  validAt?: Date;
  isCurrent?: boolean;
}

export interface EventChainNode {
  id: string;
  entityType: string;
  entityId: string;
  distance: number;
}

export interface EventChainEdge {
  id: string;
  relationType: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  validFrom: string;
  validTo?: string;
  isCurrent: boolean;
}

export interface EventChainResult {
  seed: { entityType: string; entityId: string };
  depth: number;
  direction: "outbound" | "inbound" | "both";
  relationTypes?: string[];
  nodes: EventChainNode[];
  edges: EventChainEdge[];
}

// 时序数据服务响应类型
export interface TemporalServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface VersionHistory {
  entityType: string;
  entityId: string;
  versions: TemporalVersion[];
  currentVersion?: TemporalVersion;
}

export interface RelationHistory {
  relationType: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  versions: TemporalRelation[];
  currentVersion?: TemporalRelation;
}
