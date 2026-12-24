import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { ResourceCapacity } from "@zstack/zsphere-components";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { Cluster as ICluster } from "@zstack/zsphere-types/graphql";
import { formatResourceName } from "@zstack/zsphere-utils";
import type { FC } from "react";
import React, { useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  buildClusterResourceConfigList,
  createClusterConfigSchema,
  createClusterConfigValuesFromResource,
  getChangedClusterResourceFields,
  type ClusterConfigFormValues,
} from "../../../action/schema";
import ResourceConfig from "../../../create/advanced-config/resource-config";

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

const Action: FC<IActionWrapperProps<ICluster> & IProps> = ({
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
      id: "cluster.exceedingAllocation",
      defaultMessage: "Cluster Overcommit",
    })}`;

  const defaultValues = useMemo(
    () => createClusterConfigValuesFromResource(current),
    [current],
  );
  const formSchema = useMemo(
    () =>
      createClusterConfigSchema(intl, {
        originName: current.name,
        validateNetwork: false,
        validateReservedMemory: false,
      }),
    [current.name, intl],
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
    const changedFields = getChangedClusterResourceFields(
      values,
      defaultValues,
    ).filter((field) =>
      ["hostCpuOverProvisioningRatio", "memoryOverProvisioning"].includes(
        field,
      ),
    );

    doAction({
      mutation: modifyClusterConfig,
      payload: {
        clusterUuid: current.uuid,
        resourceConfigList: buildClusterResourceConfigList(
          values,
          changedFields,
        ),
      },
      name: title,
      total: 1,
      type: "Cluster",
    });
  };

  const alertMessage = useMemo(() => {
    return (
      <>
        <span>
          {intl.formatMessage({
            id: "cluster.exceedingAllocation.modal.info",
            defaultMessage:
              "Set the CPU and memory overcommit ratios in this cluster to improve compute resource utilization. For more information, see ",
          })}
        </span>
        <ResourceCapacity.Rule showCPU showMemory />
      </>
    );
  }, [intl]);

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
      alertType="info"
      alertMessage={alertMessage}
      resourceName={formatResourceName(selectedList, intl)}
    >
      <Form {...form}>
        <div className={style.form}>
          <ResourceConfig form={form} />
        </div>
      </Form>
    </DialogForm>
  );
};

export default Action;
