import {
  commonDescriptionString,
  type IntlLike,
  requiredString,
} from "@zstack/form";
import type { Tag as ITag } from "@zstack/zsphere-types/graphql";
import { z } from "zod";

export const createTagSchema = (
  intl: IntlLike,
  tagListMap: Record<string, ITag>,
  color: string,
) =>
  z.object({
    name: requiredString(intl).superRefine((value, ctx) => {
      const name = value.trim();

      if (`${name}${color}` in tagListMap) {
        ctx.addIssue({
          code: "custom",
          message: intl.formatMessage({
            id: "tag.field.name.valid.error.duplicate",
            defaultMessage: "已存在相同名称和颜色的标签",
          }),
        });
      }

      if (name.length > 20) {
        ctx.addIssue({
          code: "custom",
          message: intl.formatMessage({
            id: "tag.form.length.required",
            defaultMessage: "长度不能超过20个字符",
          }),
        });
      }
    }),
    description: commonDescriptionString(intl).optional(),
  });

export type CreateTagFormValues = z.infer<ReturnType<typeof createTagSchema>>;
