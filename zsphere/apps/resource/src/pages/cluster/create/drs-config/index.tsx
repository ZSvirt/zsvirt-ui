import {
  FieldStack,
  InputNumberField,
  InputUnitField,
  RadioGroupField,
  SelectField,
  SwitchField,
} from "@zstack/form";
import type { globalConfigConfigList } from "@zstack/zsphere-hooks";
import { useLazyGlobalConfigQuery } from "@zstack/zsphere-hooks";
import React, { useMemo, useEffect } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { ClusterConfigFormValues } from "../../action/schema";
import {
  clusterTimeUnitOptions,
  cpuAndMemoryUsedPercentStr,
  cpuUsedPercentStr,
  formatSecondsToClusterUnit,
  memoryUsedPercentStr,
} from "../../action/schema";
import { Title } from "../../components";

import style from "./style.module.less";

const drsGlobalConfig: globalConfigConfigList = [
  {
    category: "drs",
    name: "drs.migrateVm.concurrent",
  },
  {
    category: "drs",
    name: "drs.schedulingInterval",
  },
];

export interface IProps {
  form: UseFormReturn<ClusterConfigFormValues>;
  isCreate?: boolean;
}

const DrsConfig: React.FC<IProps> = ({ form, isCreate }) => {
  const intl = useIntl();
  const enabledStatus = form.watch("enabledStatus");
  const monitorItem = form.watch("monitorItem");
  const { queryGlobalConfig, globalConfigDataMap } =
    useLazyGlobalConfigQuery(drsGlobalConfig);

  const monitorItemList = useMemo(
    () => [
      {
        label: intl.formatMessage({
          id: "cpuUtilization",
          defaultMessage: "CPU Utilization",
        }),
        value: cpuUsedPercentStr,
      },
      {
        label: intl.formatMessage({
          id: "memoryUtilization",
          defaultMessage: " Memory Utilization",
        }),
        value: memoryUsedPercentStr,
      },
      {
        label: intl.formatMessage({
          id: "cpuOrMemoryUtilization",
          defaultMessage: "CPU/Memory Utilization",
        }),
        value: cpuAndMemoryUsedPercentStr,
      },
    ],
    [intl],
  );

  const timeUnitList = useMemo(() => clusterTimeUnitOptions(intl), [intl]);

  useEffect(() => {
    if (!isCreate || !enabledStatus) {
      return;
    }

    // Match Form.Item initialValue: initialize on first display, then preserve.
    for (const name of [cpuUsedPercentStr, memoryUsedPercentStr] as const) {
      const visible =
        monitorItem === cpuAndMemoryUsedPercentStr || monitorItem === name;
      if (visible && form.getValues(name) === undefined) {
        form.setValue(name, 60);
      }
    }
  }, [enabledStatus, form, isCreate, monitorItem]);

  useEffect(() => {
    if (isCreate && enabledStatus) {
      queryGlobalConfig?.();
    }
  }, [enabledStatus, isCreate, queryGlobalConfig]);

  useEffect(() => {
    if (!enabledStatus) {
      return;
    }

    form.setValue("automationLevel", "Manual", {
      shouldDirty: true,
      shouldTouch: false,
      shouldValidate: false,
    });
  }, [enabledStatus, form]);

  useEffect(() => {
    if (!isCreate || !enabledStatus) {
      return;
    }

    const migrateVmConcurrent =
      globalConfigDataMap?.["drs-drs.migrateVm.concurrent"]?.value;
    const schedulingInterval =
      globalConfigDataMap?.["drs-drs.schedulingInterval"]?.value;

    if (migrateVmConcurrent !== undefined) {
      form.setValue("drsMigrateVmConcurrent", migrateVmConcurrent, {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });
    }

    if (schedulingInterval !== undefined) {
      form.setValue(
        "drsSchedulingInterval",
        formatSecondsToClusterUnit(schedulingInterval),
        {
          shouldDirty: false,
          shouldTouch: false,
          shouldValidate: false,
        },
      );
    }
  }, [enabledStatus, form, globalConfigDataMap, isCreate]);

  return (
    <div className={style.card}>
      <Title
        title={intl.formatMessage({
          id: "virtualization.cluster.create.field.drs.title",
          defaultMessage: "DRS",
        })}
      />
      <FieldStack>
        <SwitchField
          form={form}
          name="enabledStatus"
          label={intl.formatMessage({
            id: "enable.state",
            defaultMessage: "State",
          })}
        />

        {enabledStatus ? (
          <>
            <RadioGroupField
              form={form}
              name="automationLevel"
              label={intl.formatMessage({
                id: "virtualization.cluster.create.field.automationLevel",
                defaultMessage: "DRS Mode",
              })}
              labelTooltip={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "virtualization.cluster.create.field.automationLevel.iconTooltip",
                    defaultMessage: `### DRS Mode

Supports both automatic and manual scheduling modes.

- Auto Scheduling: If the CPU or memory usage of the hosts in the cluster reaches the specified threshold, the system auto-schedules the resources based on the scheduling algorithm.
- Manual Scheduling: If the CPU or memory usage of the hosts in the cluster reaches the specified threshold, you manually schedule the resources based on the scheduling suggestions.`,
                  })}
                </ReactMarkdown>
              }
              options={[
                {
                  value: "Manual",
                  label: intl.formatMessage({
                    id: "manual.dispatch",
                    defaultMessage: "Manual Scheduling",
                  }),
                },
                {
                  value: "Automatic",
                  label: intl.formatMessage({
                    id: "automatic.dispatch",
                    defaultMessage: "Auto Scheduling",
                  }),
                },
              ]}
            />

            <SelectField
              form={form}
              name="monitorItem"
              label={intl.formatMessage({
                id: "monitorItem",
                defaultMessage: "Monitoring Item",
              })}
              options={monitorItemList}
              size="l"
            />

            {monitorItem !== memoryUsedPercentStr && (
              <InputNumberField
                form={form}
                name="cpuUsedPercentThreshold"
                label={intl.formatMessage({
                  id: "cpuUtilization",
                  defaultMessage: "CPU Utilization",
                })}
                required
                controls={false}
                className="w-40"
                suffix={<span className="leading-8">%</span>}
              />
            )}

            {monitorItem !== cpuUsedPercentStr && (
              <InputNumberField
                form={form}
                name="memoryUsedPercentThreshold"
                label={intl.formatMessage({
                  id: "memoryUtilization",
                  defaultMessage: " Memory Utilization",
                })}
                required
                controls={false}
                className="w-40"
                suffix={<span className="leading-8">%</span>}
              />
            )}

            <InputUnitField
              form={form}
              name="thresholdDuration"
              label={intl.formatMessage({
                id: "durationTime",
                defaultMessage: "Duration",
              })}
              required
              unitList={timeUnitList}
            />

            <InputNumberField
              form={form}
              name="drsMigrateVmConcurrent"
              label={intl.formatMessage({
                id: "virtualization.cluster.create.field.automationLevel.migrateVm.concurrent",
                defaultMessage: "VM Migration Concurrency",
              })}
              labelTooltip={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "virtualization.cluster.create.field.drs-drs.migrateVm.concurrent.iconTooltip",
                    defaultMessage: ``,
                  })}
                </ReactMarkdown>
              }
              required
              controls={false}
              className="w-20"
              suffix={
                <span className="leading-8">
                  {intl.formatMessage({
                    id: "virtualization.cluster.create.field.automationLevel.drs.migrateVm.concurrent.unit",
                    defaultMessage: " ",
                  })}
                </span>
              }
            />

            <InputUnitField
              form={form}
              name="drsSchedulingInterval"
              label={intl.formatMessage({
                id: "virtualization.cluster.create.field.automationLevel.schedulingInterval",
                defaultMessage: "Cluster Scanning Interval",
              })}
              labelTooltip={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "virtualization.cluster.create.field.drs-drs.schedulingInterval.iconTooltip",
                    defaultMessage: ``,
                  })}
                </ReactMarkdown>
              }
              required
              unitList={timeUnitList}
            />
          </>
        ) : null}
      </FieldStack>
    </div>
  );
};

export default DrsConfig;
