import prisma from "../../db/prisma";
import { StringSimilarity } from "./string-similarity";
import {
  AliyunBizCompanyProfileResult,
  isAliyunBizConfigured,
  queryAliyunCompanyProfile,
} from "./company-biz-evidence";
import { CompanyAnchorInput } from "./types";
import { resolveCanonicalByShortnamePolicy } from "./company-shortname-policy";

const normalizeLoose = (value: string) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[()（）\[\]【】{}]/g, "")
    .replace(/[^\w\u4e00-\u9fff]/g, "");

const extractStockCode = (raw: string): string | undefined => {
  const value = String(raw ?? "").toUpperCase();
  const m = value.match(/\b(?:SH|SZ|HK)?\s*([0-9]{5,6})\b/);
  return m?.[1];
};

type LocalCandidate = {
  id: string;
  name: string;
  normalizedName: string | null;
  standardName: string | null;
  aliases: string[];
  stockCode: string | null;
};

const scoreLocalCandidate = (
  inputName: string,
  normalizedInput: string,
  stockCode: string | undefined,
  candidate: LocalCandidate,
) => {
  let score = 0;
  const reasons: string[] = [];
  const looseInput = normalizeLoose(inputName);
  const normalizedCandidate = StringSimilarity.normalizeCompanyName(
    candidate.name ?? candidate.standardName ?? "",
  );
  const looseCandidate = normalizeLoose(
    candidate.name ?? candidate.standardName ?? "",
  );

  if (candidate.name === inputName) {
    score = Math.max(score, 1);
    reasons.push("exact_name");
  }
  if (candidate.standardName && candidate.standardName === inputName) {
    score = Math.max(score, 0.99);
    reasons.push("exact_standard_name");
  }
  if (
    candidate.aliases?.some(
      (a) => a === inputName || normalizeLoose(a) === looseInput,
    )
  ) {
    score = Math.max(score, 0.98);
    reasons.push("exact_alias");
  }
  if (
    stockCode &&
    candidate.stockCode &&
    stockCode === candidate.stockCode.trim()
  ) {
    score = Math.max(score, 0.995);
    reasons.push("stock_code_match");
  }
  if (looseInput && looseCandidate && looseInput === looseCandidate) {
    score = Math.max(score, 0.96);
    reasons.push("loose_name_match");
  }
  if (normalizedInput && normalizedCandidate) {
    const fuzzy = StringSimilarity.hybridSimilarity(
      normalizedInput,
      normalizedCandidate,
    );
    if (fuzzy > score) {
      score = fuzzy;
      reasons.push("fuzzy_name_match");
    }
  }
  return { score, reasons };
};

export interface CanonicalCompanyQueryDecision {
  inputName: string;
  canonicalName: string;
  method: "input" | "shortname_whitelist" | "local_match" | "aliyun_probe";
  confidence: number;
  reasons: string[];
  matchedCompanyId?: string;
  ambiguous?: boolean;
  ambiguityCandidates?: string[];
  prefetchedProfile?: AliyunBizCompanyProfileResult;
}

export const resolveCanonicalCompanyQuery = async (args: {
  tenantId: string;
  inputName: string;
  anchors?: CompanyAnchorInput;
}): Promise<CanonicalCompanyQueryDecision> => {
  const inputName = String(args.inputName ?? "").trim();
  if (!inputName) {
    return {
      inputName,
      canonicalName: inputName,
      method: "input",
      confidence: 0,
      reasons: ["empty_input"],
    };
  }

  const normalizedInput = StringSimilarity.normalizeCompanyName(inputName);
  const stockCode = extractStockCode(inputName);

  const shortnameDecision = resolveCanonicalByShortnamePolicy({
    inputName,
    anchors: args.anchors,
  });
  if (
    shortnameDecision.matched &&
    !shortnameDecision.ambiguous &&
    shortnameDecision.canonicalName
  ) {
    return {
      inputName,
      canonicalName: shortnameDecision.canonicalName,
      method: "shortname_whitelist",
      confidence: shortnameDecision.confidence,
      reasons: shortnameDecision.reason,
    };
  }
  if (shortnameDecision.matched && shortnameDecision.ambiguous) {
    return {
      inputName,
      canonicalName: inputName,
      method: "input",
      confidence: shortnameDecision.confidence,
      reasons: shortnameDecision.reason,
      ambiguous: true,
      ambiguityCandidates: shortnameDecision.candidates.map(
        (item) => item.canonicalName,
      ),
    };
  }

  const localCandidates = await prisma.company.findMany({
    where: {
      tenantId: args.tenantId,
      OR: [
        { name: { contains: inputName, mode: "insensitive" } },
        { standardName: { contains: inputName, mode: "insensitive" } },
        { normalizedName: { contains: normalizedInput, mode: "insensitive" } },
        { aliases: { hasSome: [inputName, normalizedInput] } },
        ...(stockCode ? [{ stockCode }] : []),
      ],
    },
    select: {
      id: true,
      name: true,
      normalizedName: true,
      standardName: true,
      aliases: true,
      stockCode: true,
    },
    take: 40,
  });

  const ranked = localCandidates
    .map((candidate) => ({
      candidate,
      ...scoreLocalCandidate(inputName, normalizedInput, stockCode, candidate),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const top = ranked[0];
  const second = ranked[1];
  const margin = top && second ? top.score - second.score : 1;
  if (top && top.score >= 0.84 && margin >= 0.04) {
    return {
      inputName,
      canonicalName: top.candidate.name,
      method: "local_match",
      confidence: Math.min(0.99, top.score),
      reasons: top.reasons,
      matchedCompanyId: top.candidate.id,
    };
  }

  if (isAliyunBizConfigured()) {
    const probe = await queryAliyunCompanyProfile(inputName);
    if (probe.ok && probe.base?.companyName) {
      return {
        inputName,
        canonicalName: probe.base.companyName,
        method: "aliyun_probe",
        confidence: 0.92,
        reasons: ["aliyun_probe_success"],
        prefetchedProfile: probe,
      };
    }
  }

  return {
    inputName,
    canonicalName: inputName,
    method: "input",
    confidence: ranked[0]?.score ?? 0.5,
    reasons: ranked[0]?.reasons ?? ["fallback_to_input"],
    matchedCompanyId: ranked[0]?.candidate.id,
  };
};
