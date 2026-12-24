import { describe, expect, it, vi } from "vitest";

vi.mock("@zstack/zsphere-utils", () => ({
  isIP: (value: string) => value === "192.168.1.1",
}));

import { createZwatchAlarmNameDescSchema } from "../schema";

const intl = {
  formatMessage: (
    { defaultMessage }: { defaultMessage: string },
    values?: Record<string, string | number>,
  ) =>
    Object.entries(values ?? {}).reduce(
      (message, [key, value]) =>
        message.replace(new RegExp(`\\{${key}\\}`, "g"), String(value)),
      defaultMessage,
    ),
};

describe("zwatch alarm action schemas", () => {
  it("validates alarm name and description", () => {
    const schema = createZwatchAlarmNameDescSchema(intl);

    expect(() => schema.parse({ name: "", description: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() =>
      schema.parse({ name: "alarm-01", description: "x".repeat(257) }),
    ).toThrow("输入内容需在1~256字符范围内");
    expect(schema.parse({ name: "alarm-01", description: "" })).toEqual({
      name: "alarm-01",
      description: "",
    });
  });
});
