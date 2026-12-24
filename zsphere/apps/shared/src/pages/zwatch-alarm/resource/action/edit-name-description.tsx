import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import {
  FieldStack,
  InputField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { useMetricNameConfig } from "@zstack/zsphere-components";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { ZWatchAlarmVO } from "@zstack/zsphere-types/graphql";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createZwatchAlarmNameDescSchema,
  type ZwatchAlarmNameDescValues,
} from "./schema";

const updateAlarm = gql`
  mutation updateAlarm($input: UpdateAlarmInput!) {
    updateAlarm(input: $input) {
      actionId
    }
  }
`;

export default function EditNameDescription({
  visible,
  selectedList,
  setVisible,
}: IActionWrapperProps<ZWatchAlarmVO>) {
  const intl = useIntl();
  const doAction = useAction();
  const { translateAlarmNameByLocale } = useMetricNameConfig();

  const current = selectedList?.[0];
  const displayName = translateAlarmNameByLocale(
    current?.name,
    current?.zhName,
  );
  const defaultValues = useMemo<ZwatchAlarmNameDescValues>(
    () => ({
      name: displayName ?? "",
      description: current?.description ?? "",
    }),
    [current?.description, displayName],
  );
  const formSchema = useMemo(
    () => createZwatchAlarmNameDescSchema(intl),
    [intl],
  );
  const form = useForm<ZwatchAlarmNameDescValues>({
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

  const onOk = (values: ZwatchAlarmNameDescValues) => {
    doAction({
      mutation: updateAlarm,
      payload: {
        ...values,
        uuid: current?.uuid ?? "",
      },
      name: intl.formatMessage({
        id: "update.alarm",
        defaultMessage: "Edit Alarm",
      }),
      type: "ZWatchAlarmVO",
      total: selectedList.length,
    });
  };

  return (
    <DialogForm
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      onOk={onOk}
      title={intl.formatMessage({
        id: "edit.name.description",
        defaultMessage: "Edit Name and Description",
      })}
      resourceName={displayName}
    >
      <Form {...form}>
        <FieldStack>
          <InputField
            form={form}
            name="name"
            label={intl.formatMessage({ id: "name", defaultMessage: "名称" })}
            required
            size="m"
          />
          <TextareaField
            form={form}
            name="description"
            label={intl.formatMessage({
              id: "introduction",
              defaultMessage: "简介",
            })}
            rows={3}
            limit={256}
            size="m"
          />
        </FieldStack>
      </Form>
    </DialogForm>
  );
}
