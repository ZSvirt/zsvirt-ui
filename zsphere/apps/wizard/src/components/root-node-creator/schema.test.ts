import { describe, expect, it } from "vitest";

import { createRootNodeSchema } from "./schema";

const intl = {
  formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
    defaultMessage,
};

describe("root node description payload", () => {
  const description = createRootNodeSchema(intl).shape.description;

  it("preserves an untouched description as undefined for GraphQL omission", () => {
    expect(description.parse(undefined)).toBeUndefined();
  });

  it("preserves an explicitly cleared description as an empty string", () => {
    expect(description.parse("")).toBe("");
  });

  it("preserves a nonempty description and rejects more than 256 characters", () => {
    expect(description.parse("Fixture description")).toBe(
      "Fixture description",
    );
    expect(description.safeParse("x".repeat(257)).success).toBe(false);
  });
});
