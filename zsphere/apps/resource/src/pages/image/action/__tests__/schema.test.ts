import { ZodError } from "zod";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@zstack/zsphere-utils", () => ({
  isIP: (value: string) => value === "192.168.1.1",
}));

import { createMockIntl } from "@zstack/form/testing";

import {
  createImageExportSchema,
  createImageModifyConfigSchema,
  createImageUpdateSchema,
} from "../schema";

const intl = createMockIntl();

describe("image action schemas", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      g_main: {
        apolloClient: {
          query: vi.fn().mockResolvedValue({
            data: { resourceList: { list: [], total: 0 } },
          }),
        },
      },
    });
  });

  it("validates update fields", async () => {
    const schema = createImageUpdateSchema(intl, "origin-image");

    await expect(
      schema.parseAsync({ name: "", description: "" }),
    ).rejects.toThrow(ZodError);
    await expect(
      schema.parseAsync({ name: "image-01", description: "x".repeat(2001) }),
    ).rejects.toThrow(ZodError);
    await expect(
      schema.parseAsync({ name: "image-01", description: "" }),
    ).resolves.toEqual({ name: "image-01", description: "" });
  });

  it("rejects duplicated image name", async () => {
    (
      window as typeof window & {
        g_main: { apolloClient: { query: ReturnType<typeof vi.fn> } };
      }
    ).g_main.apolloClient.query = vi.fn().mockResolvedValue({
      data: { resourceList: { list: [{ name: "image-01" }], total: 1 } },
    });
    const schema = createImageUpdateSchema(intl, "origin-image");

    await expect(
      schema.parseAsync({ name: "image-01", description: "" }),
    ).rejects.toThrow(ZodError);
  });

  it("keeps image export type options", () => {
    const schema = createImageExportSchema();

    expect(schema.parse({ exportType: "ExportAndDownload" })).toEqual({
      exportType: "ExportAndDownload",
    });
    expect(schema.parse({ exportType: "ExportOnly" })).toEqual({
      exportType: "ExportOnly",
    });
    expect(schema.safeParse({ exportType: "" }).success).toBe(false);
  });

  it.each(["qcow2", "iso", "raw", "vmdk"])(
    "preserves existing %s format when only the description changes",
    async (format) => {
      const values = {
        name: "origin-image",
        description: "updated description",
        format,
      };

      await expect(
        createImageModifyConfigSchema(intl, values.name).parseAsync(values),
      ).resolves.toEqual(values);
    },
  );

  it("validates modify config format and keeps update validation", async () => {
    const schema = createImageModifyConfigSchema(intl, "origin-image");

    await expect(
      schema.parseAsync({
        name: "image-01",
        description: "",
        format: "qcow2",
      }),
    ).resolves.toEqual({
      name: "image-01",
      description: "",
      format: "qcow2",
    });
    await expect(
      schema.parseAsync({
        name: "",
        description: "",
        format: "qcow2",
      }),
    ).rejects.toThrow(ZodError);
    await expect(
      schema.safeParseAsync({
        name: "image-01",
        description: "",
        format: "",
      }),
    ).resolves.toMatchObject({ success: false });
  });
});
