import { ZodError } from "zod";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@zstack/zsphere-utils", () => ({
  isCidr: (value: string) => value === "192.168.0.0/24",
  isIP: (value: string) => value === "192.168.1.1",
  isPath: (value: string) => value.startsWith("/"),
  isPort: (value: string) => {
    const port = Number(value);
    return Number.isInteger(port) && port >= 1 && port <= 65535;
  },
}));

import {
  createBackupStorageAdvancedSettingSchema,
  createBackupStorageModifyConfigSchema,
  createBackupStorageSetMonNodeSchema,
  createBackupStorageUpdateSchema,
  createUpdateBackupStoragePasswordSchema,
} from "../schema";

const intl = { formatMessage: ({ id }: { id: string }) => id };

describe("backup storage action schemas", () => {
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
    const schema = createBackupStorageUpdateSchema(intl, "origin-bs");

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
        name: "backup-storage",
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
      schema.parseAsync({ name: "backup-storage", description: "" }),
    ).resolves.toEqual({ name: "backup-storage", description: "" });
  });

  it("rejects duplicated backup storage name", async () => {
    (
      window as typeof window & {
        g_main: { apolloClient: { query: ReturnType<typeof vi.fn> } };
      }
    ).g_main.apolloClient.query = vi.fn().mockResolvedValue({
      data: {
        resourceList: { list: [{ name: "backup-storage" }], total: 1 },
      },
    });
    const schema = createBackupStorageUpdateSchema(intl, "origin-bs");

    await expect(
      schema.parseAsync({ name: "backup-storage", description: "" }),
    ).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({
          message: "backupStorage.field.name.validator.duplicate",
        }),
      ]),
    });
  });

  it("validates update password fields", () => {
    const schema = createUpdateBackupStoragePasswordSchema(intl);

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
      schema.safeParse({ password: "1234567", confirmPassword: "1234567" }),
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
      schema.safeParse({ password: "12345678", confirmPassword: "87654321" }),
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
      schema.parse({ password: "12345678", confirmPassword: "12345678" }),
    ).toEqual({ password: "12345678", confirmPassword: "12345678" });
  });

  it("validates advanced setting capacity and concurrency", () => {
    const schema = createBackupStorageAdvancedSettingSchema(intl, 1024 ** 4);

    expect(
      schema.safeParse({
        reservedCapacity: { number: undefined, unit: "GB" },
        blobUploadConcurrency: "1",
        blobDownloadConcurrency: "1",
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
        reservedCapacity: { number: "", unit: "GB" },
        blobUploadConcurrency: "1",
        blobDownloadConcurrency: "1",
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
        reservedCapacity: { number: 1, unit: "GB" },
        blobUploadConcurrency: "",
        blobDownloadConcurrency: "1",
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
        reservedCapacity: { number: 2, unit: "TB" },
        blobUploadConcurrency: "1",
        blobDownloadConcurrency: "1",
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message:
              "reserved.capacity.validate.range.and.max.setting.capacity",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({
        reservedCapacity: { number: 1, unit: "GB" },
        blobUploadConcurrency: "17",
        blobDownloadConcurrency: "1",
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message:
              "backupStorage.blobDownloadUploadConcurrency.validate.range",
          }),
        ]),
      },
    });
    expect(
      schema.parse({
        reservedCapacity: { number: 1, unit: "GB" },
        blobUploadConcurrency: "16",
        blobDownloadConcurrency: 1,
      }),
    ).toEqual({
      reservedCapacity: { number: 1, unit: "GB" },
      blobUploadConcurrency: "16",
      blobDownloadConcurrency: 1,
    });
  });

  it("validates full modify config fields for ImageStore", async () => {
    const hostnameValidator = vi.fn().mockResolvedValue(undefined);
    const schema = createBackupStorageModifyConfigSchema(intl, {
      currentHostname: "192.168.1.1",
      hostnameValidator,
      maxSettingCapacity: 1024 ** 4,
      zoneUuid: "zone-1",
    });

    await expect(
      schema.parseAsync({
        name: "backup-storage",
        description: "",
        type: "ImageStoreBackupStorage",
        hostname: "",
        sshPort: "",
        username: "",
        url: "not-path",
        dataNetwork: "bad-cidr",
        syncImageNetwork: "bad-cidr",
        reservedCapacity: { number: 1, unit: "GB" },
        blobUploadConcurrency: "1",
        blobDownloadConcurrency: "1",
      }),
    ).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({
          message: "backupStorage.field.dataNetwork.validator.format",
        }),
      ]),
    });
    hostnameValidator.mockClear();

    await expect(
      schema.parseAsync({
        name: "backup-storage",
        description: "",
        type: "ImageStoreBackupStorage",
        hostname: "192.168.1.1",
        sshPort: "22",
        username: "root",
        url: "/vms",
        dataNetwork: "192.168.0.0/24",
        syncImageNetwork: "192.168.0.0/24",
        reservedCapacity: { number: 1, unit: "GB" },
        blobUploadConcurrency: "1",
        blobDownloadConcurrency: "1",
      }),
    ).resolves.toMatchObject({
      hostname: "192.168.1.1",
      sshPort: "22",
      url: "/vms",
    });
    expect(hostnameValidator).not.toHaveBeenCalled();
  });

  it("uses hostname async validation when ImageStore hostname changes", async () => {
    const hostnameValidator = vi
      .fn()
      .mockRejectedValue("镜像存储IP地址已被占用");
    const schema = createBackupStorageModifyConfigSchema(intl, {
      currentHostname: "192.168.1.2",
      hostnameValidator,
      maxSettingCapacity: 1024 ** 4,
      zoneUuid: "zone-1",
    });

    await expect(
      schema.parseAsync({
        name: "backup-storage",
        description: "",
        type: "ImageStoreBackupStorage",
        hostname: "192.168.1.1",
        sshPort: "22",
        username: "root",
        url: "/vms",
        reservedCapacity: { number: 1, unit: "GB" },
        blobUploadConcurrency: "1",
        blobDownloadConcurrency: "1",
      }),
    ).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ message: "镜像存储IP地址已被占用" }),
      ]),
    });
    expect(hostnameValidator).toHaveBeenCalledWith("zone-1", "192.168.1.1");
  });

  it("does not require ImageStore-only fields when modifying Ceph", async () => {
    const hostnameValidator = vi.fn();
    const schema = createBackupStorageModifyConfigSchema(intl, {
      hostnameValidator,
      maxSettingCapacity: 1024 ** 4,
    });

    await expect(
      schema.parseAsync({
        name: "ceph-backup-storage",
        description: "",
        type: "Ceph",
        dataNetwork: "192.168.0.0/24",
        reservedCapacity: { number: 1, unit: "GB" },
        blobUploadConcurrency: "1",
        blobDownloadConcurrency: "1",
      }),
    ).resolves.toMatchObject({
      name: "ceph-backup-storage",
      type: "Ceph",
    });
    expect(hostnameValidator).not.toHaveBeenCalled();
  });

  it("validates backup storage mon node fields", () => {
    const duplicatedSchema = createBackupStorageSetMonNodeSchema(intl, {
      mons: [{ hostname: "192.168.1.1" }],
      requirePassword: true,
    });

    expect(
      duplicatedSchema.safeParse({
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
      duplicatedSchema.safeParse({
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

    const schema = createBackupStorageSetMonNodeSchema(intl, {
      requirePassword: true,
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
      schema.safeParse({
        hostname: "192.168.1.1",
        sshPort: "not-port",
        sshUsername: "root",
        sshPassword: "password",
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "backupStorage.field.sshPort.validator.format",
          }),
        ]),
      },
    });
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
  });

  it("does not require backup storage mon node password when editing", () => {
    const schema = createBackupStorageSetMonNodeSchema(intl, {
      current: { hostname: "192.168.1.1" },
      requirePassword: false,
    });

    expect(
      schema.parse({
        hostname: "192.168.1.1",
        sshPort: 22,
        sshUsername: "root",
        sshPassword: "",
      }),
    ).toEqual({
      hostname: "192.168.1.1",
      sshPort: 22,
      sshUsername: "root",
      sshPassword: "",
    });
  });
});
