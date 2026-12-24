import { type IntlLike } from "@zstack/form";
import { EndPointType } from "@zstack/zsphere-types";
import { isPhoneNumber } from "@zstack/zsphere-utils";
import { z } from "zod";

const atPersonTextMaxLength = 64;

const addAtPersonMaxLengthIssue = (
  value: string,
  ctx: z.RefinementCtx,
  intl: IntlLike,
) => {
  if (value.length <= atPersonTextMaxLength) {
    return;
  }

  ctx.addIssue({
    code: z.ZodIssueCode.custom,
    message: intl.formatMessage({
      id: "userId.validator.succeed_max_limit",
      defaultMessage: "The ID must be 1-64 characters in length.",
    }),
  });
};

export const atPersonUserIdString = (intl: IntlLike) =>
  z.string().superRefine((value, ctx) => {
    if (!value) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: intl.formatMessage({
          id: "zwatchEndpoint.field.user_id.validator.required",
          defaultMessage: "Please enter user ID.",
        }),
      });
      return;
    }

    addAtPersonMaxLengthIssue(value, ctx, intl);
  });

export const atPersonRemarkString = (intl: IntlLike) =>
  z.string().superRefine((value, ctx) => {
    addAtPersonMaxLengthIssue(value, ctx, intl);
  });

export const atPersonAreaCodeString = (intl: IntlLike) =>
  z
    .string()
    .min(
      1,
      intl.formatMessage({
        id: "zwatchEndpoint.field.areaCode.validator.required",
        defaultMessage: "请填写国际区号",
      }),
    )
    .regex(
      /^[1-9][0-9]{0,2}$/,
      intl.formatMessage({
        id: "zwatchEndpoint.field.areaCode.validator.format",
        defaultMessage: "国际区号不正确",
      }),
    );

export const atPersonPhoneNumberString = (
  intl: IntlLike,
  messageType: "phoneNumber" | "smsAddress" = "phoneNumber",
) =>
  z
    .string()
    .min(
      1,
      messageType === "smsAddress"
        ? intl.formatMessage({
            id: "zwatch.endpoint.form.sms.address.validator.required",
            defaultMessage: "请填写短信地址",
          })
        : intl.formatMessage({
            id: "zwatchEndpoint.field.phoneNumber.validator.required",
            defaultMessage: "请填写手机号",
          }),
    )
    .refine(
      (value) => isPhoneNumber(value),
      messageType === "smsAddress"
        ? intl.formatMessage({
            id: "zwatch.endpoint.form.sms.address.validator.format",
            defaultMessage: "短信地址格式不正确",
          })
        : intl.formatMessage({
            id: "zwatchEndpoint.field.phoneNumber.validator.format",
            defaultMessage: "手机号格式不正确",
          }),
    );

const addRequiredListIssue = (
  value: unknown[],
  ctx: z.RefinementCtx,
  intl: IntlLike,
  messageId:
    | "zwatchEndpoint.field.add.specifyMember.validator.required"
    | "zwatchEndpoint.field.add.smsAddress.validator.required",
) => {
  if (value.length) {
    return;
  }

  ctx.addIssue({
    code: z.ZodIssueCode.custom,
    message: intl.formatMessage(
      messageId === "zwatchEndpoint.field.add.smsAddress.validator.required"
        ? {
            id: "zwatchEndpoint.field.add.smsAddress.validator.required",
            defaultMessage: "请添加短信地址",
          }
        : {
            id: "zwatchEndpoint.field.add.specifyMember.validator.required",
            defaultMessage: "请添加成员",
          },
    ),
  });
};

const atPersonUserItemSchema = (intl: IntlLike) =>
  z.object({
    userId: atPersonUserIdString(intl),
    remark: atPersonRemarkString(intl),
  });

const atPersonPhoneItemSchema = (
  intl: IntlLike,
  messageType: "phoneNumber" | "smsAddress" = "phoneNumber",
) =>
  z.object({
    areaCode: atPersonAreaCodeString(intl),
    phoneNumber: atPersonPhoneNumberString(intl, messageType),
    remark: atPersonRemarkString(intl).optional().default(""),
  });

const atPersonObjectSchema = (intl: IntlLike) =>
  z.enum(["none", "atAll", "atPerson"], {
    errorMap: () => ({
      message: intl.formatMessage({
        id: "zwatchEndpoint.field.object.validator.required",
        defaultMessage: "请选择对象",
      }),
    }),
  });

const addDuplicatePhoneIssues = (
  values: Array<{ phoneNumber?: string }>,
  ctx: z.RefinementCtx,
  intl: IntlLike,
) => {
  const seen = new Map<string, number>();
  values.forEach((item, index) => {
    const phoneNumber = item.phoneNumber;
    if (!phoneNumber) {
      return;
    }
    const firstIndex = seen.get(phoneNumber);
    if (firstIndex === undefined) {
      seen.set(phoneNumber, index);
      return;
    }
    [firstIndex, index].forEach((errorIndex) => {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [errorIndex, "phoneNumber"],
        message: intl.formatMessage({
          id: "zwatchEndpoint.field.phoneNumber.validator.repeat",
          defaultMessage: "手机号不能重复",
        }),
      });
    });
  });
};

