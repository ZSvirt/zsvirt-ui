import { escapeRegExp } from "lodash-es";
import type { IntlShape } from "react-intl";

import Metrics from "./constant/Metrics.json";

export interface PerformanceAlarmMetric {
  namespace: string;
  name: string;
  labelNames: string[];
  unit: "ms" | "percent" | "count";
  alarmThreshold: {
    min: number;
    max: number;
    units: Record<string, number>;
  };
}

export interface PerformanceThresholdValue {
  number: number | "";
  unit: string;
}

export interface PerformanceAlarmLabel {
  key: string;
  op: "Equal" | "Regex";
  value: string;
}

type InputErrorCode = "threshold" | "unit" | "range" | "resource" | "device";

export class PerformanceAlarmInputError extends Error {
  constructor(
    readonly code: InputErrorCode,
    readonly range?: { min: number; max: number; unit: string },
  ) {
    super(`Invalid performance alarm ${code}`);
    this.name = "PerformanceAlarmInputError";
  }
}

export function formatPerformanceAlarmError(
  intl: Pick<IntlShape, "formatMessage">,
  error: unknown,
): string {
  if (error instanceof PerformanceAlarmInputError) {
    switch (error.code) {
      case "threshold":
        return intl.formatMessage({
          id: "alarm.performance.threshold.invalid",
          defaultMessage: "请输入有效的整数阈值",
        });
      case "unit":
        return intl.formatMessage({
          id: "alarm.performance.threshold.unit.invalid",
          defaultMessage: "请选择有效的阈值单位",
        });
      case "range":
        return intl.formatMessage(
          {
            id: "alarm.performance.threshold.range",
            defaultMessage: "阈值须为 {min}～{max} {unit} 之间的整数",
          },
          {
            ...error.range,
            unit:
              error.range?.unit === "count"
                ? intl.formatMessage({ id: "count", defaultMessage: "个" })
                : error.range?.unit,
          },
        );
      case "resource":
        return intl.formatMessage({
          id: "alarm.performance.resource.invalid",
          defaultMessage: "请选择有效的报警资源；设备级指标仅支持单个资源",
        });
      case "device":
        return intl.formatMessage({
          id: "alarm.performance.device.required",
          defaultMessage: "请选择有效的设备",
        });
    }
  }
  return intl.formatMessage({
    id: "alarm.performance.submit.failed",
    defaultMessage: "报警器提交失败，请检查输入并重试。",
  });
}

export function getPerformanceAlarmMetric(
  namespace: string,
  metricName: string,
): PerformanceAlarmMetric | undefined {
  const metric = (Metrics as Record<string, Record<string, unknown>>)[
    namespace
  ]?.[metricName];
  if (
    typeof metric !== "object" ||
    metric === null ||
    !("alarmThreshold" in metric)
  ) {
    return undefined;
  }
  return metric as PerformanceAlarmMetric;
}

export function getNativeThresholdUnit(metric: PerformanceAlarmMetric): string {
  return metric.unit === "percent" ? "%" : metric.unit;
}

/** Alarm APIs accept the metric's native unit, never the display unit. */
export function toPerformanceAlarmThreshold(
  metric: PerformanceAlarmMetric,
  input: unknown,
): number {
  let number: unknown = input;
  let unit: unknown = getNativeThresholdUnit(metric);
  if (typeof input === "object" && input !== null) {
    number = "number" in input ? input.number : undefined;
    unit = "unit" in input ? input.unit : undefined;
  }
  if (
    typeof number !== "number" ||
    !Number.isFinite(number) ||
    !Number.isInteger(number)
  ) {
    throw new PerformanceAlarmInputError("threshold");
  }
  const { min, max, units } = metric.alarmThreshold;
  if (
    typeof unit !== "string" ||
    !Object.prototype.hasOwnProperty.call(units, unit)
  ) {
    throw new PerformanceAlarmInputError("unit");
  }
  const factor = units[unit];
  if (!Number.isFinite(factor) || factor <= 0) {
    throw new PerformanceAlarmInputError("unit");
  }
  const minimum = Math.max(1, Math.ceil(min / factor));
  const maximum = Math.floor(max / factor);
  if (number < minimum || number > maximum) {
    throw new PerformanceAlarmInputError("range", {
      min: minimum,
      max: maximum,
      unit,
    });
  }
  return number * factor;
}

/** A device rule always identifies one resource and one concrete device. */
export function buildPerformanceAlarmLabels(
  metric: PerformanceAlarmMetric,
  input: unknown,
): PerformanceAlarmLabel[] {
  if (
    !Array.isArray(input) ||
    input.length !== 1 ||
    !input[0] ||
    typeof input[0] !== "object"
  ) {
    throw new PerformanceAlarmInputError("resource");
  }
  const values: Record<string, unknown> = input[0];
  const resourceKey = metric.namespace === "ZStack/VM" ? "VMUuid" : "HostUuid";
  const resourceValue = values[resourceKey];
  const resources: unknown[] = Array.isArray(resourceValue)
    ? resourceValue
    : [resourceValue];
  const deviceKey = metric.labelNames.find((key) => key !== resourceKey);
  if (
    resources.length === 0 ||
    (deviceKey && resources.length !== 1) ||
    resources.some((value) => typeof value !== "string" || !value.trim()) ||
    Object.keys(values).some((key) => !metric.labelNames.includes(key))
  ) {
    throw new PerformanceAlarmInputError("resource");
  }
  const uuids = [...new Set(resources as string[])];
  const labels: PerformanceAlarmLabel[] = [
    {
      key: resourceKey,
      op: uuids.length === 1 ? "Equal" : "Regex",
      value: uuids.length === 1 ? uuids[0] : uuids.map(escapeRegExp).join("|"),
    },
  ];
  if (deviceKey) {
    const device = values[deviceKey];
    if (typeof device !== "string" || !device.trim()) {
      throw new PerformanceAlarmInputError("device");
    }
    labels.push({ key: deviceKey, op: "Equal", value: device });
  }
  return labels;
}

export function toPerformanceAlarmUpdateLabels(
  labels: PerformanceAlarmLabel[],
  currentLabels: ReadonlyArray<{ key?: string | null; uuid?: string | null }>,
) {
  return labels.map(({ op, ...label }) => {
    const current = currentLabels.find((item) => item.key === label.key);
    if (!current?.uuid) {
      throw new PerformanceAlarmInputError("device");
    }
    return { ...label, operator: op, uuid: current.uuid };
  });
}
