export const AGGREGATE_LABEL = "Aggregate";

export type MonitoringResource = "host" | "vm";
export type MonitoringMetricScope = "aggregate" | "detail";
export type MonitoringMetricValueType = "latency" | "percentage";

export interface MonitoringMetricContract {
  resource: MonitoringResource;
  monitorKey: string;
  metricName: string;
  scope: MonitoringMetricScope;
  labelName?: "CPUNum" | "VCPUId" | "DiskName" | "NicName";
  valueType?: MonitoringMetricValueType;
}

export const MONITORING_METRIC_CONTRACTS: readonly MonitoringMetricContract[] =
  [
    {
      resource: "host",
      monitorKey: "CPUReadyTimeMilliseconds",
      metricName: "CPUReadyTimeMilliseconds",
      scope: "aggregate",
      valueType: "latency",
    },
    {
      resource: "host",
      monitorKey: "CPUReadyTimeMilliseconds",
      metricName: "CPUReadyTimeMillisecondsByCPU",
      scope: "detail",
      labelName: "CPUNum",
      valueType: "latency",
    },
    {
      resource: "host",
      monitorKey: "CPUReadinessPercent",
      metricName: "CPUReadinessPercent",
      scope: "aggregate",
      valueType: "percentage",
    },
    {
      resource: "host",
      monitorKey: "DiskReadLatencyMilliseconds",
      metricName: "DiskReadLatencyMilliseconds",
      scope: "detail",
      labelName: "DiskName",
      valueType: "latency",
    },
    {
      resource: "host",
      monitorKey: "DiskReadLatencyMilliseconds",
      metricName: "DiskWriteLatencyMilliseconds",
      scope: "detail",
      labelName: "DiskName",
      valueType: "latency",
    },
    {
      resource: "host",
      monitorKey: "NetworkReceiveDroppedPackets",
      metricName: "NetworkReceiveDroppedPackets",
      scope: "detail",
      labelName: "NicName",
    },
    {
      resource: "host",
      monitorKey: "NetworkReceiveDroppedPackets",
      metricName: "NetworkTransmitDroppedPackets",
      scope: "detail",
      labelName: "NicName",
    },
    {
      resource: "vm",
      monitorKey: "CPUReadyTimeMilliseconds",
      metricName: "CPUReadyTimeMilliseconds",
      scope: "aggregate",
      valueType: "latency",
    },
    {
      resource: "vm",
      monitorKey: "CPUReadyTimeMilliseconds",
      metricName: "VCPUReadyTimeMilliseconds",
      scope: "detail",
      labelName: "VCPUId",
      valueType: "latency",
    },
    {
      resource: "vm",
      monitorKey: "CPUReadinessPercent",
      metricName: "CPUReadinessPercent",
      scope: "aggregate",
      valueType: "percentage",
    },
    {
      resource: "vm",
      monitorKey: "CPUReadinessPercent",
      metricName: "VCPUReadinessPercent",
      scope: "detail",
      labelName: "VCPUId",
      valueType: "percentage",
    },
    {
      resource: "vm",
      monitorKey: "DiskAverageReadLatencyMilliseconds",
      metricName: "DiskAverageReadLatencyMilliseconds",
      scope: "aggregate",
      valueType: "latency",
    },
    {
      resource: "vm",
      monitorKey: "DiskAverageReadLatencyMilliseconds",
      metricName: "DiskAverageWriteLatencyMilliseconds",
      scope: "aggregate",
      valueType: "latency",
    },
    {
      resource: "vm",
      monitorKey: "DiskAverageReadLatencyMilliseconds",
      metricName: "DiskReadLatencyMilliseconds",
      scope: "detail",
      labelName: "DiskName",
      valueType: "latency",
    },
    {
      resource: "vm",
      monitorKey: "DiskAverageReadLatencyMilliseconds",
      metricName: "DiskWriteLatencyMilliseconds",
      scope: "detail",
      labelName: "DiskName",
      valueType: "latency",
    },
    {
      resource: "vm",
      monitorKey: "NetworkReceiveDroppedPackets",
      metricName: "NetworkReceiveDroppedPackets",
      scope: "detail",
      labelName: "NicName",
    },
    {
      resource: "vm",
      monitorKey: "NetworkReceiveDroppedPackets",
      metricName: "NetworkTransmitDroppedPackets",
      scope: "detail",
      labelName: "NicName",
    },
  ];

export interface MonitoringMetricSeries {
  aggregateMetricNames: string[];
  detailMetricNames: string[];
  labelName?: MonitoringMetricContract["labelName"];
  selectorMetricName?: string;
  valueType?: MonitoringMetricValueType;
}

export const getMonitoringMetricSeries = (
  resource: MonitoringResource,
  monitorKey: string,
): MonitoringMetricSeries => {
  const contracts = MONITORING_METRIC_CONTRACTS.filter(
    (contract) =>
      contract.resource === resource && contract.monitorKey === monitorKey,
  );

  if (contracts.length === 0) {
    throw new Error(`Unknown monitoring metric: ${resource}/${monitorKey}`);
  }

  const aggregateMetricNames = contracts
    .filter(({ scope }) => scope === "aggregate")
    .map(({ metricName }) => metricName);
  const detailContracts = contracts.filter(({ scope }) => scope === "detail");

  return {
    aggregateMetricNames,
    detailMetricNames: detailContracts.map(({ metricName }) => metricName),
    labelName: detailContracts[0]?.labelName,
    selectorMetricName: detailContracts[0]?.metricName,
    valueType: contracts[0].valueType,
  };
};

export const buildMonitoringMetricQuery = (
  resource: MonitoringResource,
  monitorKey: string,
  labels: string[] = [],
) => {
  const series = getMonitoringMetricSeries(resource, monitorKey);
  const detailLabels = labels.filter((label) => label !== AGGREGATE_LABEL);
  const metricNames = detailLabels.length > 0 ? series.detailMetricNames : [];
  const metricNamesWithoutLabel =
    !series.labelName || labels.includes(AGGREGATE_LABEL)
      ? series.aggregateMetricNames
      : [];

  return {
    ...series,
    labels: detailLabels,
    metricNames,
    metricNamesWithoutLabel,
    isEmpty: metricNames.length === 0 && metricNamesWithoutLabel.length === 0,
  };
};
