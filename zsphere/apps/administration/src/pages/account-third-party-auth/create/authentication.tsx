import {
  Alert,
  AutoComplete,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Info,
  Input,
  Switch,
  Text,
  Tooltip,
} from "@zstack/design";
import {
  FieldStack,
  InputField,
  InputPasswordField,
  RadioGroupField,
  TextareaField,
} from "@zstack/form";
import { cn } from "@zstack/utils";
import type { ThirdPartyAuthVO as IThirdPartyAuthVO } from "@zstack/zsphere-types/graphql";
import React, { useMemo } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { useWatch } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { CreateThirdPartyAuthFormValues } from "../action/schema";
import CONSTANT, { ServerType } from "../constant";
import { useServerType } from "../hooks";

import style from "./style.module.less";

const FIELD_ROW_CLASS = "flex min-h-8 flex-row gap-2";
const FIELD_LABEL_CLASS =
  "box-border flex h-8 w-40 min-w-40 items-center gap-1 text-sm text-neutral-600";

interface FormSectionProps {
  title: React.ReactNode;
  children: React.ReactNode;
}

export const FormSection: React.FC<FormSectionProps> = ({
  title,
  children,
}) => (
  <section className={style["form-section"]}>
    <div className={style["form-section-title"]}>
      <span className={style["form-section-marker"]} aria-hidden="true" />
      <span>{title}</span>
    </div>
    <div className={style["form-section-content"]}>
      <FieldStack>{children}</FieldStack>
    </div>
  </section>
);

interface StaticFormRowProps {
  label: React.ReactNode;
  children?: React.ReactNode;
  required?: boolean;
  labelTooltip?: React.ReactNode;
  className?: string;
}

export const StaticFormRow: React.FC<StaticFormRowProps> = ({
  label,
  children,
  required,
  labelTooltip,
  className,
}) => (
  <div className={cn(FIELD_ROW_CLASS, className)}>
    <div className={FIELD_LABEL_CLASS}>
      <Text>{label}</Text>
      {required && <span className="text-danger-500">*</span>}
      {labelTooltip && <Info info={labelTooltip} className="ml-0" />}
    </div>
    {children ? (
      <div className="flex min-h-8 items-center">{children}</div>
    ) : null}
  </div>
);

interface OIDCConfigProps<TFieldValues extends FieldValues> {
  form: UseFormReturn<TFieldValues>;
}

export const OIDCConfig = <TFieldValues extends FieldValues>({
  form,
}: OIDCConfigProps<TFieldValues>) => {
  const intl = useIntl();

  return (
    <>
      <InputField
        form={form}
        label={intl.formatMessage({
          id: "sso.client.id",
          defaultMessage: "Client ID",
        })}
        required
        name={"clientId" as Path<TFieldValues>}
        size="m"
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "third.party.auth.create.oidc.or.oauth2.client.id.warning",
              defaultMessage: `### Client ID

The unique ID that the authentication system assigns to the platform.`,
            })}
          </ReactMarkdown>
        }
      />

      <InputPasswordField
        form={form}
        label={intl.formatMessage({
          id: "sso.client.secret",
          defaultMessage: "Client Secret",
        })}
        required
        name={"clientSecret" as Path<TFieldValues>}
        size="m"
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "third.party.auth.oidc.create.clientSecret.warning",
              defaultMessage: `### Client Secret

The secret that the authentication system assigns to the platform.`,
            })}
          </ReactMarkdown>
        }
      />

      <InputField
        form={form}
        label={intl.formatMessage({
          id: "sso.authorizationUrl",
          defaultMessage: "Authorization Request URL",
        })}
        required
        name={"authorizationUrl" as Path<TFieldValues>}
        size="m"
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "third.party.auth.oidc.create.authorizationUrl.warning",
              defaultMessage: `Authorization Request URL

The request URL used to obtain an authorization grant in authorization code mode.`,
            })}
          </ReactMarkdown>
        }
      />

      <InputField
        form={form}
        label={intl.formatMessage({
          id: "sso.tokenUrl",
          defaultMessage: "Token Request URL",
        })}
        required
        name={"tokenUrl" as Path<TFieldValues>}
        size="m"
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "third.party.auth.create.tokenUrl.warning",
              defaultMessage: `Token Request URL

The request URL used to obtain an access token from the authentication server.`,
            })}
          </ReactMarkdown>
        }
      />

      <StaticFormRow
        label={intl.formatMessage({
          id: "user.syncMappingRules",
          defaultMessage: "User Mapping Rule",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "3rdPartyAuthentication.field.sso.sync.mapping.rules.tooltip",
              defaultMessage: `### User Mapping

The rule used to map SSO attributes of an SSO user to local attributes. Through the mapping rule, the SSO user has local user attributes after it is synced to the platform. For example, if the SSO attribute "cn" of an SSO user is mapped to "User Name", then the User Name of the user is the value of the cn attribute, for example, Bob.`,
            })}
          </ReactMarkdown>
        }
      />
      <div className={style["config-container"]}>
        <InputField
          form={form}
          rowClassName={style["config-properties"]}
          labelClassName="!w-[148px] !min-w-[148px]"
          label={intl.formatMessage({
            id: "account.information.name",
            defaultMessage: "Name",
          })}
          required
          name={"base.name" as Path<TFieldValues>}
          size="m"
        />
      </div>
    </>
  );
};

