import {
  commonDescriptionString,
  commonNameString,
  type IntlLike,
} from "@zstack/form";
import { AccessControlRuleType } from "@zstack/zsphere-types";
import { isCidr, isIP, isLegalIPRange } from "@zstack/zsphere-utils";
import { z } from "zod";

export enum InputType {
  Individually = "Individually",
  InBulk = "InBulk",
}

export const createUpdateAccessControlRuleSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
  });

export type UpdateAccessControlRuleFormValues = z.infer<
  ReturnType<typeof createUpdateAccessControlRuleSchema>
>;

const MAX_RULE_COUNT = 100;

export const isLegalAccessControlRule = (value: string) =>
  isLegalIPRange(value) || isCidr(value) || isIP(value);

export const filterRuleList = (rule: Array<string | undefined>) => {
  const newRule = rule.filter((item): item is string => !!item?.trim());
  return newRule.length ? newRule : [""];
};

const createRuleSchema = (intl: IntlLike) =>
  z
    .object({
      name: commonNameString(intl),
      description: commonDescriptionString(intl).optional(),
      controlStrategy: z.nativeEnum(AccessControlRuleType),
      inputType: z.nativeEnum(InputType),
      rule: z.array(z.string()),
    })
    .superRefine((values, ctx) => {
      if (values.inputType === InputType.InBulk) {
        const { rule } = values;
        let message: string | undefined;

        // Bulk validation checks raw tokens and stops at the first failing rule.
        if (!rule.length || (rule.length === 1 && !rule[0])) {
          message = intl.formatMessage({
            id: "virtualization.accessControlRule.ip.input",
            defaultMessage: "Enter IP address.",
          });
        } else if (
          rule.some((item) => !item || !isLegalAccessControlRule(item))
        ) {
          message = intl.formatMessage({
            id: "virtualization.accessControlRule.ip.rule",
            defaultMessage: "Invalid format.",
          });
        } else if (new Set(rule).size < rule.length) {
          message = intl.formatMessage({
            id: "virtualization.accessControlRule.ip.rule.duplicate",
            defaultMessage: "Duplicated IP address.",
          });
        } else if (rule.length > MAX_RULE_COUNT) {
          message = intl.formatMessage({
            id: "virtualization.accessControlRule.ip.rule.limit",
            defaultMessage:
              "The number of input IP addresses exceeds the limit.",
          });
        }

        if (message !== undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["rule"],
            message,
          });
        }
        return;
      }

      if (values.inputType === InputType.Individually) {
        values.rule.forEach((item, index) => {
          if (!item?.trim()) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["rule", index],
              message: intl.formatMessage({
                id: "global.field.validator.input.required",
                defaultMessage: "This field is required.",
              }),
            });
          }
        });
      }

      values.rule.forEach((item, index) => {
        if (!item?.trim()) {
          return;
        }

        if (!isLegalAccessControlRule(item)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["rule", index],
            message: intl.formatMessage({
              id: "virtualization.accessControlRule.ip.rule",
              defaultMessage: "Invalid format.",
            }),
          });
        }
      });

      const firstIndexByRule = new Map<string, number>();
      values.rule.forEach((item, index) => {
        if (!item?.trim() || !isLegalAccessControlRule(item)) {
          return;
        }

        const firstIndex = firstIndexByRule.get(item);
        if (firstIndex === undefined) {
          firstIndexByRule.set(item, index);
          return;
        }

        const message = intl.formatMessage({
          id: "virtualization.accessControlRule.ip.rule.duplicate",
          defaultMessage: "Duplicated IP address.",
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rule", firstIndex],
          message,
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rule", index],
          message,
        });
      });

      if (values.rule.length > MAX_RULE_COUNT) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rule"],
          message: intl.formatMessage({
            id: "virtualization.accessControlRule.ip.rule.limit",
            defaultMessage:
              "The number of input IP addresses exceeds the limit.",
          }),
        });
      }
    });

export const createAccessControlRuleSchema = createRuleSchema;
export const createModifyAccessControlRuleSchema = createRuleSchema;

export type AccessControlRuleFormValues = z.infer<
  ReturnType<typeof createRuleSchema>
>;
