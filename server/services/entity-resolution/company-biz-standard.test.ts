import { describe, expect, it } from "vitest";
import { buildStandardBizProfile } from "./company-biz-standard";

describe("buildStandardBizProfile", () => {
  it("builds a profile from standard biz row", () => {
    const row = {
      企业名称: "上海易荣晟生物科技有限公司",
      统一社会信用代码: "91310115MAEY1MA7X9",
      企业状态: "存续（在营、开业、在册）",
      企业类型: "有限责任公司(自然人投资或控股)",
      成立日期: "2025-10-22 00:00:00",
      所在省份: "SH",
      公司代码: "310115004711723",
      法定代表人: "李胜",
      注册资本: "50.000000万人民币",
      经营范围:
        "一般项目：技术服务、技术开发、技术咨询、技术交流、技术转让、技术推广。",
      行业: "科学研究和技术服务业",
      子行业: "科技推广和应用服务业",
      股东信息详情:
        "郭玉 0.100000% 5.0万元(自然人股东) | 李胜 0.900000% 45.0万元(自然人股东)",
      人员信息详情: "李胜(经理,董事,财务负责人) | 郭玉(监事)",
      API调用状态: "成功",
      错误信息: "",
      source_row: "2",
      source_file: "企业工商信息_20251231_114516.xlsx",
    };

    const result = buildStandardBizProfile(row);
    expect(result.ok).toBe(true);
    expect(result.profile?.base?.companyName).toBe("上海易荣晟生物科技有限公司");
    expect(result.profile?.base?.creditNo).toBe("91310115MAEY1MA7X9");
    expect(result.profile?.rawData?.Industry).toMatchObject({
      Industry: "科学研究和技术服务业",
      SubIndustry: "科技推广和应用服务业",
    });
    expect(result.profile?.rawData?.股东信息详情).toContain("郭玉");
  });

  it("skips rows with failed api status", () => {
    const row = {
      企业名称: "测试企业",
      统一社会信用代码: "123",
      API调用状态: "失败",
      错误信息: "quota exceeded",
    };
    const result = buildStandardBizProfile(row);
    expect(result.ok).toBe(false);
    expect(result.skipReason).toBe("api_status_not_success");
  });
});
