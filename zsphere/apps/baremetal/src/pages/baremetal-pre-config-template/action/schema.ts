import {
  commonDescriptionString,
  commonNameString,
  requiredString,
  type IntlLike,
} from "@zstack/form";
import { z } from "zod";

const selectRequiredString = (
  intl: IntlLike,
  message: { id: string; defaultMessage: string },
) => requiredString(intl, message);

const templateContentUploadSchema = (intl: IntlLike) =>
  z.any().superRefine((value, ctx) => {
    const fileSize = value?.file?.size;
    const fileList = value?.fileList;

    if (
      !value ||
      fileSize === 0 ||
      !Array.isArray(fileList) ||
      fileList.length === 0
    ) {
      ctx.addIssue({
        code: "custom",
        message: intl.formatMessage({
          id: "user.field.template.import.validator.format",
          defaultMessage: "文件不能为空",
        }),
      });
      return;
    }

    if (typeof fileSize === "number" && fileSize / 1024 >= 50) {
      ctx.addIssue({
        code: "custom",
        message: intl.formatMessage({
          id: "preConfigurationTemplate.field.content.size",
          defaultMessage: "文件需小于50KB",
        }),
      });
    }
  });

export const createPreConfigTemplateCreateSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl).optional(),
    distribution: selectRequiredString(intl, {
      id: "preConfigurationTemplate.field.operating.system.validator.required",
      defaultMessage: "请选择操作系统",
    }),
    type: selectRequiredString(intl, {
      id: "preConfigurationTemplate.field.template.type.validator.required",
      defaultMessage: "请选择模板类型",
    }),
    dragger: templateContentUploadSchema(intl),
  });

export type PreConfigTemplateCreateFormValues = z.infer<
  ReturnType<typeof createPreConfigTemplateCreateSchema>
>;

export const createPreConfigTemplateUpdateSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
  });

export type PreConfigTemplateUpdateFormValues = z.infer<
  ReturnType<typeof createPreConfigTemplateUpdateSchema>
>;
