import { z } from "zod";

export const ProjectFormSchema = z.object({
  company_name: z
    .string()
    .min(2, "Company name must be at least 2 characters")
    .max(100, "Company name must be at most 100 characters"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters")
    .max(1000, "Description must be at most 1000 characters"),
  stage: z.enum(["Seed", "Series A", "Series B", "Pre-IPO", "Public"]),
  pipelines: z
    .array(
      z.object({
        name: z
          .string()
          .min(1, "Pipeline name is required")
          .max(100, "Pipeline name must be at most 100 characters"),
        indication: z
          .string()
          .min(1, "Indication is required")
          .max(200, "Indication must be at most 200 characters"),
        phase: z.enum([
          "Pre-clinical",
          "Phase I",
          "Phase II",
          "Phase III",
          "NDA",
        ]),
        success_rate: z
          .number()
          .min(0, "Success rate cannot be below 0")
          .max(100, "Success rate cannot exceed 100"),
        peak_sales: z.number().min(0, "Peak sales cannot be below 0"),
      }),
    )
    .min(1, "At least one pipeline is required"),
});

export const CompanyFormSchema = z.object({
  name: z
    .string()
    .min(2, "Company name must be at least 2 characters")
    .max(200, "Company name must be at most 200 characters"),
  headquarters: z
    .string()
    .min(2, "Headquarters must be at least 2 characters")
    .max(200, "Headquarters must be at most 200 characters"),
  industry: z
    .string()
    .min(2, "Industry must be at least 2 characters")
    .max(100, "Industry must be at most 100 characters"),
  foundedYear: z
    .number()
    .int("Founded year must be an integer")
    .min(1900, "Founded year cannot be earlier than 1900")
    .max(new Date().getFullYear(), "Founded year cannot be in the future"),
  website: z.string().url("Invalid website URL").optional().or(z.literal("")),
  description: z
    .string()
    .min(20, "Description must be at least 20 characters")
    .max(2000, "Description must be at most 2000 characters"),
});

export const ArticleFormSchema = z.object({
  title: z
    .string()
    .min(5, "Title must be at least 5 characters")
    .max(500, "Title must be at most 500 characters"),
  source: z
    .string()
    .min(2, "Source must be at least 2 characters")
    .max(200, "Source must be at most 200 characters"),
  sourceUrl: z.string().url("Invalid source URL").optional().or(z.literal("")),
  content: z.string().min(50, "Content must be at least 50 characters"),
  category: z.string().min(1, "Category is required"),
  tags: z.array(z.string()).optional(),
});

export const AgentFormSchema = z.object({
  name: z
    .string()
    .min(2, "Agent name must be at least 2 characters")
    .max(100, "Agent name must be at most 100 characters"),
  description: z
    .string()
    .min(20, "Description must be at least 20 characters")
    .max(1000, "Description must be at most 100 characters"),
  type: z.enum(["research", "analysis", "monitoring", "custom"]),
  status: z.enum(["active", "inactive", "paused"]),
  config: z.record(z.string(), z.any()).optional(),
});

export const AgentTaskFormSchema = z.object({
  agentId: z.string().min(1, "Agent is required"),
  name: z
    .string()
    .min(2, "Task name must be at least 2 characters")
    .max(200, "Task name must be at most 200 characters"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters")
    .max(2000, "Description must be at most 2000 characters"),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  params: z.record(z.string(), z.any()).optional(),
});

export type ProjectFormValues = z.infer<typeof ProjectFormSchema>;
export type CompanyFormValues = z.infer<typeof CompanyFormSchema>;
export type ArticleFormValues = z.infer<typeof ArticleFormSchema>;
export type AgentFormValues = z.infer<typeof AgentFormSchema>;
export type AgentTaskFormValues = z.infer<typeof AgentTaskFormSchema>;
