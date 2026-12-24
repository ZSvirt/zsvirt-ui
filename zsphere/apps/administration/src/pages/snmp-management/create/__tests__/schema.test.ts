import { describe, expect, it } from "vitest";

import {
  AuthAlgorithmEnum,
  PrivacyAlgorithmEnum,
  VersionType,
} from "../basic-config";
import { createSnmpManagementSchema } from "../schema";

const intl = {
  formatMessage: ({ id }: { id: string }) => id,
};

describe("snmp management create schema", () => {
  it("keeps v2c port and read community validations", () => {
    const schema = createSnmpManagementSchema(intl);

    expect(() => schema.parse({ ...v2cValues(), port: "" })).toThrow(
      "global.field.validator.input.required",
    );
    expect(() => schema.parse({ ...v2cValues(), port: 1023 })).toThrow(
      "global.field.validator.numberRange",
    );
    expect(() => schema.parse({ ...v2cValues(), port: "1161.5" })).toThrow(
      "global.field.validator.numberRange.isInteger",
    );
    expect(() => schema.parse({ ...v2cValues(), readCommunity: "" })).toThrow(
      "global.field.validator.input.required",
    );
    expect(() =>
      schema.parse({ ...v2cValues(), readCommunity: "invalid space" }),
    ).toThrow("rules.invalid");
  });

  it("keeps v3 username and auth password validations", () => {
    const schema = createSnmpManagementSchema(intl);

    expect(() => schema.parse({ ...v3Values(), userName: "" })).toThrow(
      "global.field.validator.input.required",
    );
    expect(() =>
      schema.parse({ ...v3Values(), authPassword: "short" }),
    ).toThrow("global.field.validator.lengthRange");
    expect(() =>
      schema.parse({ ...v3Values(), confirmAuthPassword: "" }),
    ).toThrow("snmp.field.confirmPassword.validator.required");
    expect(() =>
      schema.parse({ ...v3Values(), confirmAuthPassword: "different123" }),
    ).toThrow("snmp.field.confirmPassword.validator.equals");
  });

  it("keeps privacy password validations when encryption is enabled", () => {
    const schema = createSnmpManagementSchema(intl);

    expect(() =>
      schema.parse({ ...v3Values(), privacyPassword: "short" }),
    ).toThrow("global.field.validator.lengthRange");
    expect(() =>
      schema.parse({ ...v3Values(), confirmPrivacyPassword: "" }),
    ).toThrow("snmp.field.confirmPassword.validator.required");
    expect(() =>
      schema.parse({
        ...v3Values(),
        confirmPrivacyPassword: "different123",
      }),
    ).toThrow("snmp.field.confirmPassword.validator.equals");
  });

  it("requires active passwords when editing like the native configuration form", () => {
    const schema = createSnmpManagementSchema(intl);

    expect(() =>
      schema.parse({
        ...v3Values(),
        authPassword: "",
        confirmAuthPassword: "",
        privacyPassword: "",
        confirmPrivacyPassword: "",
      }),
    ).toThrow("global.field.validator.input.required");

    expect(() =>
      schema.parse({
        ...v3Values(),
        authPassword: "new-password",
        confirmAuthPassword: "",
      }),
    ).toThrow("snmp.field.confirmPassword.validator.required");
  });

  it("validates and normalizes optional Trap receiver ports on creation", () => {
    const schema = createSnmpManagementSchema(intl);
    const receiver = {
      name: "monitor",
      snmpAddress: "192.0.2.10",
      snmpPort: "162",
    };

    const result = schema.parse({
      ...v2cValues(),
      trapList: [receiver],
    });

    expect(result.trapList).toEqual([{ ...receiver, snmpPort: 162 }]);
    expect(
      schema.safeParse({
        ...v2cValues(),
        trapList: [{ ...receiver, snmpPort: "0" }],
      }).success,
    ).toBe(false);
  });
});

const v2cValues = () => ({
  port: 1161,
  version: VersionType.v2c,
  readCommunity: "public",
  trapList: [],
});

const v3Values = () => ({
  port: 1161,
  version: VersionType.v3,
  userName: "snmp-user",
  authAlgorithmSwitch: true,
  authAlgorithm: AuthAlgorithmEnum.MD5,
  authPassword: "password123",
  confirmAuthPassword: "password123",
  privacyAlgorithmSwitch: true,
  privacyAlgorithm: PrivacyAlgorithmEnum.DES,
  privacyPassword: "privacy123",
  confirmPrivacyPassword: "privacy123",
  trapList: [],
});
