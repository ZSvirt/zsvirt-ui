import { ZodError } from "zod";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@zstack/zsphere-utils", () => ({
  isCidr: (value: string) =>
    /^(([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])\.){3}([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])(\/([0-9]|[1-2][0-9]|3[0-2]))$/.test(
      value,
    ),
  isIP: (value: string) =>
    /^((?:(?:25[0-5]|2[0-4]\d|((1\d{2})|([1-9]?\d)))\.){3}(?:25[0-5]|2[0-4]\d|((1\d{2})|([1-9]?\d))))$/.test(
      value,
    ),
}));

import {
  createModifyCephTokenSchema,
  createModifyResourceConfigSchema,
  createModifyProvisionSchema,
  createModifyStorageNetworkCidrSchema,
  createPrimaryStorageUpdateSchema,
  createPrimaryStorageSetMdsNodeSchema,
  createPrimaryStorageSetMonNodeSchema,
  createUpdateVhostPasswordSchema,
  createUpdateColdMigrateNetworkSchema,
} from "../schema";

const intl = { formatMessage: ({ id }: { id: string }) => id };

describe("primary storage action schemas", () => {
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

  it("validates required storage network cidr", () => {
    const schema = createModifyStorageNetworkCidrSchema(intl);

    expect(schema.safeParse({ cidr: "" })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.input.required",
          }),
        ]),
      },
    });
    expect(schema.safeParse({ cidr: "not-cidr" })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "primaryStorage.field.storageNetwork.validator.format",
          }),
        ]),
      },
    });
    expect(schema.parse({ cidr: "192.168.1.0/24" })).toEqual({
      cidr: "192.168.1.0/24",
    });
  });

  it("allows blank cold migrate network but validates cidr when present", () => {
    const schema = createUpdateColdMigrateNetworkSchema(intl);

    expect(schema.parse({ coldMigrateNetwork: "" })).toEqual({
      coldMigrateNetwork: "",
    });
    expect(schema.safeParse({ coldMigrateNetwork: "not-cidr" })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "primaryStorage.field.coldMigrateNetwork.validator.format",
          }),
        ]),
      },
    });
    expect(schema.parse({ coldMigrateNetwork: "10.0.0.0/24" })).toEqual({
      coldMigrateNetwork: "10.0.0.0/24",
    });
  });

  it("requires provision mode", () => {
    const schema = createModifyProvisionSchema(intl);

    expect(schema.safeParse({ value: "" })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.input.required",
          }),
        ]),
      },
    });
    expect(schema.parse({ value: "ThinProvisioning" })).toEqual({
      value: "ThinProvisioning",
    });
  });

  it("requires 32-character alphanumeric ceph token", () => {
    const schema = createModifyCephTokenSchema(intl);
    const validToken = "a".repeat(32);

    expect(schema.safeParse({ token: "" })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.input.required",
          }),
        ]),
      },
    });
    expect(schema.safeParse({ token: "not-valid" })).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.input.number.and.char.valid",
          }),
        ]),
      },
    });
    expect(schema.parse({ token: validToken })).toEqual({ token: validToken });
  });

  it("validates update fields", async () => {
    const schema = createPrimaryStorageUpdateSchema(intl, "origin-ps");

    await expect(
      schema.parseAsync({ name: "", description: "" }),
    ).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({
          message: "global.field.validator.input.required",
        }),
      ]),
    });
    await expect(
      schema.parseAsync({
        name: "primary-storage",
        description: "x".repeat(2001),
      }),
    ).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({
          message: "global.field.validator.lengthRange",
        }),
      ]),
    });
    await expect(
      schema.parseAsync({ name: "primary-storage", description: "" }),
    ).resolves.toEqual({ name: "primary-storage", description: "" });
  });

  it("validates modify resource config over provisioning", () => {
    const schema = createModifyResourceConfigSchema(
      intl,
      "mevoco__dash__overProvisioning__dot__primaryStorage",
    );

    expect(
      schema.safeParse({
        configs: {
          mevoco__dash__overProvisioning__dot__primaryStorage: "",
        },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "globalConfig.edit.validator.cannot.be.empty",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({
        configs: {
          mevoco__dash__overProvisioning__dot__primaryStorage: "1001",
        },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "globalConfig.validate.mevoco.overProvisioning.range",
          }),
        ]),
      },
    });
    expect(
      schema.parse({
        configs: {
          mevoco__dash__overProvisioning__dot__primaryStorage: "1.5",
          sharedblock__dash__qcow2__dot__allocation: "metadata",
        },
      }),
    ).toEqual({
      configs: {
        mevoco__dash__overProvisioning__dot__primaryStorage: "1.5",
        sharedblock__dash__qcow2__dot__allocation: "metadata",
      },
    });
  });

  it("rejects duplicated primary storage name", async () => {
    (
      window as typeof window & {
        g_main: { apolloClient: { query: ReturnType<typeof vi.fn> } };
      }
    ).g_main.apolloClient.query = vi.fn().mockResolvedValue({
      data: { resourceList: { list: [{ name: "primary-storage" }], total: 1 } },
    });
    const schema = createPrimaryStorageUpdateSchema(intl, "origin-ps");

    await expect(
      schema.parseAsync({ name: "primary-storage", description: "" }),
    ).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ message: "name.validate.should.be.uniq" }),
      ]),
    });
  });

  it("validates primary storage mon node fields", () => {
    const schema = createPrimaryStorageSetMonNodeSchema(
      intl,
      [{ hostname: "192.168.1.1" }],
      undefined,
    );

    expect(
      schema.safeParse({
        hostname: "",
        sshPort: "",
        sshUsername: "",
        sshPassword: "",
      }),
    ).toMatchObject({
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
      schema.safeParse({
        hostname: "192.168.1.1",
        sshPort: "22",
        sshUsername: "root",
        sshPassword: "password",
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "monitoringNode.field.ip.exist.validator.format",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({
        hostname: "not-ip",
        sshPort: "22",
        sshUsername: "root",
        sshPassword: "password",
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "monitoringNode.field.ip.validator.format",
          }),
        ]),
      },
    });
    expect(
      schema.parse({
        hostname: "192.168.1.2",
        sshPort: "22",
        sshUsername: "root",
        sshPassword: "password",
      }),
    ).toEqual({
      hostname: "192.168.1.2",
      sshPort: "22",
      sshUsername: "root",
      sshPassword: "password",
    });
  });

  it("allows current primary storage mds node hostname but rejects duplicated others", () => {
    const schema = createPrimaryStorageSetMdsNodeSchema(
      intl,
      [{ hostname: "192.168.1.1" }],
      { hostname: "192.168.1.1" },
    );

    expect(
      schema.parse({
        hostname: "192.168.1.1",
        sshPort: "22",
        sshUsername: "root",
        sshPassword: "password",
      }),
    ).toEqual({
      hostname: "192.168.1.1",
      sshPort: "22",
      sshUsername: "root",
      sshPassword: "password",
    });

    const duplicatedSchema = createPrimaryStorageSetMdsNodeSchema(
      intl,
      [{ hostname: "192.168.1.2" }],
      { hostname: "192.168.1.1" },
    );

    expect(
      duplicatedSchema.safeParse({
        hostname: "192.168.1.2",
        sshPort: "22",
        sshUsername: "root",
        sshPassword: "password",
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: ["hostname"],
            message:
              "virtualization.monitoringNode.field.ip.exist.validator.format",
          }),
        ]),
      },
    });
  });

  it("validates vhost password update fields", () => {
    const schema = createUpdateVhostPasswordSchema(intl);

    expect(
      schema.safeParse({ password: "", confirmPassword: "" }),
    ).toMatchObject({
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
      schema.safeParse({
        password: "12345678",
        confirmPassword: "87654321",
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "globalConfig.form.confirm.password.validator.format",
          }),
        ]),
      },
    });
    expect(
      schema.parse({
        password: "12345678",
        confirmPassword: "12345678",
      }),
    ).toEqual({
      password: "12345678",
      confirmPassword: "12345678",
    });
  });

});
