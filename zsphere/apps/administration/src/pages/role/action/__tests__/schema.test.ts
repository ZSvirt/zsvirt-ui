import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import { createCloneRoleSchema, createRoleConfigSchema } from "../schema";

const intl = createMockIntl();

describe("role schemas", () => {
  it("keeps common name and description validation", () => {
    const schema = createCloneRoleSchema(intl);

    expect(() => schema.parse({ name: "", description: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() =>
      schema.parse({ name: "invalid/name", description: "" }),
    ).toThrow("输入内容只能包含");
    expect(() =>
      schema.parse({ name: "role-name", description: "a".repeat(257) }),
    ).toThrow("输入内容需在1~256字符范围内");
    expect(
      schema.parse({ name: "role-name", description: "description" }),
    ).toEqual({
      name: "role-name",
      description: "description",
    });
  });

  it("keeps role create/edit basic validation and carries privilege state", () => {
    const schema = createRoleConfigSchema(intl);
    const uiPrivilege = {
      uiPrivilege: {
        dashboard: {
          views: [{ key: "dashboard", selected: true }],
          actions: [],
        },
      },
      checkedKeys: ["dashboard"],
    };

    expect(() =>
      schema.parse({ name: "", description: "", uiPrivilege }),
    ).toThrow("输入内容不能为空");
    expect(() =>
      schema.parse({
        name: "invalid/name",
        description: "",
        uiPrivilege,
      }),
    ).toThrow("输入内容只能包含");
    expect(
      schema.parse({
        name: "role-name",
        description: "description",
        uiPrivilege,
      }),
    ).toEqual({
      name: "role-name",
      description: "description",
      uiPrivilege,
    });
  });
});