export const OIDC: React.FC<{
  form: UseFormReturn<CreateThirdPartyAuthFormValues>;
}> = ({ form }) => {
  const intl = useIntl();

  return (
    <FormSection
      title={intl.formatMessage({
        id: "config.info",
        defaultMessage: "配置信息",
      })}
    >
      <OIDCConfig form={form} />
    </FormSection>
  );
};

interface AutoCompleteFieldProps<TFieldValues extends FieldValues> {
  form: UseFormReturn<TFieldValues>;
  name: Path<TFieldValues>;
  options: Array<{ value: string; label: string }>;
  className?: string;
}

const AutoCompleteField = <TFieldValues extends FieldValues>({
  form,
  name,
  options,
  className,
}: AutoCompleteFieldProps<TFieldValues>) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormControl>
          <AutoComplete
            className={className}
            options={options}
            triggerMode="focus"
            name={field.name}
            value={(field.value as string | undefined) ?? ""}
            onBlur={field.onBlur}
            onChange={field.onChange}
          />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);

export const LdapServerConfig = <TFieldValues extends FieldValues>({
  form,
  isCreate,
  serverType,
}: {
  form: UseFormReturn<TFieldValues>;
  isCreate?: boolean;
  current?: IThirdPartyAuthVO;
  serverType?: ServerType;
}) => {
  const intl = useIntl();
  const currentServerType = serverType ?? ServerType.LDAP;

  const translateBaseDnTooltip = useMemo(() => {
    if (currentServerType === ServerType.AD) {
      return (
        <ReactMarkdown>
          {intl.formatMessage({
            id: "3rdPartyAuthentication.field.AdBaseDn.tooltip",
            defaultMessage: `### Base DN

Specifies the root for searching AD/LDAP users and defining the range of synchronizing them.`,
          })}
        </ReactMarkdown>
      );
    }

    return (
      <ReactMarkdown>
        {intl.formatMessage({
          id: "3rdPartyAuthentication.field.LdapBaseDn.tooltip",
          defaultMessage: `### Base DN

Specifies the root for searching AD/LDAP users and defining the range of synchronizing them.`,
        })}
      </ReactMarkdown>
    );
  }, [intl, currentServerType]);

  const translateUserDnTooltip = useMemo(
    () => (
      <ReactMarkdown>
        {intl.formatMessage(
          {
            id: "3rdPartyAuthentication.field.userDn.tooltip",
            defaultMessage: `### User DN

A particular user who owns all user permissions to check the base DN range. It can be used to access {type} servers and obtain associated data.`,
          },
          {
            type: currentServerType === ServerType.AD ? "AD" : "LDAP",
          },
        )}
      </ReactMarkdown>
    ),
    [intl, currentServerType],
  );

  const translateFilteringRulesTooltip = useMemo(
    () => (
      <ReactMarkdown>
        {intl.formatMessage(
          {
            id: "3rdPartyAuthentication.field.filteringRules.tooltip",
            defaultMessage: `### Filter Rule

By default, the filter is disabled. You can set a filter rule to filter user information during synchronization.

1. The input syntax of a filter rule is consistent with that of the AD/LDAP filter rule. For more information, see Microsoft Documentations.

- Single rule: (name=filterName)
- Combination rule: (&(name=filterName)(description=departure))(description=departure))

- You can specify an allowlist rule or blocklist rule with the "!" symbol. For allowlist, only the user information configured in the filter rule can be synchronized to the platform. For a blocklist, the user information configured in the filter rule will not be synchronized to the platform.

2. The filter rule length is subject to the AD/LDAP server configurations. Make sure the user-defined length falls within the length.

3. If this parameter is left unconfigured, the system will add a (objectClass=person) rule by default.`,
          },
          {
            type: currentServerType === ServerType.AD ? "AD" : "LDAP",
          },
        )}
      </ReactMarkdown>
    ),
    [intl, currentServerType],
  );

  const translateFilterRuleAlertInfo = useMemo(
    () => (
      <Alert className={style.alert} display="weak" variant="warning">
        <ReactMarkdown>
          {intl.formatMessage(
            {
              id: "3rdPartyAuthentication.field.filterRule.alert.warning",
              defaultMessage:
                "过滤规则输入长度受{type}服务器配置限制，超出限制可能导致过滤规则不生效，请提前确认。",
            },
            {
              type: currentServerType === ServerType.AD ? "AD" : "LDAP",
            },
          )}
        </ReactMarkdown>
      </Alert>
    ),
    [intl, currentServerType],
  );

  const translateLoginPropertiesTooltip = useMemo(() => {
    if (currentServerType === ServerType.AD) {
      return (
        <ReactMarkdown>
          {intl.formatMessage({
            id: "3rdPartyAuthentication.field.AdLoginProperties.tooltip",
            defaultMessage: `### Login Attribute

Specifies AD/LDAP user attributes for platform logins.

- If cn is used as the login attribute, AD/LDAP users can use the value (such as Tom) matching cn as their login name in the platform.`,
          })}
        </ReactMarkdown>
      );
    }

    return (
      <ReactMarkdown>
        {intl.formatMessage({
          id: "3rdPartyAuthentication.field.LdapLoginProperties.tooltip",
          defaultMessage: `### Login Attribute

Specifies AD/LDAP user attributes for platform logins.

- If cn is used as the login attribute, AD/LDAP users can use the value (such as Tom) matching cn as their login name in the platform.`,
        })}
      </ReactMarkdown>
    );
  }, [intl, currentServerType]);

  const translateLoginPropertiesAlertInfo = useMemo(
    () =>
      intl.formatMessage(
        {
          id: "3rdPartyAuthentication.field.loginProperties.alert.info",
          defaultMessage: "用于{type}认证",
        },
        {
          type: ServerType.AD === currentServerType ? "AD" : "LDAP",
        },
      ),
    [intl, currentServerType],
  );

  const { logonAttributeList } =
    CONSTANT[currentServerType as keyof typeof CONSTANT];
  const logonAttributeOptions = logonAttributeList.map(({ value }) => ({
    value,
    label: value,
  }));

  return (
    <>
      <InputField
        form={form}
        label={intl.formatMessage({ id: "baseDn", defaultMessage: "基本DN" })}
        name={"configInfo.base" as Path<TFieldValues>}
        labelTooltip={translateBaseDnTooltip}
        inputTooltip={intl.formatMessage({
          id: "3rdPartyAuthentication.field.baseDn.hover",
          defaultMessage: "ou=people,dc=example",
        })}
        required
        size="m"
      />

      <InputField
        form={form}
        label={intl.formatMessage({ id: "userDn", defaultMessage: "用户DN" })}
        name={"configInfo.username" as Path<TFieldValues>}
        labelTooltip={translateUserDnTooltip}
        inputTooltip={intl.formatMessage({
          id: "3rdPartyAuthentication.field.userDn.hover",
          defaultMessage: "cn=AA,ou=BB,dc=CC,dc=DD",
        })}
        required
        size="m"
      />

      {isCreate && (
        <InputPasswordField
          form={form}
          label={intl.formatMessage({ id: "password", defaultMessage: "密码" })}
          name={"configInfo.password" as Path<TFieldValues>}
          labelTooltip={
            <ReactMarkdown>
              {intl.formatMessage({
                id: "3rdPartyAuthentication.field.password.tooltip",
                defaultMessage: `### Password

Specifies the login password associated with the user DN.`,
              })}
            </ReactMarkdown>
          }
          required
          size="m"
        />
      )}

      <TextareaField
        form={form}
        label={intl.formatMessage({
          id: "filteringRules",
          defaultMessage: "Filter Rule",
        })}
        labelTooltip={translateFilteringRulesTooltip}
        hint={translateFilterRuleAlertInfo}
        name={"filter" as Path<TFieldValues>}
        rows={4}
        size="m"
        showCount={false}
        textareaTooltip={intl.formatMessage({
          id: "3rdPartyAuthentication.field.filteringRules.hover",
          defaultMessage: "(&(name=filterName)(description=departure))",
        })}
        placeholder={intl.formatMessage({
          id: "3rdPartyAuthentication.field.filter.placeholder",
          defaultMessage: `(&(name=filterName)
(description=departure))
          `,
        })}
      />

      <StaticFormRow
        label={intl.formatMessage({
          id: "loginProperties",
          defaultMessage: "Login Attribute",
        })}
        labelTooltip={translateLoginPropertiesTooltip}
        required
        className="mb-0.5"
      >
        <div className="flex flex-col">
          <AutoCompleteField
            form={form}
            name={"usernameProperty" as Path<TFieldValues>}
            options={logonAttributeOptions}
            className={style["width-320"]}
          />
          <div className={style.caption}>
            {translateLoginPropertiesAlertInfo}
          </div>
        </div>
      </StaticFormRow>
    </>
  );
};

