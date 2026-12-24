import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import {
  createBaremetalChassisImportSchema,
  createBaremetalChassisManualSchema,
} from "../schema";

const intl = createMockIntl();

const createManualValues = () => ({
  name: "baremetal-chassis",
  description: "",
  clusterUuid: "cluster-uuid",
  type: "ip" as const,
  ipmiAddress: "192.168.0.10",
  ipmiPort: 623,
  ipmiUsername: "root",
  ipmiPassword: "password",
  restartAfterAdding: false,
});

describe("createBaremetalChassisManualSchema", () => {
  const schema = createBaremetalChassisManualSchema(intl);

  it.each(["ip", "range"] as const)(
    "preserves omitted versus explicitly cleared description for %s",
    (type) => {
      const values = {
        ...createManualValues(),
        type,
        startIpmiAddress: "192.168.0.10",
        endIpmiAddress: "192.168.0.11",
      };
      const untouched = schema.parse({ ...values, description: undefined });
      expect(JSON.parse(JSON.stringify(untouched))).not.toHaveProperty(
        "description",
      );
      expect(schema.parse({ ...values, description: "" }).description).toBe("");
      expect(
        schema.parse({ ...values, description: "edited" }).description,
      ).toBe("edited");
      expect(() =>
        schema.parse({ ...values, description: "d".repeat(257) }),
      ).toThrow();
    },
  );

  it("keeps basic required validation", () => {
    expect(() => schema.parse({ ...createManualValues(), name: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() =>
      schema.parse({ ...createManualValues(), clusterUuid: "" }),
    ).toThrow("选择不能为空");
    expect(() =>
      schema.parse({ ...createManualValues(), ipmiUsername: "" }),
    ).toThrow("输入内容不能为空");
    expect(() =>
      schema.parse({ ...createManualValues(), ipmiPassword: "" }),
    ).toThrow("输入内容不能为空");
  });

  it("validates single IPMI address and port", () => {
    expect(() =>
      schema.parse({ ...createManualValues(), ipmiAddress: "" }),
    ).toThrow("IPMI地址不能为空");
    expect(() =>
      schema.parse({ ...createManualValues(), ipmiAddress: "invalid" }),
    ).toThrow("IP格式错误");
    expect(() =>
      schema.parse({ ...createManualValues(), ipmiPort: "0" }),
    ).toThrow("IPMI端口格式错误");

    expect(schema.parse(createManualValues()).ipmiPort).toBe(623);
  });

  it("validates IPMI range and keeps 500 item limit", () => {
    const rangeValues = {
      ...createManualValues(),
      type: "range" as const,
      ipmiAddress: undefined,
      startIpmiAddress: "192.168.0.10",
      endIpmiAddress: "192.168.0.12",
    };

    expect(() =>
      schema.parse({ ...rangeValues, startIpmiAddress: "" }),
    ).toThrow("请填写IPMI结束地址");
    expect(() =>
      schema.parse({ ...rangeValues, endIpmiAddress: "invalid" }),
    ).toThrow("IPMI地址格式错误");
    expect(() =>
      schema.parse({
        ...rangeValues,
        startIpmiAddress: "192.168.0.12",
        endIpmiAddress: "192.168.0.10",
      }),
    ).toThrow("无效的IP范围");
    expect(() =>
      schema.parse({
        ...rangeValues,
        startIpmiAddress: "192.168.0.1",
        endIpmiAddress: "192.168.2.0",
      }),
    ).toThrow("数量不能超过500");

    expect(schema.parse(rangeValues).endIpmiAddress).toBe("192.168.0.12");
    expect(
      schema.parse({
        ...rangeValues,
        startIpmiAddress: "192.168.0.1",
        endIpmiAddress: "192.168.1.244",
      }).endIpmiAddress,
    ).toBe("192.168.1.244");
    expect(() =>
      schema.parse({
        ...rangeValues,
        startIpmiAddress: "192.168.0.1",
        endIpmiAddress: "192.168.1.245",
      }),
    ).toThrow("数量不能超过500");
    expect(
      schema.parse({
        ...rangeValues,
        startIpmiAddress: "192.168.0.1",
        endIpmiAddress: "192.168.0.1",
      }).endIpmiAddress,
    ).toBe("192.168.0.1");
  });
});

describe("createBaremetalChassisImportSchema", () => {
  const schema = createBaremetalChassisImportSchema(intl);

  it("requires uploaded template file", () => {
    expect(() => schema.parse({ dragger: undefined })).toThrow("文件不能为空");
    expect(() => schema.parse({ dragger: { fileList: [] } })).toThrow(
      "文件不能为空",
    );
    expect(
      schema.parse({ dragger: { fileList: [{ uid: "1" }] } }).dragger.fileList,
    ).toHaveLength(1);
  });
});
