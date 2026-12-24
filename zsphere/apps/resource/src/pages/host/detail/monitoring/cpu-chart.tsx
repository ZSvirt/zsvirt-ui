import type { IBusinessMonitorProps } from "@zstack/zsphere-components";
import { BusinessMonitor } from "@zstack/zsphere-components";
import type { FC } from "react";
import { useMemo } from "react";
import { useIntl } from "react-intl";

import {
  buildMonitoringMetricQuery,
  type MonitoringResource,
} from "./metric-config";

const { MonitorChart, MonitorTitle } = BusinessMonitor;

interface IProps extends IBusinessMonitorProps {
  monitorKey: string;
}

interface ICPUReadyChartProps extends IProps {
  contractResource: MonitoringResource;
}

export const CPUReadyChart: FC<ICPUReadyChartProps> = ({
  contractResource,
  monitorKey,
  labels,
  isEmpty,
  ...props
}) => {
  const intl = useIntl();
  const query = buildMonitoringMetricQuery(
    contractResource,
    monitorKey,
    labels,
  );
  const metricNameMap = new Map([
    [
      "CPUReadyTimeMilliseconds",
      intl.formatMessage({
        id: "CPUReadyTimeMilliseconds",
        defaultMessage: "CPU 就绪时间",
      }),
    ],
    [
      "CPUReadyTimeMillisecondsByCPU",
      intl.formatMessage({
        id: "CPUReadyTimeMillisecondsByCPU",
        defaultMessage: "各 CPU 就绪时间",
      }),
    ],
    [
      "CPUReadinessPercent",
      intl.formatMessage({
        id: "CPUReadinessPercent",
        defaultMessage: "CPU 就绪率",
      }),
    ],
    [
      "VCPUReadyTimeMilliseconds",
      intl.formatMessage({
        id: "VCPUReadyTimeMilliseconds",
        defaultMessage: "vCPU 就绪时间",
      }),
    ],
    [
      "VCPUReadinessPercent",
      intl.formatMessage({
        id: "VCPUReadinessPercent",
        defaultMessage: "vCPU 就绪率",
      }),
    ],
  ]);
  const title = metricNameMap.get(monitorKey) ?? "";

  return (
    <MonitorChart
      title={<MonitorTitle title={title} />}
      valueType={query.valueType}
      labelName={query.labelName}
      labels={query.labels}
      metricNameMap={metricNameMap}
      metricNames={query.metricNames}
      metricNamesWithoutLabel={query.metricNamesWithoutLabel}
      isEmpty={isEmpty || query.isEmpty}
      tooltipExtra={() =>
        contractResource === "vm"
          ? intl.formatMessage({
              id: "tooltip.basic.monitor",
              defaultMessage: "（基础监控）",
            })
          : ""
      }
      {...props}
    />
  );
};

const CPUChart: FC<IProps> = ({
  monitorKey,
  labels: labelsWithAverage,
  ...props
}) => {
  const intl = useIntl();

  const metricNameMap = new Map([
    [
      "CPUAverageUsedUtilization",
      intl.formatMessage({
        id: "CPUAverageUsedUtilization",
        defaultMessage: "Average",
      }),
    ],
    [
      "CPUAverageIdleUtilization",
      intl.formatMessage({
        id: "CPUAverageIdleUtilization",
        defaultMessage: "CPU Idle Rate Average",
      }),
    ],
    [
      "CPUAverageSystemUtilization",
      intl.formatMessage({
        id: "CPUAverageSystemUtilization",
        defaultMessage: "CPU Occupancy Rate Average (System Process)",
      }),
    ],
    [
      "CPUAverageUserUtilization",
      intl.formatMessage({
        id: "CPUAverageUserUtilization",
        defaultMessage: "CPU Occupancy Rate Average (User Process)",
      }),
    ],
    [
      "CPUAverageWaitUtilization",
      intl.formatMessage({
        id: "CPUAverageWaitUtilization",
        defaultMessage: "CPU Occupancy Rate Average (Waiting)",
      }),
    ],
    [
      "CPUUsedUtilization",
      intl.formatMessage({
        id: "CPUUsedUtilization",
        defaultMessage: "CPU Utilization",
      }),
    ],
    [
      "CPUIdleUtilization",
      intl.formatMessage({
        id: "CPUIdleUtilization",
        defaultMessage: "CPU Idle Rate",
      }),
    ],
    [
      "CPUSystemUtilization",
      intl.formatMessage({
        id: "CPUSystemUtilization",
        defaultMessage: "CPU Occupancy Rate (System Process)",
      }),
    ],
    [
      "CPUUserUtilization",
      intl.formatMessage({
        id: "CPUUserUtilization",
        defaultMessage: "CPU Occupancy Rate (User Process)",
      }),
    ],
    [
      "CPUWaitUtilization",
      intl.formatMessage({
        id: "CPUWaitUtilization",
        defaultMessage: "CPU Occupancy Rate Average (Waiting)",
      }),
    ],
  ]);

  const title = useMemo(
    () => metricNameMap.get(monitorKey) || "",
    [metricNameMap, monitorKey],
  );
  const labels = useMemo(
    () => labelsWithAverage?.filter((item) => item !== "Average"),
    [labelsWithAverage],
  );
  const metricNames = useMemo(
    () => (labels?.length ? [monitorKey] : []),
    [labels, monitorKey],
  );
  const metricNamesWithoutLabel = useMemo(
    () =>
      labelsWithAverage?.includes("Average")
        ? [monitorKey.replace(/^CPU/, "CPUAverage")]
        : [],
    [labelsWithAverage, monitorKey],
  );

  return (
    <MonitorChart
      title={<MonitorTitle title={title} />}
      valueType="percentage"
      metricNameMap={metricNameMap}
      metricNames={metricNames}
      metricNamesWithoutLabel={metricNamesWithoutLabel}
      labels={labels}
      {...props}
    />
  );
};

export default CPUChart;
