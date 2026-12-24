import { createMockIntl } from "@zstack/form/testing";
import { ImagePlatform, ScriptType } from "@zstack/zsphere-types";
import { describe, expect, it } from "vitest";

import { createScriptSchema } from "../schema";

const intl = createMockIntl();

describe("script create schema", () => {
  const validValues = {
    name: "script-1",
    description: "",
    platform: ImagePlatform.Linux,
    scriptType: ScriptType.Shell,
    scriptContent: "#!/bin/bash",
    scriptTimeout: { number: 60, unit: "second" },
    renderParams: [],
  };

  it("keeps required name and script content validation", () => {
    const schema = createScriptSchema(intl);

    expect(() => schema.parse({ ...validValues, name: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() => schema.parse({ ...validValues, scriptContent: "" })).toThrow(
      "输入内容不能为空",
    );
  });

  it("keeps timeout integer validation", () => {
    const schema = createScriptSchema(intl);

    expect(() =>
      schema.parse({
        ...validValues,
        scriptTimeout: { number: -1, unit: "second" },
      }),
    ).toThrow("请输入大于等于0的整数");
  });

  it.each(["1.5", "-1", 1.5, -1])(
    "attaches the timeout error to the registered object for %s",
    (number) => {
      const result = createScriptSchema(intl).safeParse({
        ...validValues,
        scriptTimeout: { number, unit: "second" },
      });

      expect(result.success).toBe(false);
      expect(result.error?.issues).toEqual([
        expect.objectContaining({
          path: ["scriptTimeout"],
          message: "请输入大于等于0的整数",
        }),
      ]);
    },
  );

  it.each(["", " ", "\t\n"])(
    "rejects blank timeout at the registered object for %j",
    (number) => {
      const result = createScriptSchema(intl).safeParse({
        ...validValues,
        scriptTimeout: { number, unit: "second" },
      });

      expect(result.success).toBe(false);
      expect(result.error?.issues).toEqual([
        expect.objectContaining({
          path: ["scriptTimeout"],
          message: "请输入大于等于0的整数",
        }),
      ]);
    },
  );

  it.each(["0", 0, "2", 2])(
    "preserves timeout numeric conversion and units for %s",
    (number) => {
      for (const unit of ["second", "minute", "hour"]) {
        const result = createScriptSchema(intl).parse({
          ...validValues,
          scriptTimeout: { number, unit },
        });

        expect(result.scriptTimeout).toEqual({ number, unit });
      }
    },
  );

  it("keeps custom parameter format validation", () => {
    const schema = createScriptSchema(intl);

    const result = schema.safeParse({
      ...validValues,
      renderParams: [
        {
          key: "bad key",
          value: "value",
          description: "",
        },
      ],
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      '输入内容只能包含英文字母、数字和以下英文字符 "-"、"_"',
    );
  });
});
