import { getPerformanceAlarmMetric } from "../performance-metrics";

export const RESOURCE_LABEL_BY_NAMESPACE = {
  "ZStack/LoadBalancer": "ListenerUuid",
  "ZStack/VM": "VMUuid",
  "ZStack/BaremetalVM": "BaremetalVMUuid",
  "ZStack/Baremetal2VM": "Baremetal2VMUuid",
  "ZStack/VRouter": "VMUuid",
  "ZStack/BackupStorage": "BackupStorageUuid",
  "ZStack/DisasterRecoveryStorage": "BackupStorageUuid",
  "ZStack/PrimaryStorage": "PrimaryStorageUuid",
  "ZStack/Host": "HostUuid",
  "ZStack/VIP": "VipUUID",
  "ZStack/L3Network": "L3NetworkUuid",
  "ZStack/Volume": "VolumeUuid",
} as const;

type ResourceNamespace = keyof typeof RESOURCE_LABEL_BY_NAMESPACE;

export type AlarmTargetConfigResult =
  | { kind: "not-performance" }
  | {
      kind: "valid";
      resourceKey: string;
      deviceKey?: string;
    }
  | {
      kind: "invalid";
      reason:
        | "missing-resource-key"
        | "invalid-label-names"
        | "multiple-device-keys";
    };

export interface AlarmApiLabel {
  key?: unknown;
  operator?: unknown;
  op?: unknown;
  value?: unknown;
}

export type AlarmFormLabels = Array<Record<string, string | string[]>>;

const SAFE_FILTER_VALUE = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;

export function getAlarmTargetConfig(
  namespace: string,
  metricName: string,
): AlarmTargetConfigResult {
  const metric = getPerformanceAlarmMetric(namespace, metricName);
  if (!metric) {
    return { kind: "not-performance" };
  }

  const resourceKey =
    RESOURCE_LABEL_BY_NAMESPACE[namespace as ResourceNamespace];
  if (!resourceKey) {
    return { kind: "invalid", reason: "missing-resource-key" };
  }
  if (
    !Array.isArray(metric.labelNames) ||
    metric.labelNames.some((labelName) => typeof labelName !== "string")
  ) {
    return { kind: "invalid", reason: "invalid-label-names" };
  }

  const labelNames = metric.labelNames as string[];
  if (
    labelNames.filter((labelName) => labelName === resourceKey).length !== 1
  ) {
    return { kind: "invalid", reason: "missing-resource-key" };
  }

  const deviceKeys = labelNames.filter(
    (labelName) => labelName !== resourceKey,
  );
  if (deviceKeys.length > 1) {
    return { kind: "invalid", reason: "multiple-device-keys" };
  }

  return {
    kind: "valid",
    resourceKey,
    deviceKey: deviceKeys[0],
  };
}

export function getFormLabelValues(
  labels: AlarmFormLabels | undefined,
  key: string,
): string[] {
  const rawValue = labels?.[0]?.[key];
  if (Array.isArray(rawValue)) {
    return rawValue.filter(
      (value): value is string => typeof value === "string" && value.length > 0,
    );
  }
  return typeof rawValue === "string" && rawValue.length > 0 ? [rawValue] : [];
}

export function setDeviceFormLabel(
  labels: AlarmFormLabels | undefined,
  deviceKey: string,
  value: string,
): AlarmFormLabels {
  const current = labels?.[0] ?? {};
  if (!value) {
    const { [deviceKey]: _removed, ...rest } = current;
    return [rest];
  }
  return [{ ...current, [deviceKey]: value }];
}

export type AlarmTargetValidationResult =
  | { kind: "valid" }
  | {
      kind: "invalid";
      reason:
        | "invalid-config"
        | "resource-required"
        | "single-resource-required"
        | "device-required";
    };

