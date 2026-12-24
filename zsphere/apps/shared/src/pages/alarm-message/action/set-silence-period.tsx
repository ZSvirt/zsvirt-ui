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
  Select,
} from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { AlarmHistories } from "@zstack/zsphere-types/graphql";
import React, { useEffect, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createSetSilencePeriodSchema,
  type SetSilencePeriodFormValues,
} from "./schema";

const ackAlarmData = gql`
  mutation ackAlarmData($input: AckAlarmDataInput!) {
    ackAlarmData(input: $input) {
      actionId
    }
  }
`;

const ONE_MINUTE = 60;
const ONE_HOUR = 60 * ONE_MINUTE;

const UpdateModal: React.FC<IActionWrapperProps<AlarmHistories>> = ({
  visible,
  setVisible,
  selectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const defaultValues = useMemo<SetSilencePeriodFormValues>(
    () => ({
      periodTime: "",
      timeUnit: String(ONE_MINUTE),
    }),
    [],
  );
  const formSchema = useMemo(() => createSetSilencePeriodSchema(intl), [intl]);
  const form = useForm<SetSilencePeriodFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onChange",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const timeUnit = useWatch({
    control: form.control,
    name: "timeUnit",
  });

  const timeOptions = [
    {
      value: String(ONE_MINUTE),
      label: intl.formatMessage({ id: "minites", defaultMessage: "Minutes" }),
    },
    {
      value: String(ONE_HOUR),
      label: intl.formatMessage({ id: "hours", defaultMessage: "hours" }),
    },
  ];

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const onOk = (values: SetSilencePeriodFormValues) => {
    const ackPeriodSec = parseInt(values.periodTime, 10) * Number(timeUnit);

    const { dataUuid, type, resourceUuid, alarmUuid, subscriptionUuid } =
      selectedList?.[0] ?? {};

    doAction({
      mutation: ackAlarmData,
      payload: {
        dataUuid,
        type,
        resourceUuid,
        alarmUuid,
        subscriptionUuid,
        ackPeriodSec,
      },
      name: intl.formatMessage({
        id: "set.silencePeriod",
        defaultMessage: "Set Silence Period",
      }),
      total: 1,
    });
  };

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "set.silencePeriod",
        defaultMessage: "Set Silence Period",
      })}
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      onOk={onOk}
      bodyClassName="!pb-4"
    >
      <Form {...form}>
        <FormField
          control={form.control}
          name="periodTime"
          render={({ field }) => (
            <FormItem className="flex flex-row gap-2">
              <FormLabel required className="mt-[5px] flex">
                {intl.formatMessage({
                  id: "silencePeriod",
                  defaultMessage: "沉默周期",
                })}
              </FormLabel>
              <div className="flex flex-col">
                <div className="inline-flex gap-2">
                  <FormControl>
                    <Input
                      name={field.name}
                      ref={field.ref}
                      value={field.value ?? ""}
                      onBlur={field.onBlur}
                      onChange={(event) => field.onChange(event.target.value)}
                      style={{ width: 160 }}
                    />
                  </FormControl>
                  <FormField
                    control={form.control}
                    name="timeUnit"
                    render={({ field: timeUnitField }) => (
                      <FormItem>
                        <FormControl>
                          <Select
                            style={{ width: 90 }}
                            options={timeOptions}
                            value={timeUnitField.value}
                            onValueChange={timeUnitField.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
      </Form>
    </DialogForm>
  );
};

export default UpdateModal;
