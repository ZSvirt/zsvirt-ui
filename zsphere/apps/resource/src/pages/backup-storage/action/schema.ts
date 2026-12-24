import {
  commonNameString,
  lengthRangeString,
  longDescriptionString,
  type IntlLike,
  requiredString,
  uniqueResourceName,
} from "@zstack/form";
import { BackupStorageType, ResourceQueryType } from "@zstack/zsphere-types";
import { isCidr, isIP, isPath, isPort } from "@zstack/zsphere-utils";
import { z } from "zod";

const ONE_B = 1;
const ONE_KB = 1024;
const ONE_MB = 1024 * 1024;
const ONE_GB = 1024 * 1024 * 1024;
const ONE_TB = 1024 * 1024 * 1024 * 1024;

const unitMultiplier: Record<string, number> = {
  B: ONE_B,
  K: ONE_KB,
  KB: ONE_KB,
  M: ONE_MB,
  MB: ONE_MB,
  G: ONE_GB,
  GB: ONE_GB,
  T: ONE_TB,
  TB: ONE_TB,
};

const inputUnitValueSchema = z.object({
  number: z.union([z.string(), z.number(), z.undefined()]),
  unit: z.string().optional(),
});

interface StorageNode {
  hostname?: string | null;
}

type BackupStorageHostnameValidator = (
  zoneUuid: string,
  hostname?: string,
) => Promise<unknown>;

interface BackupStorageModifyConfigSchemaOptions {
  currentHostname?: string;
  hostnameValidator?: BackupStorageHostnameValidator;
  maxSettingCapacity: number;
  zoneUuid?: string;
}

const toBytes = (value: z.infer<typeof inputUnitValueSchema>) => {
  const number = Number(value.number);

  if (!Number.isFinite(number)) {
    return Number.NaN;
  }

  return number * (unitMultiplier[value.unit ?? ""] ?? 1);
};

const isBlankValue = (value: unknown) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "");

export const createBackupStorageUpdateSchema = (
  intl: IntlLike,
  originName?: string,
) =>
  z.object({
    name: commonNameString(intl).and(
      uniqueResourceName(
        intl,
        ResourceQueryType.BackupStorage,
        originName,
        intl.formatMessage({
          id: "backupStorage.field.name.validator.duplicate",
          defaultMessage:
            "This name is already in use. Enter a different name.",
        }),
        true,
      ),
    ),
    description: longDescriptionString(intl),
  });

export const createUpdateBackupStoragePasswordSchema = (intl: IntlLike) =>
  z
    .object({
      password: requiredString(intl).and(lengthRangeString(intl, 8, 32)),
      confirmPassword: requiredString(intl).and(lengthRangeString(intl, 8, 32)),
    })
    .refine((value) => value.password === value.confirmPassword, {
      path: ["confirmPassword"],
      message: intl.formatMessage({
        id: "globalConfig.form.confirm.password.validator.format",
        defaultMessage: "Passwords do not match. Enter passwords again.",
      }),
    });

export const createBackupStorageAdvancedSettingSchema = (
  intl: IntlLike,
  maxSettingCapacity: number,
) =>
  z.object({
    reservedCapacity: inputUnitValueSchema.superRefine((value, ctx) => {
      if (isBlankValue(value.number)) {
        ctx.addIssue({
          code: "custom",
          message: intl.formatMessage({
            id: "globalConfig.edit.validator.cannot.be.empty",
            defaultMessage: "Specify a number.",
          }),
        });
        return;
      }

      const bytes = toBytes(value);
      if (
        !Number.isInteger(bytes) ||
        bytes < ONE_B ||
        bytes > ONE_TB ||
        bytes > maxSettingCapacity
      ) {
        ctx.addIssue({
          code: "custom",
          message: intl.formatMessage({
            id: "reserved.capacity.validate.range.and.max.setting.capacity",
            defaultMessage:
              "Enter an integer that ranges from 1B to 1TB and does not exceed the total size of image storage.",
          }),
        });
      }
    }),
    blobUploadConcurrency: z
      .union([z.string(), z.number()])
      .refine((value) => !isBlankValue(value), {
        message: intl.formatMessage({
          id: "globalConfig.edit.validator.cannot.be.empty",
          defaultMessage: "Specify a number.",
        }),
      })
      .refine(
        (value) => {
          const number = Number(value);
          return Number.isInteger(number) && number >= 1 && number <= 16;
        },
        {
          message: intl.formatMessage({
            id: "backupStorage.blobDownloadUploadConcurrency.validate.range",
            defaultMessage:
              "Input should be an integer number within the range of [1, 16].",
          }),
        },
      ),
    blobDownloadConcurrency: z
      .union([z.string(), z.number()])
      .refine((value) => !isBlankValue(value), {
        message: intl.formatMessage({
          id: "globalConfig.edit.validator.cannot.be.empty",
          defaultMessage: "Specify a number.",
        }),
      })
      .refine(
        (value) => {
          const number = Number(value);
          return Number.isInteger(number) && number >= 1 && number <= 16;
        },
        {
          message: intl.formatMessage({
            id: "backupStorage.blobDownloadUploadConcurrency.validate.range",
            defaultMessage:
              "Input should be an integer number within the range of [1, 16].",
          }),
        },
      ),
  });

