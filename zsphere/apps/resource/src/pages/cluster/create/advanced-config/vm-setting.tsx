import { useQuery } from "@apollo/client";
import { SelectField, SwitchField, FieldStack } from "@zstack/form";
import { getCustomCpuMode } from "@zstack/virtualization-resource/src/gql/vm.gql";
import type { globalConfigConfigList } from "@zstack/zsphere-hooks";
import { useLazyGlobalConfigQuery } from "@zstack/zsphere-hooks";
import { CpuArchitecture } from "@zstack/zsphere-types";
import { cloneDeep, get, includes, remove } from "lodash-es";
import React from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { ClusterConfigFormValues } from "../../action/schema";

const CommonCpuMode = ["none", "host-model", "host-passthrough"];
const aarch64CpuMode = ["Kunpeng-920", "FT-2000+", "Tengyun-S2500"];

const vmGlobalConfig: globalConfigConfigList = [
  {
    category: "vm",
    name: "emulateHyperV",
  },
  {
    category: "kvm",
    name: "vm.cpuMode",
  },
  {
    category: "vm",
    name: "videoType",
  },
];

export interface IProps {
  form: UseFormReturn<ClusterConfigFormValues>;
  isCreate?: boolean;
}

const VmSetting: React.FC<IProps> = ({ form, isCreate }) => {
  const intl = useIntl();
  const architecture = useWatch({
    control: form.control,
    name: "architecture",
  });
  const { data: customCpuModeData } = useQuery(getCustomCpuMode);
  const { queryGlobalConfig, globalConfigDataMap } =
    useLazyGlobalConfigQuery(vmGlobalConfig);

  const customCpuModeList: string[] = React.useMemo(() => {
    const customList = cloneDeep(
      get(customCpuModeData?.getCustomCpuMode, "list", []),
    );

    switch (architecture) {
      case CpuArchitecture.x86_64:
        return remove(
          customList,
          (it) => it != null && !includes(CommonCpuMode, it),
        );
      case CpuArchitecture.aarch64:
        return [...aarch64CpuMode];
      default:
        return remove(
          customList,
          (it) => it != null && !includes(CommonCpuMode, it),
        );
    }
  }, [architecture, customCpuModeData?.getCustomCpuMode]);

  const cpuModeOptions = React.useMemo(() => {
    const commonOptions =
      architecture === CpuArchitecture.aarch64
        ? [
            {
              value: "host-model",
              label: intl.formatMessage({
                id: "vm.cpuMode.hostModel",
                defaultMessage: "Compatible",
              }),
            },
            {
              value: "host-passthrough",
              label: intl.formatMessage({
                id: "vm.cpuMode.hostPassthrough",
                defaultMessage: "Passthrough",
              }),
            },
          ]
        : [
            {
              value: "none",
              label: intl.formatMessage({
                id: "none",
                defaultMessage: "None",
              }),
            },
            {
              value: "host-model",
              label: intl.formatMessage({
                id: "vm.cpuMode.hostModel",
                defaultMessage: "Compatible",
              }),
            },
            {
              value: "host-passthrough",
              label: intl.formatMessage({
                id: "vm.cpuMode.hostPassthrough",
                defaultMessage: "Passthrough",
              }),
            },
          ];

    return [
      ...commonOptions,
      {
        value: "__custom_cpu_mode_divider__",
        label: intl.formatMessage({
          id: "cluster.field.cpuModel.select.option.slot.custom.mode",
          defaultMessage: "Custom Mode",
        }),
        disabled: true,
      },
      ...customCpuModeList
        .filter((it) => it != null)
        .map((it) => ({
          value: it,
          label: it,
        })),
    ];
  }, [architecture, customCpuModeList, intl]);

  React.useEffect(() => {
    if (isCreate) {
      queryGlobalConfig?.();
    }
  }, [isCreate, queryGlobalConfig]);

  React.useEffect(() => {
    if (!isCreate) {
      return;
    }

    const emulateHyperV = globalConfigDataMap?.["vm-emulateHyperV"]?.value;

    if (emulateHyperV !== undefined) {
      form.setValue("vmEmulateHyperV", emulateHyperV === "true", {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });
    }
  }, [form, globalConfigDataMap, isCreate]);

  React.useEffect(() => {
    if (!isCreate) {
      return;
    }

    if (architecture === CpuArchitecture.x86_64) {
      form.setValue("vmVideoType", "vga", {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });
      form.setValue("cpuMode", "none", {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });
    }

    if (architecture === CpuArchitecture.aarch64) {
      form.setValue("vmVideoType", "virtio", {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });
      form.setValue("cpuMode", "host-passthrough", {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });
    }
  }, [architecture, form, isCreate]);

  return (
    <FieldStack>
      <SwitchField
        form={form}
        name="haVmHaLevel"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.ha.enable",
          defaultMessage: "VM HA",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.ha.enable.iconTooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
      />

      <SwitchField
        form={form}
        name="vmVmHaAcrossClusters"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.vm.ha.across.clusters",
          defaultMessage: "VM Cross-Cluster HA",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.vm.ha.across.clusters.tooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
      />

      <SelectField
        form={form}
        name="cpuMode"
        label={intl.formatMessage({
          id: "appoint.vmCpuModel",
          defaultMessage: "VM CPU Model",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.appoint.vmCpuModel.tooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
        options={cpuModeOptions}
        size="l"
      />

      <SwitchField
        form={form}
        name="vmEmulateHyperV"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.emulateHyperV",
          defaultMessage: "VM Hyper-V",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.emulateHyperV.tooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
      />

      <SelectField
        form={form}
        name="vmVideoType"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.videoType",
          defaultMessage: "Video Card Type on Boot",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.videoType.tooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
        options={["vga", "cirrus", "qxl", "virtio"].map((it) => ({
          label: it,
          value: it,
        }))}
        size="l"
      />

      <SwitchField
        form={form}
        name="kvmAutoSetVmNicMultiqueue"
        label={intl.formatMessage({
          id: "virtualization.cluster.field.auto.set.vm.nic.multiqueue",
          defaultMessage: "vNIC Multi-queue Upgrading",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "virtualization.cluster.field.auto.set.vm.nic.multiqueue.tooltip",
              defaultMessage: `
iconTooltip`,
            })}
          </ReactMarkdown>
        }
      />
    </FieldStack>
  );
};

export default VmSetting;
