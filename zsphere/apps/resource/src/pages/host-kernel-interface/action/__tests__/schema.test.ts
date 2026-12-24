import { describe, expect, it, vi } from "vitest";

vi.mock("@zstack/zsphere-utils", () => ({
  isIP: (value: string) => value === "192.168.1.1",
  isValidNetMask: (value: string) => value === "255.255.255.0",
  ipToInt: (value: string) =>
    value
      .split(".")
      .reduce((result, segment) => result * 256 + Number(segment), 0),
}));

import { createMockIntl } from "@zstack/form/testing";

import {
  createHostKernelInterfaceConfigSchema,
  createHostKernelInterfaceUpdateSchema,
} from "../schema";

const intl = createMockIntl();

describe("host kernel interface action schemas", () => {
  it("validates name and description", () => {
    const schema = createHostKernelInterfaceUpdateSchema(intl);

    expect(() => schema.parse({ name: "", description: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() =>
      schema.parse({ name: "kernel-interface", description: "x".repeat(257) }),
    ).toThrow("输入内容需在1~256字符范围内");
    expect(schema.parse({ name: "kernel-interface", description: "" })).toEqual(
      {
        name: "kernel-interface",
        description: "",
      },
    );
  });

  it("does not validate ip fields for default interface", async () => {
    const schema = createHostKernelInterfaceConfigSchema(intl, {
      isDefault: true,
    });

    await expect(
      schema.parseAsync({
        name: "kernel-interface",
        description: "",
        trafficTypes: ["Management"],
        requiredIp: "",
        netmask: "",
      }),
    ).resolves.toEqual({
      name: "kernel-interface",
      description: "",
      trafficTypes: ["Management"],
      requiredIp: "",
      netmask: "",
    });
  });

  it("keeps required ip and netmask validations for non-default interface", async () => {
    const schema = createHostKernelInterfaceConfigSchema(intl, {
      ipRanges: [{ startIp: "192.168.1.1", endIp: "192.168.1.10" }],
      validateIpAvailability: vi.fn().mockResolvedValue(true),
    });

    await expect(
      schema.parseAsync({
        name: "kernel-interface",
        description: "",
        trafficTypes: [],
        requiredIp: "",
        netmask: "",
      }),
    ).rejects.toThrow("输入内容不能为空");

    await expect(
      schema.parseAsync({
        name: "kernel-interface",
        description: "",
        trafficTypes: [],
        requiredIp: "10.0.0.1",
        netmask: "255.255.255.0",
      }),
    ).rejects.toThrow("无效的IP地址");

    await expect(
      schema.parseAsync({
        name: "kernel-interface",
        description: "",
        trafficTypes: [],
        requiredIp: "192.168.1.1",
        netmask: "255.255.0.0",
      }),
    ).rejects.toThrow("无效的子网掩码");

    await expect(
      schema.parseAsync({
        name: "kernel-interface",
        description: "",
        trafficTypes: [],
        requiredIp: "192.168.1.1",
        netmask: "255.255.255.0",
      }),
    ).resolves.toMatchObject({
      requiredIp: "192.168.1.1",
      netmask: "255.255.255.0",
    });
  });

  it("keeps host kernel interface ip range and occupied validations", async () => {
    await expect(
      createHostKernelInterfaceConfigSchema(intl, {
        invalidAddresses: ["192.168.1.1"],
        ipRanges: [{ startIp: "192.168.1.1", endIp: "192.168.1.10" }],
      }).parseAsync({
        name: "kernel-interface",
        description: "",
        trafficTypes: [],
        requiredIp: "192.168.1.1",
        netmask: "255.255.255.0",
      }),
    ).rejects.toThrow("IP地址不能是网络地址、网关地址、广播地址");

    await expect(
      createHostKernelInterfaceConfigSchema(intl, {
        ipRanges: [{ startIp: "192.168.2.1", endIp: "192.168.2.10" }],
      }).parseAsync({
        name: "kernel-interface",
        description: "",
        trafficTypes: [],
        requiredIp: "192.168.1.1",
        netmask: "255.255.255.0",
      }),
    ).rejects.toThrow("IP地址不在子网中");

    await expect(
      createHostKernelInterfaceConfigSchema(intl, {
        ipRanges: [{ startIp: "192.168.1.1", endIp: "192.168.1.10" }],
        validateIpAvailability: vi.fn().mockResolvedValue(false),
      }).parseAsync({
        name: "kernel-interface",
        description: "",
        trafficTypes: [],
        requiredIp: "192.168.1.1",
        netmask: "255.255.255.0",
      }),
    ).rejects.toThrow("IP地址已被占用");
  });
});
