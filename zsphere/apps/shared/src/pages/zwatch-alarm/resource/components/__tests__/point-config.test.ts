import { describe, expect, it } from "vitest";

import {
  buildAlarmLabels,
  getCpuCount,
  getPointLabelNames,
  getPointLabelOptions,
  isPointConfigComplete,
  shouldShowPointConfig,
} from "../point-config";

const diskMetric = {
  labelNames: ["VMUuid", "DiskDeviceLetter"],
  tags: ["range::optional"],
};

describe("alarm point config", () => {
  it("only exposes point labels supported by the ZSV GraphQL schema", () => {
    expect(getPointLabelNames(diskMetric)).toEqual(["DiskDeviceLetter"]);
    expect(
      getPointLabelNames({
        labelNames: ["HostUuid", "PciDeviceAddress"],
        tags: ["range::optional"],
      }),
    ).toEqual([]);
    expect(
      getPointLabelNames({
        labelNames: ["PoolName", "PoolUuid"],
        tags: ["or", "range::multiple"],
      }),
    ).toEqual([]);
  });

  it("shows specified configuration only for one selected resource", () => {
    expect(
      shouldShowPointConfig({
        namespace: "ZStack/VM",
        metric: diskMetric,
        metricName: "DiskReadOps",
        resources: [{ uuid: "vm-1" }],
      }),
    ).toBe(true);
    expect(
      shouldShowPointConfig({
        namespace: "ZStack/VM",
        metric: diskMetric,
        metricName: "DiskReadOps",
        resources: [{ uuid: "vm-1" }, { uuid: "vm-2" }],
      }),
    ).toBe(false);
    expect(
      shouldShowPointConfig({
        namespace: "ZStack/Host",
        metric: {
          labelNames: ["HostUuid", "DiskDeviceLetter"],
          tags: ["range::optional"],
        },
        metricName: "DiskReadOps",
        resources: [{ uuid: "host-1" }],
      }),
    ).toBe(false);
    expect(
      shouldShowPointConfig({
        namespace: "ZStack/Baremetal2VM",
        metric: {
          labelNames: ["Baremetal2VMUuid", "CPUNum"],
          tags: ["range::optional"],
        },
        metricName: "CPUUsedUtilization",
        resources: [{ uuid: "baremetal2-1", cpuNum: 4 }],
      }),
    ).toBe(false);
  });

  it("merges a selected disk with the resource UUID label", () => {
    expect(
      buildAlarmLabels({
        metric: diskMetric,
        resources: [{ uuid: "vm-1" }],
        specified: true,
        pointLabelValues: { DiskDeviceLetter: "vda" },
      }),
    ).toEqual([
      {
        VMUuid: ["vm-1"],
        DiskDeviceLetter: "vda",
      },
    ]);

    expect(
      buildAlarmLabels({
        metric: diskMetric,
        resources: [{ uuid: "vm-1" }],
        specified: false,
        pointLabelValues: { DiskDeviceLetter: "vda" },
      }),
    ).toEqual([{ VMUuid: ["vm-1"] }]);
  });

  it("requires every point label only while specified configuration is enabled", () => {
    const pointLabelNames = getPointLabelNames({
      labelNames: ["VMUuid", "DiskDeviceLetter", "MountPoint"],
      tags: ["range::optional"],
    });

    expect(isPointConfigComplete([{ VMUuid: ["vm-1"] }], pointLabelNames)).toBe(
      true,
    );
    expect(
      isPointConfigComplete(
        [{ VMUuid: ["vm-1"], DiskDeviceLetter: "vda" }],
        pointLabelNames,
      ),
    ).toBe(false);
    expect(
      isPointConfigComplete(
        [
          {
            VMUuid: ["vm-1"],
            DiskDeviceLetter: "vda",
            MountPoint: "/",
          },
        ],
        pointLabelNames,
      ),
    ).toBe(true);
  });

  it("builds CPU options from the selected VM or bare-metal resource", () => {
    expect(getCpuCount([{ uuid: "vm-1", cpuNum: 4 }])).toBe(4);
    expect(
      getCpuCount([{ uuid: "baremetal-1", hardwareInfo: { cpuNum: 8 } }]),
    ).toBe(8);
    expect(
      getPointLabelOptions({
        label: "CPUNum",
        labelNames: ["VMUuid", "CPUNum"],
        metricName: "CPUUsedUtilization",
        metricLabelRows: [],
        selectedValues: {},
        cpuCount: 4,
      }),
    ).toEqual(["0", "1", "2", "3"]);
  });

  it("filters dependent mount points by the selected disk", () => {
    expect(
      getPointLabelOptions({
        label: "MountPoint",
        labelNames: ["VMUuid", "DiskDeviceLetter", "MountPoint"],
        metricName: "DiskUsedCapacityInPercent",
        metricLabelRows: [
          { VMUuid: "vm-1", DiskDeviceLetter: "vda", MountPoint: "/" },
          {
            VMUuid: "vm-1",
            DiskDeviceLetter: "vdb",
            MountPoint: "/data",
          },
        ],
        selectedValues: { DiskDeviceLetter: "vdb" },
        cpuCount: 0,
      }),
    ).toEqual(["/data"]);
  });
});
