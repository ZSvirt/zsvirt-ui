import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import { getNextExecutionTime } from "./util";

describe("snapshot next execution after the original start date", () => {
  const startTime = dayjs("2026-11-02T08:00:00");
  const executeTime = startTime.hour(9);

  it.each<[string, string]>([
    ["2026-11-03T08:00:00", "2026-11-03 09:00"],
    ["2026-11-03T09:00:00", "2026-11-03 09:00"],
    ["2026-11-03T09:00:01", "2026-11-04 09:00"],
    ["2026-11-03T10:00:00", "2026-11-04 09:00"],
  ])("compares today's scheduled time with %s", (current, expected) => {
    expect(
      getNextExecutionTime({
        startTime,
        executeTime,
        currentTime: dayjs(current),
        periodByWeek: [0, 1, 2, 3, 4, 5, 6],
      })?.format("YYYY-MM-DD HH:mm"),
    ).toBe(expected);
  });

  it.each([
    ["2026-11-03T09:00:00.000", "2026-11-03 09:00:00.000"],
    ["2026-11-03T09:00:00.001", "2026-11-04 09:00:00.000"],
    ["2026-11-03T09:00:00.999", "2026-11-04 09:00:00.000"],
  ])("compares the exact scheduled instant at %s", (current, expected) => {
    expect(
      getNextExecutionTime({
        startTime,
        executeTime,
        currentTime: dayjs(current),
        periodByWeek: [0, 1, 2, 3, 4, 5, 6],
      })?.format("YYYY-MM-DD HH:mm:ss.SSS"),
    ).toBe(expected);
  });

  it("does not keep a monthly execution that passed by one millisecond", () => {
    expect(
      getNextExecutionTime({
        startTime,
        executeTime,
        currentTime: dayjs("2027-01-03T09:00:00.001"),
        periodByMonth: [3],
        monthInterval: 2,
      })?.format("YYYY-MM-DD HH:mm:ss.SSS"),
    ).toBe("2027-03-03 09:00:00.000");
  });

  it("retains today's monthly occurrence while preserving the original month interval", () => {
    expect(
      getNextExecutionTime({
        startTime,
        executeTime,
        currentTime: dayjs("2027-01-03T08:00:00"),
        periodByMonth: [3],
        monthInterval: 2,
      })?.format("YYYY-MM-DD HH:mm"),
    ).toBe("2027-01-03 09:00");
  });

  it("still respects a future start and an exclusive end time", () => {
    const params = {
      startTime: dayjs("2026-11-04T08:00:00"),
      executeTime,
      currentTime: dayjs("2026-11-03T08:00:00"),
      periodByWeek: [0, 1, 2, 3, 4, 5, 6],
    };
    expect(getNextExecutionTime(params)?.format("YYYY-MM-DD HH:mm")).toBe(
      "2026-11-04 09:00",
    );
    expect(
      getNextExecutionTime({
        ...params,
        endTime: dayjs("2026-11-04T09:00:00"),
      }),
    ).toBeNull();
  });
});
