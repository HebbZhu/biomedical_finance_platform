import { randomUUID } from "node:crypto";
import {
  buildContentOutline,
  ContentFormat,
  reviewContentClaims,
} from "./content-style-templates";

type WorkflowMode = "research" | "disclosure";

type SourceMaterial = {
  title: string;
  excerpt: string;
  sourceRef?: string;
};

const toParagraph = (topic: string, section: string, evidence: string[]) => {
  const evidenceLine =
    evidence.length > 0
      ? `Evidence: ${evidence.join(" | ")}`
      : "Evidence: pending";
  return `${section}\n${topic} perspective: ${section}.\n${evidenceLine}\n`;
};

const buildDraft = (args: {
  topic: string;
  format: ContentFormat;
  structure: string[];
  sourceMaterials: SourceMaterial[];
}) => {
  const evidencePool = args.sourceMaterials
    .map((item) => `${item.title}: ${item.excerpt.slice(0, 120)}`)
    .slice(0, 12);

  const paragraphs = args.structure.map((section, index) => {
    const evidence = evidencePool.slice(index * 2, index * 2 + 2);
    return toParagraph(args.topic, section, evidence);
  });

  const formatIntro =
    args.format === "podcast_dual_host"
      ? "Dialogue format: Host asks, Guest answers with evidence."
      : args.format === "podcast_single_host"
        ? "Monologue format: concise spoken narrative with clear transitions."
        : args.format === "short_graphic_post"
          ? "Short graphic post format: concise blocks and punchline."
          : "Long-form report format: evidence-first narrative.";

  return `${formatIntro}\n\n${paragraphs.join("\n")}`.trim();
};

const extractClaims = (draft: string, sourceMaterials: SourceMaterial[]) => {
  const sentences = draft
    .split(/\n|[.!?。！？]/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 20)
    .slice(0, 10);

  return sentences.map((text, idx) => ({
    text,
    evidences: sourceMaterials
      .slice(
        idx % Math.max(1, sourceMaterials.length),
        (idx % Math.max(1, sourceMaterials.length)) + 2,
      )
      .map((item) => ({
        excerpt: item.excerpt,
        sourceRef: item.sourceRef ?? item.title,
      })),
  }));
};

const reviewDecision = (args: {
  mode: WorkflowMode;
  supportRate: number;
  missing: number;
}) => {
  const threshold = args.mode === "disclosure" ? 0.8 : 0.6;
  const pass =
    args.supportRate >= threshold &&
    (args.mode === "research" || args.missing === 0);
  return {
    pass,
    threshold,
    action: pass ? "publish_ready" : "needs_revision",
  };
};

const reviseDraft = (draft: string, missingCount: number) => {
  if (missingCount <= 0) return draft;
  return `${draft}\n\nRevision Notes:\n- ${missingCount} claims require stronger evidence.\n- Mark uncertain claims as provisional.\n- Add source links before publication.`;
};

export const runContentProductionWorkflow = (args: {
  topic: string;
  format: ContentFormat;
  audience?: string;
  objective?: string;
  mode?: WorkflowMode;
  sourceMaterials?: SourceMaterial[];
}) => {
  const mode = args.mode ?? "research";
  const sourceMaterials = Array.isArray(args.sourceMaterials)
    ? args.sourceMaterials
    : [];
  const outline = buildContentOutline({
    topic: args.topic,
    format: args.format,
    audience: args.audience,
    objective: args.objective,
  });
  if (!outline) {
    return {
      workflowId: randomUUID(),
      success: false,
      error: "Template not found",
    };
  }

  const draft = buildDraft({
    topic: args.topic,
    format: args.format,
    structure: outline.structure,
    sourceMaterials,
  });
  const claims = extractClaims(draft, sourceMaterials);
  const claimReview = reviewContentClaims(claims);
  const decision = reviewDecision({
    mode,
    supportRate: claimReview.summary.supportRate,
    missing: claimReview.summary.missing,
  });
  const revisedDraft = decision.pass
    ? draft
    : reviseDraft(draft, claimReview.summary.missing);

  return {
    workflowId: randomUUID(),
    success: true,
    mode,
    format: args.format,
    outline,
    draft,
    claimReview,
    reviewDecision: decision,
    finalDraft: revisedDraft,
    stages: [
      { stage: "topic_routing", status: "completed" },
      { stage: "outline_generation", status: "completed" },
      { stage: "draft_generation", status: "completed" },
      { stage: "claim_check", status: "completed" },
      {
        stage: "editorial_review",
        status: decision.pass ? "completed" : "needs_revision",
      },
    ],
  };
};
