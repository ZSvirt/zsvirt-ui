import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import {
  FieldStack,
  InputField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { AccessControlRuleType } from "@zstack/zsphere-types";
import type { AccessControlRule as IAccessControlRule } from "@zstack/zsphere-types/graphql";
import { formatResourceName } from "@zstack/zsphere-utils";
import _ from "lodash-es";
import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { useAccessControlRuleType } from "../hook";
import IpRuleEdit from "./components/ip-rule-edit";
import {
  createModifyAccessControlRuleSchema,
  filterRuleList,
  InputType,
  type AccessControlRuleFormValues,
} from "./schema";

import style from "./style.module.less";

const updateAccessControlRule = gql`
  mutation updateAccessControlRule($input: UpdateAccessControlRuleInput!) {
    updateAccessControlRule(input: $input) {
      actionId
    }
  }
`;

export interface IProps {}

const Action: React.FC<IActionWrapperProps<IAccessControlRule> & IProps> = ({
  visible,
  setVisible,
  refetch,
  selectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const title = intl.formatMessage({
    id: "virtualization.accessControlRule.action.modify.accessControlRule",
    defaultMessage: "Modify Configuration",
  });

  const { accessControlRuleTypeMap } = useAccessControlRuleType();

  const current = useMemo(() => selectedList?.[0] ?? {}, [selectedList]);

  const initialValues = useMemo<AccessControlRuleFormValues>(
    () => ({
      name: current?.name ?? "",
      description: current?.description ?? "",
      controlStrategy: current?.strategy ?? AccessControlRuleType.REJECT,
      rule: current?.rule?.split(",") ?? [""],
      inputType: InputType.Individually,
    }),
    [current],
  );
  const formSchema = useMemo(
    () => createModifyAccessControlRuleSchema(intl),
    [intl],
  );
  const form = useForm<AccessControlRuleFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);

  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, initialValues, visible]);

  const onOk = (value: AccessControlRuleFormValues) => {
    doAction({
      mutation: updateAccessControlRule,
      payload: {
        ..._.pick(value, ["name", "description"]),
        rule: filterRuleList(value.rule).join(","),
        uuid: current?.uuid,
      },
      type: "AccessControlRule",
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
      resourceName={formatResourceName(selectedList, intl)}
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
          <div className="flex min-h-8 flex-row items-center gap-2">
            <div className="box-border flex h-min w-40 min-w-40 items-center gap-1 text-sm text-neutral-600">
              {intl.formatMessage({
                id: "virtualization.accessControlRule.field.controlStrategy",
                defaultMessage: "类型",
              })}
            </div>
            <div className="flex min-h-8 items-center">
              {accessControlRuleTypeMap.get(current.strategy)}
            </div>
          </div>
          <IpRuleEdit form={form} />
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default Action;
