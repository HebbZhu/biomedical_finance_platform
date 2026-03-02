import zhCN from "@/locales/zh-CN";
import enUS from "@/locales/en-US";
import { subsystemEnUS, subsystemZhCN } from "@/locales/subsystem-i18n";

const hasChinese = (value: string) => /[\u4e00-\u9fff]/.test(value);

const collectPairs = (
  zhValue: unknown,
  enValue: unknown,
  out: Map<string, string>,
) => {
  if (typeof zhValue === "string" && typeof enValue === "string") {
    const zh = zhValue.trim();
    const en = enValue.trim();
    if (!zh || !en) return;
    if (!hasChinese(zh)) return;
    if (!out.has(zh) && zh !== en) {
      out.set(zh, en);
    }
    return;
  }

  if (
    zhValue &&
    typeof zhValue === "object" &&
    enValue &&
    typeof enValue === "object"
  ) {
    const zhObj = zhValue as Record<string, unknown>;
    const enObj = enValue as Record<string, unknown>;
    for (const key of Object.keys(zhObj)) {
      if (!(key in enObj)) continue;
      collectPairs(zhObj[key], enObj[key], out);
    }
  }
};

const baseMap = new Map<string, string>();
collectPairs(zhCN, enUS, baseMap);
collectPairs(subsystemZhCN, subsystemEnUS, baseMap);

export const LEGACY_ZH_EN_ENTRIES = Array.from(baseMap.entries()).sort(
  (a, b) => b[0].length - a[0].length,
);

