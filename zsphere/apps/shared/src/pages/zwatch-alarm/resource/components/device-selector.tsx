import { gql, useQuery } from "@apollo/client";
import { Alert, Button, Select, Spin } from "@zstack/design";
import React, {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";

import {
  type AlarmFormLabels,
  buildResourceFilter,
  getFormLabelValues,
  parseDeviceOptions,
  setDeviceFormLabel,
} from "../utils/alarm-target";

export const queryAlarmMetricLabelList = gql`
  query queryAlarmMetricLabelList(
    $namespace: String!
    $metricName: String!
    $labelNames: [String!]!
    $filterLabels: String
  ) {
    metricLabelList(
      namespace: $namespace
      metricName: $metricName
      labelNames: $labelNames
      filterLabels: $filterLabels
    ) {
      labels {
        VMUuid
        HostUuid
        VCPUId
        CPUNum
        DiskName
        NicName
      }
    }
  }
`;

interface DeviceSelectorProps {
  namespace: string;
  metricName: string;
  resourceKey: string;
  deviceKey: string;
  value?: AlarmFormLabels;
  onChange?: (value: AlarmFormLabels) => void;
}

interface MetricLabelListData {
  metricLabelList: {
    labels: Array<Record<string, string | undefined>>;
  };
}

interface PendingDeviceSelection {
  queryIdentity: string;
  value: string;
}

const DEVICE_LABEL_MESSAGES: Record<
  string,
  { id: string; defaultMessage: string }
> = {
  VCPUId: {
    id: "zwatchAlarm.device.vcpu",
    defaultMessage: "vCPU",
  },
  CPUNum: {
    id: "zwatchAlarm.device.cpu",
    defaultMessage: "CPU",
  },
  DiskName: {
    id: "zwatchAlarm.device.disk",
    defaultMessage: "磁盘",
  },
  NicName: {
    id: "zwatchAlarm.device.nic",
    defaultMessage: "网卡",
  },
};

interface DeviceSelectControlProps extends DeviceSelectorProps {
  labelId: string;
}

const DeviceSelectControl: React.FC<DeviceSelectControlProps> = ({
  labelId,
  namespace,
  metricName,
  resourceKey,
  deviceKey,
  value,
  onChange,
}) => {
  const intl = useIntl();
  const [staleSelection, setStaleSelection] = useState(false);
  const pendingSelectionRef = useRef<PendingDeviceSelection | null>(null);
  const resourceUuids = getFormLabelValues(value, resourceKey);
  const resourceUuid = resourceUuids.length === 1 ? resourceUuids[0] : "";
  const filterLabels = buildResourceFilter(resourceKey, resourceUuid);
  const shouldQuery = resourceUuids.length === 1 && Boolean(filterLabels);
  const { data, loading, error, refetch } = useQuery<MetricLabelListData>(
    queryAlarmMetricLabelList,
    {
      variables: {
        namespace,
        metricName,
        labelNames: [resourceKey, deviceKey],
        filterLabels,
      },
      skip: !shouldQuery,
      fetchPolicy: "no-cache",
    },
  );

  const optionsResult = useMemo(
    () =>
      data
        ? parseDeviceOptions(
            data.metricLabelList?.labels,
            resourceKey,
            resourceUuid,
            deviceKey,
          )
        : undefined,
    [data, deviceKey, resourceKey, resourceUuid],
  );
  const options = useMemo(
    () => (optionsResult?.kind === "valid" ? optionsResult.options : []),
    [optionsResult],
  );
  const selectedValue = getFormLabelValues(value, deviceKey)[0];
  const queryIdentity = `${namespace}\u0000${metricName}\u0000${resourceKey}\u0000${resourceUuid}\u0000${deviceKey}`;

  useLayoutEffect(() => {
    const pendingSelection = pendingSelectionRef.current;
    if (pendingSelection && pendingSelection.queryIdentity !== queryIdentity) {
      pendingSelectionRef.current = null;
      setStaleSelection(false);
    }
    if (!shouldQuery) {
      return;
    }

    if (loading || error || optionsResult?.kind === "invalid") {
      if (selectedValue) {
        pendingSelectionRef.current = {
          queryIdentity,
          value: selectedValue,
        };
        onChange?.(setDeviceFormLabel(value, deviceKey, ""));
      }
      return;
    }

    if (optionsResult?.kind !== "valid") {
      return;
    }

    const candidate =
      pendingSelectionRef.current?.queryIdentity === queryIdentity
        ? pendingSelectionRef.current.value
        : selectedValue;
    if (!candidate) {
      return;
    }
    if (options.some((option) => option.value === candidate)) {
      pendingSelectionRef.current = null;
      setStaleSelection(false);
      if (!selectedValue) {
        onChange?.(setDeviceFormLabel(value, deviceKey, candidate));
      }
      return;
    }

    pendingSelectionRef.current = null;
    setStaleSelection(true);
    if (selectedValue) {
      onChange?.(setDeviceFormLabel(value, deviceKey, ""));
    }
  }, [
    deviceKey,
    error,
    loading,
    onChange,
    options,
    optionsResult,
    queryIdentity,
    selectedValue,
    shouldQuery,
    value,
  ]);

  if (resourceUuids.length > 1) {
    return (
      <Alert variant="danger">
        {intl.formatMessage({
          id: "zwatchAlarm.device.singleResourceRequired",
          defaultMessage: "该报警条目只能选择一个资源",
        })}
      </Alert>
    );
  }

  if (!resourceUuid) {
    return (
      <Alert variant="info">
        {intl.formatMessage({
          id: "zwatchAlarm.device.selectResourceFirst",
          defaultMessage: "请先选择资源",
        })}
      </Alert>
    );
  }

  if (!filterLabels) {
    return (
      <Alert variant="danger">
        {intl.formatMessage({
          id: "zwatchAlarm.device.invalidResource",
          defaultMessage: "所选资源标识无效，无法加载设备",
        })}
      </Alert>
    );
  }

  if (loading) {
    return (
      <div
        className="flex items-center gap-2 text-sm text-neutral-600"
        role="status"
      >
        <Spin spinning fullscreen={false} size="small" />
        {intl.formatMessage({
          id: "zwatchAlarm.device.loading",
          defaultMessage: "正在加载设备...",
        })}
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="danger">
        <div className="flex items-center gap-2">
          <span>
            {intl.formatMessage({
              id: "zwatchAlarm.device.queryError",
              defaultMessage: "加载设备失败，请重试",
            })}
          </span>
          <Button type="button" variant="link" onClick={() => void refetch()}>
            {intl.formatMessage({ id: "retry", defaultMessage: "重试" })}
          </Button>
        </div>
      </Alert>
    );
  }

  if (optionsResult?.kind === "invalid") {
    return (
      <Alert variant="danger">
        <div className="flex items-center gap-2">
          <span>
            {intl.formatMessage({
              id: "zwatchAlarm.device.invalidResponse",
              defaultMessage: "设备标签数据无效，请联系管理员",
            })}
          </span>
          <Button type="button" variant="link" onClick={() => void refetch()}>
            {intl.formatMessage({ id: "retry", defaultMessage: "重试" })}
          </Button>
        </div>
      </Alert>
    );
  }

  if (optionsResult && options.length === 0) {
    return (
      <Alert variant="info">
        {intl.formatMessage({
          id: "zwatchAlarm.device.empty",
          defaultMessage: "所选资源没有可用设备",
        })}
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {staleSelection && (
        <Alert variant="warning">
          {intl.formatMessage({
            id: "zwatchAlarm.device.unavailable",
            defaultMessage: "原设备已不可用，请重新选择",
          })}
        </Alert>
      )}
      <Select
        aria-labelledby={labelId}
        aria-required="true"
        options={options}
        value={selectedValue}
        onValueChange={(nextValue) => {
          pendingSelectionRef.current = null;
          setStaleSelection(false);
          onChange?.(setDeviceFormLabel(value, deviceKey, nextValue));
        }}
        placeholder={intl.formatMessage({
          id: "zwatchAlarm.device.placeholder",
          defaultMessage: "请选择设备",
        })}
        emptyPlaceholderText={intl.formatMessage({
          id: "zwatchAlarm.device.empty",
          defaultMessage: "所选资源没有可用设备",
        })}
      />
    </div>
  );
};

const DeviceSelector: React.FC<DeviceSelectorProps> = (props) => {
  const intl = useIntl();
  const labelId = useId();
  const deviceLabel = DEVICE_LABEL_MESSAGES[props.deviceKey] ?? {
    id: "zwatchAlarm.device.label",
    defaultMessage: "设备",
  };

  return (
    <div className="mb-3 flex items-start gap-2.5">
      <div
        id={labelId}
        className="flex min-h-8 w-40 shrink-0 items-center text-sm text-neutral-600"
      >
        {intl.formatMessage(deviceLabel)}
        <span className="text-danger-500 ml-1" aria-hidden="true">
          *
        </span>
      </div>
      <div className="w-100 min-w-0">
        <DeviceSelectControl {...props} labelId={labelId} />
      </div>
    </div>
  );
};

export default DeviceSelector;
