import React from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

import type { AccessControlRuleFormValues } from "../schema";
import IpRuleTextArea from "./ip-rule-text-area";

import style from "../style.module.less";

interface IpRuleBulkEditProps {
  form: UseFormReturn<AccessControlRuleFormValues>;
}

export default function IpRuleBulkEdit({ form }: IpRuleBulkEditProps) {
  const intl = useIntl();
  const rule = form.watch("rule");
  const error = form.formState.errors.rule?.message;

  return (
    <>
      <IpRuleTextArea
        value={rule}
        onBlur={() => {
          void form.trigger("rule");
        }}
        onChange={(value) => {
          form.setValue("rule", value, {
            shouldDirty: true,
            shouldValidate: true,
          });
        }}
      />
      {error ? <div className={style.errorMessage}>{error}</div> : null}
      <div className={style.description}>
        {intl.formatMessage(
          {
            id: "virtualization.accessControlRule.ip.num",
            defaultMessage: "已输入 {num} 个 IP",
          },
          {
            num: rule?.filter((item?: string) => !!item?.trim()).length ?? 0,
          },
        )}
      </div>
    </>
  );
}
