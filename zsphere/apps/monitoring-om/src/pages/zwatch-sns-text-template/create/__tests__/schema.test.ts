import { describe, expect, it } from "vitest";

import { Platform, ZwatchSNSTextTemplateAlarmType } from "../../constant";
import { createSnsTextTemplateSchema } from "../schema";

const intl = { formatMessage: ({ id }: { id: string }) => id };

describe("SNS text template create schema", () => {
  const baseValues = {
    zwatchSNSTextTemplate: {
      common: {
        name: "template-1",
        description: "",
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

  it("keeps email template required validation", () => {
    const schema = createSnsTextTemplateSchema(intl, "create");

    expect(schema.safeParse(baseValues)).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.input.required",
          }),
        ]),
      },
    });
  });

  it.each([null, undefined, "", "a".repeat(256)])(
    "preserves description %j without coercing its payload value",
    (description) => {
      const values = {
        zwatchSNSTextTemplate: {
          ...baseValues.zwatchSNSTextTemplate,
          common: { ...baseValues.zwatchSNSTextTemplate.common, description },
          email: { template: "alarm", recoveryTemplate: "recovery" },
        },
      };
      expect(
        createSnsTextTemplateSchema(intl, "edit").parse(values)
          .zwatchSNSTextTemplate.common.description,
      ).toBe(description);
    },
  );

  it.each(["a".repeat(257), 123, {}])(
    "rejects an invalid description %j",
    (description) => {
      const result = createSnsTextTemplateSchema(intl, "edit").safeParse({
        zwatchSNSTextTemplate: {
          ...baseValues.zwatchSNSTextTemplate,
          common: { ...baseValues.zwatchSNSTextTemplate.common, description },
          email: { template: "alarm", recoveryTemplate: "recovery" },
        },
      });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toEqual([
        "zwatchSNSTextTemplate",
        "common",
        "description",
      ]);
    },
  );

  it.each([
    [Platform.Email, "email"],
    [Platform.DingTalk, "dingTalk"],
    [Platform.FeiShu, "feishu"],
    [Platform.WeCom, "wecom"],
    [Platform.HTTP, "http"],
    [Platform.MicrosoftTeams, "microsoftTeams"],
  ] as const)(
    "%s accepts nullable hidden event recovery but still validates active content",
    (platform, key) => {
      const values = {
        zwatchSNSTextTemplate: {
          ...baseValues.zwatchSNSTextTemplate,
          common: {
            ...baseValues.zwatchSNSTextTemplate.common,
            applicationPlatformType: platform,
            type: ZwatchSNSTextTemplateAlarmType.Event,
          },
          [key]: {
            subject: "event",
            template: "{}",
            recoverySubject: null,
            recoveryTemplate: null,
          },
        },
      };
      const schema = createSnsTextTemplateSchema(intl, "edit");
      const parsed = schema.parse(values);
      expect(parsed.zwatchSNSTextTemplate[key].recoverySubject).toBe("");
      expect(parsed.zwatchSNSTextTemplate[key].recoveryTemplate).toBe("");
      expect(
        schema.safeParse({
          zwatchSNSTextTemplate: {
            ...values.zwatchSNSTextTemplate,
            [key]: { ...values.zwatchSNSTextTemplate[key], template: null },
          },
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          zwatchSNSTextTemplate: {
            ...values.zwatchSNSTextTemplate,
            common: {
              ...values.zwatchSNSTextTemplate.common,
              type: ZwatchSNSTextTemplateAlarmType.Alarm,
            },
          },
        }).success,
      ).toBe(false);
    },
  );

  it("keeps HTTP JSON validation", () => {
    const schema = createSnsTextTemplateSchema(intl, "create");

    expect(
      schema.safeParse({
        ...baseValues,
        zwatchSNSTextTemplate: {
          ...baseValues.zwatchSNSTextTemplate,
          common: {
            ...baseValues.zwatchSNSTextTemplate.common,
            applicationPlatformType: Platform.HTTP,
          },
          http: {
            subject: "subject",
            template: "{",
            recoverySubject: "recovery",
            recoveryTemplate: "{}",
          },
        },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "global.field.validator.validJsonParse",
          }),
        ]),
      },
    });
  });

  it("keeps Aliyun SMS template code required validation", () => {
    const schema = createSnsTextTemplateSchema(intl, "create");

    expect(
      schema.safeParse({
        ...baseValues,
        zwatchSNSTextTemplate: {
          ...baseValues.zwatchSNSTextTemplate,
          common: {
            ...baseValues.zwatchSNSTextTemplate.common,
            applicationPlatformType: Platform.AliyunSms,
          },
          aliyunSms: {
            sign: "sign",
            template: "template",
            alarmTemplateCode: "",
            eventTemplate: "event",
            eventTemplateCode: "event-code",
          },
        },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "messageTemplate.field.templateCode.validator.required",
          }),
        ]),
      },
    });
  });

  const platforms = [
    [Platform.Email, "email"],
    [Platform.DingTalk, "dingTalk"],
    [Platform.FeiShu, "feishu"],
    [Platform.WeCom, "wecom"],
    [Platform.HTTP, "http"],
    [Platform.MicrosoftTeams, "microsoftTeams"],
    [Platform.AliyunSms, "aliyunSms"],
  ] as const;

  for (const [platform, key] of platforms) {
    const types =
      platform === Platform.AliyunSms
        ? [ZwatchSNSTextTemplateAlarmType.Alarm]
        : Object.values(ZwatchSNSTextTemplateAlarmType);
    for (const type of types) {
      it(`${platform}/${type} preserves whitespace accepted by baseline required rules`, () => {
        const json =
          platform === Platform.HTTP || platform === Platform.MicrosoftTeams;
        const content =
          platform === Platform.AliyunSms
            ? {
                sign: " ",
                template: " ",
                alarmTemplateCode: " ",
                eventTemplate: " ",
                eventTemplateCode: " ",
              }
            : {
                subject: " ",
                template: json ? "{}" : " ",
                recoverySubject: " ",
                recoveryTemplate: json ? "{}" : " ",
              };
        const values = {
          zwatchSNSTextTemplate: {
            ...baseValues.zwatchSNSTextTemplate,
            common: {
              ...baseValues.zwatchSNSTextTemplate.common,
              applicationPlatformType: platform,
              type,
            },
            [key]: content,
          },
        };
        for (const mode of ["create", "edit"] as const) {
          const schema = createSnsTextTemplateSchema(intl, mode);
          expect(schema.parse(values).zwatchSNSTextTemplate[key]).toEqual(
            content,
          );
          expect(
            schema.safeParse({
              zwatchSNSTextTemplate: {
                ...values.zwatchSNSTextTemplate,
                common: { ...values.zwatchSNSTextTemplate.common, name: " " },
              },
            }).success,
          ).toBe(false);
        }
      });
    }
  }

  it.each([Platform.HTTP, Platform.MicrosoftTeams])(
    "%s still rejects whitespace JSON",
    (platform) => {
      const key = platform === Platform.HTTP ? "http" : "microsoftTeams";
      const values = {
        zwatchSNSTextTemplate: {
          ...baseValues.zwatchSNSTextTemplate,
          common: {
            ...baseValues.zwatchSNSTextTemplate.common,
            applicationPlatformType: platform,
          },
          [key]: {
            subject: " ",
            template: " ",
            recoverySubject: " ",
            recoveryTemplate: " ",
          },
        },
      };
      expect(
        createSnsTextTemplateSchema(intl, "create").safeParse(values),
      ).toMatchObject({
        success: false,
        error: {
          issues: expect.arrayContaining([
            expect.objectContaining({
              message: "global.field.validator.validJsonParse",
            }),
          ]),
        },
      });
    },
  );
});
