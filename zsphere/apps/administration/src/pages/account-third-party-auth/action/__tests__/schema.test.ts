import { describe, expect, it, vi } from "vitest";

vi.mock("@zstack/form", async () => {
  const { z } = await import("zod");
  const requiredString = (intl: IntlLike) =>
    z.string().refine((value) => value.trim().length > 0, {
      message: intl.formatMessage({
        id: "global.field.validator.input.required",
        defaultMessage: "输入内容不能为空",
      }),
    });
  const lengthRangeString = (intl: IntlLike, min: number, max: number) =>
    z.string().refine((value) => value.length >= min && value.length <= max, {
      message: intl.formatMessage(
        {
          id: "global.field.validator.lengthRange",
          defaultMessage: "输入内容需在{min}~{max}字符范围内",
        },
        { min, max },
      ),
    });
  const validNameString = (intl: IntlLike) =>
    z
      .string()
      .regex(
        /^[a-zA-Z0-9\u4e00-\u9fa5\-_.:+()]+(\s+[a-zA-Z0-9\u4e00-\u9fa5\-_.:+()]+)*$/,
        {
          message: intl.formatMessage({
            id: "global.field.validator.input.valid",
            defaultMessage:
              "输入内容只能包含中文汉字、英文字母、数字和以下 7 种英文字符“-”、“_”、“.”、“(”、“)”、“:”、“+”",
          }),
        },
      );

  return {
    requiredString,
    lengthRangeString,
    commonNameString: (intl: IntlLike) =>
      requiredString(intl)
        .and(lengthRangeString(intl, 1, 128))
        .and(validNameString(intl)),
    commonDescriptionString: (intl: IntlLike) =>
      z.string().max(256, {
        message: intl.formatMessage(
          {
            id: "global.field.validator.lengthRange",
            defaultMessage: "输入内容需在{min}~{max}字符范围内",
          },
          { min: 1, max: 256 },
        ),
      }),
  };
});

import {
  createThirdPartyAuthDefaultValues,
  createThirdPartyAuthSchema,
  createUpdateLdapConfigSchema,
  createUpdateOidcConfigSchema,
  createUpdateThirdPartyAuthSchema,
  transformCreateThirdPartyAuthValues,
} from "../schema";

interface IntlLike {
  formatMessage: (
    descriptor: { id: string; defaultMessage: string },
    values?: Record<string, number | string>,
  ) => string;
}

const intl: IntlLike = {
  formatMessage: (descriptor, values) => {
    if (!values) {
      return descriptor.defaultMessage;
    }

    return Object.entries(values).reduce(
      (message, [key, value]) => message.replace(`{${key}}`, String(value)),
      descriptor.defaultMessage,
    );
  },
};
const SERVER_TYPE = {
  LDAP: "OpenLdap",
  OIDC: "OIDC",
} as const;

