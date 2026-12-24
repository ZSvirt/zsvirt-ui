import {
  type IntlLike,
  ipString,
  numberRangeValue,
  requiredString,
} from "@zstack/form";
import { z } from "zod";

export const createModifyCephMonSshUsernameSchema = (intl: IntlLike) =>
  z.object({
    sshUsername: requiredString(intl),
  });

export const createAddCephMonSchema = (intl: IntlLike) =>
  z.object({
    monIp: ipString(intl),
    sshPort: numberRangeValue(intl, 1, 65535).refine(Number.isInteger, {
      message: intl.formatMessage({
        id: "global.field.validator.numberRange.isInteger",
        defaultMessage: "请输入整数",
      }),
    }),
    userName: requiredString(intl),
    passWord: requiredString(intl),
  });

export const createModifyCephMonSshPortSchema = (intl: IntlLike) =>
  z.object({
    sshPort: numberRangeValue(intl, 1, 65535).refine(Number.isInteger, {
      message: intl.formatMessage({
        id: "global.field.validator.numberRange.isInteger",
        defaultMessage: "请输入整数",
      }),
    }),
  });

export const createModifyCephMonPortSchema = (intl: IntlLike) =>
  z.object({
    monPort: numberRangeValue(intl, 0, 65535).refine(Number.isInteger, {
      message: intl.formatMessage({
        id: "global.field.validator.numberRange.isInteger",
        defaultMessage: "请输入整数",
      }),
    }),
  });

export const createModifyCephMonSshPasswordSchema = (intl: IntlLike) =>
  z
    .object({
      password: requiredString(intl),
      confirmPassword: requiredString(intl),
    })
    .refine((values) => values.password === values.confirmPassword, {
      path: ["confirmPassword"],
      message: intl.formatMessage({
        id: "user.field.confirmPassword.validator.format",
        defaultMessage: "Passwords do not match. Enter passwords again.",
      }),
    });

export type ModifyCephMonSshUsernameFormValues = z.infer<
  ReturnType<typeof createModifyCephMonSshUsernameSchema>
>;

export type AddCephMonFormValues = z.input<
  ReturnType<typeof createAddCephMonSchema>
>;

export type ModifyCephMonSshPortFormValues = z.input<
  ReturnType<typeof createModifyCephMonSshPortSchema>
>;

export type ModifyCephMonPortFormValues = z.infer<
  ReturnType<typeof createModifyCephMonPortSchema>
>;

export type ModifyCephMonSshPasswordFormValues = z.infer<
  ReturnType<typeof createModifyCephMonSshPasswordSchema>
>;
