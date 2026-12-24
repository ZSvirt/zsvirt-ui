import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import {
  createPreConfigTemplateCreateSchema,
  createPreConfigTemplateUpdateSchema,
} from "../schema";

const intl = createMockIntl();

describe("pre config template action schemas", () => {
  it("preserves omitted and explicitly cleared create descriptions", () => {
    const schema = createPreConfigTemplateCreateSchema(intl);
    const values = {
      name: "template-01",
      distribution: "centos-x86_64",
      type: "kickstart",
      dragger: { file: { size: 1024 }, fileList: [{ uid: "1" }] },
    };

    const untouched = schema.parse(values);
    expect(untouched.description).toBeUndefined();
    expect(JSON.parse(JSON.stringify(untouched))).not.toHaveProperty(
      "description",
    );
    expect(
      schema.parse({ ...values, description: undefined }).description,
    ).toBeUndefined();
    expect(schema.parse({ ...values, description: "" }).description).toBe("");
    expect(schema.parse({ ...values, description: "edited" }).description).toBe(
      "edited",
    );
    expect(() =>
      schema.parse({ ...values, description: "x".repeat(257) }),
    ).toThrow("输入内容需在1~256字符范围内");
  });

  it("validates create fields and uploaded template file", () => {
    const schema = createPreConfigTemplateCreateSchema(intl);
    const values = {
      name: "template-01",
      description: "",
      distribution: "centos-x86_64",
      type: "kickstart",
      dragger: {
        file: { size: 1024 },
        fileList: [{ uid: "1" }],
      },
    };

    expect(() => schema.parse({ ...values, distribution: "" })).toThrow(
      "请选择操作系统",
    );
    expect(() => schema.parse({ ...values, type: "" })).toThrow(
      "请选择模板类型",
    );
    expect(() =>
      schema.parse({ ...values, dragger: { file: { size: 0 }, fileList: [] } }),
    ).toThrow("文件不能为空");
    expect(() =>
      schema.parse({
        ...values,
        dragger: {
          file: { size: 50 * 1024 },
          fileList: [{ uid: "1" }],
        },
      }),
    ).toThrow("文件需小于50KB");
    expect(schema.parse(values).name).toBe("template-01");
  });

  it("validates update name and description", () => {
    const schema = createPreConfigTemplateUpdateSchema(intl);

    expect(() => schema.parse({ name: "", description: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() =>
      schema.parse({ name: "invalid/name", description: "" }),
    ).toThrow("输入内容只能包含中文汉字");
    expect(() =>
      schema.parse({ name: "a".repeat(129), description: "" }),
    ).toThrow("输入内容需在1~128字符范围内");
    expect(() =>
      schema.parse({ name: "template-01", description: "x".repeat(257) }),
    ).toThrow("输入内容需在1~256字符范围内");
    expect(schema.parse({ name: "template-01", description: "" })).toEqual({
      name: "template-01",
      description: "",
    });
  });
});
