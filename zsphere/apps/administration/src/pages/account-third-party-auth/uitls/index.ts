import { LdapServerType } from "@zstack/zsphere-types";
import type {
  AccountThirdPartyAuth as IAccountThirdPartyAuth,
  ThirdPartyAuthVO as IThirdPartyAuthVO,
} from "@zstack/zsphere-types/graphql";

import { MAX_AUTH_SERVER_COUNT, ServerType } from "../constant";

export type AuthServer = Partial<IAccountThirdPartyAuth & IThirdPartyAuthVO>;

export const getSsoType = (current?: AuthServer) => {
  // OIDC 和 OAuth2 都是 OAuth2 类型
  const isOIDC = [ServerType.OAuth2, ServerType.OIDC].includes(
    current?.type as ServerType,
  );

  const isLdapServer = [
    LdapServerType.OpenLdap,
    LdapServerType.WindowsAD,
  ].includes(current?.serverType as LdapServerType);

  return { isOIDC, isLdapServer };
};

export const getAuthServerType = (
  current?: AuthServer,
): ServerType | undefined => {
  if (
    [ServerType.OAuth2, ServerType.OIDC].includes(current?.type as ServerType)
  ) {
    return ServerType.OIDC;
  }

  if (
    current?.type === ServerType.AD ||
    current?.serverType === LdapServerType.WindowsAD
  ) {
    return ServerType.AD;
  }

  if (
    current?.type === ServerType.LDAP ||
    current?.serverType === LdapServerType.OpenLdap
  ) {
    return ServerType.LDAP;
  }

  return undefined;
};

export const mergeAuthServers = (
  accountServers: AuthServer[] = [],
  ldapServers: AuthServer[] = [],
): AuthServer[] => {
  const uuidSet = new Set<string>();

  return [...accountServers, ...ldapServers]
    .filter((server) => {
      if (!server?.uuid) {
        return true;
      }
      if (uuidSet.has(server.uuid)) {
        return false;
      }

      uuidSet.add(server.uuid);
      return true;
    })
    .slice(0, MAX_AUTH_SERVER_COUNT);
};

export const extractIpAndPort = (url: string) => {
  let ip: string | undefined;
  let port: string | undefined;

  if (!url) {
    return { ip, port };
  }

  const regex = /^ldaps?:\/\/([^:/?#\s@]+)(?::(\d+))?(?:[/?#]|$)/i;
  const match = url.match(regex);

  if (match) {
    ip = match[1];
    port = match[2] || ""; // 如果没有端口号，默认为空字符串
  }

  return { ip, port };
};
