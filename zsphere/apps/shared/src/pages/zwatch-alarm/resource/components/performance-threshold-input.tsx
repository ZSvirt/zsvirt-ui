import { Input, Select } from "@zstack/design";
import { useIntl } from "react-intl";

import {
  getNativeThresholdUnit,
  type PerformanceAlarmMetric,
  type PerformanceThresholdValue,
} from "../performance-metrics";

interface PerformanceThresholdInputProps {
  metric: PerformanceAlarmMetric;
  value?: number | PerformanceThresholdValue;
  onChange?: (value: PerformanceThresholdValue) => void;
  id?: string;
}

export default function PerformanceThresholdInput({
  metric,
  value,
  onChange,
  id,
}: PerformanceThresholdInputProps) {
  const intl = useIntl();
  const number = typeof value === "object" ? value.number : (value ?? "");
  const unit =
    typeof value === "object" ? value.unit : getNativeThresholdUnit(metric);
  const unitNames = Object.keys(metric.alarmThreshold.units);
  const factor = metric.alarmThreshold.units[unit];
  const formatUnit = (key: string) =>
    key === "count"
      ? intl.formatMessage({ id: "count", defaultMessage: "个" })
      : key;

  return (
    <div className="flex items-center gap-2">
      <Input
        id={id}
        className="w-28"
        type="number"
        step={1}
        min={
          factor
            ? Math.max(1, Math.ceil(metric.alarmThreshold.min / factor))
            : undefined
        }
        max={
          factor ? Math.floor(metric.alarmThreshold.max / factor) : undefined
        }
        inputMode="numeric"
        aria-label={intl.formatMessage({
          id: "zwatchAlarm.field.threshold.placeholder",
          defaultMessage: "值",
        })}
        value={number}
        onChange={(event) => {
          const text = event.target.value.trim();
          onChange?.({ number: text === "" ? "" : Number(text), unit });
        }}
      />
      {unitNames.length > 1 ? (
        <Select
          className="w-20"
          value={unit}
          options={unitNames.map((key) => ({
            label: formatUnit(key),
            value: key,
          }))}
          onValueChange={(nextUnit) => onChange?.({ number, unit: nextUnit })}
          selectContentProps={{
            "aria-label": intl.formatMessage({
              id: "alarm.performance.threshold.unit",
              defaultMessage: "阈值单位",
            }),
          }}
        />
      ) : (
        <span>{formatUnit(unit)}</span>
      )}
    </div>
  );
}
