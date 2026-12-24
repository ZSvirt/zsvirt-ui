import type { IntlLike } from "@zstack/form";
import { z } from "zod";

const oneYearMinutes = 365 * 24 * 60;

export const createHandleAlarmMessageSchema = (intl: IntlLike) =>
  z
    .object({
      period: z.string(),
      customTime: z.string(),
      customTimeUnit: z.string(),
    })
    .superRefine((values, ctx) => {
      if (values.period !== "auto") {
        return;
      }

      if (values.customTime.trim().length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["customTime"],
          message: intl.formatMessage({
            id: "global.field.validator.input.required",
            defaultMessage: "This field is required.",
          }),
        });
        return;
      }

      const unit = Number(values.customTimeUnit);
      const value = Number(values.customTime);
      const minutes = (value * unit) / 60;

      if (Number.isNaN(minutes)) {
        ctx.addIssue({
          code: "custom",
          path: ["customTime"],
          message: intl.formatMessage({
            id: "please.input.number",
            defaultMessage: "Enter a number.",
          }),
        });
        return;
      }

      if (minutes > oneYearMinutes) {
        ctx.addIssue({
          code: "custom",
          path: ["customTime"],
          message: intl.formatMessage({
            id: "please.input.number.max",
            defaultMessage: "The duration cannot be longer than 1 year.",
          }),
        });
        return;
      }

      if (!(Number.isSafeInteger(value) && value >= 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["customTime"],
          message: intl.formatMessage({
            id: "please.input.positive.int.number",
            defaultMessage: "Enter a positive integer.",
          }),
        });
      }
    });

export type HandleAlarmMessageFormValues = z.infer<
  ReturnType<typeof createHandleAlarmMessageSchema>
>;

export const createSetSilencePeriodSchema = (intl: IntlLike) =>
  z
    .object({
      periodTime: z.string(),
      timeUnit: z.string(),
    })
    .superRefine((values, ctx) => {
      if (values.periodTime.trim().length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["periodTime"],
          message: intl.formatMessage({
            id: "cant.be.empty",
            defaultMessage: "不能为空",
          }),
        });
        return;
      }

      const value = Number(values.periodTime);
      if (Number.isNaN(value)) {
        ctx.addIssue({
          code: "custom",
          path: ["periodTime"],
          message: intl.formatMessage({
            id: "please.input.number",
            defaultMessage: "请输入数字",
          }),
        });
        return;
      }

      if (!Number.isInteger(value)) {
        ctx.addIssue({
          code: "custom",
          path: ["periodTime"],
          message: intl.formatMessage({
            id: "please.input.int.number",
            defaultMessage: "请输入整数",
          }),
        });
        return;
      }

      if (!(Number.isSafeInteger(value) && value >= 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["periodTime"],
          message: intl.formatMessage({
            id: "please.input.positive.int.number",
            defaultMessage: "请输入正整数",
          }),
        });
        return;
      }

      const minutes = (value * Number(values.timeUnit)) / 60;
      if (minutes > oneYearMinutes) {
        ctx.addIssue({
          code: "custom",
          path: ["periodTime"],
          message: intl.formatMessage({
            id: "please.input.number.max",
            defaultMessage: "不能超过一年",
          }),
        });
      }
    });

export type SetSilencePeriodFormValues = z.infer<
  ReturnType<typeof createSetSilencePeriodSchema>
>;
