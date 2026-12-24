import {
  commonDescriptionString,
  commonNameString,
  type IntlLike,
} from "@zstack/form";
import { z } from "zod";

export const createZwatchAlarmNameDescSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
  });

export type ZwatchAlarmNameDescValues = z.infer<
  ReturnType<typeof createZwatchAlarmNameDescSchema>
>;