describe("account third party auth schemas", () => {
  it.each(["OIDC", "OpenLdap", "WindowsAD"] as const)(
    "preserves untouched and cleared description for %s",
    (type) => {
      const defaults = createThirdPartyAuthDefaultValues();
      expect(defaults.description).toBeUndefined();
      const values = {
        ...defaults,
        type,
        name: "sso",
        clientId: "client",
        clientSecret: "synthetic",
        authorizationUrl: "https://example.test/authorize",
        tokenUrl: "https://example.test/token",
        base: { name: "username" },
        masterServerIp: "192.0.2.10",
        configInfo: {
          base: "dc=example",
          username: "cn=reader",
          password: "synthetic",
        },
        usernameProperty: "uid",
      };
      const schema = createThirdPartyAuthSchema(intl);
      const untouched = transformCreateThirdPartyAuthValues(
        schema.parse(values),
      ).authentication;
      expect(JSON.parse(JSON.stringify(untouched))).not.toHaveProperty(
        "description",
      );
      const cleared = transformCreateThirdPartyAuthValues(
        schema.parse({ ...values, description: "" }),
      ).authentication;
      expect(cleared.description).toBe("");
      expect(() =>
        schema.parse({ ...values, description: "x".repeat(257) }),
      ).toThrow();
    },
  );
  it("keeps common name and description validation", () => {
    const schema = createUpdateThirdPartyAuthSchema(intl);

    expect(() => schema.parse({ name: "", description: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() =>
      schema.parse({ name: "invalid/name", description: "" }),
    ).toThrow("输入内容只能包含");
    expect(() =>
      schema.parse({ name: "third-party", description: "a".repeat(257) }),
    ).toThrow("输入内容需在1~256字符范围内");
    expect(
      schema.parse({ name: "third-party", description: "description" }),
    ).toEqual({
      name: "third-party",
      description: "description",
    });
  });

  it("validates OIDC config fields", () => {
    const schema = createUpdateOidcConfigSchema(intl);
    const values = {
      clientId: "client-id",
      clientSecret: "client-secret",
      authorizationUrl: "https://example.com/auth",
      tokenUrl: "https://example.com/token",
      base: { name: "username" },
    };

    expect(schema.parse(values)).toEqual(values);
    for (const { input, path } of [
      { input: { ...values, clientId: "中文" }, path: ["clientId"] },
      {
        input: { ...values, authorizationUrl: "invalid-url" },
        path: ["authorizationUrl"],
      },
      { input: { ...values, base: { name: "" } }, path: ["base", "name"] },
    ]) {
      const result = schema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path)).toEqual([path]);
    }
  });

  it("validates LDAP config fields", () => {
    const schema = createUpdateLdapConfigSchema(intl);
    const values = {
      configInfo: {
        base: "ou=people,dc=example",
        username: "cn=admin,dc=example",
        password: "password",
      },
      filter: "(objectClass=person)",
      usernameProperty: "uid",
    };

    expect(schema.parse(values)).toEqual(values);
    for (const { input, path } of [
      {
        input: { ...values, filter: "（objectClass=person）" },
        path: ["filter"],
      },
      {
        input: {
          ...values,
          configInfo: { ...values.configInfo, base: "" },
        },
        path: ["configInfo", "base"],
      },
    ]) {
      const result = schema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path)).toEqual([path]);
    }
  });

  describe.each(["WindowsAD", "OpenLdap"] as const)(
    "%s server endpoints",
    (type) => {
      const values = {
        ...createThirdPartyAuthDefaultValues(),
        name: "directory-server",
        type,
        masterServerIp: "192.0.2.10",
        configInfo: {
          base: "dc=example,dc=test",
          username: "cn=reader,dc=example,dc=test",
          password: "synthetic",
        },
        usernameProperty: "uid",
      };
      const schema = createThirdPartyAuthSchema(intl);

      it.each([
        "192.0.2.10",
        "win-adserver-01.adtest",
        "directory.example.technology",
        "DC-01.example.test",
        "dc.example.test.",
      ])("accepts IP/domain %s for both endpoints", (host) => {
        const parsed = schema.parse({
          ...values,
          masterServerIp: host,
          standbyServerIp: host,
          standbyServerPort: "389",
        });
        const { authentication } = transformCreateThirdPartyAuthValues(parsed);
        expect(authentication).toMatchObject({
          url: `ldap://${host}:636`,
          tagList: [`ldapUrls::ldap://${host}:389`],
        });
      });

      it.each([
        "999.1.2.3",
        "ldap://dc.example.test",
        "dc.example.test:389",
        "user@dc.example.test",
        "dc.example.test/path",
        "dc.example.test?query",
        "dc.example.test#fragment",
        "dc..example.test",
        "-dc.example.test",
        "dc-.example.test",
        "dc example.test",
        `${"a".repeat(64)}.example.test`,
        `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(63)}`,
      ])("rejects malformed endpoint %s", (host) => {
        const result = schema.safeParse({
          ...values,
          masterServerIp: host,
          standbyServerIp: host,
        });
        expect(result.success).toBe(false);
        expect(result.error?.issues.map((issue) => issue.path)).toEqual([
          ["masterServerIp"],
          ["standbyServerIp"],
        ]);
      });

      it("requires the primary endpoint but permits an empty standby endpoint", () => {
        expect(schema.safeParse(values).success).toBe(true);
        const result = schema.safeParse({ ...values, masterServerIp: "" });
        expect(result.success).toBe(false);
        expect(result.error?.issues.map((issue) => issue.path)).toEqual([
          ["masterServerIp"],
        ]);
      });

      it.each(["0", "65536", "abc"])("rejects invalid port %s", (port) => {
        const result = schema.safeParse({
          ...values,
          masterServerPort: port,
          standbyServerPort: port,
        });
        expect(result.success).toBe(false);
        expect(result.error?.issues.map((issue) => issue.path)).toEqual([
          ["masterServerPort"],
          ["standbyServerPort"],
        ]);
      });
    },
  );

  it("keeps create OIDC payload transform", () => {
    const values = {
      ...createThirdPartyAuthDefaultValues(),
      name: "oidc-server",
      description: "description",
      clientId: "client-id",
      clientSecret: "client-secret",
      authorizationUrl: "https://example.com/auth",
      tokenUrl: "https://example.com/token",
      base: { name: "preferred_username" },
    };

    const transformed = transformCreateThirdPartyAuthValues(values);

    expect(transformed).toMatchObject({
      type: SERVER_TYPE.OIDC,
      authentication: {
        name: "oidc-server",
        description: "description",
        clientId: "client-id",
        clientSecret: "client-secret",
        authorizationUrl: "https://example.com/auth",
        tokenUrl: "https://example.com/token",
        usernameProperty: "preferred_username",
        clientType: SERVER_TYPE.OIDC,
      },
    });
  });

  it("keeps create LDAP payload transform", () => {
    const values = {
      ...createThirdPartyAuthDefaultValues(),
      name: "ldap-server",
      description: "description",
      type: SERVER_TYPE.LDAP,
      masterServerIp: "192.168.1.10",
      masterServerPort: "636",
      standbyServerIp: "192.168.1.11",
      standbyServerPort: "636",
      configInfo: {
        base: "ou=people,dc=example",
        username: "cn=admin,dc=example",
        password: "password",
      },
      filter: "",
      usernameProperty: "uid",
    };

    const transformed = transformCreateThirdPartyAuthValues(values);

    expect(transformed).toEqual({
      type: SERVER_TYPE.LDAP,
      authentication: {
        name: "ldap-server",
        description: "description",
        base: "ou=people,dc=example",
        username: "cn=admin,dc=example",
        password: "password",
        usernameProperty: "uid",
        encryption: "TLS",
        systemTags: [],
        serverType: SERVER_TYPE.LDAP,
        url: "ldap://192.168.1.10:636",
        tagList: ["ldapUrls::ldap://192.168.1.11:636"],
        filter: undefined,
      },
    });
  });
});
