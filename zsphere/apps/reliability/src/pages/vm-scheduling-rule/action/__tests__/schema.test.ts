// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import {
  createModifyVmSchedulingRuleConfigSchema,
  createUpdateVmSchedulingRuleSchema,
} from "../schema";

const intl = {
  formatMessage: ({ id }: { id: string }) => id,
};

describe("update VM scheduling rule schema", () => {
  it("validates name and description", () => {
    const schema = createUpdateVmSchedulingRuleSchema(intl);

    expect(() => schema.parse({ name: "", description: "" })).toThrow(
      "global.field.validator.input.required",
    );
    expect(() =>
      schema.parse({ name: "rule", description: "a".repeat(257) }),
    ).toThrow("global.field.validator.lengthRange");
    expect(schema.parse({ name: "rule", description: "desc" })).toEqual({
      name: "rule",
      description: "desc",
    });
    expect(schema.parse({ name: "rule/zone", description: "" })).toEqual({
      name: "rule/zone",
      description: "",
    });
  });

  it("keeps modify config mode in values", () => {
    const schema = createModifyVmSchedulingRuleConfigSchema(intl);

    expect(
      schema.parse({
        name: "rule",
        description: "",
        mode: "HARD",
      }),
    ).toEqual({
      name: "rule",
      description: "",
      mode: "HARD",
    });
  });

  it("keeps the original common-name character contract in modify config", () => {
    const schema = createModifyVmSchedulingRuleConfigSchema(intl);
    for (const name of ["rule/zone", "rule@zone", " rule", "rule "]) {
      expect(
        schema.safeParse({ name, description: "", mode: "HARD" }).success,
      ).toBe(false);
    }
    for (const name of ["rule-zone_1.test:(x)+2", "rule zone"]) {
      expect(schema.parse({ name, description: "", mode: "SOFT" }).name).toBe(
        name,
      );
    }
  });
});
