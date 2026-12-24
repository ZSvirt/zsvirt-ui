import type * as ApolloClientModule from "@apollo/client";
import type { Item } from "@zstack/zsphere-types";
import { describe, expect, it, vi } from "vitest";

import { useValidateDelete } from "./validators";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@apollo/client", async (importOriginal) => ({
  ...(await importOriginal<typeof ApolloClientModule>()),
  useApolloClient: () => ({ query }),
}));

const item = (isDefault: boolean) => ({ isDefault }) as Item;

describe("default KMS provider deletion validation", () => {
  it("preserves the query error instead of allowing deletion", async () => {
    const error = new Error("query unavailable");
    query.mockRejectedValueOnce(error);
    await expect(useValidateDelete()(item(true))).rejects.toBe(error);
  });

  it.each([null, undefined, -1, 1.5])(
    "rejects an invalid count %s",
    async (count) => {
      query.mockResolvedValueOnce({ data: { countKmsProviders: count } });
      await expect(useValidateDelete()(item(true))).rejects.toThrow(
        "Invalid countKmsProviders response",
      );
    },
  );

  it.each([
    [0, true],
    [1, true],
    [2, false],
  ] as const)(
    "allows default deletion with count %i: %s",
    async (count, allowed) => {
      query.mockResolvedValueOnce({ data: { countKmsProviders: count } });
      await expect(useValidateDelete()(item(true))).resolves.toBe(allowed);
    },
  );

  it("allows non-default deletion without a count query", async () => {
    query.mockClear();
    await expect(useValidateDelete()(item(false))).resolves.toBe(true);
    expect(query).not.toHaveBeenCalled();
  });
});
