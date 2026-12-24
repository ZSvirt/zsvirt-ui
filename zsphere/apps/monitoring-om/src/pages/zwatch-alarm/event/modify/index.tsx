import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { useMetricNameConfig } from "@zstack/zsphere-components";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  ZWatchAlarmVO,
  SubscribeEventPayload as ISubscribeEventPayload,
} from "@zstack/zsphere-types/graphql";
import type { FC } from "react";
import React, { useCallback, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import EVENTS_JSON from "../constant/Events.json";
import BasicConfig from "./basic-config";
import {
  createModifyEventAlarmSchema,
  type ModifyEventAlarmFormValues,
} from "./schema";

const EVENTS: any = EVENTS_JSON;

const Action: FC<IActionWrapperProps<ZWatchAlarmVO>> = ({
  visible,
  setVisible,
  selectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const { translateEventName } = useMetricNameConfig();

  interface LabelItem {
    key: string;
    op: string;
    value: string;
  }
  const title = intl.formatMessage({
    id: "modify.config",
    defaultMessage: "Modify Configuration",
  });

  const subscribeEvent = gql`
    mutation subscribeEvent($input: SubscribeEventInput!) {
      subscribeEvent(input: $input) {
        actionId
      }
    }
  `;

  const defaultValues = useMemo<ModifyEventAlarmFormValues>(
    () => ({
      namespace: selectedList?.[0]?.namespace ?? "",
      eventName: selectedList?.[0]?.eventName ?? "",
      actions: [],
      labels: {},
      emergencyLevel: selectedList?.[0]?.emergencyLevel ?? "Important",
    }),
    [selectedList],
  );
  const schema = useMemo(() => createModifyEventAlarmSchema(intl), [intl]);
  const form = useForm<ModifyEventAlarmFormValues>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const updateSubscribeEvent = gql`
    mutation updateSubscribeEvent($input: UpdateSubscribeEventInput!) {
      updateSubscribeEvent(input: $input) {
        actionId
      }
    }
  `;

  const onOk = useCallback(
    async (formData: ModifyEventAlarmFormValues) => {
      try {
        const { labels, actions, namespace, eventName, ...rest } = formData;
        const params: Record<string, unknown> = { ...rest };
        const _labels: Array<LabelItem> = labels
          ? Object.keys(labels)?.map((label) => {
              return {
                key: label,
                op: "Equal",
                value: labels[label],
              };
            })
          : [];
        const _actions = actions
          ?.map((action) => {
            const endpoint = action as { topic?: { uuid?: string } };
            return endpoint?.topic?.uuid;
          })
          ?.filter((uuid): uuid is string => Boolean(uuid))
          ?.map((uuid) => {
            return {
              actionType: "sns",
              actionUuid: uuid,
            };
          });
        const namespaceKey = namespace ?? "";
        const eventNameKey = eventName ?? "";
        params.actions = _actions;
        params.labels = _labels;
        params.eventName = eventNameKey;
        params.namespace =
          EVENTS[namespaceKey]?.[eventNameKey]?.namespace ?? namespaceKey; // 针对 FaultMountPointOnHost 这种特殊条目特殊处理

        delete params.targetHost;
        const payload = params as ISubscribeEventPayload;
        if (selectedList?.[0]?.uuid) {
          doAction({
            mutation: updateSubscribeEvent,
            payload: {
              uuid: selectedList?.[0]?.uuid,
              emergencyLevel: params?.emergencyLevel,
            },
            name: intl.formatMessage({
              id: "change.alarmLevel",
              defaultMessage: "Change Severity",
            }),
            total: 1,
            type: "ZWatchAlarmVO",
          });
          return;
        }
        doAction({
          mutation: subscribeEvent,
          payload,
          name: intl.formatMessage({
            id: "create.eventZwatchAlarm",
            defaultMessage: "New Event Alarm",
          }),
          total: 1,
          type: "ZWatchAlarmVO",
        });
      } catch {
        // ignore
      }
    },
    [doAction, intl, selectedList, subscribeEvent, updateSubscribeEvent],
  );

  return (
    <DialogForm
      form={dialogForm}
      title={title}
      visible={visible}
      setVisible={setVisible}
      widthClassName="w-150"
      onOk={onOk}
      onCancel={() => setVisible(false)}
      resourceName={translateEventName(
        selectedList?.[0]?.namespace,
        selectedList?.[0]?.eventName ?? "",
      )}
    >
      <Form {...form}>
        <BasicConfig init={selectedList?.[0] as any} form={form} />
      </Form>
    </DialogForm>
  );
};
export default Action;
