import {
  commonDescriptionString,
  commonNameString,
  lengthRangeString,
  requiredString,
  type IntlLike,
} from "@zstack/form";
import type {
  AddSSOThirdPartyAuthPayload,
  AddThirdPartyAuthPayload,
} from "@zstack/zsphere-types/graphql";
import { z } from "zod";

const SERVER_TYPE = {
  AD: "WindowsAD",
  LDAP: "OpenLdap",
  OIDC: "OIDC",
} as const;

type SupportedServerType = (typeof SERVER_TYPE)[keyof typeof SERVER_TYPE];

const SSO_URL =
  typeof window === "undefined" || !window.location
    ? ""
    : window.location.origin;

const SSO_URL_TEMPLATE =
  `${SSO_URL}` +
  "/oauth1/verify/?username=${username}&sessionId=${sessionId}&userUuid=${userUuid}&accountUuid=${accountUuid}&loginType=${loginType}&userType=${userType}";

const isValidUrl = (value: string) => {
  try {
    const url = new URL(value);
    return Boolean(url.protocol && url.host);
  } catch {
    return false;
  }
};

const isValidIp = (value: string) => {
  const segments = value.split(".");
  return (
    segments.length === 4 &&
    segments.every((segment) => {
      if (!/^\d+$/.test(segment)) {
        return false;
      }
      const numberValue = Number(segment);
      return numberValue >= 0 && numberValue <= 255;
    })
  );
};

const isValidServerAddress = (value: string) => {
  if (isValidIp(value)) {
    return true;
  }
  const domain = value.endsWith(".") ? value.slice(0, -1) : value;
  return (
    domain.length <= 253 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(
      domain,
    )
  );
};

const isValidPort = (value: string) => {
  if (!/^\d+$/.test(value.trim())) {
    return false;
  }
  const numberValue = Number(value);
  return (
    Number.isInteger(numberValue) && numberValue >= 1 && numberValue <= 65535
  );
};

const formatMessage = (
  intl: IntlLike,
  descriptor: { id: string; defaultMessage: string },
  values?: Record<string, number | string>,
) => intl.formatMessage(descriptor, values);

const invalidResourceMessage = (intl: IntlLike, resource: string) =>
  formatMessage(
    intl,
    {
      id: "rules.invalid",
      defaultMessage: "无效的{resource}",
    },
    { resource },
  );

const requiredLengthString = (intl: IntlLike, min = 1, max = 128) =>
  requiredString(intl).and(lengthRangeString(intl, min, max));

const oidcCredentialString = (intl: IntlLike, resource: string) =>
  requiredLengthString(intl, 1, 128).refine(
    (value) => /[^\u4e00-\u9fa5]+/.test(value),
    {
      message: invalidResourceMessage(intl, resource),
    },
  );

const oidcUrlString = (
  intl: IntlLike,
  invalidDescriptor: { id: string; defaultMessage: string },
) =>
  requiredLengthString(intl, 1, 128).refine((value) => isValidUrl(value), {
    message: formatMessage(intl, invalidDescriptor),
  });

const optionalString = z.string();

const createOidcConfigFieldsSchema = (intl: IntlLike) =>
  z.object({
    clientId: oidcCredentialString(intl, "Client ID"),
    clientSecret: oidcCredentialString(intl, "Client Secret"),
    authorizationUrl: oidcUrlString(intl, {
      id: "authorization.request.field.url.validator.format",
      defaultMessage: "无效的 Authorization Request URL",
    }),
    tokenUrl: oidcUrlString(intl, {
      id: "token.request.field.url.validator.format",
      defaultMessage: "无效的 Token Request URL",
    }),
    base: z.object({
      name: requiredString(intl),
    }),
  });

const createLdapConfigFieldsSchema = (
  intl: IntlLike,
  options: { requirePassword: boolean },
) =>
  z.object({
    configInfo: z.object({
      base: requiredString(intl),
      username: requiredString(intl),
      password: options.requirePassword ? requiredString(intl) : optionalString,
    }),
    filter: optionalString.refine(
      (value) => !value || (!value.includes("（") && !value.includes("）")),
      {
        message: formatMessage(intl, {
          id: "3rdPartyAuthentication.field.filteringRules.validator.format",
          defaultMessage: "无效的过滤规则",
        }),
      },
    ),
    usernameProperty: requiredString(intl),
  });

const addFirstIssue = (
  ctx: z.RefinementCtx,
  path: Array<string | number>,
  result: { success: true } | { success: false; error: z.ZodError },
) => {
  if (result.success) {
    return;
  }

  ctx.addIssue({
    code: z.ZodIssueCode.custom,
    path,
    message: result.error.issues[0]?.message,
  });
};