const ServerEndpointFields: React.FC<{
  form: UseFormReturn<CreateThirdPartyAuthFormValues>;
  ipName: Path<CreateThirdPartyAuthFormValues>;
  portName: Path<CreateThirdPartyAuthFormValues>;
  ipPlaceholder: string;
  portPlaceholder: string;
}> = ({ form, ipName, portName, ipPlaceholder, portPlaceholder }) => (
  <div className="flex items-start gap-1">
    <FormField
      control={form.control}
      name={ipName}
      render={({ field }) => (
        <FormItem className={style["width-160"]}>
          <FormControl>
            <Input
              className={style["width-160"]}
              placeholder={ipPlaceholder}
              name={field.name}
              ref={field.ref}
              value={(field.value as string | undefined) ?? ""}
              onBlur={field.onBlur}
              onChange={field.onChange}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
    <span className={style.split}>-</span>
    <FormField
      control={form.control}
      name={portName}
      render={({ field }) => (
        <FormItem className={style["width-80"]}>
          <FormControl>
            <Input
              className={style["width-80"]}
              placeholder={portPlaceholder}
              name={field.name}
              ref={field.ref}
              value={(field.value as string | undefined) ?? ""}
              onBlur={field.onBlur}
              onChange={field.onChange}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  </div>
);

const EncryptionField: React.FC<{
  form: UseFormReturn<CreateThirdPartyAuthFormValues>;
}> = ({ form }) => {
  const intl = useIntl();

  return (
    <FormField
      control={form.control}
      name="encryption"
      render={({ field }) => (
        <FormItem className="flex min-h-8 flex-row items-center gap-2">
          <FormLabel className="flex h-8">
            {intl.formatMessage({
              id: "accountThirdPartyAuth.field.encryption",
              defaultMessage: "SSL/TLS加密",
            })}
          </FormLabel>
          <div className="flex flex-col">
            <FormControl>
              <Switch
                checked={Boolean(field.value)}
                name={field.name}
                onBlur={field.onBlur}
                onCheckedChange={(checked) => {
                  field.onChange(checked);
                  form.setValue("masterServerPort", checked ? "636" : "389", {
                    shouldValidate: true,
                    shouldDirty: true,
                  });
                }}
              />
            </FormControl>
            <FormMessage />
          </div>
        </FormItem>
      )}
    />
  );
};

export const LdapServer: React.FC<{
  form: UseFormReturn<CreateThirdPartyAuthFormValues>;
  isCreate?: boolean;
  serverType: ServerType;
}> = ({ form, isCreate, serverType }) => {
  const intl = useIntl();

  return (
    <>
      <FormSection
        title={intl.formatMessage({
          id: "accountThirdPartyAuth.serverInfo.title",
          defaultMessage: "Server Info",
        })}
      >
        <EncryptionField form={form} />

        <StaticFormRow
          label={intl.formatMessage({
            id: "master.server.ip",
            defaultMessage: "Primary Server IP/Domain",
          })}
          required
        >
          <ServerEndpointFields
            form={form}
            ipName="masterServerIp"
            portName="masterServerPort"
            ipPlaceholder={intl.formatMessage({
              id: "ipAddress",
              defaultMessage: "IP地址",
            })}
            portPlaceholder={intl.formatMessage({
              id: "ipPort",
              defaultMessage: "IP端口",
            })}
          />
        </StaticFormRow>

        <StaticFormRow
          label={intl.formatMessage({
            id: "secondaryServer.ip/domain",
            defaultMessage: "Secondary Server IP/Domain",
          })}
        >
          <ServerEndpointFields
            form={form}
            ipName="standbyServerIp"
            portName="standbyServerPort"
            ipPlaceholder={intl.formatMessage({
              id: "ipAddress",
              defaultMessage: "IP地址",
            })}
            portPlaceholder={intl.formatMessage({
              id: "ipPort",
              defaultMessage: "IP端口",
            })}
          />
        </StaticFormRow>
      </FormSection>

      <FormSection
        title={intl.formatMessage({
          id: "config.info",
          defaultMessage: "Configurations",
        })}
      >
        <LdapServerConfig
          form={form}
          isCreate={isCreate}
          serverType={serverType}
        />
      </FormSection>
    </>
  );
};

interface AuthenticationProps {
  form: UseFormReturn<CreateThirdPartyAuthFormValues>;
  isCreate: boolean;
  existingTypes?: ServerType[];
}

const Config: React.FC<AuthenticationProps> = ({
  form,
  isCreate,
  existingTypes = [],
}) => {
  const intl = useIntl();
  const { serverTypeList } = useServerType();
  const type = useWatch({ control: form.control, name: "type" });
  const selectedType = type as ServerType;
  const existingTypeSet = useMemo(
    () => new Set(existingTypes),
    [existingTypes],
  );
  const typeExistsTip = intl.formatMessage({
    id: "account.third.party.auth.type.exists.tip",
    defaultMessage: "已存在同类型的统一认证服务器，请检查后重试。",
  });
  const serverTypeOptions = useMemo(
    () =>
      serverTypeList.map((serverType) => {
        const disabled = existingTypeSet.has(serverType.key);

        return {
          value: serverType.key,
          disabled,
          label: disabled ? (
            <Tooltip title={typeExistsTip}>
              <span>{serverType.label}</span>
            </Tooltip>
          ) : (
            serverType.label
          ),
        };
      }),
    [existingTypeSet, serverTypeList, typeExistsTip],
  );

  return (
    <>
      <FormSection
        title={intl.formatMessage({
          id: "basic.info",
          defaultMessage: "Basic Info",
        })}
      >
        <InputField
          form={form}
          label={intl.formatMessage({ id: "name", defaultMessage: "名称" })}
          name="name"
          size="m"
          required
        />
        <TextareaField
          form={form}
          name="description"
          label={intl.formatMessage({
            id: "introduction",
            defaultMessage: "Description",
          })}
          rows={4}
          limit={256}
          size="m"
          showCount
        />
        <RadioGroupField
          form={form}
          name="type"
          label={intl.formatMessage({ id: "type", defaultMessage: "Type" })}
          required
          labelTooltip={
            <ReactMarkdown>
              {intl.formatMessage({
                id: "account.third.party.auth.create.type.tip",
                defaultMessage: `### Type

1. OIDC: An SSO server that applies the OIDC protocol. It authenticates and authorizes SSO users to log in to the platform without password and syncs user information to the platform based on the mapping rule.

2. AD: Synchronizes AD users to the platform and allows using specified AD user attributes for login.

3. LDAP: Synchronizes LDAP users to the platform and allows using specified LDAP user attributes for login.`,
              })}
            </ReactMarkdown>
          }
          options={serverTypeOptions}
        />
      </FormSection>

      {selectedType === ServerType.OIDC && <OIDC form={form} />}

      {(selectedType === ServerType.AD || selectedType === ServerType.LDAP) && (
        <LdapServer form={form} isCreate={isCreate} serverType={selectedType} />
      )}
    </>
  );
};

const Authentication: React.FC<AuthenticationProps> = (props) => (
  <Config {...props} />
);

export default Authentication;
