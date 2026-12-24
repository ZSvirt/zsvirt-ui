import { describe, expect, it } from "vitest";

import {
  buildResourceFilter,
  getAlarmRuleValues,
  getAlarmTargetConfig,
  parseDeviceOptions,
  restoreDeviceLabel,
  setDeviceFormLabel,
  validateAlarmTargetLabels,
} from "./alarm-target";

describe("alarm target contract", () => {
  it("从 alarmThreshold 指标元数据区分汇总目标和设备目标", () => {
    expect(
      getAlarmTargetConfig("ZStack/VM", "CPUReadyTimeMilliseconds"),
    ).toEqual({ kind: "valid", resourceKey: "VMUuid", deviceKey: undefined });
    expect(
      getAlarmTargetConfig("ZStack/VM", "VCPUReadyTimeMilliseconds"),
    ).toEqual({
      kind: "valid",
      resourceKey: "VMUuid",
      deviceKey: "VCPUId",
    });
    expect(getAlarmTargetConfig("ZStack/VM", "CPUAllUsedUtilization")).toEqual({
      kind: "not-performance",
    });
  });

  it("设备指标必须且只能选择一个资源和一个设备", () => {
    expect(
      validateAlarmTargetLabels("ZStack/VM", "VCPUReadyTimeMilliseconds", [
        { VMUuid: ["vm-1"] },
      ]),
    ).toEqual({ kind: "invalid", reason: "device-required" });
    expect(
      validateAlarmTargetLabels("ZStack/VM", "VCPUReadyTimeMilliseconds", [
        { VMUuid: ["vm-1", "vm-2"], VCPUId: "0" },
      ]),
    ).toEqual({ kind: "invalid", reason: "single-resource-required" });
    expect(
      validateAlarmTargetLabels("ZStack/VM", "VCPUReadyTimeMilliseconds", [
        { VMUuid: ["vm-1"], VCPUId: "0" },
      ]),
    ).toEqual({ kind: "valid" });
  });

  it("资源变化时只保留资源标签，设备选择再以 Equal 值写回", () => {
    expect(
      setDeviceFormLabel([{ VMUuid: ["vm-2"] }], "DiskName", "vda"),
    ).toEqual([{ VMUuid: ["vm-2"], DiskName: "vda" }]);
    expect(
      setDeviceFormLabel(
        [{ VMUuid: ["vm-2"], DiskName: "vda" }],
        "DiskName",
        "",
      ),
    ).toEqual([{ VMUuid: ["vm-2"] }]);
  });

  it("编辑回填按资源 key 查找，并拒绝多资源或 Regex 设备规则", () => {
    const config = getAlarmTargetConfig(
      "ZStack/VM",
      "VCPUReadyTimeMilliseconds",
    );
    const labels = [
      { key: "VCPUId", operator: "Equal", value: "3" },
      { key: "VMUuid", operator: "Regex", value: "vm-1" },
    ];

    expect(getAlarmRuleValues(labels, "VMUuid")).toEqual(["vm-1"]);
    expect(restoreDeviceLabel(config, labels)).toEqual({
      kind: "valid",
      value: "3",
    });
    expect(
      restoreDeviceLabel(config, [
        { key: "VMUuid", operator: "Regex", value: "vm-1|vm-2" },
        { key: "VCPUId", operator: "Equal", value: "3" },
      ]),
    ).toEqual({ kind: "invalid", reason: "single-resource-required" });
    expect(
      restoreDeviceLabel(config, [
        { key: "VMUuid", operator: "Equal", value: "vm-1" },
        { key: "VCPUId", operator: "Regex", value: "3|4" },
      ]),
    ).toEqual({ kind: "invalid", reason: "device-operator-must-equal" });
  });

  it("构造单资源过滤并校验标签响应后生成稳定设备选项", () => {
    expect(buildResourceFilter("VMUuid", "vm-1")).toBe("VMUuid=vm-1");
    expect(
      buildResourceFilter("VMUuid", "vm-1,HostUuid=host-1"),
    ).toBeUndefined();
    expect(
      parseDeviceOptions(
        [
          { VMUuid: "vm-1", VCPUId: "10" },
          { VMUuid: "vm-1", VCPUId: "2" },
          { VMUuid: "vm-1", VCPUId: "2" },
        ],
        "VMUuid",
        "vm-1",
        "VCPUId",
      ),
    ).toEqual({
      kind: "valid",
      options: [
        { label: "2", value: "2" },
        { label: "10", value: "10" },
      ],
    });
    expect(
      parseDeviceOptions(
        [{ VMUuid: "vm-2", VCPUId: "0" }],
        "VMUuid",
        "vm-1",
        "VCPUId",
      ),
    ).toEqual({ kind: "invalid" });
  });
});
