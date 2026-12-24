import { describe, expect, it, vi } from "vitest";

import { createChangePasswordSchema } from "../schema";

const intl = {
  formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
    defaultMessage,
};

describe("change password schema", () => {
  it("keeps required validation", async () => {
    const schema = createChangePasswordSchema(intl, vi.fn());

    await expect(
      schema.parseAsync({
        oldPassword: "",
        newPassword: "NewPass1!",
        repeatPassword: "NewPass1!",
      }),
    ).rejects.toThrow("This field is required.");
  });

  it("delegates password strategy validation", async () => {
    const schema = createChangePasswordSchema(
      intl,
      vi.fn().mockRejectedValue(new Error("长度为6-18位")),
    );

    await expect(
      schema.parseAsync({
        oldPassword: "old",
        newPassword: "short",
        repeatPassword: "short",
      }),
    ).rejects.toThrow("长度为6-18位");
  });

  it("keeps repeat password equality validation", async () => {
    const schema = createChangePasswordSchema(intl, vi.fn());

    await expect(
      schema.parseAsync({
        oldPassword: "old",
        newPassword: "NewPass1!",
        repeatPassword: "OtherPass1!",
      }),
    ).rejects.toThrow("The passwords do not match.");
  });
});
