import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("@zstack/form", () => ({
  commonNameString: () =>
    z
      .string()
      .refine((value) => value.trim().length > 0, "输入内容不能为空")
      .refine(
        (value) => !value.includes("/"),
        "输入内容只能包含中文汉字、英文字母、数字",
      ),
  commonDescriptionString: () =>
    z.string().max(256, "输入内容需在1~256字符范围内"),
}));

vi.mock("@zstack/zsphere-utils", () => ({
  isPhoneNumber: (value: string) => /^1[3-9]\d{9}$/.test(value),
}));

import {
  createTestMessageSchema,
  createUpdateDingTalkAtPersonSchema,
  getEndpointLocaleLabel,
  getEndpointLocaleOptions,
  createModifyEndpointLocaleSchema,
  createUpdateEndpointSchema,
} from "../schema";

const intl = {
  formatMessage: ({ defaultMessage }: { id: string; defaultMessage: string }) =>
    defaultMessage,
};

describe("zwatch endpoint action schemas", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps endpoint name and description validation", () => {
    const schema = createUpdateEndpointSchema(intl);

    expect(() => schema.parse({ name: "   ", description: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() =>
      schema.parse({ name: "invalid/name", description: "" }),
    ).toThrow("输入内容只能包含中文汉字");
    expect(() =>
      schema.parse({ name: "valid-name", description: "a".repeat(257) }),
    ).toThrow("输入内容需在1~256字符范围内");
    expect(schema.parse({ name: "valid-name", description: "" })).toEqual({
      name: "valid-name",
      description: "",
    });
  });

  it("keeps endpoint locale options", () => {
    const schema = createModifyEndpointLocaleSchema();

    expect(schema.parse({ locale: "zh_CN" })).toEqual({ locale: "zh_CN" });
    expect(schema.parse({ locale: "en_US" })).toEqual({ locale: "en_US" });
    expect(schema.safeParse({ locale: "ja_JP" }).success).toBe(false);
  });

  it("accepts only English endpoint locale in English Only mode", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", true);
    vi.stubGlobal("__ZSV_RUSSIAN_ONLY__", false);

    const schema = createModifyEndpointLocaleSchema();

    expect(schema.safeParse({ locale: "zh_CN" }).success).toBe(false);
    expect(schema.parse({ locale: "en_US" })).toEqual({ locale: "en_US" });
  });

  it("hides Chinese endpoint locale labels in English Only mode", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", true);
    vi.stubGlobal("__ZSV_RUSSIAN_ONLY__", false);

    expect(getEndpointLocaleOptions(intl)).toEqual([
      { value: "en_US", label: "English" },
    ]);
    expect(getEndpointLocaleLabel(intl, "zh_CN")).toBe("English");
  });

  it("uses the non-Chinese endpoint locale contract in Russian Only mode", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", false);
    vi.stubGlobal("__ZSV_RUSSIAN_ONLY__", true);

    const schema = createModifyEndpointLocaleSchema();

    expect(schema.safeParse({ locale: "zh_CN" }).success).toBe(false);
    expect(schema.parse({ locale: "en_US" })).toEqual({ locale: "en_US" });
    expect(getEndpointLocaleOptions(intl)).toEqual([
      { value: "en_US", label: "English" },
    ]);
  });

  it.each([
    ["", "13800138000", "areaCode", "too_small"],
    ["086", "13800138000", "areaCode", "invalid_format"],
    ["86", "", "phoneNumber", "too_small"],
    ["86", "abc", "phoneNumber", "custom"],
  ])("rejects invalid SMS address %s/%s", (areaCode, phoneNumber, field, code) => {
    const result = createTestMessageSchema(intl).safeParse({
      areaCodePhoneNumber: { areaCode, phoneNumber },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({ path: ["areaCodePhoneNumber", field], code }),
      ]));
    }
  });

  it("accepts a valid SMS address", () => {
    const values = { areaCodePhoneNumber: { areaCode: "86", phoneNumber: "13800138000" } };
    expect(createTestMessageSchema(intl).parse(values)).toEqual(values);
  });

  it.each([
    ["", "13800138000", "", ["atPersonPhoneNumber", "areaCode"], "too_small"],
    ["086", "13800138000", "", ["atPersonPhoneNumber", "areaCode"], "invalid_format"],
    ["86", "", "", ["atPersonPhoneNumber", "phoneNumber"], "too_small"],
    ["86", "abc", "", ["atPersonPhoneNumber", "phoneNumber"], "custom"],
    ["86", "13800138000", "a".repeat(65), ["remark"], "too_big"],
  ])("rejects invalid DingTalk member %s/%s/%s", (areaCode, phoneNumber, remark, path, code) => {
    const result = createUpdateDingTalkAtPersonSchema(intl).safeParse({
      atPersonPhoneNumber: { areaCode, phoneNumber },
      remark,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({ path, code }),
      ]));
    }
  });

  it.each(["", "a".repeat(64)])("accepts a valid DingTalk member with remark %s", (remark) => {
    const values = { atPersonPhoneNumber: { areaCode: "86", phoneNumber: "13800138000" }, remark };
    expect(createUpdateDingTalkAtPersonSchema(intl).parse(values)).toEqual(values);
  });
});
