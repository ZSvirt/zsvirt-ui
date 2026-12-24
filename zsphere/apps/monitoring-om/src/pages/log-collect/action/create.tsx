import { zodResolver } from "@hookform/resolvers/zod";
import {
  Checkbox,
  Form,
  FormControl,
  FormField,
  FormHint,
  FormItem,
  FormLabel,
  FormMessage,
  MultiSelect,
  RadioGroup,
  RangePicker,
  Select,
  type MultiSelectOption,
} from "@zstack/design";
import { FieldStack, useDialogHookFormAdapter } from "@zstack/form";
import { useTime } from "@zstack/hooks";
import { DialogForm } from "@zstack/zsphere-design-biz";
import type { IActionResult } from "@zstack/zsphere-hooks";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { LogCollectState } from "@zstack/zsphere-types";
import type { CreateLogCollectPayload } from "@zstack/zsphere-types/graphql";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import type { FC } from "react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { DateRange } from "react-day-picker";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import { createLogCollect } from "../../../gql/collect-log.gql";
import { getTimeOptions, getTypeOptins, timeMap } from "../constant";
import { useDownloadLogFile } from "../utils";
import { logCollectSchema, type LogCollectFormValues } from "./schema";

const DEFAULT_TIME_RANGE = "1d";
const allLogTypes = ["operation", "audit", "mn", "host", "bs", "ps", "mn_db"];

const buildDateRange = (currentTime: number, timeRange: string) => {
  const now = dayjs(currentTime);
  const { amount, unit } = timeMap.get(timeRange) || { amount: 0, unit: "d" };
  const startTime = dayjs(now).subtract(amount, unit as dayjs.ManipulateType);

  return {
    moments: [startTime, now] as Dayjs[],
    dateRange: {
      from: startTime.toDate(),
      to: now.toDate(),
    } satisfies DateRange,
  };
};

const buildDefaultFormState = (currentTime: number) => {
  const range = buildDateRange(currentTime, DEFAULT_TIME_RANGE);

  return {
    values: {
      type: "all",
      specifiedTypes: [],
      timeRange: DEFAULT_TIME_RANGE,
      customTimeRange: range.moments,
      directDownload: false,
    } satisfies LogCollectFormValues,
    dateRange: range.dateRange,
  };
};

