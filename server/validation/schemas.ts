import { z } from "zod";

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const IdParamSchema = z.object({
  id: z.string().uuid(),
});

export const CompanyIdParamSchema = z.object({
  companyId: z.string().uuid(),
});

export const SearchQuerySchema = z.object({
  search: z.string().optional(),
});

export const ArticleCreateSchema = z.object({
  title: z.string().min(1).max(500),
  content: z.string().min(1),
  summary: z.string().optional(),
  url: z.string().url().optional(),
  mpId: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  sourceType: z.enum(["manual", "wechat", "rss", "other"]).optional(),
  sourceRef: z.string().optional(),
});

export const ArticleUpdateSchema = ArticleCreateSchema.partial().extend({
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export const ArticleListQuerySchema = PaginationSchema.merge(
  SearchQuerySchema,
).extend({
  categoryId: z.string().uuid().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export const CompanyCreateSchema = z.object({
  name: z.string().min(1).max(200),
  normalizedName: z.string().min(1).max(200).optional(),
  stockCode: z.string().optional(),
  stockExchange: z.string().optional(),
  businessScope: z.string().optional(),
  registeredCapital: z.string().optional(),
  establishmentDate: z.string().datetime().optional(),
  legalRepresentative: z.string().optional(),
  region: z.string().optional(),
  industry: z.string().optional(),
  parentCompanyName: z.string().optional(),
  topShareholderName: z.string().optional(),
  companyStatus: z.enum(["active", "inactive", "acquired", "ipo"]).optional(),
  businessInfoRaw: z.record(z.string(), z.any()).optional(),
});

export const CompanyUpdateSchema = CompanyCreateSchema.partial();

export const CompanyListQuerySchema = PaginationSchema.merge(
  SearchQuerySchema,
).extend({
  industry: z.string().optional(),
});

export const CompanyAnalysisCreateSchema = z.object({
  oneLineSummary: z.string().optional(),
  status: z.enum(["pending", "running", "completed", "failed"]).optional(),
  businessInfo: z.record(z.string(), z.any()).optional(),
  techInfo: z.record(z.string(), z.any()).optional(),
  marketInfo: z.record(z.string(), z.any()).optional(),
  riskInfo: z.record(z.string(), z.any()).optional(),
  sources: z.array(z.any()).optional(),
});

export const CompanyAnalysisListQuerySchema = PaginationSchema.extend({
  status: z.enum(["pending", "running", "completed", "failed"]).optional(),
});

export const AgentCreateSchema = z.object({
  name: z.string().min(1).max(100),
  type: z
    .enum(["research", "analysis", "writing", "crawler", "custom"])
    .optional(),
  description: z.string().optional(),
  config: z.record(z.string(), z.any()).optional(),
  version: z.string().optional(),
});

export const AgentUpdateSchema = AgentCreateSchema.partial().extend({
  status: z.enum(["active", "inactive", "error"]).optional(),
});

export const AgentListQuerySchema = z.object({
  type: z
    .enum(["research", "analysis", "writing", "crawler", "custom"])
    .optional(),
  status: z.enum(["active", "inactive", "error"]).optional(),
});

export const AgentTaskCreateSchema = z.object({
  agentId: z.string().uuid(),
  name: z.string().min(1).max(200),
  type: z.string().min(1),
  inputData: z.record(z.string(), z.any()).optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
  parentTaskId: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

export const AgentTaskUpdateSchema = z.object({
  status: z
    .enum(["pending", "running", "completed", "failed", "cancelled"])
    .optional(),
  resultData: z.record(z.string(), z.any()).optional(),
  errorMessage: z.string().optional(),
  progress: z.number().min(0).max(100).optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

export const AgentTaskListQuerySchema = PaginationSchema.extend({
  agentId: z.string().uuid().optional(),
  status: z
    .enum(["pending", "running", "completed", "failed", "cancelled"])
    .optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
});

export const CategoryCreateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
});

export const TagCreateSchema = z.object({
  name: z.string().min(1).max(50),
  description: z.string().optional(),
});
