import { gql, useLazyQuery } from "@apollo/client";
import { Checkbox, Select } from "@zstack/design";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";

import METRIC_LABELS_JSON from "../constant/MetricLabels.json";
import METRICS_JSON from "../constant/Metrics.json";
import {
  type AlarmLabelValues,
  type AlarmMetricDefinition,
  type AlarmResource,
  buildAlarmLabels,
  getCpuCount,
  getPointLabelNames,
  getPointLabelOptions,
  type MetricLabelRow,
  type PointLabelName,
} from "./point-config";

const METRICS = METRICS_JSON as Record<
  string,
  Record<string, AlarmMetricDefinition>
>;
const METRIC_LABELS = METRIC_LABELS_JSON as Record<string, { title: string }>;

const QUERY_METRIC_LABEL_LIST = gql`
  query metricLabelList(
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
        BaremetalVMUuid
        HostUuid
        CPUNum
        DiskDeviceLetter
        NetworkDeviceLetter
        MountPoint
        InterfaceName
      }
    }
  }
`;

interface MetricLabelListData {
  metricLabelList?: {
    labels?: MetricLabelRow[];
  };
}

interface MetricLabelListVariables {
  namespace: string;
  metricName: string;
  labelNames: string[];
  filterLabels?: string;
}

interface IProps {
  namespace: string;
  metricName: string;
  resourceUuid?: string;
  resources: AlarmResource[];
  sourceCpuNum?: number;
  defaultSpecified?: boolean;
  value?: AlarmLabelValues[];
  onChange?: (value: AlarmLabelValues[]) => void;
  translatePointConfigName: (name: string) => React.ReactNode;
}

function getInitialPointLabelValues(
  value: AlarmLabelValues[] | undefined,
  pointLabelNames: PointLabelName[],
): Partial<Record<PointLabelName, string>> {
  const labels = value?.[0] ?? {};

  return pointLabelNames.reduce<Partial<Record<PointLabelName, string>>>(
    (result, label) => {
      const labelValue = labels[label];
      if (typeof labelValue === "string") {
        result[label] = labelValue;
      }
      return result;
    },
    {},
  );
}

const PointConfigSelector: React.FC<IProps> = ({
  namespace,
  metricName,
  resourceUuid,
  resources,
  sourceCpuNum,
  defaultSpecified = true,
  value,
  onChange,
  translatePointConfigName,
}) => {
  const intl = useIntl();
  const metric = METRICS[namespace]?.[metricName];
  const pointLabelNames = useMemo(() => getPointLabelNames(metric), [metric]);
  const selectedResourceUuid = resourceUuid ?? resources[0]?.uuid;
  const fieldKey = `${namespace}:${metricName}:${selectedResourceUuid ?? ""}`;
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  const pointLabelNamesRef = useRef(pointLabelNames);
  const [isSpecified, setIsSpecified] = useState(defaultSpecified);
  const [selectedValues, setSelectedValues] = useState<
    Partial<Record<PointLabelName, string>>
  >(() => getInitialPointLabelValues(value, pointLabelNames));

  const [queryMetricLabelList, { data, loading, error }] = useLazyQuery<
    MetricLabelListData,
    MetricLabelListVariables
  >(QUERY_METRIC_LABEL_LIST, {
    fetchPolicy: "no-cache",
  });

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    valueRef.current = value;
    pointLabelNamesRef.current = pointLabelNames;
  }, [pointLabelNames, value]);

  useEffect(() => {
    setIsSpecified(defaultSpecified);
    setSelectedValues(
      getInitialPointLabelValues(valueRef.current, pointLabelNamesRef.current),
    );
  }, [defaultSpecified, fieldKey]);

  useEffect(() => {
    const needsMetricLabelQuery = pointLabelNames.some(
      (label) => label !== "CPUNum" || metricName === "CpuTemperature",
    );
    if (!needsMetricLabelQuery) {
      return;
    }

    const uuidLabel = metric?.labelNames?.find((label) =>
      label.toLowerCase().includes("uuid"),
    );
    const variables: MetricLabelListVariables = {
      namespace: namespace === "ZStack/VRouter" ? "ZStack/VM" : namespace,
      metricName,
      labelNames: metric?.labelNames ?? [],
    };

    if (metric?.filterLabels) {
      variables.filterLabels = encodeURIComponent(metric.filterLabels);
    }
    if (uuidLabel && selectedResourceUuid) {
      variables.filterLabels = `${uuidLabel}=${selectedResourceUuid}`;
    }

    void queryMetricLabelList({ variables });
  }, [
    metric,
    metricName,
    namespace,
    pointLabelNames,
    queryMetricLabelList,
    selectedResourceUuid,
  ]);

  useEffect(() => {
    onChangeRef.current?.(
      buildAlarmLabels({
        metric,
        resources,
        resourceUuid,
        specified: isSpecified,
        pointLabelValues: selectedValues,
      }),
    );
  }, [isSpecified, metric, resourceUuid, resources, selectedValues]);

  const cpuCount = getCpuCount(resources, sourceCpuNum);
  const metricLabelRows = data?.metricLabelList?.labels ?? [];
  const selectPlaceholder = loading
    ? intl.formatMessage({
        id: "loading",
        defaultMessage: "加载中...",
      })
    : intl.formatMessage({
        id: "global.field.validator.select.required",
        defaultMessage: "选择不能为空",
      });

  return (
    <div className="box-border w-100 max-w-full rounded-sm bg-neutral-100 p-4">
      <div className="mb-4 flex items-center">
        <Checkbox
          id={`point-config-${fieldKey}`}
          checked={isSpecified}
          onCheckedChange={(checked) => {
            const nextSpecified = checked === true;
            setIsSpecified(nextSpecified);
            if (!nextSpecified) {
              setSelectedValues({});
            }
          }}
        />
        <label
          htmlFor={`point-config-${fieldKey}`}
          className="cursor-pointer pl-2 text-sm text-neutral-700"
        >
          {intl.formatMessage({
            id: "appointConfig",
            defaultMessage: "指定配置",
          })}
        </label>
      </div>

      {isSpecified && (
        <div className="flex flex-col gap-3">
          {pointLabelNames.map((label, index) => {
            const options = getPointLabelOptions({
              label,
              labelNames: metric?.labelNames ?? [],
              metricName,
              metricLabelRows,
              selectedValues,
              cpuCount,
            });
            const title = METRIC_LABELS[label]?.title ?? label;

            return (
              <div className="flex items-center gap-3" key={label}>
                <div className="flex w-20 shrink-0 items-center justify-start text-sm text-neutral-700">
                  {translatePointConfigName(title)}
                  <span className="text-danger-600 ml-0.5">*</span>
                </div>
                <Select
                  className={label === "CPUNum" ? "w-32" : "w-60"}
                  disabled={loading}
                  value={selectedValues[label]}
                  placeholder={selectPlaceholder}
                  options={options.map((option) => ({
                    label: option,
                    value: option,
                  }))}
                  onValueChange={(nextValue) => {
                    setSelectedValues((currentValues) => {
                      const nextValues = {
                        ...currentValues,
                        [label]: nextValue,
                      };
                      pointLabelNames.slice(index + 1).forEach((nextLabel) => {
                        delete nextValues[nextLabel];
                      });
                      return nextValues;
                    });
                  }}
                />
              </div>
            );
          })}
          {error && (
            <div className="text-danger-600 text-xs" role="alert">
              {intl.formatMessage({
                id: "common.fetch.error",
                defaultMessage: "获取数据失败",
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

PointConfigSelector.displayName = "PointConfigSelector";

export default PointConfigSelector;
