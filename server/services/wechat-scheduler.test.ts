import { describe, expect, it } from "vitest";
import { parseSchedule, shouldRunNow } from "./wechat-scheduler";

describe("wechat scheduler", () => {
  it("normalizes invalid schedule payload", () => {
    const schedule = parseSchedule({
      hourUTC: 30,
      minuteUTC: -2,
      enabled: true,
    });
    expect(schedule.hourUTC).toBe(23);
    expect(schedule.minuteUTC).toBe(0);
    expect(schedule.enabled).toBe(true);
  });

  it("runs once per UTC date", () => {
    const now = new Date("2026-02-24T02:00:00.000Z");
    const schedule = parseSchedule({
      hourUTC: 2,
      minuteUTC: 0,
      enabled: true,
      lastRunDate: "2026-02-23",
    });
    expect(shouldRunNow(schedule, now)).toBe(true);
    const sameDay = parseSchedule({ ...schedule, lastRunDate: "2026-02-24" });
    expect(shouldRunNow(sameDay, now)).toBe(false);
  });
});
