import { LdapServerType } from "@zstack/zsphere-types";
import { describe, expect, it } from "vitest";

import { extractIpAndPort, getSsoType } from ".";
import { ServerType } from "../constant";

type AuthServer = {
  uuid?: string;
  type?: string;
  serverType?: LdapServerType;
};

type AuthServerUtils = {
  getAuthServerType?: (server: AuthServer) => ServerType | undefined;
  mergeAuthServers?: (
    accountServers: AuthServer[],
    ldapServers: AuthServer[],
  ) => AuthServer[];
};

describe("account third party auth server utilities", () => {
  it("treats both OIDC inventory values as OIDC servers", () => {
    expect(getSsoType({ type: ServerType.OIDC }).isOIDC).toBe(true);
    expect(getSsoType({ type: ServerType.OAuth2 }).isOIDC).toBe(true);
  });

  it("normalizes the server type used to disable duplicate choices", async () => {
    const utils = (await import(".")) as AuthServerUtils;

    expect(typeof utils.getAuthServerType).toBe("function");
    if (!utils.getAuthServerType) {
      return;
    }

    expect(utils.getAuthServerType({ type: ServerType.OAuth2 })).toBe(
      ServerType.OIDC,
    );
    expect(
      utils.getAuthServerType({ serverType: LdapServerType.WindowsAD }),
    ).toBe(ServerType.AD);
    expect(
      utils.getAuthServerType({ serverType: LdapServerType.OpenLdap }),
    ).toBe(ServerType.LDAP);
  });

  it("merges, de-duplicates, and caps visible servers at two", async () => {
    const utils = (await import(".")) as AuthServerUtils;

    expect(typeof utils.mergeAuthServers).toBe("function");
    if (!utils.mergeAuthServers) {
      return;
    }

    const first = { uuid: "first", type: ServerType.OAuth2 };
    const second = {
      uuid: "second",
      serverType: LdapServerType.WindowsAD,
    };
    const third = {
      uuid: "third",
      serverType: LdapServerType.OpenLdap,
    };

    expect(utils.mergeAuthServers([first], [first, second, third])).toEqual([
      first,
      second,
    ]);
  });
});

describe("LDAP server address parsing", () => {
  it.each([
    [
      "ldap://win-adserver-01.adtest.zs:389",
      "win-adserver-01.adtest.zs",
      "389",
    ],
    ["ldaps://ldap.example.test:636", "ldap.example.test", "636"],
    ["ldap://172.29.2.56:389", "172.29.2.56", "389"],
    ["ldap://ldap.example.test", "ldap.example.test", ""],
    [
      "ldap://ldap.example.test:389/dc=example,dc=test",
      "ldap.example.test",
      "389",
    ],
  ])("extracts the complete host and port from %s", (url, ip, port) => {
    expect(extractIpAndPort(url)).toEqual({ ip, port });
  });

  it.each(["", "not-a-url", "ldap://", "ldap://server.test:invalid"])(
    "does not extract a partial server address from %s",
    (url) => {
      expect(extractIpAndPort(url)).toEqual({
        ip: undefined,
        port: undefined,
      });
    },
  );
});
