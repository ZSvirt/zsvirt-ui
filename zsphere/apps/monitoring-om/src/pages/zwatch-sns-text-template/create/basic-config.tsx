import { Checkbox, Input, RadioGroup, Select } from "@zstack/design";
import { TextareaField } from "@zstack/form";
import React, { useMemo } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import { Platform, ZwatchSNSTextTemplateAlarmType } from "../constant";
import { translateAlarmType, translateAlarmTypePlatform } from "../helper";
import { useGetPlatformList } from "../hook";
import {
  EmailContent,
  DingTalkContent,
  MicrosoftTeamsContent,
  AliyunSmsContent,
  HttpContent,
  WeComContent,
  FeiShuContent,
} from "./platform-content";
import type { SnsTextTemplateFormValues } from "./schema";
import {
  createFormValueAdapter,
  TemplateFormItem as Item,
} from "./template-form-item";

import styles from "./style.module.less";

const FormCheckbox = React.forwardRef<
  HTMLButtonElement,
  {
    checked?: boolean;
    onChange?: (checked: boolean) => void;
    label?: React.ReactNode;
    disabled?: boolean;
    className?: string;
  }
>(({ checked, onChange, label, ...rest }, ref) => {
  const id = React.useId();
  return (
    <div className="flex items-center">
      <Checkbox
        ref={ref}
        id={id}
        checked={checked}
        onCheckedChange={(val) => onChange?.(val === true)}
        {...rest}
      />
      {label && (
        <label
          htmlFor={id}
          className="cursor-pointer pl-2 text-sm !text-neutral-700"
        >
          {label}
        </label>
      )}
    </div>
  );
});
FormCheckbox.displayName = "FormCheckbox";

interface SectionCardProps {
  title: React.ReactNode;
  children: React.ReactNode;
}

const SectionCard: React.FC<SectionCardProps> = ({ title, children }) => (
  <div className="mb-5 last:mb-0">
    <div className="mb-3 flex items-center text-sm font-normal text-neutral-700">
      <span className="bg-theme-400 mr-2 h-3 w-1" />
      {title}
    </div>
    <div className="pl-3">{children}</div>
  </div>
);

interface IProps {
  form: UseFormReturn<SnsTextTemplateFormValues>;
  init: SnsTextTemplateFormValues | null;
}

