import { useLazyQuery } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Form } from "@zstack/design";
import {
  FieldStack,
  InputPasswordField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  AccountThirdPartyAuth as IAccountThirdPartyAuth,
  ThirdPartyAuthVO as IThirdPartyAuthVO,
  UpdateThirdPartyAuthPayload,
} from "@zstack/zsphere-types/graphql";
import { Decrypt } from "@zstack/zsphere-utils";
import { usePersistFn } from "ahooks";
import { pick as _pick } from "lodash-es";
import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import {
  editAccountThirdPartyAuthConfig,
  getOAuthClientSecret,
  testConnectionThirdParty,
  updateThirdPartyAuth,
} from "../../../gql/account-third-party-auth.gql";
import { ServerType } from "../constant";
import {
  LdapServerConfig,
  OIDCConfig,
  StaticFormRow,
} from "../create/authentication";
import { getSsoType } from "../uitls";
import {
  createUpdateLdapConfigSchema,
  createUpdateOidcConfigSchema,
  type UpdateLdapConfigFormValues,
  type UpdateOidcConfigFormValues,
} from "./schema";

const STYLE_MARGIN_LEFT_4 = { marginLeft: "4px" } as const;

const UpdateLdapServerAction: React.FC<
  IActionWrapperProps<IThirdPartyAuthVO>
> = ({ visible, selectedList, setVisible }) => {
  const intl = useIntl();
  const doAction = useAction();
  const current = selectedList?.[0] || {};

  const defaultValues = useMemo<UpdateLdapConfigFormValues>(
    () => ({
      configInfo: {
        base: current.base ?? "",
        username: current.username ?? "",
        password: "",
      },
      usernameProperty: current.usernameProperty ?? "",
      filter: current.filter ?? "",
    }),
    [current.base, current.username, current.usernameProperty, current.filter],
  );
  const formSchema = useMemo(() => createUpdateLdapConfigSchema(intl), [intl]);
  const form = useForm<UpdateLdapConfigFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [current.uuid, defaultValues, form, visible]);

  const updateLdapServer = usePersistFn(
    (payload: UpdateThirdPartyAuthPayload) => {
      doAction({
        mutation: updateThirdPartyAuth,
        payload,
        name: intl.formatMessage({
          id: "modify.config.Info",
          defaultMessage: "更新配置信息",
        }),
        total: 1,
      });
    },
  );

  const testConnectLdapServer = usePersistFn(
    (values: UpdateLdapConfigFormValues, isTest: boolean = false) => {
      const { configInfo, ...rest } = values;

      const payload: UpdateThirdPartyAuthPayload = {
        ...configInfo,
        ...rest,
      };

      doAction({
        mutation: testConnectionThirdParty,
        payload: {
          ...payload,
          ..._pick(current, ["serverType", "url", "encryption", "name"]),
        },
        name: intl.formatMessage({
          id: "test.connection.3rdPartyAuthServer",
          defaultMessage: "Test Connection of SSO Server",
        }),
        onFinish: (result) => {
          if (result.fail || result.exception) {
            return;
          }

          if (!isTest) {
            updateLdapServer({
              ...payload,
              ldapServerUuid: current.uuid,
            });
          }
        },
        total: 1,
      });
    },
  );

  const onOk = (values: UpdateLdapConfigFormValues) => {
    testConnectLdapServer(values);
  };

  const handleTestConnect = async (event: React.MouseEvent) => {
    event.stopPropagation();
    const isValid = await form.trigger();

    if (isValid) {
      testConnectLdapServer(form.getValues(), true);
    }
  };

  const serverType =
    String(current.serverType) === ServerType.AD
      ? ServerType.AD
      : ServerType.LDAP;

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "account.3rdPartyAuthentication.ldapServer.modal.title.confirm.edit",
        defaultMessage: "Modify Configuration",
      })}
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      onOk={onOk}
      alertType="warning"
      alertMessage={intl.formatMessage({
        id: "account.3rdPartyAuthentication.ldapServer.modal.title.confirm.edit.alert.message",
        defaultMessage: "The modified configuration will take effect after the next server synchronization.",
      })}
    >
      <Form {...form}>
        <FieldStack>
          <LdapServerConfig form={form} serverType={serverType} />

          <StaticFormRow
            label={intl.formatMessage({
              id: "password",
              defaultMessage: "密码",
            })}
            required
            labelTooltip={
              <ReactMarkdown>
                {intl.formatMessage({
                  id: "3rdPartyAuthentication.field.password.tooltip",
                  defaultMessage: `
**密码**\n
用户DN对应的登录密码。`,
                })}
              </ReactMarkdown>
            }
          >
            <div className="flex items-start">
              <InputPasswordField
                form={form}
                name="configInfo.password"
                label=""
                required
                size="s"
                rowClassName="gap-0"
                labelClassName="hidden !w-0 !min-w-0"
              />

              <Button style={STYLE_MARGIN_LEFT_4} onClick={handleTestConnect}>
                {intl.formatMessage({
                  id: "test.connect",
                  defaultMessage: "测试连接",
                })}
              </Button>
            </div>
          </StaticFormRow>
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

