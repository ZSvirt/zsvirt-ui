import enMessages from "@zstack/i18n/zstack/zsv/locale/en-US.json";
import zhMessages from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import { AccessControlRuleType } from "@zstack/zsphere-types";
import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";

import {
  createAccessControlRuleSchema,
  createModifyAccessControlRuleSchema,
  createUpdateAccessControlRuleSchema,
  filterRuleList,
  InputType,
} from "../schema";

const intl = { formatMessage: ({ id }: { id: string }) => id };

describe.each([
  ["en-US", enMessages, "This field is required."],
  ["zh-CN", zhMessages, "输入内容不能为空"],
] as const)(
  "individual required rule locale %s",
  (locale, messages, message) => {
    it("uses the existing translated required key for add and modify", () => {
      const localizedIntl = createIntl({ locale, messages });
      for (const createSchema of [
        createAccessControlRuleSchema,
        createModifyAccessControlRuleSchema,
      ]) {
        const result = createSchema(localizedIntl).safeParse({
          name: "access-rule",
          description: "",
          controlStrategy: AccessControlRuleType.REJECT,
          inputType: InputType.Individually,
          rule: ["", " "],
        });
        expect(result).toMatchObject({
          success: false,
          error: {
            issues: [
              expect.objectContaining({ path: ["rule", 0], message }),
              expect.objectContaining({ path: ["rule", 1], message }),
            ],
          },
        });
      }
    });
  },
);

describe("access control rule schemas", () => {
  it("preserves omitted versus explicitly cleared create description", () => {
    const schema = createAccessControlRuleSchema(intl);
    const values = {
      name: "access-rule",
      inputType: InputType.Individually,
      controlStrategy: AccessControlRuleType.REJECT,
      rule: ["192.0.2.1"],
    };
    expect(JSON.parse(JSON.stringify(schema.parse(values)))).not.toHaveProperty(
      "description",
    );
    expect(schema.parse({ ...values, description: "" }).description).toBe("");
    expect(() =>
      schema.parse({ ...values, description: "x".repeat(257) }),
    ).toThrow();
  });
  it("keeps common name and description validation", () => {
    const schema = createUpdateAccessControlRuleSchema(intl);

    expect(schema.safeParse({ name: "", description: "" })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.input.required",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({ name: "invalid/name", description: "" }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.input.valid",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({ name: "access-rule", description: "a".repeat(257) }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.lengthRange",
          }),
        ]),
      },
    });
    expect(
      schema.parse({ name: "access-rule", description: "description" }),
    ).toEqual({
      name: "access-rule",
      description: "description",
    });
  });

  it("keeps add and modify rule validation for individually input", () => {
    const schema = createAccessControlRuleSchema(intl);
    const baseValues = {
      name: "access-rule",
      description: "",
      controlStrategy: AccessControlRuleType.REJECT,
      inputType: InputType.Individually,
    };

    expect(schema.safeParse({ ...baseValues, rule: [""] })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.input.required",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({ ...baseValues, rule: ["invalid"] }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "virtualization.accessControlRule.ip.rule",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({ ...baseValues, rule: ["192.168.0.1", "192.168.0.1"] }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "virtualization.accessControlRule.ip.rule.duplicate",
          }),
        ]),
      },
    });
    expect(
      schema.parse({
        ...baseValues,
        rule: ["192.168.0.1", "192.168.0.2-192.168.0.10"],
      }).rule,
    ).toEqual(["192.168.0.1", "192.168.0.2-192.168.0.10"]);
  });

  it("keeps bulk rule validation and count limit", () => {
    const schema = createAccessControlRuleSchema(intl);
    const baseValues = {
      name: "access-rule",
      description: "",
      controlStrategy: AccessControlRuleType.ACCEPT,
      inputType: InputType.InBulk,
    };

    expect(schema.safeParse({ ...baseValues, rule: [""] })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "virtualization.accessControlRule.ip.input",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({ ...baseValues, rule: ["192.168.0.1", "bad"] }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "virtualization.accessControlRule.ip.rule",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({
        ...baseValues,
        rule: Array.from({ length: 101 }, (_, index) => `192.168.1.${index}`),
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "virtualization.accessControlRule.ip.rule.limit",
          }),
        ]),
      },
    });

    const invalidIpResult = schema.safeParse({
      ...baseValues,
      rule: ["192.168.0.1", "bad"],
    });
    expect(invalidIpResult.success).toBe(false);
    if (!invalidIpResult.success) {
      expect(invalidIpResult.error.issues[0].path).toEqual(["rule"]);
    }

    const duplicateIpResult = schema.safeParse({
      ...baseValues,
      rule: ["192.168.0.1", "192.168.0.1"],
    });
    expect(duplicateIpResult.success).toBe(false);
    if (!duplicateIpResult.success) {
      expect(duplicateIpResult.error.issues[0].path).toEqual(["rule"]);
    }
  });

  it("keeps rule filtering when switching input mode or submitting payload", () => {
    expect(filterRuleList(["", "  ", "192.168.0.1"])).toEqual(["192.168.0.1"]);
    expect(filterRuleList(["", "  "])).toEqual([""]);
  });
});

describe.each([
  ["add", createAccessControlRuleSchema],
  ["modify", createModifyAccessControlRuleSchema],
] as const)("%s bulk validator baseline contract", (_name, createSchema) => {
  const schema = createSchema(intl);
  const baseValues = {
    name: "access-rule",
    description: "",
    controlStrategy: AccessControlRuleType.ACCEPT,
    inputType: InputType.InBulk,
  };

  it.each([
    [[], "virtualization.accessControlRule.ip.input"],
    [[""], "virtualization.accessControlRule.ip.input"],
    [[" "], "virtualization.accessControlRule.ip.rule"],
    [["", ""], "virtualization.accessControlRule.ip.rule"],
    [
      ["192.0.2.1", "", "192.0.2.0/24", ""],
      "virtualization.accessControlRule.ip.rule",
    ],
    [["", "192.0.2.1"], "virtualization.accessControlRule.ip.rule"],
    [["192.0.2.1", ""], "virtualization.accessControlRule.ip.rule"],
    [["192.0.2.1", " "], "virtualization.accessControlRule.ip.rule"],
    [
      ["192.0.2.1", "192.0.2.1", ""],
      "virtualization.accessControlRule.ip.rule",
    ],
    [
      ["192.0.2.1", "192.0.2.1"],
      "virtualization.accessControlRule.ip.rule.duplicate",
    ],
    [
      Array.from({ length: 101 }, () => "192.0.2.1"),
      "virtualization.accessControlRule.ip.rule.duplicate",
    ],
    [
      Array.from({ length: 101 }, (_, index) => `192.0.2.${index}`),
      "virtualization.accessControlRule.ip.rule.limit",
    ],
  ])("preserves the first error for invalid case %#", (rule, message) => {
    const result = schema.safeParse({ ...baseValues, rule });
    expect(result).toMatchObject({
      success: false,
      error: {
        issues: [expect.objectContaining({ path: ["rule"], message })],
      },
    });
  });

  it.each([AccessControlRuleType.ACCEPT, AccessControlRuleType.REJECT])(
    "preserves valid IP, range, CIDR and 100-rule inputs for %s",
    (controlStrategy) => {
      for (const rule of [
        ["192.0.2.1", "192.0.2.2-192.0.2.10", "192.0.2.0/24"],
        Array.from({ length: 100 }, (_, index) => `192.0.2.${index}`),
      ]) {
        expect(
          schema.parse({ ...baseValues, controlStrategy, rule }).rule,
        ).toEqual(rule);
      }
    },
  );
});