const CreateModal: FC<IActionWrapperProps<any>> = ({
  visible,
  setVisible,
  source,
}) => {
  const intl = useIntl();
  const { getCurrentServerTimeMillionSeconds } = useTime();
  const [fallbackCurrentTime] = useState(() => Date.now());
  const currentTime =
    getCurrentServerTimeMillionSeconds() ?? fallbackCurrentTime;
  const doAction = useAction();

  const typeOptions = getTypeOptins(intl);
  const timeOptions = getTimeOptions(intl);
  const { handleDownloadFunc } = useDownloadLogFile();
  const directDownloadId = React.useId();
  const [initialFormState] = useState(() => buildDefaultFormState(currentTime));
  const [resetDefaultValues, setResetDefaultValues] =
    useState<LogCollectFormValues>(initialFormState.values);
  const formSchema = useMemo(() => logCollectSchema(intl), [intl]);
  const form = useForm<LogCollectFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialFormState.values,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, resetDefaultValues);
  const [dates, setDates] = useState<DateRange | undefined>(
    initialFormState.dateRange,
  );
  const logType = form.watch("type");
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      const nextFormState = buildDefaultFormState(currentTime);
      setResetDefaultValues(nextFormState.values);
      form.reset(nextFormState.values);
      setDates(nextFormState.dateRange);
    }

    wasVisibleRef.current = visible;
  }, [currentTime, form, visible]);

  const disabledDates = useCallback(
    (current: Date): boolean => {
      if (!dates?.from && !dates?.to) {
        return current > new Date(currentTime);
      }

      if (current > new Date(currentTime)) {
        return true;
      }

      if (dates?.from && dates?.to) {
        const msPerDay = 5 * 24 * 60 * 60 * 1000;
        const tooLate = current.getTime() - dates.from.getTime() >= msPerDay;
        const tooEarly = dates.to.getTime() - current.getTime() >= msPerDay;
        return !!tooLate || !!tooEarly;
      }

      return false;
    },
    [currentTime, dates],
  );

  const handleRangeSelect = useCallback(
    (range: DateRange | undefined) => {
      setDates(range);

      if (form.getValues("timeRange") !== "custom") {
        form.setValue("timeRange", "custom", {
          shouldDirty: true,
          shouldTouch: true,
          shouldValidate: true,
        });
      }

      form.setValue(
        "customTimeRange",
        range?.from && range?.to ? [dayjs(range.from), dayjs(range.to)] : [],
        {
          shouldDirty: true,
          shouldTouch: true,
          shouldValidate: true,
        },
      );
    },
    [form],
  );

  const handleTimeRangeChange = useCallback(
    (timeRange: LogCollectFormValues["timeRange"]) => {
      if (timeRange === "custom") {
        setDates(undefined);
        form.setValue("customTimeRange", [], {
          shouldDirty: true,
          shouldTouch: true,
          shouldValidate: true,
        });
        return;
      }

      const range = buildDateRange(currentTime, timeRange);
      setDates(range.dateRange);
      form.setValue("customTimeRange", range.moments, {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true,
      });
    },
    [currentTime, form],
  );

  const onOk = useCallback(
    async (values: LogCollectFormValues) => {
      const [startMoment, endMoment] = values.customTimeRange;

      const payload: CreateLogCollectPayload = {
        type:
          values.type === "all" ? allLogTypes : (values.specifiedTypes ?? []),
        directDownload: values.directDownload ?? false,
      };

      if (startMoment && endMoment) {
        payload.startTime = startMoment.valueOf();
        payload.endTime = endMoment.valueOf();
      }

      doAction({
        mutation: createLogCollect,
        payload,
        name: intl.formatMessage({
          id: "collect.log",
          defaultMessage: "Collect Log",
        }),
        total: 1,
        forceRunCallback: true,
        type: "LogCollect",
        onFinish: (res: IActionResult) => {
          const { state = LogCollectState.FAILED, url = "" } =
            res?.inventory || {};

          if (url && state === LogCollectState.SUCCESS) {
            handleDownloadFunc(url);
          }
        },
      });
      source?.setInterval?.(1000);
    },
    [doAction, handleDownloadFunc, intl, source],
  );

  return (
    <DialogForm
      visible={visible}
      setVisible={setVisible}
      title={intl.formatMessage({
        id: "collect.log",
        defaultMessage: "Collect Log",
      })}
      form={dialogForm}
      onOk={onOk}
      widthClassName="w-200"
      alertType="info"
      alertMessage={intl.formatMessage({
        id: "create.collect.log.alert",
        defaultMessage: "Ensure sufficient storage space. Insufficient storage space will cause collection failures.",
      })}
    >
      <Form {...form}>
        <FieldStack>
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem className="flex flex-row gap-2">
                <FormLabel
                  required
                  info={
                    <ReactMarkdown>
                      {intl.formatMessage({
                        id: "log.collect.field.type.tooltip",
                        defaultMessage: `### Log Type

Select the type of logs to collect.

- All Logs: Collect all platform logs types with one click, including operation logs, event logs, management node logs, compute node logs, data storage logs, image storage logs, and database logs.

- Specific Logs: Collect only selected log types. For example, selecting compute node logs will collect logs from all compute nodes within the specified time range.`,
                      })}
                    </ReactMarkdown>
                  }
                  className="mt-[5px] flex"
                >
                  {intl.formatMessage({
                    id: "log.type",
                    defaultMessage: "Log Type",
                  })}
                </FormLabel>
                <div className="flex flex-col">
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      options={[
                        {
                          value: "all",
                          label: intl.formatMessage({
                            id: "all.log",
                            defaultMessage: "All Logs",
                          }),
                        },
                        {
                          value: "specified",
                          label: intl.formatMessage({
                            id: "specified.log",
                            defaultMessage: "Specific Log",
                          }),
                        },
                      ]}
                    />
                  </FormControl>
                  {logType === "specified" && (
                    <FormField
                      control={form.control}
                      name="specifiedTypes"
                      render={({ field: specifiedField }) => {
                        const selectedValues = typeOptions.filter((option) =>
                          (specifiedField.value ?? []).includes(option.value),
                        ) as MultiSelectOption[];

                        return (
                          <FormItem className="mt-1">
                            <FormControl>
                              <MultiSelect
                                className="w-80 pr-3 [&>[aria-label='toggle_dropdown']]:hidden"
                                options={typeOptions as MultiSelectOption[]}
                                selectedValues={selectedValues}
                                onSelectedValuesChange={(values) => {
                                  specifiedField.onChange(
                                    values.map((item) => item.value),
                                  );
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                  )}
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="timeRange"
            render={({ field }) => (
              <FormItem className="flex flex-row gap-2">
                <FormLabel required className="mt-[5px] flex">
                  {intl.formatMessage({
                    id: "timeRange",
                    defaultMessage: "Time Range",
                  })}
                </FormLabel>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <FormControl>
                      <Select
                        className="w-25"
                        value={field.value}
                        options={timeOptions}
                        onValueChange={(value) => {
                          field.onChange(value);
                          handleTimeRangeChange(
                            value as LogCollectFormValues["timeRange"],
                          );
                        }}
                      />
                    </FormControl>
                    <span className="text-neutral-600">-</span>
                    <FormField
                      control={form.control}
                      name="customTimeRange"
                      render={() => (
                        <FormItem>
                          <FormControl>
                            <RangePicker
                              selected={dates}
                              onSelect={handleRangeSelect}
                              disabledDates={disabledDates}
                              onConfirm={() => undefined}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormHint className="mt-1">
                    {intl.formatMessage({
                      id: "log.collect.field.timeRange.help",
                      defaultMessage: "Maximum duration: 5 days.",
                    })}
                  </FormHint>
                </div>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="directDownload"
            render={({ field }) => {
              return (
                <FormItem className="flex flex-row gap-2">
                  <FormLabel className="mt-[5px] flex">
                    {intl.formatMessage({
                      id: "direct.download",
                      defaultMessage: "Auto-Download",
                    })}
                  </FormLabel>
                  <FormControl>
                    <div className="flex h-8 items-center">
                      <Checkbox
                        id={directDownloadId}
                        checked={field.value}
                        onCheckedChange={(checked) =>
                          field.onChange(checked === true)
                        }
                      />
                      <label
                        htmlFor={directDownloadId}
                        className="cursor-pointer pl-2 text-sm !text-neutral-700"
                      >
                        {intl.formatMessage({
                          id: "colect.log.field.download",
                          defaultMessage: "Auto-download after collection",
                        })}
                      </label>
                    </div>
                  </FormControl>
                </FormItem>
              );
            }}
          />
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default CreateModal;
