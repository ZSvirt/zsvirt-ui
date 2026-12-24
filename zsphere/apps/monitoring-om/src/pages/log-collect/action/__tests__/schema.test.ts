import { createMockIntl } from "@zstack/form/testing";
import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import { logCollectSchema } from "../schema";

const intl = createMockIntl();

describe("log collect action schema", () => {
  it("requires specified log types when type is specified", () => {
    const schema = logCollectSchema(intl);

    expect(() =>
      schema.parse({
        type: "specified",
        specifiedTypes: [],
        timeRange: "1d",
        customTimeRange: [dayjs(), dayjs()],
        directDownload: false,
      }),
    ).toThrow("输入内容不能为空");
  });

  it("requires a complete time range", () => {
    const schema = logCollectSchema(intl);

    expect(() =>
      schema.parse({
        type: "all",
        specifiedTypes: [],
        timeRange: "custom",
        customTimeRange: [],
        directDownload: false,
      }),
    ).toThrow("请选择时间");
  });
});
