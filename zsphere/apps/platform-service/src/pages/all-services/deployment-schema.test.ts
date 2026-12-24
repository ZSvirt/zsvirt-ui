import { createIntl, createIntlCache } from "react-intl";
import { describe, expect, it } from "vitest";

import {
  createDeploySchema,
  getDefaultDeployValues,
} from "./deployment-schema";

const intl = createIntl(
  {
    locale: "zh-CN",
    messages: {
      "platformService.validation.positiveInteger": "请输入正整数。",
      "platformService.validation.required": "该字段必填。",
      "platformService.validation.ipv4": "请输入正确的 IPv4 地址。",
      "platformService.validation.ipv4Range":
        "IPv4 地址不在所选分布式端口组的网络段内。",
      "platformService.validation.netmask": "请输入正确的子网掩码。",
      "platformService.validation.gateway": "请输入正确的 IPv4 网关。",
    },
  },
  createIntlCache(),
);

function getValidDeployValues(overrides: Record<string, unknown> = {}) {
  return {
    name: "ZCenter 服务",
    host: [{ uuid: "host-1", cluster: { uuid: "cluster-1" } }],
    primaryStorage: [{ uuid: "ps-1" }],
    l3Networks: [
      {
        uuid: "l3-1",
        networkServices: [{ networkServiceType: "DHCP" }],
      },
    ],
    cpuNum: "2",
    memoryGiB: {
      number: "4",
      unit: "GB",
    },
    ipAddress: "",
    netmask: "",
    gateway: "",
    ...overrides,
  };
}

describe("createDeploySchema", () => {
  it("uses ZCenter best-practice resources as deployment defaults", () => {
    const values = getDefaultDeployValues(
      {
        serviceType: "ZCenter",
        name: "ZCenter Service",
        description: "ZCenter service",
        status: "package-uploaded",
        healthStatus: "Unknown",
        entryPath:
          "/virtualization-platform-service/all-services?service=ZCenter",
        overviewPath: "/virtualization-platform-service/zcenter-service",
      },
      "ZCenter 服务",
    );

    expect(values.cpuNum).toBe("8");
    expect(values.memoryGiB).toEqual({
      number: "16",
      unit: "GB",
    });
  });

  it("uses ZLR best-practice resources as deployment defaults", () => {
    const values = getDefaultDeployValues(
      {
        serviceType: "ZLR",
        name: "ZLR Service",
        description: "ZLR service",
        status: "package-uploaded",
        healthStatus: "Unknown",
        entryPath: "/virtualization-platform-service/all-services?service=ZLR",
        overviewPath: "/virtualization-platform-service/zlr-service",
      },
      "ZLR 服务",
    );

    expect(values.cpuNum).toBe("8");
    expect(values.memoryGiB).toEqual({
      number: "16",
      unit: "GB",
    });
  });

  it("requires primary storage for platform service deployment", () => {
    const result = createDeploySchema(intl).safeParse(
      getValidDeployValues({
        primaryStorage: [],
      }),
    );

    expect(result.success).toBe(false);
    const issues = result.success ? [] : result.error.issues;
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: "该字段必填。",
          path: ["primaryStorage"],
        }),
      ]),
    );
  });

  it("requires IPv4 address when the selected distributed port group has no DHCP", () => {
    const result = createDeploySchema(intl).safeParse(
      getValidDeployValues({
        l3Networks: [{ uuid: "l3-1", networkServices: [] }],
        ipAddress: "",
      }),
    );

    expect(result.success).toBe(false);
    const issues = result.success ? [] : result.error.issues;
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: "该字段必填。",
          path: ["ipAddress"],
        }),
        expect.objectContaining({
          message: "该字段必填。",
          path: ["netmask"],
        }),
        expect.objectContaining({
          message: "该字段必填。",
          path: ["gateway"],
        }),
      ]),
    );
  });

  it("validates netmask and gateway when the selected distributed port group has no DHCP", () => {
    const result = createDeploySchema(intl).safeParse(
      getValidDeployValues({
        l3Networks: [{ uuid: "l3-1", networkServices: [] }],
        ipAddress: "192.168.1.10",
        netmask: "255.255.255.1",
        gateway: "192.168.1.999",
      }),
    );

    expect(result.success).toBe(false);
    const issues = result.success ? [] : result.error.issues;
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: "请输入正确的子网掩码。",
          path: ["netmask"],
        }),
        expect.objectContaining({
          message: "请输入正确的 IPv4 网关。",
          path: ["gateway"],
        }),
      ]),
    );
  });

  it("validates IPv4 address format", () => {
    const result = createDeploySchema(intl).safeParse(
      getValidDeployValues({
        ipAddress: "192.168.1.999",
      }),
    );

    expect(result.success).toBe(false);
    const issues = result.success ? [] : result.error.issues;
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: "请输入正确的 IPv4 地址。",
          path: ["ipAddress"],
        }),
      ]),
    );
  });

  it("validates IPv4 address is inside selected distributed port group ranges", () => {
    const result = createDeploySchema(intl).safeParse(
      getValidDeployValues({
        l3Networks: [
          {
            uuid: "l3-1",
            networkServices: [{ networkServiceType: "DHCP" }],
            ipRanges: [
              {
                ipVersion: 4,
                ipRangeType: "Normal",
                startIp: "192.168.1.10",
                endIp: "192.168.1.20",
              },
            ],
          },
        ],
        ipAddress: "192.168.1.30",
      }),
    );

    expect(result.success).toBe(false);
    const issues = result.success ? [] : result.error.issues;
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: "IPv4 地址不在所选分布式端口组的网络段内。",
          path: ["ipAddress"],
        }),
      ]),
    );
  });
});
