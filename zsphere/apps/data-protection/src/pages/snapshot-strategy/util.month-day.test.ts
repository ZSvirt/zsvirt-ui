import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import { getNextExecutionTime } from "./util";

describe("snapshot next execution day of month", () => {
  it.each<[string, number[], string]>([
    ["2026-11-02T08:00:00", [15], "2026-11-15 09:00"],
    ["2026-11-20T08:00:00", [15], "2026-12-15 09:00"],
    ["2026-12-20T08:00:00", [15], "2027-01-15 09:00"],
    ["2026-11-15T08:00:00", [15], "2026-11-15 09:00"],
    ["2026-11-15T10:00:00", [15, 20], "2026-11-20 09:00"],
    ["2026-11-02T08:00:00", [31], "2026-12-31 09:00"],
    ["2027-02-02T08:00:00", [30, 31], "2027-03-30 09:00"],
    ["2027-02-02T08:00:00", [29], "2027-03-29 09:00"],
    ["2028-02-02T08:00:00", [29], "2028-02-29 09:00"],
  ])("applies the selected date from %s", (begin, periodByMonth, expected) => {
    const startTime = dayjs(begin);
    expect(
      getNextExecutionTime({
        startTime,
        currentTime: startTime,
        executeTime: startTime.hour(9).minute(0).second(0),
        periodByMonth,
        monthInterval: 1,
      })?.format("YYYY-MM-DD HH:mm"),
    ).toBe(expected);
  });

  it("finds the next leap February across a non-leap century", () => {
    const startTime = dayjs("2096-02-01T08:00:00");
    expect(
      getNextExecutionTime({
        startTime,
        currentTime: dayjs("2096-02-29T10:00:00"),
        executeTime: startTime.hour(9),
        periodByMonth: [29],
        monthInterval: 12,
      })?.format("YYYY-MM-DD HH:mm"),
    ).toBe("2104-02-29 09:00");
  });

  it("returns no execution for a date absent from every scheduled month", () => {
    const startTime = dayjs("2026-04-01T08:00:00");
    expect(
      getNextExecutionTime({
        startTime,
        currentTime: startTime,
        executeTime: startTime.hour(9),
        periodByMonth: [31],
        monthInterval: 12,
      }),
    ).toBeNull();
  });
});
