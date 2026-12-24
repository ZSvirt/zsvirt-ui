import { Alert } from "@zstack/design";
import type { FormInstance } from "antd/es/form";
import React from "react";
import { useIntl } from "react-intl";

import METRICS_JSON from "../constant/Metrics.json";
import {
  type AlarmFormLabels,
  getAlarmTargetConfig,
} from "../utils/alarm-target";
import DeviceSelector from "./device-selector";
import ResourceCom from "./resource";

const METRICS = METRICS_JSON as Record<
  string,
  Record<string, { labelNames?: string[] }>
>;

interface IProps {
  namespace: string;
  metricName: string;
  resourceUuid?: string;
  form: FormInstance;
  isDefault?: boolean;
  componentMap?: any;
  value?: AlarmFormLabels;
  onChange?: (value: AlarmFormLabels) => void;
}

export interface IResource {
  uuid: string;
  [prop: string]: string;
}

const ResourceSelector: React.FC<IProps> = ({
  namespace,
  metricName,
  resourceUuid,
  form,
  isDefault = false,
  componentMap,
  value,
  onChange,
}) => {
  const intl = useIntl();
  const labelNames = METRICS[namespace]?.[metricName]?.labelNames ?? [];
  const targetConfig = getAlarmTargetConfig(namespace, metricName);
  const requiresDevice =
    targetConfig.kind === "valid" && Boolean(targetConfig.deviceKey);

  return (
    <>
      {!isDefault && labelNames.length > 0 && (
        <ResourceCom
          form={form}
          name="resources"
          namespace={namespace}
          metricName={metricName}
          resourceUuid={resourceUuid}
          componentMap={componentMap}
          singleSelection={requiresDevice}
        />
      )}
      {!isDefault && targetConfig.kind === "invalid" && (
        <Alert variant="danger">
          {intl.formatMessage({
            id: "zwatchAlarm.device.invalidConfig",
            defaultMessage: "报警指标设备标签配置无效",
          })}
        </Alert>
      )}
      {!isDefault &&
        targetConfig.kind === "valid" &&
        targetConfig.deviceKey && (
          <DeviceSelector
            namespace={namespace}
            metricName={metricName}
            resourceKey={targetConfig.resourceKey}
            deviceKey={targetConfig.deviceKey}
            value={value}
            onChange={onChange}
          />
        )}
    </>
  );
};

export default ResourceSelector;
