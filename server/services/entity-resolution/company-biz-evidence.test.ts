import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../config", () => ({
  ALIYUN_BIZ_API_APPCODE: "test-appcode",
  ALIYUN_BIZ_API_ENDPOINT: "https://example.com/company_full/query",
  ALIYUN_BIZ_API_MAX_RETRIES: 0,
  ALIYUN_BIZ_API_TIMEOUT_MS: 2000,
}));

import {
  clearAliyunCompanyProfileCache,
  getAliyunCompanyProfileCacheSizeForTests,
  queryAliyunCompanyProfile,
} from "./company-biz-evidence";

const okPayload = {
  success: true,
  code: 200,
  data: {
    Base: {
      CompanyName: "Acme Biotech Co., Ltd.",
      CreditNo: "91310000123456789A",
      CompanyCode: "12345678",
    },
  },
};

describe("company-biz-evidence cache", () => {
  beforeEach(() => {
    clearAliyunCompanyProfileCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    clearAliyunCompanyProfileCache();
  });

  it("reuses successful response within 24h cache window", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(okPayload), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const first = await queryAliyunCompanyProfile("Acme Biotech");
    const second = await queryAliyunCompanyProfile(" acme biotech ");

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getAliyunCompanyProfileCacheSizeForTests()).toBe(1);
  });

  it("expires cache after 24 hours", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(okPayload), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    await queryAliyunCompanyProfile("Acme Biotech");
    vi.setSystemTime(new Date("2026-01-02T00:00:00.001Z"));
    await queryAliyunCompanyProfile("Acme Biotech");

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not cache failed business responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: false, code: 500, msg: "upstream error" }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const first = await queryAliyunCompanyProfile("Acme Biotech");
    const second = await queryAliyunCompanyProfile("Acme Biotech");

    expect(first.ok).toBe(false);
    expect(second.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getAliyunCompanyProfileCacheSizeForTests()).toBe(0);
  });
});