const backupStorageMonNodeIpString = (
  intl: IntlLike,
  mons?: StorageNode[],
  current?: StorageNode,
) =>
  requiredString(intl).superRefine((value, ctx) => {
    const isCurrentNode = current?.hostname === value;

    if (!isCurrentNode && mons?.some((mon) => mon.hostname === value)) {
      ctx.addIssue({
        code: "custom",
        message: intl.formatMessage({
          id: "monitoringNode.field.ip.exist.validator.format",
          defaultMessage: "The monitoring node IP already exists.",
        }),
      });
      return;
    }

    if (!isIP(value)) {
      ctx.addIssue({
        code: "custom",
        message: intl.formatMessage({
          id: "monitoringNode.field.ip.validator.format",
          defaultMessage: "Invalid IP address.",
        }),
      });
    }
  });

const sshPortValue = (intl: IntlLike) =>
  z.union([z.string(), z.number()]).superRefine((value, ctx) => {
    if (value === "") {
      ctx.addIssue({
        code: "custom",
        message: intl.formatMessage({
          id: "global.field.validator.input.required",
          defaultMessage: "This field is required.",
        }),
      });
      return;
    }

    if (!isPort(String(value))) {
      ctx.addIssue({
        code: "custom",
        message: intl.formatMessage({
          id: "backupStorage.field.sshPort.validator.format",
          defaultMessage: "Invalid SSH port",
        }),
      });
    }
  });

const optionalCidrString = (
  intl: IntlLike,
  message: Parameters<IntlLike["formatMessage"]>[0],
) =>
  z
    .string()
    .optional()
    .superRefine((value, ctx) => {
      if (isBlankValue(value)) {
        return;
      }

      if (!isCidr(value ?? "")) {
        ctx.addIssue({
          code: "custom",
          message: intl.formatMessage(message),
        });
      }
    });

const pathString = (intl: IntlLike) =>
  requiredString(intl).superRefine((value, ctx) => {
    if (!isPath(value)) {
      ctx.addIssue({
        code: "custom",
        message: intl.formatMessage({
          id: "backupStorage.field.url.validator.format",
          defaultMessage: "Invalid mount path.",
        }),
      });
    }
  });

export const createBackupStorageModifyConfigSchema = (
  intl: IntlLike,
  options: BackupStorageModifyConfigSchemaOptions,
) =>
  z
    .object({
      name: commonNameString(intl),
      description: longDescriptionString(intl),
      type: z.nativeEnum(BackupStorageType),
      zoneUuid: z.string().optional(),
      importImages: z.boolean().optional(),
      sshPassword: z.string().optional(),
      systemTags: z.array(z.unknown()).optional(),
      hostname: z.string().optional(),
      sshPort: z.union([z.string(), z.number(), z.undefined()]),
      username: z.string().optional(),
      url: z.string().optional(),
      poolName: z.string().optional(),
      mons: z
        .array(
          z.object({
            hostname: z.string().optional(),
            sshPort: z.union([z.string(), z.number(), z.undefined()]),
            sshUsername: z.string().optional(),
            sshPassword: z.string().optional(),
          }),
        )
        .optional(),
      dataNetwork: optionalCidrString(intl, {
        id: "backupStorage.field.dataNetwork.validator.format",
        defaultMessage: "Invalid data network",
      }),
      syncImageNetwork: optionalCidrString(intl, {
        id: "backupStorage.field.imageSyncNetwork.validator.format",
        defaultMessage: "Invalid image synchronization network",
      }),
    })
    .merge(
      createBackupStorageAdvancedSettingSchema(
        intl,
        options.maxSettingCapacity,
      ),
    )
    .superRefine(async (value, ctx) => {
      if (value.type !== BackupStorageType.ImageStoreBackupStorage) {
        return;
      }

      const hostname = value.hostname ?? "";
      if (hostname !== options.currentHostname) {
        try {
          await options.hostnameValidator?.(options.zoneUuid ?? "", hostname);
        } catch (error) {
          ctx.addIssue({
            code: "custom",
            path: ["hostname"],
            message: String(error),
          });
        }
      }

      const sshPortResult = sshPortValue(intl).safeParse(value.sshPort);
      if (!sshPortResult.success) {
        sshPortResult.error.issues.forEach((issue) =>
          ctx.addIssue({ ...issue, path: ["sshPort"] }),
        );
      }

      if (isBlankValue(value.username)) {
        ctx.addIssue({
          code: "custom",
          path: ["username"],
          message: intl.formatMessage({
            id: "global.field.validator.input.required",
            defaultMessage: "This field is required.",
          }),
        });
      }

      const urlResult = pathString(intl).safeParse(value.url ?? "");
      if (!urlResult.success) {
        urlResult.error.issues.forEach((issue) =>
          ctx.addIssue({ ...issue, path: ["url"] }),
        );
      }
    });

export const createBackupStorageSetMonNodeSchema = (
  intl: IntlLike,
  options?: {
    mons?: StorageNode[];
    current?: StorageNode;
    requirePassword?: boolean;
  },
) =>
  z.object({
    hostname: backupStorageMonNodeIpString(
      intl,
      options?.mons,
      options?.current,
    ),
    sshPort: sshPortValue(intl),
    sshUsername: requiredString(intl),
    sshPassword:
      options?.requirePassword === false ? z.string() : requiredString(intl),
  });

export type BackupStorageUpdateValues = z.infer<
  ReturnType<typeof createBackupStorageUpdateSchema>
>;

export type UpdateBackupStoragePasswordValues = z.infer<
  ReturnType<typeof createUpdateBackupStoragePasswordSchema>
>;

export type BackupStorageAdvancedSettingValues = z.infer<
  ReturnType<typeof createBackupStorageAdvancedSettingSchema>
>;

export type BackupStorageModifyConfigValues = z.infer<
  ReturnType<typeof createBackupStorageModifyConfigSchema>
>;

export type BackupStorageSetMonNodeFormValues = z.infer<
  ReturnType<typeof createBackupStorageSetMonNodeSchema>
>;
