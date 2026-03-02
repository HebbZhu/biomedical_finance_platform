import { describe, expect, it } from "vitest";
import {
  classifyTransactionAssetKind,
  extractAssetTokens,
  inferTransactionType,
  matchAssetToDrug,
  normalizeAmountToMillionUsd,
  parseAmountValue,
  splitParties,
} from "./transaction-normalizer";

describe("transaction-normalizer", () => {
  it("infers transaction type from tags", () => {
    expect(inferTransactionType("合作; 许可", "", "")).toBe("LICENSE_OUT");
    expect(inferTransactionType("并购", "", "")).toBe("ACQUISITION");
    expect(inferTransactionType("投资", "", "")).toBe("INVESTMENT");
  });

  it("splits parties", () => {
    expect(splitParties("A;B; C")).toEqual(["A", "B", "C"]);
    expect(splitParties("A、B/ C")).toEqual(["A", "B", "C"]);
  });

  it("parses numeric amount", () => {
    expect(parseAmountValue("8,400")).toBe(8400);
    expect(parseAmountValue(120)).toBe(120);
    expect(parseAmountValue("")).toBeNull();
  });

  it("normalizes amount to million usd", () => {
    const usd = normalizeAmountToMillionUsd({ value: "8400", defaultCurrency: "USD" });
    expect(usd.millionUsd).toBe(8400);
    expect(usd.rawCurrency).toBe("USD");

    const cny = normalizeAmountToMillionUsd({ value: "100亿元人民币" });
    expect(cny.rawCurrency).toBe("CNY");
    expect(cny.millionUsd).toBeCloseTo(100 * 100 * (1 / 7.2), 4);
  });

  it("extracts asset tokens", () => {
    const tokens = extractAssetTokens("伦康依隆妥单抗（BL-B01D1）; B01");
    expect(tokens).toContain("BL-B01D1");
    expect(tokens).toContain("伦康依隆妥单抗（BL-B01D1）; B01");
  });

  it("matches asset by dictionary and exact", () => {
    const candidates = [
      {
        id: "d1",
        standardName: "伦康依隆妥单抗",
        aliases: ["BL-B01D1"],
      },
      {
        id: "d2",
        standardName: "Drug X",
        aliases: [],
      },
    ];

    const dictionaryHit = matchAssetToDrug({
      assetName: "BLB01D1",
      candidates,
      aliasDictionary: { blb01d1: "伦康依隆妥单抗" },
    });
    expect(dictionaryHit.drugId).toBe("d1");
    expect(dictionaryHit.matchedBy).toBe("dictionary");

    const exactHit = matchAssetToDrug({
      assetName: "BL-B01D1",
      candidates,
      aliasDictionary: {},
    });
    expect(exactHit.drugId).toBe("d1");
    expect(exactHit.matchedBy).toBe("exact");
  });

  it("classifies transaction asset kind", () => {
    expect(classifyTransactionAssetKind("APP13007")).toBe("DRUG");
    expect(classifyTransactionAssetKind("AI discovery platform")).toBe("PLATFORM");
    expect(classifyTransactionAssetKind("LNP delivery technology")).toBe("TECHNOLOGY");
    expect(classifyTransactionAssetKind("A;B;C program package")).toBe("PACKAGE");
    expect(classifyTransactionAssetKind("generic asset")).toBe("OTHER");
  });
});
