import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@zstack/design";
import {
  FieldStack,
  InputNumberField,
  InputUnitField,
  RadioGroupField,
  SelectField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  DRS as IDRS,
  CreateClusterDRSPayload as ICreateClusterDRSPayload,
  UpdateClusterDRSPayload as IUpdateClusterDRSPayload,
} from "@zstack/zsphere-types/graphql";
import React, { useCallback, useEffect, useMemo } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import {
  automationLevelList,
  cpuAndMemoryUsedPercentStr,
  cpuUsedPercentStr,
  memoryUsedPercentStr,
} from "../../constant";
import {
  buildDrsResourceConfigList,
  buildDrsThresholds,
  createDynamicResourceDispatchStrategyDrsDefaultValues,
  createDynamicResourceDispatchStrategyDrsSchema,
  drsTimeUnitOptions,
  drsUnitValueToSeconds,
  type DynamicResourceDispatchStrategyDrsFormValues,
} from "../schema";

import style from "./style.module.less";

export interface IProps {
  detail?: IDRS;
  createType: "create" | "edit" | "enable";
}

const createClusterDRS = gql`
  mutation createClusterDRS($input: CreateClusterDRSInput!) {
    createClusterDRS(input: $input) {
      actionId
    }
  }
`;

const updateClusterDRS = gql`
  mutation updateClusterDRS($input: UpdateClusterDRSInput!) {
    updateClusterDRS(input: $input) {
      actionId
    }
  }
`;

const ThresholdField: React.FC<{
  form: UseFormReturn<DynamicResourceDispatchStrategyDrsFormValues>;
  name: "cpuUsedPercentThreshold" | "memoryUsedPercentThreshold";
  label: React.ReactNode;
}> = ({ form, name, label }) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => {
      const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { value } = event.target;

        if (value === "") {
          field.onChange(undefined);
          return;
        }

        const nextValue = parseInt(value, 10);

        if (Number.isNaN(nextValue)) {
          return;
        }

        field.onChange(nextValue);
      };

      return (
        <FormItem className="flex flex-row gap-2">
          <FormLabel required className="mt-[5px] flex">
            {label}
          </FormLabel>
          <div className="flex flex-col">
            <FormControl>
              <div className={`relative h-8 ${style["width-160"]}`}>
                <span className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-sm text-neutral-700">
                  ≥
                </span>
                <Input
                  className="w-full px-7"
                  name={field.name}
                  value={field.value ?? ""}
                  onBlur={field.onBlur}
                  onChange={handleChange}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 z-10 -translate-y-1/2 text-sm text-neutral-700">
                  %
                </span>
              </div>
            </FormControl>
            <FormMessage />
          </div>
        </FormItem>
      );
    }}
  />
);

const Action: React.FC<IActionWrapperProps<IDRS> & IProps> = ({
  selectedList,
  refetch,
  visible,
  setVisible,
  createType,
  source,
}) => {
  const current = selectedList?.[0] as IDRS | undefined;
  const { uuid = "", clusterUuid = "" } = current ?? {};
  const resourceConfigValue =
    source?.resourceConfigValue || current?.resourceConfigValue;

  const intl = useIntl();
  const doAction = useAction();

  const title = useMemo(() => {
    if (createType === "create") {
      return intl.formatMessage({
        id: "config.dynamicResourceDispatchStrategy",
        defaultMessage: "Configure DRS Policy",
      });
    }

    if (createType === "edit") {
      return intl.formatMessage({
        id: "virtualization.ha.Modify.Strategy",
        defaultMessage: "Modify Policy",
      });
    }

    return intl.formatMessage({
      id: "enable.dynamicResourceDispatchStrategy",
      defaultMessage: "Enable DRS Policy",
    });
  }, [createType, intl]);

  const formSchema = useMemo(
    () => createDynamicResourceDispatchStrategyDrsSchema(intl),
    [intl],
  );

  const defaultValues = useMemo<DynamicResourceDispatchStrategyDrsFormValues>(
    () =>
      createDynamicResourceDispatchStrategyDrsDefaultValues({
        ...current,
        resourceConfigValue,
      }),
    [current, resourceConfigValue],
  );

  const form = useForm<DynamicResourceDispatchStrategyDrsFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const monitorItem = form.watch("monitorItem");

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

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

  const timeUnitList = useMemo(() => drsTimeUnitOptions(intl), [intl]);

  const submitHandle = useCallback(
    (values: DynamicResourceDispatchStrategyDrsFormValues) => {
      const resourceConfigList = buildDrsResourceConfigList(values);
      const thresholds = buildDrsThresholds(values);
      const thresholdDuration =
        drsUnitValueToSeconds(values.thresholdDuration) ?? 0;

      if (createType === "create") {
        const payload: ICreateClusterDRSPayload = {
          name: `DRS-${clusterUuid}`,
          clusterUuid,
          automationLevel: values.automationLevel,
          thresholdDuration,
          thresholds,
          defaultEnable: true,
          resourceConfigList,
        };

        doAction({
          mutation: createClusterDRS,
          payload,
          name: title,
          total: 1,
          onProgress: () => {
            refetch?.();
          },
        });
        return;
      }

      const payload: IUpdateClusterDRSPayload = {
        uuid,
        name: `DRS-${clusterUuid}`,
        clusterUuid,
        automationLevel: values.automationLevel,
        thresholdDuration,
        thresholds,
        defaultEnable: true,
        resourceConfigList: [
          ...resourceConfigList,
          {
            category: "drs",
            name: "drs.enable",
            value: String(createType === "enable"),
          },
        ],
      };

      doAction({
        mutation: updateClusterDRS,
        payload,
        name: title,
        type: "ClusterDRS",
        total: 1,
        onProgress: () => {
          refetch?.();
        },
      });
    },
    [clusterUuid, createType, doAction, refetch, title, uuid],
  );

  return (
    <DialogForm
      form={dialogForm}
      title={title}
      widthClassName="w-160"
      closable={true}
      onCancel={() => setVisible(false)}
      onOk={submitHandle}
      visible={visible}
      setVisible={setVisible}
    >
      <Form {...form}>
        <FieldStack>
          <RadioGroupField
            form={form}
            name="automationLevel"
            label={intl.formatMessage({
              id: "virtualization.cluster.create.field.automation.model",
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
                value: automationLevelList[0],
                label: intl.formatMessage({
                  id: "manual.level",
                  defaultMessage: "Manual Scheduling",
                }),
              },
              {
                value: automationLevelList[1],
                label: intl.formatMessage({
                  id: "automatic.level",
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
            <ThresholdField
              form={form}
              name="cpuUsedPercentThreshold"
              label={intl.formatMessage({
                id: "cpuUtilization",
                defaultMessage: "CPU Utilization",
              })}
            />
          )}

          {monitorItem !== cpuUsedPercentStr && (
            <ThresholdField
              form={form}
              name="memoryUsedPercentThreshold"
              label={intl.formatMessage({
                id: "memoryUtilization",
                defaultMessage: " Memory Utilization",
              })}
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
                  defaultMessage: "台",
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
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default Action;
