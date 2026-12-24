import {
  type IntlLike,
  commonNameString,
  longDescriptionString,
} from "@zstack/form";
import { z } from "zod";

export const createSecurityGroupSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: longDescriptionString(intl),
  });

export type SecurityGroupFormValues = z.infer<
  ReturnType<typeof createSecurityGroupSchema>
>;

export const createImportSecurityGroupRulesSchema = (intl: IntlLike) =>
  z.object({
    file: z.custom<File | null>((value) => Boolean(value), {
      message: intl.formatMessage({
        id: "global.field.validator.select.required",
        defaultMessage: "请选择",
      }),
    }),
  });

export type ImportSecurityGroupRulesFormValues = z.infer<
  ReturnType<typeof createImportSecurityGroupRulesSchema>
>;
