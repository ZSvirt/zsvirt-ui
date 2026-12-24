import { FieldStack, InputUnitField, SwitchField } from "@zstack/form";
import type { globalConfigConfigList } from "@zstack/zsphere-hooks";
import { useLazyGlobalConfigQuery } from "@zstack/zsphere-hooks";
import { HostState } from "@zstack/zsphere-types";
import type {
  Cluster as ICluster,
  Zone as IZone,
} from "@zstack/zsphere-types/graphql";
import { compact, isEmpty } from "lodash-es";
import React, { useEffect, useMemo } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { ClusterConfigFormValues } from "../../action/schema";
import {
  clusterMemoryUnitOptions,
  formatMemoryToClusterUnit,
} from "../../action/schema";

const hostGlobalConfig: globalConfigConfigList = [
  {
    category: "kvm",
    name: "ignoreMsrs",
  },
  {
    category: "kvm",
    name: "reservedMemory",
  },
];

export interface IProps {
  form: UseFormReturn<ClusterConfigFormValues>;
  isCreate?: boolean;
  resource?: (IZone | ICluster) & { __typename?: string };
}

const HostSetting: React.FC<IProps> = ({ form, isCreate, resource }) => {
  const intl = useIntl();

  const { queryGlobalConfig, globalConfigDataMap } =
    useLazyGlobalConfigQuery(hostGlobalConfig);

  const hugepageDisabled = useMemo(() => {
    if (!resource || resource.__typename === "Zone") {
      return false;
    }

    const hostList = compact((resource as ICluster).hostList);
    if (resource.__typename === "Cluster" && !isEmpty(hostList)) {
      return hostList.some((host) => host.state !== HostState.Maintenance);
    }

    return false;
  }, [resource]);

  const enableHugepage = useWatch({
    control: form.control,
    name: "premiumClusterHugepageEnable",
  });

  useEffect(() => {
    if (isCreate) {
      queryGlobalConfig?.();
    }
  }, [isCreate, queryGlobalConfig]);

  useEffect(() => {
    if (!isCreate) {
      return;
    }

    const ignoreMsrs = globalConfigDataMap?.["kvm-ignoreMsrs"]?.value;
    const reservedMemory = globalConfigDataMap?.["kvm-reservedMemory"]?.value;

    if (ignoreMsrs !== undefined) {
      form.setValue("kvmIgnoreMsrs", ignoreMsrs === "true", {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });
    }

    if (reservedMemory !== undefined) {
      form.setValue(
        "kvmReservedMemory",
        formatMemoryToClusterUnit(reservedMemory),
        {
          shouldDirty: false,
          shouldTouch: false,
          shouldValidate: false,
        },
      );
    }
  }, [form, globalConfigDataMap, isCreate]);

  const memoryUnitList = useMemo(
    () =>
      clusterMemoryUnitOptions.map((unit) =>
        enableHugepage && ["K", "M"].includes(unit.value)
          ? { ...unit, disabled: true }
          : unit,
      ),
    [enableHugepage],
  );

  return (
    <FieldStack>
      <SwitchField
        form={form}
        name="checkCpuModel"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.checkCpuModel",
          defaultMessage: "Host CPU Model Check",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.checkCpuModel.iconTooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
      />
      <SwitchField
        form={form}
        name="kvmIgnoreMsrs"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.ignoreMsrs",
          defaultMessage: "ignore_msrs Option",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.ignoreMsrs.tooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
      />
      <SwitchField
        form={form}
        name="premiumClusterEnableZeroCopy"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.enable.zeroCopy",
          defaultMessage: "Host Zero Copy",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.enable.zeroCopy.tooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
      />
      <SwitchField
        form={form}
        name="premiumClusterHugepageEnable"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.hugepage.enable",
          defaultMessage: "Huge Pages",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.hugepage.enable.tooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
        disabled={hugepageDisabled}
        disabledTooltip={
          hugepageDisabled
            ? intl.formatMessage({
                id: "virtualization.cluster.field.hugepage.enable.switch.tooltip",
                defaultMessage: "Before enabling large pages of memory for a cluster, ensure all hosts within the cluster enter maintenance mode...",
              })
            : undefined
        }
        hint={
          <div className="mb-1">
            {intl.formatMessage({
              id: "virtualization.cluster.field.hugepage.enable.desc",
              defaultMessage: "To enable hugepages, ensure all hosts in the cluster are in maintenance mode. Turning on/off this switch requires a host reboot to take effect.",
            })}
          </div>
        }
      />
      <InputUnitField
        form={form}
        name="kvmReservedMemory"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.reservedMemory",
          defaultMessage: "Host Reserved Memory",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.reservedMemory.tooltip",
              defaultMessage: `
    iconTooltip`,
            })}
          </ReactMarkdown>
        }
        unitList={memoryUnitList}
      />
    </FieldStack>
  );
};

export default HostSetting;
