import { describe, expect, it } from "vitest";

import {
  AGGREGATE_LABEL,
  buildMonitoringMetricQuery,
  MONITORING_METRIC_CONTRACTS,
} from "./metric-config";

describe("monitoring metric contracts", () => {
  it("locks the 17 resource and metric combinations", () => {
    expect(
      MONITORING_METRIC_CONTRACTS.map(
        ({ resource, metricName, scope, labelName, valueType }) => ({
          resource,
          metricName,
          scope,
          labelName,
          valueType,
        }),
      ),
    ).toEqual([
      {
        resource: "host",
        metricName: "CPUReadyTimeMilliseconds",
        scope: "aggregate",
        labelName: undefined,
        valueType: "latency",
      },
      {
        resource: "host",
        metricName: "CPUReadyTimeMillisecondsByCPU",
        scope: "detail",
        labelName: "CPUNum",
        valueType: "latency",
      },
      {
        resource: "host",
        metricName: "CPUReadinessPercent",
        scope: "aggregate",
        labelName: undefined,
        valueType: "percentage",
      },
      {
        resource: "host",
        metricName: "DiskReadLatencyMilliseconds",
        scope: "detail",
        labelName: "DiskName",
        valueType: "latency",
      },
      {
        resource: "host",
        metricName: "DiskWriteLatencyMilliseconds",
        scope: "detail",
        labelName: "DiskName",
        valueType: "latency",
      },
      {
        resource: "host",
        metricName: "NetworkReceiveDroppedPackets",
        scope: "detail",
        labelName: "NicName",
        valueType: undefined,
      },
      {
        resource: "host",
        metricName: "NetworkTransmitDroppedPackets",
        scope: "detail",
        labelName: "NicName",
        valueType: undefined,
      },
      {
        resource: "vm",
        metricName: "CPUReadyTimeMilliseconds",
        scope: "aggregate",
        labelName: undefined,
        valueType: "latency",
      },
      {
        resource: "vm",
        metricName: "VCPUReadyTimeMilliseconds",
        scope: "detail",
        labelName: "VCPUId",
        valueType: "latency",
      },
      {
        resource: "vm",
        metricName: "CPUReadinessPercent",
        scope: "aggregate",
        labelName: undefined,
        valueType: "percentage",
      },
      {
        resource: "vm",
        metricName: "VCPUReadinessPercent",
        scope: "detail",
        labelName: "VCPUId",
        valueType: "percentage",
      },
      {
        resource: "vm",
        metricName: "DiskAverageReadLatencyMilliseconds",
        scope: "aggregate",
        labelName: undefined,
        valueType: "latency",
      },
      {
        resource: "vm",
        metricName: "DiskAverageWriteLatencyMilliseconds",
        scope: "aggregate",
        labelName: undefined,
        valueType: "latency",
      },
      {
        resource: "vm",
        metricName: "DiskReadLatencyMilliseconds",
        scope: "detail",
        labelName: "DiskName",
        valueType: "latency",
      },
      {
        resource: "vm",
        metricName: "DiskWriteLatencyMilliseconds",
        scope: "detail",
        labelName: "DiskName",
        valueType: "latency",
      },
      {
        resource: "vm",
        metricName: "NetworkReceiveDroppedPackets",
        scope: "detail",
        labelName: "NicName",
        valueType: undefined,
      },
      {
        resource: "vm",
        metricName: "NetworkTransmitDroppedPackets",
        scope: "detail",
        labelName: "NicName",
        valueType: undefined,
      },
    ]);
  });

  it("separates aggregate and detail queries using the sentinel", () => {
    expect(
      buildMonitoringMetricQuery("vm", "CPUReadyTimeMilliseconds", [
        AGGREGATE_LABEL,
        "0",
      ]),
    ).toMatchObject({
      labelName: "VCPUId",
      labels: ["0"],
      metricNames: ["VCPUReadyTimeMilliseconds"],
      metricNamesWithoutLabel: ["CPUReadyTimeMilliseconds"],
      valueType: "latency",
      isEmpty: false,
    });
  });

  it("keeps aggregate-only host readiness independent from CPUNum", () => {
    expect(
      buildMonitoringMetricQuery("host", "CPUReadinessPercent"),
    ).toMatchObject({
      labelName: undefined,
      metricNames: [],
      metricNamesWithoutLabel: ["CPUReadinessPercent"],
      valueType: "percentage",
      isEmpty: false,
    });
  });
});
