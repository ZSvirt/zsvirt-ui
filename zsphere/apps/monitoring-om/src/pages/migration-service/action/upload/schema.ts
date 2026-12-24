import { requiredString, type IntlLike } from "@zstack/form";
import { isSystemPath } from "@zstack/zsphere-utils";
import { z } from "zod";

import { isTarGzFile } from "../../utils";

export type UploadMethod = "url" | "local";

const invalidSuffixMessage = (intl: IntlLike) =>
  intl.formatMessage({
    id: "migration.upload.package.suffix.invalid",
    defaultMessage: "安装包文件必须以 .tar.gz 结尾",
  });

export const uploadMigrationPackageSchema = (intl: IntlLike) =>
  z
    .object({
      uploadMethod: z.enum(["url", "local"]),
      url: z.string().optional(),
      dragger: z.custom<File>().optional(),
      installPath: requiredString(intl).refine(
        (value) => !isSystemPath(value),
        {
          message: intl.formatMessage({
            id: "migration.installPath.validator.systemPath",
            defaultMessage: "不能使用系统相关目录，请重新输入",
          }),
        },
      ),
    })
    .superRefine((value, ctx) => {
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
        } else if (!isTarGzFile(value.url.split("/").pop() ?? "")) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["url"],
            message: invalidSuffixMessage(intl),
          });
        }
      }

      if (
        value.uploadMethod === "local" &&
        (typeof File === "undefined" || !(value.dragger instanceof File))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["dragger"],
          message: intl.formatMessage({
            id: "upload.file.cannot.be.empty",
            defaultMessage: "上传文件不能为空",
          }),
        });
      } else if (
        value.uploadMethod === "local" &&
        value.dragger &&
        !isTarGzFile(value.dragger.name)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["dragger"],
          message: invalidSuffixMessage(intl),
        });
      }
    });

export type UploadMigrationPackageFormValues = z.infer<
  ReturnType<typeof uploadMigrationPackageSchema>
>;
