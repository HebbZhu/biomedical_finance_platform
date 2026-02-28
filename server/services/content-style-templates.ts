export type ContentFormat =
  | "long_article"
  | "short_graphic_post"
  | "podcast_single_host"
  | "podcast_dual_host";

export type ContentTemplate = {
  id: string;
  format: ContentFormat;
  name: string;
  description: string;
  structure: string[];
  qualityChecklist: string[];
};

const TEMPLATES: ContentTemplate[] = [
  {
    id: "tpl-long-article-v1",
    format: "long_article",
    name: "行业深度长文",
    description: "适合周报/专题稿，强调证据链、事件脉络与产业含义。",
    structure: [
      "导语：事件与结论前置",
      "背景：疾病/技术/政策上下文",
      "核心事实：按证据强度分层",
      "分歧点：不同来源口径差异",
      "影响评估：公司/管线/市场",
      "结论与后续观察指标",
    ],
    qualityChecklist: [
      "关键结论均有可追溯来源",
      "时间、主体、数字三要素准确",
      "明确区分事实与观点",
      "披露不确定性与口径差异",
    ],
  },
  {
    id: "tpl-short-graphic-v1",
    format: "short_graphic_post",
    name: "短图文快讯",
    description: "适合日更传播，强调一屏信息密度和快速理解。",
    structure: [
      "标题钩子",
      "3-5 个关键事实点",
      "一段行业意义解释",
      "一句行动建议/关注点",
    ],
    qualityChecklist: [
      "每个事实点有来源锚点",
      "不出现未经证实的判断",
      "句式短、信息密度高",
      "可在 60-90 秒内读完",
    ],
  },
  {
    id: "tpl-podcast-single-v1",
    format: "podcast_single_host",
    name: "播客单人口播稿",
    description: "适合解读类节目，强调节奏、转场和听感可理解性。",
    structure: [
      "开场 30 秒",
      "事件复盘",
      "专家视角解读",
      "风险提示",
      "结尾总结与下期预告",
    ],
    qualityChecklist: [
      "术语解释口语化",
      "每段 90-150 秒可自然播报",
      "关键数据重复确认",
      "结论不过度确定化",
    ],
  },
  {
    id: "tpl-podcast-dual-v1",
    format: "podcast_dual_host",
    name: "播客双人对话稿",
    description: "适合观点碰撞场景，强调提问-回应-追问结构。",
    structure: [
      "主持人引题",
      "嘉宾给出事实主线",
      "主持人追问争议点",
      "嘉宾给出证据与判断边界",
      "总结",
    ],
    qualityChecklist: [
      "角色分工清晰：提问者/解读者",
      "每轮对话有新信息增量",
      "争议观点必须落证据",
      "全稿避免重复与空话",
    ],
  },
];

export const listContentTemplates = () => TEMPLATES;

export const buildContentOutline = (args: {
  topic: string;
  format: ContentFormat;
  audience?: string;
  objective?: string;
}) => {
  const template = TEMPLATES.find((item) => item.format === args.format);
  if (!template) return null;
  return {
    templateId: template.id,
    topic: args.topic,
    audience: args.audience ?? "生物医药从业者",
    objective: args.objective ?? "提供可证据化的行业判断",
    structure: template.structure,
    qualityChecklist: template.qualityChecklist,
  };
};

const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

export const reviewContentClaims = (
  claims: Array<{
    text: string;
    evidences?: Array<{ excerpt: string; sourceRef?: string }>;
  }>,
) => {
  const matrix = claims.map((claim, index) => {
    const evidences = Array.isArray(claim.evidences) ? claim.evidences : [];
    const claimTokens = new Set(normalize(claim.text));
    let bestOverlap = 0;
    for (const evidence of evidences) {
      const evidenceTokens = new Set(normalize(evidence.excerpt));
      if (claimTokens.size === 0) continue;
      let overlap = 0;
      claimTokens.forEach((token) => {
        if (evidenceTokens.has(token)) overlap += 1;
      });
      bestOverlap = Math.max(bestOverlap, overlap / claimTokens.size);
    }

    let status: "supported" | "weak" | "missing" = "missing";
    if (evidences.length > 0 && bestOverlap >= 0.35) status = "supported";
    else if (evidences.length > 0) status = "weak";

    return {
      id: `claim-${index + 1}`,
      claim: claim.text,
      evidenceCount: evidences.length,
      bestTokenOverlap: Number(bestOverlap.toFixed(3)),
      status,
      recommendation:
        status === "supported"
          ? "Claim is sufficiently supported."
          : status === "weak"
            ? "Evidence relevance is weak; add more direct citations."
            : "Missing evidence; remove claim or mark as unverified.",
    };
  });

  const supported = matrix.filter((item) => item.status === "supported").length;
  const weak = matrix.filter((item) => item.status === "weak").length;
  const missing = matrix.filter((item) => item.status === "missing").length;

  return {
    summary: {
      total: matrix.length,
      supported,
      weak,
      missing,
      supportRate:
        matrix.length > 0 ? Number((supported / matrix.length).toFixed(3)) : 0,
    },
    matrix,
  };
};
