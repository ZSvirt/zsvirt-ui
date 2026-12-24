import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it, vi } from "vitest";

vi.mock("uuid", () => ({
  default: {
    v1: () => "uuid-v1",
    v3: () => "uuid-v3",
    v4: () => "uuid-v4",
    v5: () => "uuid-v5",
    validate: () => true,
  },
  v1: () => "uuid-v1",
  v3: () => "uuid-v3",
  v4: () => "uuid-v4",
  v5: () => "uuid-v5",
  validate: () => true,
}));

import { createTagSchema } from "../schema";

const intl = createMockIntl();

describe("tag action schema", () => {
  it.each([undefined, "", "description"])(
    "preserves create description %s",
    async (description) => {
      const values = await createTagSchema(intl, {}, "#147AEF").parseAsync({
        name: "tag",
        description,
      });
      expect(values.description).toBe(description);
      expect(
        Object.hasOwn(JSON.parse(JSON.stringify(values)), "description"),
      ).toBe(description !== undefined);
    },
  );
  it("validates required and length rules", async () => {
    const schema = createTagSchema(intl, {}, "#147AEF");

    await expect(
      schema.parseAsync({ name: "", description: "" }),
    ).rejects.toThrow("输入内容不能为空");
    await expect(
      schema.parseAsync({ name: "x".repeat(21), description: "" }),
    ).rejects.toThrow("长度不能超过20个字符");
    await expect(
      schema.parseAsync({ name: "tag", description: "x".repeat(257) }),
    ).rejects.toThrow("输入内容需在1~256字符范围内");
  });

  it("rejects duplicate name with the same color", async () => {
    const schema = createTagSchema(
      intl,
      {
        "tag#147AEF": { name: "tag", color: "#147AEF" },
      } as any,
      "#147AEF",
    );

    await expect(
      schema.parseAsync({ name: " tag ", description: "" }),
    ).rejects.toThrow("已存在相同名称和颜色的标签");
  });

  it("keeps valid values", async () => {
    const schema = createTagSchema(intl, {}, "#147AEF");

    await expect(
      schema.parseAsync({ name: "tag", description: "" }),
    ).resolves.toEqual({ name: "tag", description: "" });
  });
});