const BasicConfig: React.FC<IProps> = ({ form, init }) => {
  const intl = useIntl();
  const platform =
    form.watch("zwatchSNSTextTemplate.common.applicationPlatformType") ??
    Platform.Email;
  const alarmType =
    form.watch("zwatchSNSTextTemplate.common.type") ??
    ZwatchSNSTextTemplateAlarmType.Alarm;
  const isResourceAlarm = alarmType === ZwatchSNSTextTemplateAlarmType.Alarm;
  const platformList = useGetPlatformList();
  const formAdapter = useMemo(() => createFormValueAdapter(form), [form]);
  const isBasicLicense = false;

  const contentEl = useMemo(() => {
    const map = {
      [Platform.Email]: () => (
        <EmailContent
          isResourceAlarm={isResourceAlarm}
          formInstance={formAdapter}
        />
      ),
      [Platform.DingTalk]: () => (
        <DingTalkContent
          isResourceAlarm={isResourceAlarm}
          formInstance={formAdapter}
          init={init}
        />
      ),
      [Platform.MicrosoftTeams]: () => (
        <MicrosoftTeamsContent
          isResourceAlarm={isResourceAlarm}
          formInstance={formAdapter}
          init={init}
        />
      ),
      [Platform.FeiShu]: () => (
        <FeiShuContent
          isResourceAlarm={isResourceAlarm}
          formInstance={formAdapter}
          init={init}
        />
      ),
      [Platform.WeCom]: () => (
        <WeComContent
          isResourceAlarm={isResourceAlarm}
          formInstance={formAdapter}
          init={init}
        />
      ),
      [Platform.HTTP]: () => (
        <HttpContent
          isResourceAlarm={isResourceAlarm}
          formInstance={formAdapter}
          init={init}
        />
      ),
      [Platform.AliyunSms]: () => (
        <AliyunSmsContent formInstance={formAdapter} />
      ),
    };
    return map?.[platform]?.();
  }, [formAdapter, init, isResourceAlarm, platform]);

  const platformOptions = platformList.map((it) => ({
    value: it.value,
    label: it.lable,
  }));

  return (
    <>
      <SectionCard
        title={intl.formatMessage({
          id: "basic.info",
          defaultMessage: "Basic Info",
        })}
      >
        <Item
          label={intl.formatMessage({ id: "name", defaultMessage: "Name" })}
          icon="info"
          iconTooltip={
            <ReactMarkdown>
              {intl.formatMessage({
                id: "messageTemplate.field.name.tooltip",
                defaultMessage: `### Alarm Message Template

1. A message template specifies the text of a resource alarm message or event alarm message sent to an SNS system.
2. By default, the system provides an alarm message template and a recovery message template. If you did not create one, the default templates will be used.
3. You can create multiple message templates but make only one of them as default. Alarm messages are sent by using the format specified in the default template.`,
              })}
            </ReactMarkdown>
          }
          name={["zwatchSNSTextTemplate", "common", "name"]}
          required
        >
          <Input className={styles["width-400"]} />
        </Item>

        <TextareaField
          form={form}
          label={intl.formatMessage({
            id: "description",
            defaultMessage: "Description",
          })}
          name="zwatchSNSTextTemplate.common.description"
          rows={4}
          limit={256}
          size="l"
        />
      </SectionCard>

      <SectionCard
        title={intl.formatMessage({
          id: "template.info",
          defaultMessage: "Template Information",
        })}
      >
        <Item
          label={intl.formatMessage({
            id: "type",
            defaultMessage: "Type",
          })}
          icon="info"
          iconTooltip={
            <ReactMarkdown>
              {isBasicLicense
                ? intl.formatMessage({
                    id: "messageTemplate.field.type.tooltip.basic",
                    defaultMessage: "### Type\n\nBy using a message template, you can send messages in unified formats to endpoints.\n\n1. To create an Email message template, follow the Text syntax.\n2. To create a HTTP Application message template, follow the JSON syntax.\n3. To create a SMS message template, you need to apply for third-party SMS signatures templates in advance. Currently, you can use Alibaba Cloud SMS service. Any template changes require re-applying through the third-party service.",
                  })
                : intl.formatMessage({
                    id: "messageTemplate.field.type.tooltip.advanced",
                    defaultMessage: "### Type\n\nBy using a message template, you can send messages in unified formats to endpoints.\n\n1. To create an Email or Lark message template, follow the Text syntax.\n2. To create a DingTalk or WeCom message template, follow the Markdown syntax.\n3. To create a HTTP Application message template, follow the JSON syntax.\n4. To create a Microsoft Teams message template, follow the Webhook syntax requirements listed on the Microsoft Teams official website.\n5. To create a SMS message template, you need to apply for third-party SMS signatures templates in advance. Currently, you can use Alibaba Cloud SMS service. Any template changes require re-applying through the third-party service.",
                  })}
            </ReactMarkdown>
          }
        >
          {init ? (
            translateAlarmTypePlatform(
              intl,
              init?.zwatchSNSTextTemplate?.common
                ?.applicationPlatformType as Platform,
            )
          ) : (
            <div>
              <Item
                name={[
                  "zwatchSNSTextTemplate",
                  "common",
                  "applicationPlatformType",
                ]}
                changePropName="onValueChange"
              >
                <Select
                  options={platformOptions}
                  className={styles["width-160"]}
                />
              </Item>
              {[
                Platform.AliyunSms,
                Platform.DingTalk,
                Platform.FeiShu,
              ].includes(platform) ? (
                <div className={styles.captionSms}>
                  <div className={styles.content}>
                    <ReactMarkdown>
                      {platform === Platform.AliyunSms
                        ? intl.formatMessage({
                            id: "messageTemplate.field.applicationPlatformTypeAliyunSms.tips",
                            defaultMessage: "1. Apply for and obtain a third-party SMS signature.\n2. Apply for and obtain a third-party SMS template according to the following alarm message text example.",
                          })
                        : intl.formatMessage({
                            id: "messageTemplate.field.applicationPlatformType.DingTalk.tips",
                            defaultMessage: "If you set Custom Keywords as the robot security setting, make sure alarm messages must contain the keyword \"Alarm\", so to be sent successfully.",
                          })}
                    </ReactMarkdown>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </Item>
        {platform === Platform.AliyunSms ? (
          <Item
            label={intl.formatMessage({
              id: "signature.name",
              defaultMessage: "Signature",
            })}
            name={
              init ? undefined : ["zwatchSNSTextTemplate", "aliyunSms", "sign"]
            }
            required={!init}
          >
            {init ? (
              init?.zwatchSNSTextTemplate?.aliyunSms?.sign
            ) : (
              <Input className={styles["width-400"]} />
            )}
          </Item>
        ) : null}

        {platform !== Platform.AliyunSms && (
          <Item
            label={intl.formatMessage({
              id: "alarmType",
              defaultMessage: "Alarm Type",
            })}
            name={
              init ? undefined : ["zwatchSNSTextTemplate", "common", "type"]
            }
            changePropName="onValueChange"
          >
            {init ? (
              translateAlarmType(
                intl,
                init?.zwatchSNSTextTemplate?.common
                  ?.type as ZwatchSNSTextTemplateAlarmType,
              )
            ) : (
              <RadioGroup
                options={[
                  {
                    value: ZwatchSNSTextTemplateAlarmType.Alarm,
                    label: intl.formatMessage({
                      id: "resourceAlert",
                      defaultMessage: "Resource Alarm",
                    }),
                  },
                  {
                    value: ZwatchSNSTextTemplateAlarmType.Event,
                    label: intl.formatMessage({
                      id: "eventAlert",
                      defaultMessage: "Event Alarm",
                    }),
                  },
                ]}
              />
            )}
          </Item>
        )}
        {platform === Platform.DingTalk ? (
          <div className={styles.caption}>
            <span className="pt-1">
              {intl.formatMessage({
                id: "messageTemplate.field.applicationPlatformTypeDingtalk.tips",
                defaultMessage: "To create an alarm message template of the DingTalk type, follow the Markdown syntax. Currently, DingTalk only supports a subset of Markdown syntax.",
              })}
            </span>
          </div>
        ) : null}
        {contentEl}
        <Item
          label={intl.formatMessage({
            id: "default.template",
            defaultMessage: "Default Template",
          })}
          style={{ marginBottom: 0 }}
        >
          <Item
            name={["zwatchSNSTextTemplate", "common", "defaultTemplate"]}
            valuePropName="checked"
          >
            <FormCheckbox
              label={intl.formatMessage({
                id: "set.as.default.template.info",
                defaultMessage: "Make Default",
              })}
            />
          </Item>
        </Item>
      </SectionCard>
    </>
  );
};

export default BasicConfig;
