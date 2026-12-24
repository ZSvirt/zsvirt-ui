import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { HostVO as IHost } from "@zstack/zsphere-types/graphql";
import { getModifedValues, formatResourceName } from "@zstack/zsphere-utils";
import { usePersistFn } from "ahooks";
import type { FC } from "react";
import React, { useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import BasicConfig from "../create/basic-config";
import FormContext from "../create/context";
import OtherConfig from "../create/other-config";
import {
  createHostEditConfigSchema,
  type HostEditConfigFormValues,
} from "../create/schema";

const editHostConfig = gql`
  mutation editHostConfig($input: EditHostConfigInput!) {
    editHostConfig(input: $input) {
      actionId
    }
  }
`;

const Action: FC<IActionWrapperProps<IHost>> = ({
  visible,
  setVisible,
  selectedList,
  refetch,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const current = useMemo<Partial<IHost>>(
    () => selectedList?.[0] ?? {},
    [selectedList],
  );

  const title = intl.formatMessage({
    id: "edit.config",
    defaultMessage: "Modify Configuration",
  });

  const defaultValues = useMemo<HostEditConfigFormValues>(
    () => ({
      name: current.name ?? "",
      description: current.description ?? "",
      iommu: current.hostIommu?.state === "Enabled",
      ept: Boolean(current.hostSystemInfo?.ept),
    }),
    [current],
  );

  const schema = useMemo(
    () => createHostEditConfigSchema(intl, current.name),
    [current.name, intl],
  );

  const form = useForm<HostEditConfigFormValues>({
    defaultValues,
    resolver: zodResolver(schema),
    mode: "onBlur",
  });

  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const formContextValue = useMemo(() => ({ eptVisible: true }), []);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const onOk = usePersistFn((currentValues: HostEditConfigFormValues) => {
    const payload = getModifedValues(defaultValues, currentValues);
    payload.uuid = current.uuid;

    doAction({
      mutation: editHostConfig,
      payload,
      name: title,
      total: 1,
      type: "HostVO",
      onFinish: () => {
        refetch?.();
      },
    });
  });

  return (
    <DialogForm
      form={dialogForm}
      title={title}
      visible={visible}
      setVisible={setVisible}
      widthClassName="w-200"
      onOk={onOk}
      onCancel={() => setVisible(false)}
      resourceName={formatResourceName(selectedList, intl)}
    >
      <FormContext.Provider value={formContextValue}>
        <Form {...form}>
          <BasicConfig form={form} />
          <OtherConfig form={form} />
        </Form>
      </FormContext.Provider>
    </DialogForm>
  );
};

export default Action;