const UpdateOIDCAction: React.FC<
  IActionWrapperProps<IAccountThirdPartyAuth>
> = ({ visible, selectedList, setVisible }) => {
  const intl = useIntl();
  const doAction = useAction();
  const current = selectedList?.[0] || {};

  const defaultValues = useMemo<UpdateOidcConfigFormValues>(
    () => ({
      clientId: current.clientId ?? "",
      clientSecret: current.clientSecret ?? "",
      authorizationUrl: current.authorizationUrl ?? "",
      tokenUrl: current.tokenUrl ?? "",
      base: {
        name: "",
      },
    }),
    [current],
  );
  const formSchema = useMemo(() => createUpdateOidcConfigSchema(intl), [intl]);
  const form = useForm<UpdateOidcConfigFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  const [fetchClientSecret] = useLazyQuery<{
    getOAuthClientSecret: { clientSecret: string };
  }>(getOAuthClientSecret, {
    fetchPolicy: "no-cache",
    onCompleted: (data) => {
      const realSecret = data?.getOAuthClientSecret?.clientSecret;
      if (realSecret) {
        form.setValue("clientSecret", Decrypt(realSecret), {
          shouldValidate: true,
          shouldDirty: true,
        });
      }
    },
  });

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);

      if (current.uuid) {
        fetchClientSecret({ variables: { uuid: current.uuid } });
      }
    }
  }, [current, defaultValues, fetchClientSecret, form, visible]);

  const onOk = (values: UpdateOidcConfigFormValues) => {
    doAction({
      mutation: editAccountThirdPartyAuthConfig,
      payload: {
        updateOAuthClientPayload: {
          ...values,
          uuid: current.uuid,
        },
      },
      name: intl.formatMessage({
        id: "edit.config",
        defaultMessage: "Modify Configuration",
      }),
      total: 1,
    });
  };

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "account.3rdPartyAuthentication.oidc.modal.title.confirm.edit",
        defaultMessage: "Edit SSO Server",
      })}
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      onOk={onOk}
    >
      <Form {...form}>
        <FieldStack>
          <OIDCConfig form={form} />
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

const Action: React.FC<
  IActionWrapperProps<IThirdPartyAuthVO | IAccountThirdPartyAuth>
> = ({ selectedList, ...props }) => {
  const current = selectedList?.[0] || {};
  const { isLdapServer, isOIDC } = getSsoType(current);

  const action = React.useMemo(() => {
    if (isLdapServer) {
      return (
        <UpdateLdapServerAction
          {...(props as unknown as Omit<
            IActionWrapperProps<IThirdPartyAuthVO>,
            "selectedList"
          >)}
          selectedList={selectedList as IThirdPartyAuthVO[]}
        />
      );
    }

    if (isOIDC) {
      return (
        <UpdateOIDCAction
          {...(props as unknown as Omit<
            IActionWrapperProps<IAccountThirdPartyAuth>,
            "selectedList"
          >)}
          selectedList={selectedList as unknown as IAccountThirdPartyAuth[]}
        />
      );
    }

    return null;
  }, [isLdapServer, isOIDC, props, selectedList]);

  return action;
};

export default Action;
