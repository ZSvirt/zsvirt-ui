import { describe, expect, it } from "vitest";

import {
  buildPerformanceAlarmLabels,
  getPerformanceAlarmMetric,
  PerformanceAlarmInputError,
  toPerformanceAlarmThreshold,
  toPerformanceAlarmUpdateLabels,
} from "./performance-metrics";

const metric = (name: string, namespace = "ZStack/VM") => {
  const result = getPerformanceAlarmMetric(namespace, name);
  if (!result) {
    throw new Error(`Missing performance alarm ${namespace}/${name}`);
  }
  return result;
};

describe("performance alarm thresholds", () => {
  it("uses native milliseconds and converts seconds exactly once", () => {
    const ready = metric("CPUReadyTimeMilliseconds");
    expect(toPerformanceAlarmThreshold(ready, { number: 1, unit: "s" })).toBe(
      1000,
    );
    expect(toPerformanceAlarmThreshold(ready, { number: 60, unit: "s" })).toBe(
      60000,
    );
    expect(
      toPerformanceAlarmThreshold(ready, { number: 1500, unit: "ms" }),
    ).toBe(1500);
    expect(toPerformanceAlarmThreshold(ready, 1500)).toBe(1500);
  });

  it.each([
    ["CPUReadyTimeMilliseconds", 60000],
    ["CPUReadinessPercent", 100],
    ["DiskReadLatencyMilliseconds", 1000],
    ["NetworkReceiveDroppedPackets", 100],
  ])("checks both boundaries for %s", (name, maximum) => {
    const config = metric(name);
    expect(toPerformanceAlarmThreshold(config, 1)).toBe(1);
    expect(toPerformanceAlarmThreshold(config, maximum)).toBe(maximum);
    expect(() => toPerformanceAlarmThreshold(config, 0)).toThrow(
      PerformanceAlarmInputError,
    );
    expect(() => toPerformanceAlarmThreshold(config, maximum + 1)).toThrow(
      PerformanceAlarmInputError,
    );
  });

  it.each([
    undefined,
    null,
    "",
    "1",
    NaN,
    Infinity,
    -Infinity,
    1.5,
    {},
    { number: 1 },
  ])("rejects invalid numeric/unit input %j", (input) => {
    expect(() =>
      toPerformanceAlarmThreshold(metric("CPUReadyTimeMilliseconds"), input),
    ).toThrow(PerformanceAlarmInputError);
  });

  it("rejects unknown units instead of sending zero", () => {
    expect(() =>
      toPerformanceAlarmThreshold(metric("CPUReadyTimeMilliseconds"), {
        number: 2,
        unit: "min",
      }),
    ).toThrow(PerformanceAlarmInputError);
    expect(() =>
      toPerformanceAlarmThreshold(metric("DiskReadLatencyMilliseconds"), {
        number: 1,
        unit: "s",
      }),
    ).toThrow(PerformanceAlarmInputError);
  });

  it("leaves legacy metrics outside the new threshold rules", () => {
    expect(
      getPerformanceAlarmMetric("ZStack/VM", "CPUUsedUtilization"),
    ).toBeUndefined();
    expect(
      getPerformanceAlarmMetric("ZStack/Host", "NetworkInBytes"),
    ).toBeUndefined();
    expect(
      getPerformanceAlarmMetric("ZStack/VM", "not-a-metric"),
    ).toBeUndefined();
  });
});

describe("performance alarm targets", () => {
  it("supports aggregate rules across multiple resources", () => {
    expect(
      buildPerformanceAlarmLabels(metric("CPUReadyTimeMilliseconds"), [
        { VMUuid: ["vm-a", "vm-b"] },
      ]),
    ).toEqual([{ key: "VMUuid", op: "Regex", value: "vm-a|vm-b" }]);
  });

  it("keeps device labels literal, including dots and hyphens", () => {
    expect(
      buildPerformanceAlarmLabels(metric("DiskReadLatencyMilliseconds"), [
        { VMUuid: ["vm-a"], DiskName: "dm-0.data" },
      ]),
    ).toEqual([
      { key: "VMUuid", op: "Equal", value: "vm-a" },
      { key: "DiskName", op: "Equal", value: "dm-0.data" },
    ]);
  });

  it.each([
    undefined,
    [],
    [{}],
    [{ VMUuid: [] }],
    [{ VMUuid: ["vm-a", "vm-b"], DiskName: "vda" }],
    [{ VMUuid: ["vm-a"] }],
    [{ VMUuid: ["vm-a"], DiskName: "" }],
    [{ VMUuid: ["vm-a"], DiskName: ["vda", "vdb"] }],
    [{ VMUuid: ["vm-a"], DiskName: "vda", NicName: "eth0" }],
  ])("rejects missing or ambiguous device targets %j", (labels) => {
    expect(() =>
      buildPerformanceAlarmLabels(
        metric("DiskReadLatencyMilliseconds"),
        labels,
      ),
    ).toThrow(PerformanceAlarmInputError);
  });

  it("binds updated labels by key rather than array position", () => {
    const labels = buildPerformanceAlarmLabels(
      metric("DiskReadLatencyMilliseconds"),
      [{ VMUuid: ["vm-a"], DiskName: "vdb" }],
    );
    expect(
      toPerformanceAlarmUpdateLabels(labels, [
        { key: "DiskName", uuid: "disk-label" },
        { key: "VMUuid", uuid: "resource-label" },
      ]),
    ).toEqual([
      {
        key: "VMUuid",
        uuid: "resource-label",
        operator: "Equal",
        value: "vm-a",
      },
      { key: "DiskName", uuid: "disk-label", operator: "Equal", value: "vdb" },
    ]);
    expect(() => toPerformanceAlarmUpdateLabels(labels, [])).toThrow(
      PerformanceAlarmInputError,
    );
  });
});
