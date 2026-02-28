import { createHmac } from "node:crypto";
import { AMINER_API_KEY, AMINER_BASE_URL, AMINER_USER_ID } from "../config";

const base64Url = (input: Buffer | string) => {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
};

const signJwtHs256 = (payload: Record<string, unknown>, secret: string) => {
  const header = { alg: "HS256", sign_type: "SIGN" };
  const encodedHeader = base64Url(JSON.stringify(header));
  const encodedPayload = base64Url(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = createHmac("sha256", secret).update(signingInput).digest();
  return `${signingInput}.${base64Url(signature)}`;
};

export type AMinerPaperQaSearchResponse = {
  code?: number;
  message?: string;
  total?: number;
  data?: Array<{
    id?: string;
    doi?: string;
    title?: string;
    title_zh?: string;
    year?: number;
    n_citation?: number;
  }>;
};

export const aminerPaperQaSearch = async (args: {
  query: string;
  size: number;
  offset?: number;
  useTopic?: boolean;
  topicHigh?: unknown;
}) => {
  if (!AMINER_API_KEY) {
    throw new Error("AMINER_API_KEY is not configured");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + 60 * 120;
  const token = signJwtHs256(
    {
      user_id: AMINER_USER_ID,
      exp: expSec,
      timestamp: nowSec,
    },
    AMINER_API_KEY,
  );

  const body: any = {
    size: Math.max(1, Math.min(100, args.size)),
    offset: args.offset ?? 0,
  };

  if (args.useTopic) {
    body.use_topic = true;
    if (args.topicHigh != null) body.topic_high = args.topicHigh;
  } else {
    body.use_topic = false;
    body.query = args.query;
  }

  const response = await fetch(AMINER_BASE_URL, {
    method: "POST",
    headers: {
      Authorization: token,
      "Content-Type": "application/json;charset=utf-8",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`AMiner request failed: ${response.status} ${text}`);
  }

  return (await response.json()) as AMinerPaperQaSearchResponse;
};