export function validateAlarmTargetLabels(
  namespace: string,
  metricName: string,
  labels: AlarmFormLabels | undefined,
): AlarmTargetValidationResult {
  const config = getAlarmTargetConfig(namespace, metricName);
  if (config.kind === "not-performance") {
    return { kind: "valid" };
  }
  if (config.kind === "invalid") {
    return { kind: "invalid", reason: "invalid-config" };
  }

  const resources = getFormLabelValues(labels, config.resourceKey);
  if (resources.length === 0) {
    return { kind: "invalid", reason: "resource-required" };
  }
  if (!config.deviceKey) {
    return { kind: "valid" };
  }
  if (resources.length !== 1) {
    return { kind: "invalid", reason: "single-resource-required" };
  }
  if (getFormLabelValues(labels, config.deviceKey).length !== 1) {
    return { kind: "invalid", reason: "device-required" };
  }
  return { kind: "valid" };
}

function getRuleOperator(label: AlarmApiLabel): unknown {
  return label.operator ?? label.op;
}

function getRulesByKey(labels: AlarmApiLabel[], key: string) {
  return labels.filter((label) => label?.key === key);
}

export function getAlarmRuleValues(
  labels: AlarmApiLabel[] | undefined,
  key: string,
): string[] | undefined {
  if (!Array.isArray(labels)) {
    return undefined;
  }
  const rules = getRulesByKey(labels, key);
  if (rules.length !== 1 || typeof rules[0].value !== "string") {
    return undefined;
  }
  const operator = getRuleOperator(rules[0]);
  if (operator !== "Equal" && operator !== "Regex") {
    return undefined;
  }
  return rules[0].value
    .split("|")
    .map((value) => value.trim())
    .filter(Boolean);
}

export type RestoreDeviceLabelResult =
  | { kind: "not-required" }
  | { kind: "valid"; value: string }
  | {
      kind: "invalid";
      reason:
        | "single-resource-required"
        | "missing-device-label"
        | "device-operator-must-equal";
    };

export function restoreDeviceLabel(
  config: AlarmTargetConfigResult,
  labels: AlarmApiLabel[] | undefined,
): RestoreDeviceLabelResult {
  if (config.kind !== "valid" || !config.deviceKey) {
    return { kind: "not-required" };
  }

  const resources = getAlarmRuleValues(labels, config.resourceKey);
  if (!resources || resources.length !== 1) {
    return { kind: "invalid", reason: "single-resource-required" };
  }

  if (!Array.isArray(labels)) {
    return { kind: "invalid", reason: "missing-device-label" };
  }
  const deviceRules = getRulesByKey(labels, config.deviceKey);
  if (
    deviceRules.length !== 1 ||
    typeof deviceRules[0].value !== "string" ||
    deviceRules[0].value.length === 0
  ) {
    return { kind: "invalid", reason: "missing-device-label" };
  }
  if (getRuleOperator(deviceRules[0]) !== "Equal") {
    return { kind: "invalid", reason: "device-operator-must-equal" };
  }

  return { kind: "valid", value: deviceRules[0].value };
}

export function buildResourceFilter(
  resourceKey: string,
  resourceUuid: string,
): string | undefined {
  if (
    !Object.values(RESOURCE_LABEL_BY_NAMESPACE).includes(
      resourceKey as (typeof RESOURCE_LABEL_BY_NAMESPACE)[ResourceNamespace],
    ) ||
    !SAFE_FILTER_VALUE.test(resourceUuid)
  ) {
    return undefined;
  }
  return `${resourceKey}=${resourceUuid}`;
}

export type DeviceOptionsResult =
  | { kind: "valid"; options: Array<{ label: string; value: string }> }
  | { kind: "invalid" };

export function parseDeviceOptions(
  labels: unknown,
  resourceKey: string,
  resourceUuid: string,
  deviceKey: string,
): DeviceOptionsResult {
  if (!Array.isArray(labels)) {
    return { kind: "invalid" };
  }

  const values = new Set<string>();
  for (const label of labels) {
    if (!label || typeof label !== "object") {
      return { kind: "invalid" };
    }
    const record = label as Record<string, unknown>;
    if (
      record[resourceKey] !== resourceUuid ||
      typeof record[deviceKey] !== "string" ||
      record[deviceKey].length === 0
    ) {
      return { kind: "invalid" };
    }
    values.add(record[deviceKey]);
  }

  const options = [...values]
    .sort((left, right) => {
      const leftNumber = Number(left);
      const rightNumber = Number(right);
      if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
        return leftNumber - rightNumber;
      }
      return left.localeCompare(right);
    })
    .map((value) => ({ label: value, value }));

  return { kind: "valid", options };
}
