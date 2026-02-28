export type EntityTypeV1 =
  | "company"
  | "person"
  | "drug"
  | "molecule"
  | "target"
  | "indication"
  | "clinical_trial"
  | "regulatory_event"
  | "transaction"
  | "patent"
  | "paper"
  | "institution"
  | "platform_technology"
  | "time"
  | "geography";

type RelationRule = {
  relationType: string;
  sourceType: string;
  targetType: string;
};

export const ENTITY_TAXONOMY_V1: Array<{
  id: EntityTypeV1;
  label: string;
  level: 1 | 2;
}> = [
  { id: "company", label: "企业", level: 1 },
  { id: "person", label: "人物", level: 1 },
  { id: "drug", label: "药物", level: 1 },
  { id: "molecule", label: "分子", level: 2 },
  { id: "target", label: "靶点", level: 2 },
  { id: "indication", label: "适应症", level: 1 },
  { id: "clinical_trial", label: "临床试验", level: 1 },
  { id: "regulatory_event", label: "监管事件", level: 1 },
  { id: "transaction", label: "交易融资", level: 1 },
  { id: "patent", label: "专利", level: 1 },
  { id: "paper", label: "论文", level: 1 },
  { id: "institution", label: "机构", level: 1 },
  { id: "platform_technology", label: "技术平台", level: 1 },
  { id: "time", label: "时间", level: 2 },
  { id: "geography", label: "地理", level: 2 },
];

export const RELATION_WHITELIST_V1: RelationRule[] = [
  { relationType: "owns_pipeline", sourceType: "company", targetType: "drug" },
  { relationType: "targets", sourceType: "drug", targetType: "target" },
  { relationType: "treats", sourceType: "drug", targetType: "indication" },
  {
    relationType: "runs_trial",
    sourceType: "company",
    targetType: "clinical_trial",
  },
  {
    relationType: "tests_for",
    sourceType: "clinical_trial",
    targetType: "indication",
  },
  { relationType: "licensing", sourceType: "company", targetType: "company" },
  { relationType: "invests_in", sourceType: "company", targetType: "company" },
  { relationType: "files", sourceType: "company", targetType: "patent" },
  { relationType: "publishes", sourceType: "institution", targetType: "paper" },
  { relationType: "mentions", sourceType: "paper", targetType: "drug" },
  {
    relationType: "regulates",
    sourceType: "regulatory_event",
    targetType: "drug",
  },
  {
    relationType: "happens_at",
    sourceType: "regulatory_event",
    targetType: "time",
  },
  {
    relationType: "located_in",
    sourceType: "company",
    targetType: "geography",
  },
];

export const RELATION_DENYLIST_V1: Array<{
  relationType: string;
  reason: string;
}> = [
  {
    relationType: "same_as_without_evidence",
    reason: "禁止在无证据情况下直接合并实体",
  },
  {
    relationType: "causes_revenue_without_source",
    reason: "收入因果关系必须有可追溯证据",
  },
];

const normalize = (value: string) => value.trim().toLowerCase();

export const validateRelationByOntologyV1 = (args: {
  relationType: string;
  sourceType: string;
  targetType: string;
}) => {
  const relationType = normalize(args.relationType);
  const sourceType = normalize(args.sourceType);
  const targetType = normalize(args.targetType);

  const deny = RELATION_DENYLIST_V1.find(
    (item) => normalize(item.relationType) === relationType,
  );
  if (deny) {
    return {
      pass: false,
      code: "RELATION_DENIED",
      message: deny.reason,
    };
  }

  const matched = RELATION_WHITELIST_V1.some(
    (item) =>
      normalize(item.relationType) === relationType &&
      normalize(item.sourceType) === sourceType &&
      normalize(item.targetType) === targetType,
  );

  if (!matched) {
    return {
      pass: false,
      code: "RELATION_NOT_IN_WHITELIST",
      message: `Relation ${relationType} (${sourceType} -> ${targetType}) is not allowed in ontology v1`,
    };
  }

  return { pass: true, code: "OK", message: "Relation allowed" };
};
