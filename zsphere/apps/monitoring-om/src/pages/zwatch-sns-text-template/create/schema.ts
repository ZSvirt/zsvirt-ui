import {
  commonDescriptionString,
  commonNameString,
  type IntlLike,
} from "@zstack/form";
import { z } from "zod";

import { Platform, ZwatchSNSTextTemplateAlarmType } from "../constant";

const optionalString = z.string().optional().default("");
const messageString = z
  .string()
  .nullish()
  .transform((value) => value ?? "");

const messageFieldsSchema = z
  .object({
    subject: messageString,
    template: messageString,
    recoverySubject: messageString,
    recoveryTemplate: messageString,
  })
  .partial()
  .default({});

export const initialSnsTextTemplateValues: SnsTextTemplateFormValues = {
  zwatchSNSTextTemplate: {
    common: {
      name: "",
      description: undefined,
      applicationPlatformType: Platform.Email,
      type: ZwatchSNSTextTemplateAlarmType.Alarm,
      defaultTemplate: false,
    },
    email: {},
    dingTalk: {},
    feishu: {},
    wecom: {},
    http: {},
    microsoftTeams: {},
    aliyunSms: {},
  },
};

const addRequiredIssue = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  path: Array<string | number>,
  message?: { id: string; defaultMessage: string },
) => {
  ctx.addIssue({
    code: z.ZodIssueCode.custom,
    path,
    message: intl.formatMessage(
      message ?? {
        id: "global.field.validator.input.required",
        defaultMessage: "This field is required.",
      },
    ),
  });
};

const isEmpty = (value: unknown) =>
  typeof value !== "string" || value.length === 0;

const validateRequired = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  value: unknown,
  path: Array<string | number>,
  message?: { id: string; defaultMessage: string },
) => {
  if (isEmpty(value)) {
    addRequiredIssue(intl, ctx, path, message);
  }
};

const validateJson = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  value: unknown,
  path: Array<string | number>,
) => {
  validateRequired(intl, ctx, value, path);
  if (isEmpty(value)) {
    return;
  }

  try {
    JSON.parse(String(value));
  } catch {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path,
      message: intl.formatMessage({
        id: "global.field.validator.validJsonParse",
        defaultMessage: "Invalid JSON.",
      }),
    });
  }
};

export const createSnsTextTemplateSchema = (
  intl: IntlLike,
  modalType: "create" | "edit",
) =>
  z
    .object({
      zwatchSNSTextTemplate: z.object({
        common: z.object({
          name: commonNameString(intl),
          description: commonDescriptionString(intl).nullish(),
          applicationPlatformType: z.nativeEnum(Platform),
          type: z.nativeEnum(ZwatchSNSTextTemplateAlarmType).optional(),
          defaultTemplate: z.boolean().optional().default(false),
        }),
        email: messageFieldsSchema,
        dingTalk: messageFieldsSchema,
        feishu: messageFieldsSchema,
        wecom: messageFieldsSchema,
        http: messageFieldsSchema,
        microsoftTeams: messageFieldsSchema,
        aliyunSms: z
          .object({
            sign: optionalString,
            template: optionalString,
            alarmTemplateCode: optionalString,
            eventTemplate: optionalString,
            eventTemplateCode: optionalString,
          })
          .partial()
          .default({}),
      }),
    })
    .superRefine((values, ctx) => {
      const template = values.zwatchSNSTextTemplate;
      const platform = template.common.applicationPlatformType;
      const alarmType =
        template.common.type ?? ZwatchSNSTextTemplateAlarmType.Alarm;
      const isResourceAlarm =
        alarmType === ZwatchSNSTextTemplateAlarmType.Alarm;

      if (platform === Platform.AliyunSms) {
        const aliyunSms = template.aliyunSms ?? {};
        if (modalType === "create") {
          validateRequired(intl, ctx, aliyunSms.sign, [
            "zwatchSNSTextTemplate",
            "aliyunSms",
            "sign",
          ]);
        }
        validateRequired(intl, ctx, aliyunSms.template, [
          "zwatchSNSTextTemplate",
          "aliyunSms",
          "template",
        ]);
        validateRequired(
          intl,
          ctx,
          aliyunSms.alarmTemplateCode,
          ["zwatchSNSTextTemplate", "aliyunSms", "alarmTemplateCode"],
          {
            id: "messageTemplate.field.templateCode.validator.required",
            defaultMessage: "This field is required.",
          },
        );
        validateRequired(intl, ctx, aliyunSms.eventTemplate, [
          "zwatchSNSTextTemplate",
          "aliyunSms",
          "eventTemplate",
        ]);
        validateRequired(intl, ctx, aliyunSms.eventTemplateCode, [
          "zwatchSNSTextTemplate",
          "aliyunSms",
          "eventTemplateCode",
        ]);
        return;
      }

      const platformKeyMap = {
        [Platform.Email]: "email",
        [Platform.DingTalk]: "dingTalk",
        [Platform.FeiShu]: "feishu",
        [Platform.WeCom]: "wecom",
        [Platform.HTTP]: "http",
        [Platform.MicrosoftTeams]: "microsoftTeams",
      } as const;
      const key = platformKeyMap[platform as keyof typeof platformKeyMap];
      const content = template[key] ?? {};
      const basePath = ["zwatchSNSTextTemplate", key];

      if (platform === Platform.Email) {
        validateRequired(intl, ctx, content.template, [
          ...basePath,
          "template",
        ]);
        if (isResourceAlarm) {
          validateRequired(intl, ctx, content.recoveryTemplate, [
            ...basePath,
            "recoveryTemplate",
          ]);
        }
        return;
      }

      validateRequired(intl, ctx, content.subject, [...basePath, "subject"]);

      if (platform === Platform.HTTP || platform === Platform.MicrosoftTeams) {
        validateJson(intl, ctx, content.template, [...basePath, "template"]);
        if (isResourceAlarm) {
          validateRequired(intl, ctx, content.recoverySubject, [
            ...basePath,
            "recoverySubject",
          ]);
          validateJson(intl, ctx, content.recoveryTemplate, [
            ...basePath,
            "recoveryTemplate",
          ]);
        }
        return;
      }

      validateRequired(intl, ctx, content.template, [...basePath, "template"]);
      if (isResourceAlarm) {
        validateRequired(intl, ctx, content.recoverySubject, [
          ...basePath,
          "recoverySubject",
        ]);
        validateRequired(intl, ctx, content.recoveryTemplate, [
          ...basePath,
          "recoveryTemplate",
        ]);
      }
    });

export type SnsTextTemplateFormValues = z.infer<
  ReturnType<typeof createSnsTextTemplateSchema>
>;
