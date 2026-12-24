import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { Cluster as ICluster } from "@zstack/zsphere-types/graphql";
import { formatResourceName } from "@zstack/zsphere-utils";
import React, { useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import AdvancedConfig from "../../create/advanced-config";
import {
  buildClusterResourceConfigList,
  createClusterConfigSchema,
  createClusterConfigValuesFromResource,
  getChangedClusterResourceFields,
  type ClusterConfigFormValues,
} from "../schema";
import BasicConfig from "./basic-config";

import style from "./style.module.less";

const modifyClusterConfig = gql`
  mutation modifyClusterConfig($input: ModifyClusterConfigInput!) {
    modifyClusterConfig(input: $input) {
      actionId
    }
  }
`;

export const useInitialValues = () => {
  return {};
};

export interface IProps {
  title?: string;
  width?: number;
}

const isChanged = <T extends keyof ClusterConfigFormValues>(
  values: ClusterConfigFormValues,
  defaultValues: ClusterConfigFormValues,
  key: T,
) =>
  JSON.stringify(values[key] ?? null) !==
  JSON.stringify(defaultValues[key] ?? null);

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
    intl.formatMessage({
      id: "virtualization.cluster.modifyConfig",
      defaultMessage: "Modify Configuration",
    });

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
    mode: "onChange",
  });

  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const buildParams = (values: ClusterConfigFormValues) => {
    const changedResourceFields = getChangedClusterResourceFields(
      values,
      defaultValues,
    );

    return {
      ...(isChanged(values, defaultValues, "name")
        ? { name: values.name }
        : {}),
      ...(isChanged(values, defaultValues, "description")
        ? { description: values.description }
        : {}),
      ...(isChanged(values, defaultValues, "displayNetworkCidr")
        ? { displayNetworkCidr: values.displayNetworkCidr }
        : {}),
      ...(isChanged(values, defaultValues, "migrateNetworkCidr")
        ? { migrateNetworkCidr: values.migrateNetworkCidr }
        : {}),
      ...(isChanged(values, defaultValues, "cpuMode")
        ? { cpuMode: values.cpuMode }
        : {}),
      ...(isChanged(values, defaultValues, "checkCpuModel")
        ? { checkCpuModel: String(values.checkCpuModel) }
        : {}),
      clusterUuid: current.uuid,
      resourceConfigList: buildClusterResourceConfigList(
        values,
        changedResourceFields,
      ),
    };
  };

  const submitHandle = async (values: ClusterConfigFormValues) => {
    doAction({
      mutation: modifyClusterConfig,
      payload: buildParams(values),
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
      widthClassName="w-200"
      onCancel={() => setVisible(false)}
      onOk={submitHandle}
      className={style["create-modal"]}
      resourceName={formatResourceName(selectedList, intl)}
    >
      <Form {...form}>
        <div className={style.form}>
          <BasicConfig form={form} selectedList={selectedList} />

          <AdvancedConfig
            form={form}
            resource={current}
            requireDisplayNetworkCidr={Boolean(current.displayNetworkCidr)}
            requireMigrateNetworkCidr={Boolean(current.migrateNetworkCidr)}
          />
        </div>
      </Form>
    </DialogForm>
  );
};

export default Action;
