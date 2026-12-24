import { gql, useQuery } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field, Form, InfoPopover, Switch, Tag, Text } from "@zstack/design";
import {
  FieldStack,
  InputUnitField,
  SelectField,
  SwitchField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { ZSVForm } from "@zstack/zsphere-components";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { Op } from "@zstack/zsphere-types";
import type {
  HAStrategic,
  GlobalConfig as IGlobalConfig,
} from "@zstack/zsphere-types/graphql";
import * as _ from "lodash-es";
import React, { useCallback, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl, type MessageDescriptor } from "react-intl";
import ReactMarkdown from "react-markdown";

import {
  createEnableHaStrategicSchema,
  type EnableHaStrategicFormValues,
} from "./schema";

import style from "./style.module.less";

interface IProps {
  haConfigMap?: any;
  globalConfigValueMap?: any;
}

const GET_HA_STRATEGIC = gql`
  query haStrategic($conditions: [Condition!]) {
    haStrategic(conditions: $conditions) {
      haStrategic {
        fencerName
        state
        uuid
      }
    }
  }
`;
const ENABLE_HA_STRATEGIC = gql`
  mutation enableHAStrategic($input: HAStrategicInput!) {
    enableHAStrategic(input: $input) {
      actionId
    }
  }
`;

type UnitFieldName = Exclude<
  keyof EnableHaStrategicFormValues,
  | "hostStorageState"
  | "hostBusinessNic"
  | "hostBusinessNicHostStorageState"
  | "vmHaLevel"
  | "allowSiblingCrossClusters"
  | "notificationTimeliness"
>;

const HA_ADVANCE_UNIT_FIELDS: Array<{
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

const PAYLOAD_FIELD_MAP: Record<
  Exclude<
    keyof EnableHaStrategicFormValues,
    "hostStorageState" | "hostBusinessNic" | "hostBusinessNicHostStorageState"
  >,
  string
> = {
  hostSelfFencerInterval: "ha.host.selfFencer.interval",
  hostSelfFencerMaxAttempts: "ha.host.selfFencer.maxAttempts",
  vmHaLevel: "ha.vm.ha.level",
  allowSiblingCrossClusters: "ha.allow.slibing.cross.clusters",
  notificationTimeliness: "ha.notification.timeliness",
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
  number: _.get(globalConfigValueMap, [key, "value"], defaultValue),
  unit: "",
});

const ModifyHaStrategic: React.FC<
  IActionWrapperProps<IGlobalConfig> & IProps
> = ({ haConfigMap, globalConfigValueMap, visible, setVisible, refetch }) => {
  const intl = useIntl();
  const doAction = useAction();

  const { data: strategicData } = useQuery<{ haStrategic: HAStrategic }>(
    GET_HA_STRATEGIC,
    {
      variables: {
        conditions: [
          {
            key: "fencerName",
            op: Op.in,
            values: ["hostStorageState", "hostBusinessNic"],
          },
        ],
      },
    },
  );

  const { hostStorageState, hostBusinessNic } = useMemo(() => {
    const strategic = strategicData?.haStrategic?.haStrategic;

    const _hostStorageState = _.find(
      strategic,
      (e) => e.fencerName === "hostStorageState",
    );
    const _hostBusinessNic = _.find(
      strategic,
      (e) => e.fencerName === "hostBusinessNic",
    );

    return {
      hostStorageState: _hostStorageState,
      hostBusinessNic: _hostBusinessNic,
    };
  }, [strategicData?.haStrategic?.haStrategic]);

  const title = intl.formatMessage({
    id: "virtualization.enable.high.availability.strategy",
    defaultMessage: "Enable HA Policy",
  });

  const formSchema = useMemo(() => createEnableHaStrategicSchema(intl), [intl]);

  const initialValues = useMemo<EnableHaStrategicFormValues>(() => {
    // 场景2.3默认打开
    // 检查存储网络故障策略是否启用
    // const hasHostStorageState = !!hostStorageState && hostStorageState?.state === 'Enable'
    const hasHostStorageState = true;
    // 检查业务网卡故障策略是否启用
    const hasHostBusinessNic =
      !!hostBusinessNic && hostBusinessNic?.state === "Enable";
    // 如果任一策略启用，则同时故障场景也启用
    const hasBoth = hasHostStorageState || hasHostBusinessNic;

    return {
      // 存储网络故障策略
      hostStorageState: hasHostStorageState,
      // 业务网卡故障策略
      hostBusinessNic: hasHostBusinessNic,
      // 同时故障场景策略
      hostBusinessNicHostStorageState: hasBoth,
      hostSelfFencerInterval: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.host.selfFencer.interval",
      ),
      hostSelfFencerMaxAttempts: getUnitDefaultValue(
        globalConfigValueMap,
        "ha.host.selfFencer.maxAttempts",
      ),
      vmHaLevel:
        _.get(globalConfigValueMap, ["ha.vm.ha.level", "value"]) ===
        "NeverStop",
      allowSiblingCrossClusters:
        _.get(globalConfigValueMap, [
          "ha.allow.slibing.cross.clusters",
          "value",
        ]) === "true",
      notificationTimeliness: _.get(globalConfigValueMap, [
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
        number: _.round(
          _.toNumber(
            _.get(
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
    };
  }, [hostBusinessNic, globalConfigValueMap]);

  const form = useForm<EnableHaStrategicFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const hostBusinessNicValue = form.watch("hostBusinessNic");
  const hostStorageStateValue = form.watch("hostStorageState");

  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, initialValues, visible]);

  useEffect(() => {
    form.setValue(
      "hostBusinessNicHostStorageState",
      Boolean(hostBusinessNicValue || hostStorageStateValue),
      {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true,
      },
    );
  }, [form, hostBusinessNicValue, hostStorageStateValue]);

  const submitHandle = useCallback(
    (data: EnableHaStrategicFormValues) => {
      const {
        hostBusinessNic: _hostBusinessNic,
        hostStorageState: _hostStorageState,
      } = data;

      const payload = [
        {
          name: "enable",
          category: "ha",
          value: "true",
        },
      ];
      const haStrategicForPayload = [];

      const getValue = (
        key: keyof typeof PAYLOAD_FIELD_MAP,
        configKey: string,
      ): string => {
        if (key === "vmHaLevel") {
          return data.vmHaLevel ? "NeverStop" : "None";
        }
        if (key === "allowSiblingCrossClusters") {
          return data.allowSiblingCrossClusters ? "true" : "false";
        }
        if (key === "notificationTimeliness") {
          return data.notificationTimeliness || "";
        }
        if (configKey === "ha.host.check.successRatio") {
          return String(Number(data.hostCheckSuccessRatio.number) / 100);
        }
        return String(data[key as UnitFieldName].number);
      };

      _.forEach(
        Object.entries(PAYLOAD_FIELD_MAP) as Array<
          [keyof typeof PAYLOAD_FIELD_MAP, string]
        >,
        ([key, configKey]) => {
          payload.push({
            category: "ha",
            name: _.replace(configKey, "ha.", ""),
            value: getValue(key, configKey),
          });
        },
      );

      if (_hostBusinessNic && _hostStorageState) {
        haStrategicForPayload.push({
          state: "Enable",
          uuid: hostBusinessNic?.uuid,
        });
        haStrategicForPayload.push({
          state: "Enable",
          uuid: hostStorageState?.uuid,
        });
      } else if (!_hostBusinessNic && !_hostStorageState) {
        haStrategicForPayload.push({
          state: "Disable",
          uuid: hostBusinessNic?.uuid,
        });
        haStrategicForPayload.push({
          state: "Disable",
          uuid: hostStorageState?.uuid,
        });
      } else if (_hostBusinessNic && !_hostStorageState) {
        haStrategicForPayload.push({
          state: "Enable",
          uuid: hostBusinessNic?.uuid,
        });
        haStrategicForPayload.push({
          state: "Disable",
          uuid: hostStorageState?.uuid,
        });
      } else if (!_hostBusinessNic && _hostStorageState) {
        haStrategicForPayload.push({
          state: "Disable",
          uuid: hostBusinessNic?.uuid,
        });
        haStrategicForPayload.push({
          state: "Enable",
          uuid: hostStorageState?.uuid,
        });
      }

      doAction({
        mutation: ENABLE_HA_STRATEGIC,
        name: intl.formatMessage({
          id: "virtualization.enable.high.availability.strategy",
          defaultMessage: "Enable HA Policy",
        }),
        payload: {
          haStrategic: haStrategicForPayload,
          updateGlobalConfigPayload: payload,
        },
        total: 1,
        // type: 'HAStrategic',
        onFinish: () => {
          refetch?.();
        },
      });
    },
    [doAction, hostStorageState, hostBusinessNic, intl, refetch],
  );

  const scenarios = useMemo(() => {
    const _scenarios = [
      {
        title: intl.formatMessage({
          id: "scenarioOne",
          defaultMessage: "Scenario A",
        }),
        statuses: [
          {
            text: intl.formatMessage({
              id: "HostManagementNetworkStatus",
              defaultMessage: "Management Network Connectivity Status",
            }),
            theme: "green",
            statusName: intl.formatMessage({
              id: "status.Normal",
              defaultMessage: "Normal",
            }),
            tooltip: intl.formatMessage({
              id: "HostManagementNetworkStatus.tooltip",
              defaultMessage: `### Management Network Connectivity Status

1. Management network connectivity status indicates the status of the network that connects the management node and the host where virtual machines reside.

2. This status may turn Abnormal if errors occur to the management node or to the management network.`,
            }),
          },
          {
            text: intl.formatMessage({
              id: "HostStorageConnectionStatus",
              defaultMessage: "Storage Network Connectivity Status",
            }),
            theme: "green",
            statusName: intl.formatMessage({
              id: "status.Normal",
              defaultMessage: "Normal",
            }),
            tooltip: intl.formatMessage({
              id: "HostStorageConnectionStatus.tooltip",
              defaultMessage: `### Storage Network Connectivity Status

1. Detects the connectivity status of the network that virtual machines use to access the data storage where the system disk of these virtual machines reside.

2. This status may turn Abnormal if errors occur to the data storage or to the storage network.

3. Note: Only shared storage is detected. Local storage is not supported.`,
            }),
          },
          {
            text: intl.formatMessage({
              id: "HostBusinessNetworkCardStatus",
              defaultMessage: "Business NIC Status",
            }),
            theme: "red",
            statusName: intl.formatMessage({
              id: "status.Fault",
              defaultMessage: "Fault",
            }),
            tooltip: intl.formatMessage({
              id: "HostBusinessNetworkCardStatus.tooltip",
              defaultMessage: `### Business NIC Status

Business NIC status may turn Abnormal if errors occur to the host business NIC or the switch port directly connecting to the host business NIC that is associated with the distributed switch of virtual machines.`,
            }),
          },
        ],
      },
      {
        title: intl.formatMessage({
          id: "scenarioTwo",
          defaultMessage: "Scenario B",
        }),
        statuses: [
          {
            text: intl.formatMessage({
              id: "HostManagementNetworkStatus",
              defaultMessage: "Management Network Connectivity Status",
            }),
            theme: "green",
            statusName: intl.formatMessage({
              id: "status.Normal",
              defaultMessage: "Normal",
            }),
            tooltip: intl.formatMessage({
              id: "HostManagementNetworkStatus.tooltip",
              defaultMessage: `### Management Network Connectivity Status

1. Management network connectivity status indicates the status of the network that connects the management node and the host where virtual machines reside.

2. This status may turn Abnormal if errors occur to the management node or to the management network.`,
            }),
          },
          {
            text: intl.formatMessage({
              id: "HostStorageConnectionStatus",
              defaultMessage: "Storage Network Connectivity Status",
            }),
            theme: "red",
            statusName: intl.formatMessage({
              id: "status.Fault",
              defaultMessage: "Fault",
            }),
            tooltip: intl.formatMessage({
              id: "HostStorageConnectionStatus.tooltip",
              defaultMessage: `### Storage Network Connectivity Status

1. Detects the connectivity status of the network that virtual machines use to access the data storage where the system disk of these virtual machines reside.

2. This status may turn Abnormal if errors occur to the data storage or to the storage network.

3. Note: Only shared storage is detected. Local storage is not supported.`,
            }),
          },
          {
            text: intl.formatMessage({
              id: "HostBusinessNetworkCardStatus",
              defaultMessage: "Business NIC Status",
            }),
            theme: "green",
            statusName: intl.formatMessage({
              id: "status.Normal",
              defaultMessage: "Normal",
            }),
            tooltip: intl.formatMessage({
              id: "HostBusinessNetworkCardStatus.tooltip",
              defaultMessage: `### Business NIC Status

Business NIC status may turn Abnormal if errors occur to the host business NIC or the switch port directly connecting to the host business NIC that is associated with the distributed switch of virtual machines.`,
            }),
          },
        ],
      },
      {
        title: intl.formatMessage({
          id: "scenarioThree",
          defaultMessage: "Scenario C",
        }),
        statuses: [
          {
            text: intl.formatMessage({
              id: "HostManagementNetworkStatus",
              defaultMessage: "Management Network Connectivity Status",
            }),
            theme: "green",
            statusName: intl.formatMessage({
              id: "status.Normal",
              defaultMessage: "Normal",
            }),
            tooltip: intl.formatMessage({
              id: "HostManagementNetworkStatus.tooltip",
              defaultMessage: `### Management Network Connectivity Status

1. Management network connectivity status indicates the status of the network that connects the management node and the host where virtual machines reside.

2. This status may turn Abnormal if errors occur to the management node or to the management network.`,
            }),
          },
          {
            text: intl.formatMessage({
              id: "HostStorageConnectionStatus",
              defaultMessage: "Storage Network Connectivity Status",
            }),
            theme: "red",
            statusName: intl.formatMessage({
              id: "status.Fault",
              defaultMessage: "Fault",
            }),
            tooltip: intl.formatMessage({
              id: "HostStorageConnectionStatus.tooltip",
              defaultMessage: `### Storage Network Connectivity Status

1. Detects the connectivity status of the network that virtual machines use to access the data storage where the system disk of these virtual machines reside.

2. This status may turn Abnormal if errors occur to the data storage or to the storage network.

3. Note: Only shared storage is detected. Local storage is not supported.`,
            }),
          },
          {
            text: intl.formatMessage({
              id: "HostBusinessNetworkCardStatus",
              defaultMessage: "Business NIC Status",
            }),
            theme: "red",
            statusName: intl.formatMessage({
              id: "status.Fault",
              defaultMessage: "Fault",
            }),
            tooltip: intl.formatMessage({
              id: "HostBusinessNetworkCardStatus.tooltip",
              defaultMessage: `### Business NIC Status

Business NIC status may turn Abnormal if errors occur to the host business NIC or the switch port directly connecting to the host business NIC that is associated with the distributed switch of virtual machines.`,
            }),
          },
        ],
      },
      {
        title: intl.formatMessage({
          id: "scenarioFour",
          defaultMessage: "Scenario D",
        }),
        statuses: [
          {
            text: intl.formatMessage({
              id: "HostManagementNetworkStatus",
              defaultMessage: "Management Network Connectivity Status",
            }),
            theme: "red",
            statusName: intl.formatMessage({
              id: "status.Fault",
              defaultMessage: "Fault",
            }),
            tooltip: intl.formatMessage({
              id: "HostManagementNetworkStatus.tooltip",
              defaultMessage: `### Management Network Connectivity Status

1. Management network connectivity status indicates the status of the network that connects the management node and the host where virtual machines reside.

2. This status may turn Abnormal if errors occur to the management node or to the management network.`,
            }),
          },
          {
            text: intl.formatMessage({
              id: "HostStorageConnectionStatus",
              defaultMessage: "Storage Network Connectivity Status",
            }),
            theme: "green",
            statusName: intl.formatMessage({
              id: "status.Normal",
              defaultMessage: "Normal",
            }),
            tooltip: intl.formatMessage({
              id: "HostStorageConnectionStatus.tooltip",
              defaultMessage: `### Storage Network Connectivity Status

1. Detects the connectivity status of the network that virtual machines use to access the data storage where the system disk of these virtual machines reside.

2. This status may turn Abnormal if errors occur to the data storage or to the storage network.

3. Note: Only shared storage is detected. Local storage is not supported.`,
            }),
          },
          {
            text: intl.formatMessage({
              id: "HostBusinessNetworkCardStatus",
              defaultMessage: "Business NIC Status",
            }),
            theme: "green",
            statusName: intl.formatMessage({
              id: "status.Normal",
              defaultMessage: "Normal",
            }),
            tooltip: intl.formatMessage({
              id: "HostBusinessNetworkCardStatus.tooltip",
              defaultMessage: `### Business NIC Status

Business NIC status may turn Abnormal if errors occur to the host business NIC or the switch port directly connecting to the host business NIC that is associated with the distributed switch of virtual machines.`,
            }),
          },
        ],
      },
    ];

    return _scenarios;
  }, [intl]);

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
      label={_.get(haConfigMap, [configKey, "name"])}
      labelTooltip={
        <ReactMarkdown>
          {_.get(haConfigMap, [configKey, "description"])}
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
            id: "VM.Failover.Migration.Policy",
            defaultMessage: "VM Failover Policy",
          })}
        >
          <div className="flex justify-start gap-3">
            <div>
              <div className={style.contentCard}>
                <div className={style.title}>
                  {_.get(scenarios, ["0", "title"])}
                </div>
                {_.map(
                  _.get(scenarios, ["0", "statuses"], []),
                  (status, idx) => (
                    <div
                      className={`flex items-center gap-[5px] ${style.content}`}
                      key={idx}
                    >
                      <div className={`flex items-center ${style.textWrapper}`}>
                        <Text className={style.text}>{status.text}</Text>
                        <InfoPopover
                          content={
                            <ReactMarkdown>{status?.tooltip}</ReactMarkdown>
                          }
                        />
                      </div>
                      <Tag style={{ marginLeft: "5px" }} theme={status?.theme}>
                        {status.statusName}
                      </Tag>
                    </div>
                  ),
                )}
                <div className={style.divider} />

                <Field
                  label={intl.formatMessage({
                    id: "vm.Migration.on.Failure",
                    defaultMessage: "Fail Over",
                  })}
                  tooltip={
                    <ReactMarkdown>
                      {intl.formatMessage({
                        id: "vm.Migration.on.Failure.tooltip",
                        defaultMessage: `### Fail Over

If you enable failover, once the failover condition is met, virtual machines with HA enabled will be started on another host.`,
                      })}
                    </ReactMarkdown>
                  }
                >
                  <Switch
                    checked={Boolean(hostBusinessNicValue)}
                    onCheckedChange={(value) => {
                      form.setValue("hostBusinessNic", value, {
                        shouldDirty: true,
                        shouldTouch: true,
                        shouldValidate: true,
                      });
                    }}
                  />
                </Field>
              </div>
            </div>

            <div>
              <div className={style.contentCard}>
                <div className={style.title}>
                  {_.get(scenarios, ["1", "title"])}
                </div>
                {_.map(
                  _.get(scenarios, ["1", "statuses"], []),
                  (status, idx) => (
                    <div
                      className={`flex items-center gap-[5px] ${style.content}`}
                      key={idx}
                    >
                      <div className={`flex items-center ${style.textWrapper}`}>
                        <Text className={style.text}>{status.text}</Text>
                        <InfoPopover
                          content={
                            <ReactMarkdown>{status?.tooltip}</ReactMarkdown>
                          }
                        />
                      </div>
                      <Tag style={{ marginLeft: "5px" }} theme={status?.theme}>
                        {status.statusName}
                      </Tag>
                    </div>
                  ),
                )}
                <div className={style.divider} />
                <Field
                  label={intl.formatMessage({
                    id: "vm.Migration.on.Failure",
                    defaultMessage: "Fail Over",
                  })}
                  tooltip={intl.formatMessage({
                    id: "ha.migrate.hostStorageState.title",
                    defaultMessage:
                      "You cannot set the failover policy because the storage network is in a fault status.",
                  })}
                >
                  <Switch checked={Boolean(hostStorageStateValue)} disabled />
                </Field>
              </div>
            </div>

            <div>
              <div className={style.contentCard}>
                <div className={style.title}>
                  {_.get(scenarios, ["2", "title"])}
                </div>
                {_.map(
                  _.get(scenarios, ["2", "statuses"], []),
                  (status, idx) => (
                    <div
                      className={`flex items-center gap-[5px] ${style.content}`}
                      key={idx}
                    >
                      <div className={`flex items-center ${style.textWrapper}`}>
                        <Text className={style.text}>{status.text}</Text>
                        <InfoPopover
                          content={
                            <ReactMarkdown>{status?.tooltip}</ReactMarkdown>
                          }
                        />
                      </div>
                      <Tag style={{ marginLeft: "5px" }} theme={status?.theme}>
                        {status.statusName}
                      </Tag>
                    </div>
                  ),
                )}
                <div className={style.divider} />
                <Field
                  label={intl.formatMessage({
                    id: "vm.Migration.on.Failure",
                    defaultMessage: "Fail Over",
                  })}
                  tooltip={intl.formatMessage({
                    id: "ha.migrate.both.title",
                    defaultMessage:
                      "The failover policy of this scenario follows the preceding two failover policies of this table.\nIf you set both the preceding two policies to No, then this failover policy is set to No. If you set either of the two to Yes, then this failover policy is set to Yes.",
                  })}
                >
                  <Switch
                    checked={Boolean(
                      form.watch("hostBusinessNicHostStorageState"),
                    )}
                    disabled
                  />
                </Field>
              </div>
            </div>

            <div>
              <div className={style.contentCard}>
                <div className={style.title}>
                  {_.get(scenarios, ["3", "title"])}
                </div>
                {_.map(
                  _.get(scenarios, ["3", "statuses"], []),
                  (status, idx) => (
                    <div
                      className={`flex items-center gap-[5px] ${style.content}`}
                      key={idx}
                    >
                      <div className={`flex items-center ${style.textWrapper}`}>
                        <Text className={style.text}>{status.text}</Text>
                        <InfoPopover
                          content={
                            <ReactMarkdown>{status?.tooltip}</ReactMarkdown>
                          }
                        />
                      </div>
                      <Tag style={{ marginLeft: "5px" }} theme={status?.theme}>
                        {status.statusName}
                      </Tag>
                    </div>
                  ),
                )}
                <div className={style.divider} />
                <Field
                  label={intl.formatMessage({
                    id: "vm.Migration.on.Failure",
                    defaultMessage: "Fail Over",
                  })}
                  tooltip={intl.formatMessage({
                    id: "ha.migrate.manage.title",
                    defaultMessage:
                      "If the management network is in Abnormal status, you cannot set this failover policy.",
                  })}
                >
                  <Switch checked={false} disabled />
                </Field>
              </div>
            </div>
          </div>
        </ZSVForm.Card>

        <ZSVForm.Card
          title={intl.formatMessage({
            id: "Host.Self-check.Fault.Settings",
            defaultMessage: "Host Self-Test Failure Settings",
          })}
        >
          <FieldStack>
            <InputUnitField
              form={form}
              name="hostSelfFencerInterval"
              label={_.get(haConfigMap, [
                "ha.host.selfFencer.interval",
                "name",
              ])}
              labelTooltip={
                <ReactMarkdown>
                  {_.get(haConfigMap, [
                    "ha.host.selfFencer.interval",
                    "description",
                  ])}
                </ReactMarkdown>
              }
              required
              labelClassName="w-80"
              suffix={
                <span style={{ marginLeft: 8 }}>
                  {intl.formatMessage({
                    id: "second",
                    defaultMessage: " seconds",
                  })}
                </span>
              }
            />

            <InputUnitField
              form={form}
              name="hostSelfFencerMaxAttempts"
              label={_.get(haConfigMap, [
                "ha.host.selfFencer.maxAttempts",
                "name",
              ])}
              labelTooltip={
                <ReactMarkdown>
                  {_.get(haConfigMap, [
                    "ha.host.selfFencer.maxAttempts",
                    "description",
                  ])}
                </ReactMarkdown>
              }
              hint={intl.formatMessage({
                id: "ha.action.ha.host.selfFencer.maxAttempts.description",
                defaultMessage:
                  "If self-check fails more than the current setting times, the system will diagnose as a host exception.",
              })}
              required
              labelClassName="w-80"
              suffix={
                <span style={{ marginLeft: 8 }}>
                  {intl.formatMessage({
                    id: "count.ci",
                    defaultMessage: "times",
                  })}
                </span>
              }
            />
          </FieldStack>
        </ZSVForm.Card>

        <ZSVForm.Card
          title={intl.formatMessage({
            id: "Advanced.Settings",
            defaultMessage: "Advanced Settings",
          })}
        >
          <FieldStack>
            <SwitchField
              form={form}
              name="vmHaLevel"
              label={_.get(haConfigMap, ["ha.vm.ha.level", "name"])}
              labelTooltip={
                <ReactMarkdown>
                  {_.get(haConfigMap, ["ha.vm.ha.level", "description"])}
                </ReactMarkdown>
              }
              labelClassName="w-80"
            />

            <SwitchField
              form={form}
              name="allowSiblingCrossClusters"
              label={_.get(haConfigMap, [
                "ha.allow.slibing.cross.clusters",
                "name",
              ])}
              labelTooltip={
                <ReactMarkdown>
                  {_.get(haConfigMap, [
                    "ha.allow.slibing.cross.clusters",
                    "description",
                  ])}
                </ReactMarkdown>
              }
              labelClassName="w-80"
            />

            <SelectField
              form={form}
              name="notificationTimeliness"
              label={_.get(haConfigMap, ["ha.notification.timeliness", "name"])}
              labelTooltip={
                <ReactMarkdown>
                  {_.get(haConfigMap, [
                    "ha.notification.timeliness",
                    "description",
                  ])}
                </ReactMarkdown>
              }
              options={notificationOptions}
              size="s"
              labelClassName="w-80"
            />

            {HA_ADVANCE_UNIT_FIELDS.map(renderUnitField)}
          </FieldStack>
        </ZSVForm.Card>
      </Form>
    </DialogForm>
  );
};

export default ModifyHaStrategic;
