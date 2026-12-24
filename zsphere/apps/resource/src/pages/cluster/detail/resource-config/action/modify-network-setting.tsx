import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { Cluster as ICluster } from "@zstack/zsphere-types/graphql";
import { formatResourceName } from "@zstack/zsphere-utils";
import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createClusterConfigSchema,
  createClusterConfigValuesFromResource,
  type ClusterConfigFormValues,
} from "../../../action/schema";
import NetworkSetting from "../../../create/advanced-config/network-setting";

import style from "./style.module.less";

const modifyClusterConfig = gql`
  mutation modifyClusterConfig($input: ModifyClusterConfigInput!) {
    modifyClusterConfig(input: $input) {
      actionId
    }
  }
`;

export interface IProps {
  title?: string;
  width?: number;
}

const Action: React.FC<IActionWrapperProps<ICluster> & IProps> = ({
  title: _title,
  visible,
  setVisible,
  selectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const current = useMemo(() => selectedList?.[0] ?? {}, [selectedList]);

  const title =
    _title ||
    `${intl.formatMessage({
      id: "change",
    })}${intl.formatMessage({
      id: "cluster.network",
      defaultMessage: "Cluster Network",
    })}`;

  const defaultValues = useMemo(
    () => createClusterConfigValuesFromResource(current),
    [current],
  );
  const formSchema = useMemo(
    () =>
      createClusterConfigSchema(intl, {
        originName: current.name,
        requireDisplayNetworkCidr: Boolean(current.displayNetworkCidr),
        requireMigrateNetworkCidr: Boolean(current.migrateNetworkCidr),
        validateOverProvision: false,
        validateReservedMemory: false,
      }),
    [
      current.displayNetworkCidr,
      current.migrateNetworkCidr,
      current.name,
      intl,
    ],
  );
  const form = useForm<ClusterConfigFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const submitHandle = async (values: ClusterConfigFormValues) => {
    doAction({
      mutation: modifyClusterConfig,
      payload: {
        ...(values.displayNetworkCidr !== defaultValues.displayNetworkCidr
          ? { displayNetworkCidr: values.displayNetworkCidr }
          : {}),
        ...(values.migrateNetworkCidr !== defaultValues.migrateNetworkCidr
          ? { migrateNetworkCidr: values.migrateNetworkCidr }
          : {}),
        clusterUuid: current.uuid,
        resourceConfigList: [],
      },
      name: title,
      total: 1,
      type: "Cluster",
    });
  };

  return (
    <DialogForm
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      title={title}
      widthClassName="w-150"
      onCancel={() => setVisible(false)}
      onOk={submitHandle}
      className={style["create-modal"]}
      resourceName={formatResourceName(selectedList, intl)}
    >
      <Form {...form}>
        <div className={style.form}>
          <NetworkSetting
            form={form}
            requireDisplayNetworkCidr={Boolean(current.displayNetworkCidr)}
            requireMigrateNetworkCidr={Boolean(current.migrateNetworkCidr)}
          />
        </div>
      </Form>
    </DialogForm>
  );
};

export default Action;
