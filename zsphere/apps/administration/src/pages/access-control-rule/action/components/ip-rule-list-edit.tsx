import { Button, Input } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { AccessControlRuleType } from "@zstack/zsphere-types";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

import type { AccessControlRuleFormValues } from "../schema";

import style from "../style.module.less";

interface IpRuleListEditProps {
  form: UseFormReturn<AccessControlRuleFormValues>;
}

export default function IpRuleListEdit({ form }: IpRuleListEditProps) {
  const intl = useIntl();
  const rule = form.watch("rule");
  const controlStrategy = form.watch("controlStrategy");
  const maxRuleCount = 100;
  const errors = form.formState.errors.rule;
  const listError = Array.isArray(errors) ? undefined : errors?.message;

  const updateRule = (nextRule: string[]) => {
    form.setValue("rule", nextRule, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  return (
    <>
      {rule.map((value, index) => {
        const fieldError = Array.isArray(errors)
          ? errors[index]?.message
          : undefined;

        return (
          <div key={index} className={style.ipInputWrapper}>
            <div className={style.ipInputRow}>
              <Input
                className={style["width-320"]}
                value={value}
                onBlur={() => {
                  void form.trigger("rule");
                }}
                onChange={(event) => {
                  const nextRule = [...rule];
                  nextRule[index] = event.target.value;
                  updateRule(nextRule);
                }}
              />
              {rule.length > 1 && (
                <Icon
                  className={style.trash}
                  type="trash"
                  onClick={() => {
                    updateRule(
                      rule.filter((_, ruleIndex) => ruleIndex !== index),
                    );
                  }}
                />
              )}
            </div>
            {fieldError ? (
              <div className={style.errorMessage}>{fieldError}</div>
            ) : null}
          </div>
        );
      })}
      <Button
        variant="link"
        className={style.addBtn}
        icon={<Icon type="plus" />}
        onClick={() => updateRule([...rule, ""])}
      >
        {controlStrategy === AccessControlRuleType.REJECT
          ? intl.formatMessage({
              id: "add.ip.blacklist",
              defaultMessage: "添加 IP 黑名单",
            })
          : intl.formatMessage({
              id: "add.ip.whitelist",
              defaultMessage: "添加 IP 白名单",
            })}
        {` (${rule.length}/${maxRuleCount})`}
      </Button>
      {listError ? <div className={style.errorMessage}>{listError}</div> : null}
    </>
  );
}
