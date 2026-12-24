import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import {
  createBindResourceSchema,
  createCreateTagSchema,
  createUpdateTagSchema,
} from "../schema";

const intl = createMockIntl();

describe("tag management action schemas", () => {
  it("keeps tag name required and max length validation", () => {
    const schema = createUpdateTagSchema(intl);

    for (const name of ["", " ", "x".repeat(21)]) {
      const result = schema.safeParse({ name, description: "", color: "#0066ff" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues).toEqual(expect.arrayContaining([
          expect.objectContaining({ path: ["name"], code: "custom" }),
        ]));
      }
    }
    expect(schema.safeParse({ name: "x".repeat(20), description: "", color: "#0066ff" }).success).toBe(true);
    expect(
      schema.parse({ name: "tag-1", description: "", color: "#0066ff" }),
    ).toEqual({
      name: "tag-1",
      description: "",
      color: "#0066ff",
    });
  });

  it("keeps tag description max length validation", () => {
    const schema = createUpdateTagSchema(intl);

    const result = schema.safeParse({
      name: "tag-1",
      description: "x".repeat(257),
      color: "#0066ff",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({ path: ["description"] }),
      ]));
    }
  });

  it("keeps create duplicate validation by name and color", () => {
    const schema = createCreateTagSchema(
      intl,
      (name, color) => name === "tag-1" && color === "#0066ff",
    );

    const result = schema.safeParse({ name: "tag-1", description: "", color: "#0066ff" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({ path: ["name"], code: "custom" }),
      ]));
    }
    expect(schema.safeParse({ name: "tag-1", description: "", color: "#ff6600" }).success).toBe(true);
    expect(schema.safeParse({ name: "tag-2", description: "", color: "#0066ff" }).success).toBe(true);
  });

  it("keeps bind resource type options", () => {
    const schema = createBindResourceSchema();

    expect(schema.parse({ resourceType: "Vm" })).toEqual({
      resourceType: "Vm",
    });
    expect(schema.parse({ resourceType: "Host" })).toEqual({
      resourceType: "Host",
    });
    expect(schema.safeParse({ resourceType: "Volume" }).success).toBe(false);
  });
});