const addIssues = (
  ctx: z.RefinementCtx,
  result: { success: true } | { success: false; error: z.ZodError },
) => {
  if (result.success) {
    return;
  }

  result.error.issues.forEach((issue) => {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: issue.path,
      message: issue.message,
    });
  });
};

const validateRequiredPort = (
  intl: IntlLike,
  value: string,
  invalidDescriptor: { id: string; defaultMessage: string },
) =>
  requiredString(intl)
    .refine((current) => isValidPort(current), {
      message: formatMessage(intl, invalidDescriptor),
    })
    .safeParse(value);

const validateOptionalPort = (
  intl: IntlLike,
  value: string,
  invalidDescriptor: { id: string; defaultMessage: string },
) =>
  z
    .string()
    .refine((current) => !current || isValidPort(current), {
      message: formatMessage(intl, invalidDescriptor),
    })
    .safeParse(value);

export const createUpdateThirdPartyAuthSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
  });

export type UpdateThirdPartyAuthFormValues = z.infer<
  ReturnType<typeof createUpdateThirdPartyAuthSchema>
>;

export const createUpdateOidcConfigSchema = (intl: IntlLike) =>
  createOidcConfigFieldsSchema(intl);

export type UpdateOidcConfigFormValues = z.infer<
  ReturnType<typeof createUpdateOidcConfigSchema>
>;

export const createEditAccountThirdPartyAuthConfigSchema = (intl: IntlLike) => {
  const oidcConfigSchema = createOidcConfigFieldsSchema(intl);

  return z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
    type: z.string(),
    clientId: oidcConfigSchema.shape.clientId,
    clientSecret: oidcConfigSchema.shape.clientSecret,
    authorizationUrl: oidcConfigSchema.shape.authorizationUrl,
    tokenUrl: oidcConfigSchema.shape.tokenUrl,
    base: oidcConfigSchema.shape.base,
  });
};

export type EditAccountThirdPartyAuthConfigFormValues = z.infer<
  ReturnType<typeof createEditAccountThirdPartyAuthConfigSchema>
>;

export const createUpdateLdapConfigSchema = (intl: IntlLike) =>
  createLdapConfigFieldsSchema(intl, { requirePassword: true });

export type UpdateLdapConfigFormValues = z.infer<
  ReturnType<typeof createUpdateLdapConfigSchema>
>;

export const createThirdPartyAuthSchema = (intl: IntlLike) => {
  const oidcConfigSchema = createOidcConfigFieldsSchema(intl);
  const ldapConfigSchema = createLdapConfigFieldsSchema(intl, {
    requirePassword: true,
  });
  const primaryAddressSchema = requiredString(intl).refine(
    isValidServerAddress,
    {
      message: formatMessage(intl, {
        id: "3rdPartyAuthentication.field.primaryServerIp.validator.format",
        defaultMessage: "Invalid IP address.",
      }),
    },
  );
  const standbyAddressSchema = optionalString.refine(
    (value) => !value || isValidServerAddress(value),
    {
      message: formatMessage(intl, {
        id: "3rdPartyAuthentication.field.secondaryServerIp.validator.format",
        defaultMessage: "Invalid IP address.",
      }),
    },
  );

  return z
    .object({
      name: commonNameString(intl),
      description: commonDescriptionString(intl).optional(),
      type: z.union([
        z.literal(SERVER_TYPE.OIDC),
        z.literal(SERVER_TYPE.AD),
        z.literal(SERVER_TYPE.LDAP),
      ]),
      clientId: optionalString,
      clientSecret: optionalString,
      authorizationUrl: optionalString,
      tokenUrl: optionalString,
      base: z.object({
        name: optionalString,
      }),
      encryption: z.boolean(),
      masterServerIp: optionalString,
      masterServerPort: optionalString,
      standbyServerIp: optionalString,
      standbyServerPort: optionalString,
      configInfo: z.object({
        base: optionalString,
        username: optionalString,
        password: optionalString,
      }),
      filter: optionalString,
      usernameProperty: optionalString,
    })
    .superRefine((values, ctx) => {
      if (values.type === SERVER_TYPE.OIDC) {
        addFirstIssue(
          ctx,
          ["clientId"],
          oidcConfigSchema.shape.clientId.safeParse(values.clientId),
        );
        addFirstIssue(
          ctx,
          ["clientSecret"],
          oidcConfigSchema.shape.clientSecret.safeParse(values.clientSecret),
        );
        addFirstIssue(
          ctx,
          ["authorizationUrl"],
          oidcConfigSchema.shape.authorizationUrl.safeParse(
            values.authorizationUrl,
          ),
        );
        addFirstIssue(
          ctx,
          ["tokenUrl"],
          oidcConfigSchema.shape.tokenUrl.safeParse(values.tokenUrl),
        );
        addFirstIssue(
          ctx,
          ["base", "name"],
          oidcConfigSchema.shape.base.shape.name.safeParse(values.base.name),
        );
        return;
      }

      if (values.type === SERVER_TYPE.AD || values.type === SERVER_TYPE.LDAP) {
        addFirstIssue(
          ctx,
          ["masterServerIp"],
          primaryAddressSchema.safeParse(values.masterServerIp),
        );
        addFirstIssue(
          ctx,
          ["masterServerPort"],
          validateRequiredPort(intl, values.masterServerPort, {
            id: "3rdPartyAuthentication.field.primaryServerPort.validator.format",
            defaultMessage: "端口格式错误",
          }),
        );
        addFirstIssue(
          ctx,
          ["standbyServerIp"],
          standbyAddressSchema.safeParse(values.standbyServerIp),
        );
        addFirstIssue(
          ctx,
          ["standbyServerPort"],
          validateOptionalPort(intl, values.standbyServerPort, {
            id: "3rdPartyAuthentication.field.secondaryServerPort.validator.format",
            defaultMessage: "端口格式错误",
          }),
        );
        addIssues(
          ctx,
          ldapConfigSchema.safeParse({
            configInfo: values.configInfo,
            filter: values.filter,
            usernameProperty: values.usernameProperty,
          }),
        );
      }
    });
};

