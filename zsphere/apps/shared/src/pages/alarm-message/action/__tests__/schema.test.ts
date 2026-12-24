import { describe, expect, it } from "vitest";

import {
  createHandleAlarmMessageSchema,
  createSetSilencePeriodSchema,
} from "../schema";

const intl = {
  formatMessage: ({ id }: { id: string }) => id,
};

describe("handle alarm message schema", () => {
  it("allows preset silence periods without custom time", () => {
    const schema = createHandleAlarmMessageSchema(intl);

    expect(
      schema.parse({
        period: "60",
        customTime: "",
        customTimeUnit: "60",
      }),
    ).toEqual({
      period: "60",
      customTime: "",
      customTimeUnit: "60",
    });
  });

  it("keeps custom time required validation", () => {
    const schema = createHandleAlarmMessageSchema(intl);

    expect(() =>
      schema.parse({
        period: "auto",
        customTime: "",
        customTimeUnit: "60",
      }),
    ).toThrow("global.field.validator.input.required");
  });

  it("keeps custom time numeric and integer validation", () => {
    const schema = createHandleAlarmMessageSchema(intl);

    expect(() =>
      schema.parse({
        period: "auto",
        customTime: "abc",
        customTimeUnit: "60",
      }),
    ).toThrow("please.input.number");
    expect(() =>
      schema.parse({
        period: "auto",
        customTime: "1.5",
        customTimeUnit: "60",
      }),
    ).toThrow("please.input.positive.int.number");
  });

  it("keeps custom time one year max validation", () => {
    const schema = createHandleAlarmMessageSchema(intl);

    expect(() =>
      schema.parse({
        period: "auto",
        customTime: String(365 * 24 + 1),
        customTimeUnit: String(60 * 60),
      }),
    ).toThrow("please.input.number.max");
  });

  it("validates set silence period required, integer and duration boundaries", () => {
    const schema = createSetSilencePeriodSchema(intl);

    expect(() => schema.parse({ periodTime: "", timeUnit: "60" })).toThrow(
      "cant.be.empty",
    );
    expect(() => schema.parse({ periodTime: "abc", timeUnit: "60" })).toThrow(
      "please.input.number",
    );
    expect(() => schema.parse({ periodTime: "1.5", timeUnit: "60" })).toThrow(
      "please.input.int.number",
    );
    expect(() => schema.parse({ periodTime: "-1", timeUnit: "60" })).toThrow(
      "please.input.positive.int.number",
    );
    expect(() =>
      schema.parse({ periodTime: String(365 * 24 + 1), timeUnit: "3600" }),
    ).toThrow("please.input.number.max");
    expect(schema.parse({ periodTime: "60", timeUnit: "60" })).toEqual({
      periodTime: "60",
      timeUnit: "60",
    });
  });
});
