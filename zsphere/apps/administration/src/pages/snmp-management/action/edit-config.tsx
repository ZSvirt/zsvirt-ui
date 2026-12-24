import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { SnmpAgent } from "@zstack/zsphere-types/graphql";
import React from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";
import { z } from "zod";

import { Config, VersionType } from "../create/basic-config";
import {
  createSnmpAgentConfigSchema,
  type SnmpAgentConfigFormValues,
} from "../create/schema";

const updateSnmpAgent = gql`
  mutation updateSnmpAgent($input: UpdateSnmpAgentInput!) {
    updateSnmpAgent(input: $input) {
      actionId
    }
  }
`;

export interface IProps {}

const Action: React.FC<IActionWrapperProps<SnmpAgent> & IProps> = ({
  visible,
  setVisible,
  refetch,
  selectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const title = intl.formatMessage({
    id: "edit.config",
    defaultMessage: "Modify Configuration",
  });

  const current = React.useMemo(() => selectedList?.[0], [selectedList]);
  const formSchema = React.useMemo(
    () => createSnmpAgentConfigSchema(intl),
    [intl],
  );

  const initialValues = React.useMemo<SnmpAgentConfigFormValues>(
    // 初始配置校验接口字段；v3 密码仅在提交时校验，不从接口回填。
    () =>
      z.object(formSchema.shape).parse({
        port: current?.port,
        version: current?.version,
        readCommunity: current?.readCommunity ?? undefined,
        userName: current?.userName ?? undefined,
        authAlgorithmSwitch: !!current?.authAlgorithm,
        authAlgorithm: current?.authAlgorithm ?? undefined,
        privacyAlgorithmSwitch: !!current?.privacyAlgorithm,
        privacyAlgorithm: current?.privacyAlgorithm ?? undefined,
      }),
    [current, formSchema],
  );
  const form = useForm<SnmpAgentConfigFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);

  React.useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, initialValues, visible]);

  const onOk = async (value: SnmpAgentConfigFormValues) => {
    const payload =
      value.version === VersionType.v2c
        ? { readCommunity: value.readCommunity }
        : {
            userName: value.userName,
            ...(value.authAlgorithmSwitch
              ? {
                  authAlgorithm: value.authAlgorithm,
                  authPassword: value.authPassword,
                  ...(value.privacyAlgorithmSwitch
                    ? {
                        privacyAlgorithm: value.privacyAlgorithm,
                        privacyPassword: value.privacyPassword,
                      }
                    : {}),
                }
              : {}),
          };

    await doAction({
      mutation: updateSnmpAgent,
      payload: {
        ...payload,
        port: value.port,
        version: value.version,
        uuid: current?.uuid,
      },
      type: "SnmpAgent",
      name: title,
      total: 1,
      onFinish: () => {
        refetch?.();
      },
    });
  };

  return (
    <DialogForm
      visible={visible}
      onOk={onOk}
      form={dialogForm}
      setVisible={setVisible}
      title={title}
    >
      <Form {...form}>
        <Config form={form} />
      </Form>
    </DialogForm>
  );
};

export default Action;