export type CreateThirdPartyAuthFormValues = z.infer<
  ReturnType<typeof createThirdPartyAuthSchema>
>;

export const createThirdPartyAuthDefaultValues =
  (): CreateThirdPartyAuthFormValues => ({
    name: "",
    description: undefined,
    type: SERVER_TYPE.OIDC,
    clientId: "",
    clientSecret: "",
    authorizationUrl: "",
    tokenUrl: "",
    base: { name: "" },
    encryption: true,
    masterServerIp: "",
    masterServerPort: "636",
    standbyServerIp: "",
    standbyServerPort: "",
    configInfo: {
      base: "",
      username: "",
      password: "",
    },
    filter: "(objectClass=person)",
    usernameProperty: "",
  });

export type TransformedCreateThirdPartyAuth =
  | {
      type: typeof SERVER_TYPE.OIDC;
      authentication: Omit<AddSSOThirdPartyAuthPayload, "grantType">;
    }
  | {
      type: typeof SERVER_TYPE.AD | typeof SERVER_TYPE.LDAP;
      authentication: AddThirdPartyAuthPayload;
    };

export const transformCreateThirdPartyAuthValues = (
  values: CreateThirdPartyAuthFormValues,
): TransformedCreateThirdPartyAuth => {
  if (values.type === SERVER_TYPE.OIDC) {
    return {
      type: SERVER_TYPE.OIDC,
      authentication: {
        name: values.name,
        description: values.description,
        clientId: values.clientId,
        clientSecret: values.clientSecret,
        authorizationUrl: values.authorizationUrl,
        tokenUrl: values.tokenUrl,
        usernameProperty: values.base.name,
        clientType: values.type,
        urlTemplate: SSO_URL_TEMPLATE,
      },
    };
  }

  const tagList: string[] = [];

  if (values.standbyServerIp && values.standbyServerPort) {
    tagList.push(
      `ldapUrls::ldap://${values.standbyServerIp}:${values.standbyServerPort}`,
    );
  }

  const serverType: Exclude<SupportedServerType, typeof SERVER_TYPE.OIDC> =
    values.type === SERVER_TYPE.AD ? SERVER_TYPE.AD : SERVER_TYPE.LDAP;

  return {
    type: serverType,
    authentication: {
      name: values.name,
      description: values.description,
      base: values.configInfo.base,
      username: values.configInfo.username,
      password: values.configInfo.password,
      usernameProperty: values.usernameProperty,
      encryption: values.encryption ? "TLS" : "None",
      systemTags: [],
      serverType:
        serverType === SERVER_TYPE.LDAP ? SERVER_TYPE.LDAP : SERVER_TYPE.AD,
      url: `ldap://${values.masterServerIp}:${values.masterServerPort}`,
      tagList,
      filter: values.filter || undefined,
    },
  };
};
