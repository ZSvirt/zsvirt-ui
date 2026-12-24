import { RadioGroupField } from "@zstack/form";
import { useEffect, useRef } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import {
  filterRuleList,
  InputType,
  type AccessControlRuleFormValues,
} from "../schema";
import IpRuleBulkEdit from "./ip-rule-bulk-edit";
import IpRuleListEdit from "./ip-rule-list-edit";

import style from "../style.module.less";

interface IpRuleEditProps {
  form: UseFormReturn<AccessControlRuleFormValues>;
}

export default function IpRuleEdit({ form }: IpRuleEditProps) {
  const intl = useIntl();
  const inputType = form.watch("inputType");
  const rule = form.watch("rule");
  const prevInputTypeRef = useRef(inputType);

  useEffect(() => {
    if (prevInputTypeRef.current === inputType) {
      return;
    }

    prevInputTypeRef.current = inputType;

    const nextRule = filterRuleList(rule);
    if (
      nextRule.length !== rule.length ||
      nextRule.some((item, index) => item !== rule[index])
    ) {
      form.setValue("rule", nextRule, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }, [form, inputType, rule]);

  return (
    <>
      <RadioGroupField
        form={form}
        name="inputType"
        label={intl.formatMessage({
          id: "virtualization.accessControlRule.ip",
          defaultMessage: "IP Address",
        })}
        required
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.accessControlRule.field.ip.adress.tooltip",
              defaultMessage:
                "### IP Address\nSupport input fixed IP address, IP address range, or IP/mask format, with multiple inputs separated by commas.",
            })}
          </ReactMarkdown>
        }
        options={[
          {
            value: InputType.Individually,
            label: intl.formatMessage({
              id: "add.individually",
              defaultMessage: "逐个添加",
            }),
          },
          {
            value: InputType.InBulk,
            label: intl.formatMessage({
              id: "add.in.bulk",
              defaultMessage: "批量添加",
            }),
          },
        ]}
      />
      <div className={style.ipRuleEditor}>
        {inputType === InputType.Individually ? (
          <IpRuleListEdit form={form} />
        ) : (
          <IpRuleBulkEdit form={form} />
        )}
      </div>
    </>
  );
}
