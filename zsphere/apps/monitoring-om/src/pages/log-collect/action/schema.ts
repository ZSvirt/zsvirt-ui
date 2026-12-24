import { type IntlLike } from "@zstack/form";
import type { Dayjs } from "dayjs";
import { z } from "zod";

const requiredMessage = (intl: IntlLike) =>
  intl.formatMessage({
    id: "global.field.validator.input.required",
    defaultMessage: "输入内容不能为空",
  });

export const logCollectSchema = (intl: IntlLike) =>
  z
    .object({
      type: z.enum(["all", "specified"]),
      specifiedTypes: z.array(z.string()).optional(),
      timeRange: z.enum(["1d", "2d", "3d", "4d", "5d", "custom"]),
      customTimeRange: z.array(z.custom<Dayjs>()).length(
        2,
        intl.formatMessage({
          id: "global.field.validator.time.required",
          defaultMessage: "请选择时间",
        }),
      ),
      directDownload: z.boolean().optional(),
    })
    .superRefine((value, ctx) => {
      if (
        value.type === "specified" &&
        (!value.specifiedTypes || value.specifiedTypes.length === 0)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["specifiedTypes"],
          message: requiredMessage(intl),
        });
      }
    });

export type LogCollectFormValues = z.infer<ReturnType<typeof logCollectSchema>>;
