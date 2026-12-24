import { FieldStack, InputField, SelectField, SwitchField } from "@zstack/form";
import React, { useMemo } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";
import { useIntl } from "react-intl";

import type { ImportCertificationFormValues } from "./schema";

interface IProps {
  form: UseFormReturn<ImportCertificationFormValues>;
}

export default function SelfSigned({ form }: IProps) {
  const intl = useIntl();
  const customizeCertInfo = useWatch({
    control: form.control,
    name: "customizeCertInfo",
  });

  const options = useMemo(
    () => [
      {
        value: 90,
        label: intl.formatMessage({
          id: "cert.validTime.option.three.months",
          defaultMessage: "Three months",
        }),
      },
      {
        value: 365,
        label: intl.formatMessage({
          id: "cert.validTime.option.one.year",
          defaultMessage: "One year",
        }),
      },
      {
        value: 1095,
        label: intl.formatMessage({
          id: "cert.validTime.option.three.years",
          defaultMessage: "Three years",
        }),
      },
      {
        value: 1825,
        label: intl.formatMessage({
          id: "cert.validTime.option.five.years",
          defaultMessage: "Five years",
        }),
      },
      {
        value: 3650,
        label: intl.formatMessage({
          id: "cert.validTime.option.ten.years",
          defaultMessage: "Ten years",
        }),
      },
    ],
    [intl],
  );

  return (
    <FieldStack>
      <SelectField
        form={form}
        name="validTime"
        label={intl.formatMessage({
          id: "cert.field.validTime",
          defaultMessage: "Validity Period",
        })}
        options={options}
        size="s"
      />
      <SwitchField
        form={form}
        name="httpRedirect"
        label={intl.formatMessage({
          id: "cert.field.httpRedirect",
          defaultMessage: "HTTP Redirect",
        })}
        hint={intl.formatMessage({
          id: "cert.field.httpRedirect.description",
          defaultMessage:
            "When enabled, requests are redirected from HTTP address port 80 to HTTPS address port 443 by default.",
        })}
      />
      <SwitchField
        form={form}
        name="customizeCertInfo"
        label={intl.formatMessage({
          id: "cert.field.customizeCertInfo",
          defaultMessage: "Custom Information",
        })}
      />
      {customizeCertInfo && (
        <FieldStack>
          <InputField
            form={form}
            name="commonName"
            label={intl.formatMessage({
              id: "cert.info.commonName",
              defaultMessage: "公用名称",
            })}
            size="s"
          />
          <InputField
            form={form}
            name="organization"
            label={intl.formatMessage({
              id: "cert.info.companyName",
              defaultMessage: "企业单位名称",
            })}
            size="s"
          />
          <InputField
            form={form}
            name="department"
            label={intl.formatMessage({
              id: "cert.info.department",
              defaultMessage: "部门",
            })}
            size="s"
          />
          <div className="flex flex-row gap-2">
            <div className="mt-[5px] flex w-[120px] text-sm leading-[22px] text-neutral-600">
              {intl.formatMessage({
                id: "cert.info.country",
                defaultMessage: "国家/地区",
              })}
            </div>
            <span className="leading-8">CN</span>
          </div>
          <InputField
            form={form}
            name="province"
            label={intl.formatMessage({
              id: "cert.info.province",
              defaultMessage: "省/自治区/直辖市",
            })}
            size="s"
          />
          <InputField
            form={form}
            name="city"
            label={intl.formatMessage({
              id: "cert.info.city",
              defaultMessage: "城市",
            })}
            size="s"
          />
          <InputField
            form={form}
            name="email"
            label={intl.formatMessage({
              id: "cert.info.email",
              defaultMessage: "电子邮箱",
            })}
            size="s"
          />
        </FieldStack>
      )}
    </FieldStack>
  );
}
