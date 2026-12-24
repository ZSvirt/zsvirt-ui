import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import {
  FieldStack,
  InputField,
  RadioGroupField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { AccessControlRuleType } from "@zstack/zsphere-types";
import type { AccessControlRule as IAccessControlRule } from "@zstack/zsphere-types/graphql";
import { pick } from "lodash-es";
import React, { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { useAccessControlRuleType } from "../hook";
import IpRuleEdit from "./components/ip-rule-edit";
import {
  createAccessControlRuleSchema,
  filterRuleList,
  InputType,
  type AccessControlRuleFormValues,
} from "./schema";

import style from "./style.module.less";

const addAccessControlRule = gql`
  mutation addAccessControlRule($input: AddAccessControlRuleInput!) {
    addAccessControlRule(input: $input) {
      actionId
    }
  }
`;

export interface IProps {}

const Action: React.FC<IActionWrapperProps<IAccessControlRule> & IProps> = ({
  visible,
  setVisible,
  refetch,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const { accessControlRuleTypeList } = useAccessControlRuleType();

  const title = intl.formatMessage({
    id: "virtualization.accessControlRule.action.add.accessControlRule",
    defaultMessage: "Add IP Allowlist/Blocklist",
  });

  const defaultValues = useMemo<AccessControlRuleFormValues>(
    () => ({
      name: "",
      description: undefined,
      rule: [""],
      inputType: InputType.Individually,
      controlStrategy: AccessControlRuleType.REJECT,
    }),
    [],
  );
  const formSchema = useMemo(() => createAccessControlRuleSchema(intl), [intl]);
  const form = useForm<AccessControlRuleFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onChange",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  const onOk = (value: AccessControlRuleFormValues) => {
    doAction({
      mutation: addAccessControlRule,
      payload: {
        ...pick(value, ["name", "description", "controlStrategy"]),
        rule: filterRuleList(value.rule).join(","),
      },
      name: title,
      total: 1,
      onFinish: () => {
        refetch?.();
      },
    });
  };

  return (
    <DialogForm
      className={style.addModal}
      visible={visible}
      onOk={onOk}
      form={dialogForm}
      setVisible={setVisible}
      title={title}
    >
      <Form {...form}>
        <FieldStack>
          <InputField
            form={form}
            name="name"
            label={intl.formatMessage({ id: "name", defaultMessage: "名称" })}
            required
            className={style["width-320"]}
          />
          <TextareaField
            form={form}
            name="description"
            label={intl.formatMessage({
              id: "description",
              defaultMessage: "简介",
            })}
            className={style["width-320"]}
            rows={3}
            maxLength={256}
            showCount
          />
          <RadioGroupField
            form={form}
            name="controlStrategy"
            label={intl.formatMessage({
              id: "virtualization.accessControlRule.field.controlStrategy",
              defaultMessage: "类型",
            })}
            options={accessControlRuleTypeList.map((it) => ({
              value: it.value,
              label: it.label,
            }))}
          />
          <IpRuleEdit form={form} />
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default Action;
