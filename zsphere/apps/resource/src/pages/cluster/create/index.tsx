import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import ModalZSV from "@zstack/virtualization-resource/src/pages/vm/create/components/modal-form";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  ClusterGlobalConfig,
  Zone as IZone,
} from "@zstack/zsphere-types/graphql";
import { genUuid } from "@zstack/zsphere-utils";
import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  buildClusterResourceConfigList,
  createClusterConfigDefaultValues,
  createClusterConfigSchema,
  type ClusterConfigFormValues,
  unitValueToSeconds,
} from "../action/schema";
import AdvancedConfig from "./advanced-config";
import BasicConfig from "./basic-config";
import DrsConfig from "./drs-config";

import style from "./style.module.less";

const createCluster = gql`
  mutation createCluster($input: CreateClusterInput!) {
    createCluster(input: $input) {
      actionId
    }
  }
`;


export const useInitialValues = createClusterConfigDefaultValues;

export interface IProps {
  title?: string;
}

const CreateCluster: React.FC<
  IActionWrapperProps<IZone & { __typename: string }> & IProps
> = ({ title: _title, visible, setVisible, selectedList, source, refetch }) => {
  const intl = useIntl();
  const doAction = useAction();


  const title =
    _title ||
    intl.formatMessage({
      id: "virtualization.cluster.create",
      defaultMessage: "New Cluster",
    });

  const zone = useMemo(() => {
    const current = selectedList?.[0] ?? source ?? {};

    if (current.__typename === "Zone") {
      return { uuid: current.uuid, name: current.name };
    }
  }, [selectedList, source]);

  const defaultValues = useMemo<ClusterConfigFormValues>(
    () => ({
      ...createClusterConfigDefaultValues(),
      description: undefined,
      cpuUsedPercentThreshold: undefined,
      memoryUsedPercentThreshold: undefined,
      zoneUuid: zone?.uuid ?? "",
    }),
    [zone?.uuid],
  );

  const formSchema = useMemo(
    () => createClusterConfigSchema(intl, { requireZone: !zone?.uuid }),
    [intl, zone?.uuid],
  );

  const form = useForm<ClusterConfigFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    // Match the original form: blur-only validation can move the next click target.
    mode: "onChange",
  });

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const buildParams = (values: ClusterConfigFormValues) => {
    const automationLevel = values.enabledStatus
      ? values.automationLevel
      : "closed";

    const thresholds = [];

    if (
      values.cpuUsedPercentThreshold !== undefined &&
      values.cpuUsedPercentThreshold !== ""
    ) {
      thresholds.push({
        operator: ">=",
        thresholdName: "cpuUsedPercentThreshold",
        thresholdValue: String(values.cpuUsedPercentThreshold),
      });
    }

    if (
      values.memoryUsedPercentThreshold !== undefined &&
      values.memoryUsedPercentThreshold !== ""
    ) {
      thresholds.push({
        operator: ">=",
        thresholdName: "memoryUsedPercentThreshold",
        thresholdValue: String(values.memoryUsedPercentThreshold),
      });
    }

    const drsConfig = values.enabledStatus
      ? {
          name: `DRS-${genUuid()}`,
          thresholdDuration: unitValueToSeconds(values.thresholdDuration) ?? 0,
          thresholds,
          defaultEnable: true,
          automationLevel,
        }
      : undefined;

    const globalConfigList: ClusterGlobalConfig[] = [];

    return {
      name: values.name,
      description: values.description,
      zoneUuid: values.zoneUuid,
      architecture: values.architecture,
      ...(values.displayNetworkCidr
        ? { displayNetworkCidr: values.displayNetworkCidr }
        : {}),
      ...(values.migrateNetworkCidr
        ? { migrateNetworkCidr: values.migrateNetworkCidr }
        : {}),
      cpuMode: values.cpuMode,
      hypervisorType: "KVM",
      checkCpuModel: String(values.checkCpuModel),
      automationLevel,
      resourceConfigList: buildClusterResourceConfigList(values),
      globalConfigList,
      drsConfig,
    };
  };

  const submitHandle = async (values: ClusterConfigFormValues) => {
    doAction({
      mutation: createCluster,
      payload: buildParams(values),
      name: title,
      total: 1,
      type: "Cluster",
      onFinish: () => {
        refetch?.();
      },
    });
  };

  return (
    <ModalZSV
      form={form}
      visible={visible}
      setVisible={setVisible}
      title={title}
      width={800}
      onCancel={() => setVisible(false)}
      getContainer={document.body}
      onOk={submitHandle}
      className={style["create-modal"]}
      context={{
        selectedList,
      }}
    >
      <Form {...form}>
        <div className={style.form}>
          <BasicConfig form={form} zone={zone} />

          <DrsConfig form={form} isCreate />

          <AdvancedConfig form={form} isCreate resource={zone} />
        </div>
      </Form>
    </ModalZSV>
  );
};

export default CreateCluster;