export const createUpdateAtPersonSchema = (intl: IntlLike) =>
  z.object({
    atPersonUserId: atPersonUserIdString(intl),
    remark: atPersonRemarkString(intl),
  });

export type UpdateAtPersonFormValues = z.infer<
  ReturnType<typeof createUpdateAtPersonSchema>
>;

export const createAddWeComAtPersonSchema = (intl: IntlLike) =>
  z.object({
    addWeCom: z.object({
      atPersonList: z
        .array(atPersonUserItemSchema(intl))
        .superRefine((value, ctx) =>
          addRequiredListIssue(
            value,
            ctx,
            intl,
            "zwatchEndpoint.field.add.specifyMember.validator.required",
          ),
        ),
    }),
  });

export type AddWeComAtPersonFormValues = z.infer<
  ReturnType<typeof createAddWeComAtPersonSchema>
>;

export const createAddFeiShuAtPersonSchema = (intl: IntlLike) =>
  z.object({
    addFeiShu: z.object({
      atPersonList: z
        .array(atPersonUserItemSchema(intl))
        .superRefine((value, ctx) =>
          addRequiredListIssue(
            value,
            ctx,
            intl,
            "zwatchEndpoint.field.add.specifyMember.validator.required",
          ),
        ),
    }),
  });

export type AddFeiShuAtPersonFormValues = z.infer<
  ReturnType<typeof createAddFeiShuAtPersonSchema>
>;

export const createAddDingTalkAtPersonSchema = (intl: IntlLike) =>
  z.object({
    addDingTalk: z.object({
      atPersonList: z
        .array(atPersonPhoneItemSchema(intl))
        .superRefine((value, ctx) =>
          addRequiredListIssue(
            value,
            ctx,
            intl,
            "zwatchEndpoint.field.add.specifyMember.validator.required",
          ),
        ),
    }),
  });

export type AddDingTalkAtPersonFormValues = z.infer<
  ReturnType<typeof createAddDingTalkAtPersonSchema>
>;

export const createModifyDingTalkPhoneNumbersSchema = (intl: IntlLike) =>
  z.object({
    addDingTalk: z.object({
      atPersonPhoneNumbers: z
        .array(atPersonPhoneItemSchema(intl))
        .superRefine((value, ctx) => addDuplicatePhoneIssues(value, ctx, intl)),
    }),
  });

export type ModifyDingTalkPhoneNumbersFormValues = z.infer<
  ReturnType<typeof createModifyDingTalkPhoneNumbersSchema>
>;

const validateVisibleAtPersonList = (
  value: { object: string; atPersonList: unknown[] },
  ctx: z.RefinementCtx,
  intl: IntlLike,
  itemSchema: z.ZodType,
  active: boolean,
) => {
  if (!active || value.object !== "atPerson") {
    return;
  }
  const result = z
    .array(itemSchema)
    .superRefine((list, listCtx) =>
      addRequiredListIssue(
        list,
        listCtx,
        intl,
        "zwatchEndpoint.field.add.specifyMember.validator.required",
      ),
    )
    .safeParse(value.atPersonList);
  if (!result.success) {
    result.error.issues.forEach((issue) =>
      ctx.addIssue({ ...issue, path: ["atPersonList", ...issue.path] }),
    );
  }
};

const updateUserAtPersonContainerSchema = (intl: IntlLike, active: boolean) =>
  z
    .object({
      object: atPersonObjectSchema(intl),
      atPersonList: z.array(
        z.object({ userId: z.string(), remark: z.string() }),
      ),
    })
    .superRefine((value, ctx) => {
      validateVisibleAtPersonList(
        value,
        ctx,
        intl,
        atPersonUserItemSchema(intl),
        active,
      );
    });

const updatePhoneAtPersonContainerSchema = (intl: IntlLike, active: boolean) =>
  z
    .object({
      object: atPersonObjectSchema(intl),
      atPersonList: z.array(
        z.object({
          areaCode: z.string(),
          phoneNumber: z.string(),
          remark: z.string().optional().default(""),
        }),
      ),
    })
    .superRefine((value, ctx) => {
      validateVisibleAtPersonList(
        value,
        ctx,
        intl,
        atPersonPhoneItemSchema(intl),
        active,
      );
    });

export const createUpdateSNSObjectSchema = (
  intl: IntlLike,
  endpointType?: EndPointType,
) =>
  z.object({
    updateFeiShu:
      endpointType === EndPointType.FeiShu
        ? updateUserAtPersonContainerSchema(intl, true)
        : updateUserAtPersonContainerSchema(intl, false).optional(),
    updateWeCom:
      endpointType === EndPointType.WeCom
        ? updateUserAtPersonContainerSchema(intl, true)
        : updateUserAtPersonContainerSchema(intl, false).optional(),
    updateDingTalk:
      endpointType === EndPointType.DingTalk
        ? updatePhoneAtPersonContainerSchema(intl, true)
        : updatePhoneAtPersonContainerSchema(intl, false).optional(),
  });

export type UpdateSNSObjectFormValues = z.infer<
  ReturnType<typeof createUpdateSNSObjectSchema>
>;
