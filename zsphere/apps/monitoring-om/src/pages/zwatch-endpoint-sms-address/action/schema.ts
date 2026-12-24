import type { IntlLike } from "@zstack/form";
import { z } from "zod";

import {
  atPersonAreaCodeString,
  atPersonPhoneNumberString,
} from "../../zwatch-endpoint/sns-at-person-schema";

export const createModifySmsAddressSchema = (intl: IntlLike) =>
  z.object({
    areaCodePhoneNumber: z.object({
      areaCode: atPersonAreaCodeString(intl),
      phoneNumber: atPersonPhoneNumberString(intl, "smsAddress"),
    }),
  });

export type ModifySmsAddressFormValues = z.infer<
  ReturnType<typeof createModifySmsAddressSchema>
>;

export const createAddSmsReceiverSchema = (intl: IntlLike) =>
  z.object({
    addAliyunSms: z.object({
      atPersonList: z
        .array(
          z.object({
            areaCode: atPersonAreaCodeString(intl),
            phoneNumber: atPersonPhoneNumberString(intl, "smsAddress"),
            remark: z.string().optional().default(""),
          }),
        )
        .superRefine((value, ctx) => {
          if (value.length) {
            return;
          }

          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: intl.formatMessage({
              id: "zwatchEndpoint.field.add.smsAddress.validator.required",
              defaultMessage: "请添加短信地址",
            }),
          });
        }),
    }),
  });

export type AddSmsReceiverFormValues = z.infer<
  ReturnType<typeof createAddSmsReceiverSchema>
>;
