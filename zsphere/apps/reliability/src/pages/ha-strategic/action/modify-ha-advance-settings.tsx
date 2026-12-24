import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import {
  FieldStack,
  InputUnitField,
  SelectField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { ZSVForm } from "@zstack/zsphere-components";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { GlobalConfig as IGlobalConfig } from "@zstack/zsphere-types/graphql";
import { get, round, toNumber } from "lodash-es";
import React, { useCallback, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl, type MessageDescriptor } from "react-intl";
import ReactMarkdown from "react-markdown";

import {
  createModifyHaAdvanceSettingsSchema,
  type ModifyHaAdvanceSettingsFormValues,
} from "./schema";

const _updateGlobalConfig = gql`
  mutation updateGlobalConfig($input: UpdateGlobalConfigInput!) {
    updateGlobalConfig(input: $input) {
      actionId
    }
  }
`;

interface IProps {
  haConfigMap?: any;
  globalConfigValueMap?: any;
}

type UnitFieldName = Exclude<
  keyof ModifyHaAdvanceSettingsFormValues,
  "notificationTimeliness"
>;

const VM_UNIT_FIELDS: Array<{
  name: UnitFieldName;
  configKey: string;
  suffix: MessageDescriptor;
}> = [
  {
    name: "neverStopVmGcMaxRetryIntervalTime",
    configKey: "ha.neverStopVm.gc.maxRetryIntervalTime",
    suffix: { id: "second", defaultMessage: " seconds" },
  },
  {
    name: "neverStopVmRetryDelay",
    configKey: "ha.neverStopVm.retry.delay",
    suffix: { id: "second", defaultMessage: " seconds" },
  },
  {
    name: "neverStopVmScanInterval",
    configKey: "ha.neverStopVm.scan.interval",
    suffix: { id: "second", defaultMessage: " seconds" },
  },
];

const HOST_UNIT_FIELDS: Array<{
  name: UnitFieldName;
  configKey: string;
  suffix: MessageDescriptor;
}> = [
  {
    name: "hostSelfFencerStorageCheckerTimeout",
    configKey: "ha.host.selfFencer.storageChecker.timeout",
    suffix: { id: "second", defaultMessage: " seconds" },
  },
  {
    name: "hostCheckInterval",
    configKey: "ha.host.check.interval",
    suffix: { id: "second", defaultMessage: " seconds" },
  },
  {
    name: "hostCheckMaxAttempts",
    configKey: "ha.host.check.maxAttempts",
    suffix: { id: "count.ci", defaultMessage: "times" },
  },
  {
    name: "hostCheckSuccessInterval",
    configKey: "ha.host.check.successInterval",
    suffix: { id: "second", defaultMessage: " seconds" },
  },
  {
    name: "hostCheckSuccessRatio",
    configKey: "ha.host.check.successRatio",
    suffix: { id: "percent", defaultMessage: "%" },
  },
  {
    name: "hostCheckSuccessTimes",
    configKey: "ha.host.check.successTimes",
    suffix: { id: "count.ci", defaultMessage: "times" },
  },
];

const PAYLOAD_FIELD_MAP: Record<UnitFieldName, string> = {
  neverStopVmGcMaxRetryIntervalTime: "ha.neverStopVm.gc.maxRetryIntervalTime",
  neverStopVmRetryDelay: "ha.neverStopVm.retry.delay",
  neverStopVmScanInterval: "ha.neverStopVm.scan.interval",
  hostSelfFencerStorageCheckerTimeout:
    "ha.host.selfFencer.storageChecker.timeout",
  hostCheckInterval: "ha.host.check.interval",
  hostCheckMaxAttempts: "ha.host.check.maxAttempts",
  hostCheckSuccessInterval: "ha.host.check.successInterval",
  hostCheckSuccessRatio: "ha.host.check.successRatio",
  hostCheckSuccessTimes: "ha.host.check.successTimes",
};

const notificationOptions = ["-1", "0", "1", "2", "3", "4", "5"].map(
  (value) => ({
    label: value,
    value,
  }),
);

const getUnitDefaultValue = (
  globalConfigValueMap: IProps["globalConfigValueMap"],
  key: string,
  defaultValue?: string | number,
) => ({
  number: get(globalConfigValueMap, [key, "value"], defaultValue),
  unit: "",
});

const ModifyHaAdvanceSettings: React.FC<
  IActionWrapperProps<IGlobalConfig> & IProps
> = ({ haConfigMap, globalConfigValueMap, visible, setVisible, refetch }) => {
  const intl = useIntl();
  const doAction = useAction();

  const title = intl.formatMessage({
    id: "virtualization.ha.Modify.Settings",
    defaultMessage: "Modify Settings",
  });

  const formSchema = useMemo(
    () => createModifyHaAdvanceSettingsSchema(intl),
    [intl],
  );

  const initialValues = useMemo<ModifyHaAdvanceSettingsFormValues>(
    () => ({
      notificationTimeliness: get(globalConfigValueMap, [
        "ha.notification.timeliness",
        "value",
      ]),
      neverStopVmGcMaxRetryIntervalTime: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.neverStopVm.gc.maxRetryIntervalTime",
      ),
      neverStopVmRetryDelay: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.neverStopVm.retry.delay",
      ),
      neverStopVmScanInterval: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.neverStopVm.scan.interval",
      ),
      hostSelfFencerStorageCheckerTimeout: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.host.selfFencer.storageChecker.timeout",
      ),
      hostCheckInterval: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.host.check.interval",
      ),
      hostCheckMaxAttempts: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.host.check.maxAttempts",
      ),
      hostCheckSuccessInterval: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.host.check.successInterval",
      ),
      hostCheckSuccessRatio: {
        number: round(
          toNumber(
            get(
              globalConfigValueMap,
              ["ha.host.check.successRatio", "value"],
              0.5,
            ),
          ) * 100,
          0,
        ),
        unit: "",
      },
      hostCheckSuccessTimes: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.host.check.successTimes",
      ),
    }),
    [globalConfigValueMap],
  );

  const form = useForm<ModifyHaAdvanceSettingsFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);

  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, initialValues, visible]);

  const submitHandle = useCallback(
    (data: ModifyHaAdvanceSettingsFormValues) => {
      const payload = [
        {
          category: "ha",
          name: "notification.timeliness",
          value: data.notificationTimeliness,
        },
        ...(
          Object.entries(PAYLOAD_FIELD_MAP) as Array<[UnitFieldName, string]>
        ).map(([fieldName, configKey]) => ({
          category: "ha",
          name: configKey.replace("ha.", ""),
          value:
            fieldName === "hostCheckSuccessRatio"
              ? String(Number(data.hostCheckSuccessRatio.number) / 100)
              : String(data[fieldName].number),
        })),
      ];

      doAction({
        mutation: _updateGlobalConfig,
        payload,
        name: title,
        total: payload?.length || 1,
        onFinish: () => {
          refetch?.();
        },
      });
    },
    [doAction, refetch, title],
  );

  const renderUnitField = ({
    name,
    configKey,
    suffix,
  }: {
    name: UnitFieldName;
    configKey: string;
    suffix: MessageDescriptor;
  }) => (
    <InputUnitField
      key={name}
      form={form}
      name={name}
      label={get(haConfigMap, [configKey, "name"])}
      labelTooltip={
        <ReactMarkdown>
          {get(haConfigMap, [configKey, "description"])}
        </ReactMarkdown>
      }
      required
      labelClassName="w-80"
      suffix={
        <span style={{ marginLeft: 8 }}>{intl.formatMessage(suffix)}</span>
      }
    />
  );

  return (
    <DialogForm
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      title={title}
      widthClassName="w-200"
      onCancel={() => setVisible(false)}
      onOk={submitHandle}
    >
      <Form {...form}>
        <ZSVForm.Card
          title={intl.formatMessage({
            id: "Advanced.VM.Settings",
            defaultMessage: "Virtual Machine",
          })}
        >
          <FieldStack>
            <SelectField
              form={form}
              name="notificationTimeliness"
              label={get(haConfigMap, ["ha.notification.timeliness", "name"])}
              labelTooltip={
                <ReactMarkdown>
                  {get(haConfigMap, [
                    "ha.notification.timeliness",
                    "description",
                  ])}
                </ReactMarkdown>
              }
              options={notificationOptions}
              size="s"
              labelClassName="w-80"
            />
            {VM_UNIT_FIELDS.map(renderUnitField)}
          </FieldStack>
        </ZSVForm.Card>

        <ZSVForm.Card
          title={intl.formatMessage({
            id: "Advanced.Host.Settings",
            defaultMessage: "Host",
          })}
        >
          <FieldStack>{HOST_UNIT_FIELDS.map(renderUnitField)}</FieldStack>
        </ZSVForm.Card>
      </Form>
    </DialogForm>
  );
};

export default ModifyHaAdvanceSettings;
