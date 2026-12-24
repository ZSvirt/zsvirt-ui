import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import { formatCron, getNextExecutionTime } from "./util";

describe("snapshot next execution weekday", () => {
  it.each<[string, number[], string]>([
    ["2026-11-02T08:00:00", [2], "2026-11-03 09:00"],
    ["2026-11-02T08:00:00", [1], "2026-11-02 09:00"],
    ["2026-11-02T10:00:00", [1], "2026-11-09 09:00"],
    ["2026-11-08T08:00:00", [0], "2026-11-08 09:00"],
    ["2026-11-08T08:00:00", [7], "2026-11-08 09:00"],
  ])(
    "selects the configured weekday from %s",
    (begin, periodByWeek, expected) => {
      const startTime = dayjs(begin);
      const params = {
        startTime,
        currentTime: startTime,
        executeTime: startTime.hour(9).minute(0).second(0),
        periodByWeek,
      };
      expect(getNextExecutionTime(params)?.format("YYYY-MM-DD HH:mm")).toBe(
        expected,
      );
    },
  );

  it("uses the same Tuesday numbering as the submitted cron", () => {
    const startTime = dayjs("2026-11-02T08:00:00");
    const params = {
      startTime,
      executeTime: startTime.hour(9),
      periodByWeek: [2],
    };
    expect(formatCron(params)).toContain("TUES");
    expect(
      getNextExecutionTime({ ...params, currentTime: startTime })?.day(),
    ).toBe(2);
  });
});
