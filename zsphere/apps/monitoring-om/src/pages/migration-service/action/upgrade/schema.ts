import type { IntlLike } from "@zstack/form";
import { isSystemPath } from "@zstack/zsphere-utils";
import { z } from "zod";

import { isTarGzFile } from "../../utils";

export type UpgradeMethod = "useExisting" | "reupload";
export type UploadMethod = "url" | "local";

interface UpgradeSchemaOptions {
  canReexecute: boolean;
  validatePackageVersion: (packageName: string) => string | null;
}

const invalidSuffixMessage = (intl: IntlLike) =>
  intl.formatMessage({
    id: "migration.upload.package.suffix.invalid",
    defaultMessage: "安装包文件必须以 .tar.gz 结尾",
  });

export const upgradeMigrationPackageSchema = (
  intl: IntlLike,
  { canReexecute, validatePackageVersion }: UpgradeSchemaOptions,
) =>
  z
    .object({
      upgradeMethod: z.enum(["useExisting", "reupload"]).optional(),
      uploadMethod: z.enum(["url", "local"]),
      url: z.string().optional(),
      dragger: z.custom<File>().optional(),
      installPath: z.string().optional(),
    })
    .superRefine((value, ctx) => {
      const shouldUpload = !canReexecute || value.upgradeMethod === "reupload";

      if (!shouldUpload) {
        return;
      }

      if (!value.installPath?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["installPath"],
          message: intl.formatMessage({
            id: "global.field.validator.input.required",
            defaultMessage: "输入内容不能为空",
          }),
        });
      } else if (isSystemPath(value.installPath)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["installPath"],
          message: intl.formatMessage({
            id: "migration.installPath.validator.systemPath",
            defaultMessage: "不能使用系统相关目录，请重新输入",
          }),
        });
      }

      if (value.uploadMethod === "url") {
        if (!value.url?.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["url"],
            message: intl.formatMessage({
              id: "global.field.validator.input.required",
              defaultMessage: "输入内容不能为空",
            }),
          });
          return;
        }

        const fileName = value.url.split("/").pop() ?? "";
        if (!isTarGzFile(fileName)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["url"],
            message: invalidSuffixMessage(intl),
          });
          return;
        }

        const versionError = validatePackageVersion(fileName);
        if (versionError) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["url"],
            message: versionError,
          });
        }
      }

      if (value.uploadMethod === "local") {
        if (typeof File === "undefined" || !(value.dragger instanceof File)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["dragger"],
            message: intl.formatMessage({
              id: "upload.file.cannot.be.empty",
              defaultMessage: "上传文件不能为空",
            }),
          });
          return;
        }

        const fileName = value.dragger.name;
        if (!isTarGzFile(fileName)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["dragger"],
            message: invalidSuffixMessage(intl),
          });
          return;
        }

        const versionError = validatePackageVersion(fileName);
        if (versionError) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["dragger"],
            message: versionError,
          });
        }
      }
    });

export type UpgradeMigrationPackageFormValues = z.infer<
  ReturnType<typeof upgradeMigrationPackageSchema>
>;
