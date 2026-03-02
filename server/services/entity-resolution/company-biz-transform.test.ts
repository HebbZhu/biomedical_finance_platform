import { describe, expect, it } from "vitest";
import { parseAliyunBizRawData } from "./company-biz-transform";

describe("company-biz-transform", () => {
  it("applies shareholder percentage x100 normalization", () => {
    const parsed = parseAliyunBizRawData({
      rawData: {
        ShareholderInfoDetail:
          "Alpha Capital 0.100000% 5.0万元(自然人股东) | Beta Group 0.900000% 45.0万元(法人股东)",
      },
      companyName: "Test Co",
      creditNo: "91310000123456789A",
    });

    expect(parsed.shareholders).toHaveLength(2);
    expect(parsed.shareholders[0]?.percentage).toBe(10);
    expect(parsed.shareholders[1]?.percentage).toBe(90);
    expect(parsed.validation.shareholderPercentageValid).toBe(true);
    expect(parsed.validation.shareholderPercentageTotal).toBe(100);
  });

  it("parses pseudo-json and mixed plain text lists", () => {
    const parsed = parseAliyunBizRawData({
      rawData: {
        ChangeRecordsDetail:
          "{'changeField':'name','before':'A','after':'B'} | plain change row",
      },
      companyName: "Test Co",
      creditNo: "91310000123456789A",
    });

    expect(parsed.changeEvents).toHaveLength(2);
    expect(parsed.changeEvents[0]).toMatchObject({
      changeField: "name",
      before: "A",
      after: "B",
    });
    expect(parsed.changeEvents[1]).toMatchObject({ name: "plain change row" });
  });

  it("parses executives with multi-separator positions", () => {
    const parsed = parseAliyunBizRawData({
      rawData: {
        MainPersonnelDetail: "李胜(经理,董事,财务负责人) | 郭玉(监事/总经理)",
      },
      companyName: "Test Co",
      creditNo: "91310000123456789A",
    });

    expect(parsed.executives).toHaveLength(2);
    expect(parsed.executives[0]).toMatchObject({
      name: "李胜",
      positions: ["经理", "董事", "财务负责人"],
    });
    expect(parsed.executives[1]).toMatchObject({
      name: "郭玉",
      positions: ["监事", "总经理"],
    });
  });

  it("reports validation warnings for abnormal shareholder total and missing key fields", () => {
    const parsed = parseAliyunBizRawData({
      rawData: {
        ShareholderInfoDetail:
          "Holder A 0.300000% 10万元(自然人股东) | Holder B 0.300000% 10万元(自然人股东)",
      },
      companyName: "",
      creditNo: undefined,
    });

    expect(parsed.validation.shareholderPercentageValid).toBe(false);
    expect(parsed.validation.hasKeyFields).toBe(false);
    expect(parsed.validation.warnings).toContain(
      "missing_key_fields_company_name_or_credit_no",
    );
    expect(
      parsed.validation.warnings.some((item) =>
        item.startsWith("shareholder_percentage_total_abnormal:"),
      ),
    ).toBe(true);
  });
});
