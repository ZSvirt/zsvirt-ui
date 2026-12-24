import type { IntlLike } from "@zstack/form";
import { z } from "zod";

const emergencyLevelValues = ["Emergent", "Important", "Normal"] as const;

export const createModifyEventAlarmSchema = (intl: IntlLike) =>
  z.object({
    namespace: z.string().optional(),
    eventName: z.string().optional(),
    actions: z.array(z.unknown()).optional(),
    labels: z.record(z.string()).optional(),
    emergencyLevel: z.enum(emergencyLevelValues, {
      errorMap: () => ({
        message: intl.formatMessage({
          id: "form.required",
          defaultMessage: "输入内容不能为空",
        }),
      }),
    }),
  });

export type ModifyEventAlarmFormValues = z.infer<
  ReturnType<typeof createModifyEventAlarmSchema>
>;
