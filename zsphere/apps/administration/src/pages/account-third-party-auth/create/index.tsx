import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Form } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { DialogBase } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { Zone as IZone } from "@zstack/zsphere-types/graphql";
import { usePersistFn } from "ahooks";
import React, { useCallback, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  addSSOThirdPartyAuth,
  addThirdPartyAuth,
  syncAccountsFromLdapServer,
  testConnectionThirdParty,
} from "../../../gql/account-third-party-auth.gql";
import {
  createThirdPartyAuthDefaultValues,
  createThirdPartyAuthSchema,
  transformCreateThirdPartyAuthValues,
  type CreateThirdPartyAuthFormValues,
} from "../action/schema";
import { ServerType } from "../constant";
import { getAuthServerType } from "../uitls";
import type { AuthServer } from "../uitls";
import Authentication from "./authentication";

import style from "./style.module.less";

const STYLE_MARGIN_LEFT_4 = { marginLeft: 4 } as const;

interface IProps extends IActionWrapperProps<IZone> {
  existingServers?: AuthServer[];
}

const CreatInstance: React.FC<IProps> = ({
  visible,
  setVisible,
  existingServers = [],
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const [current, setCurrent] = React.useState<number>(0);
  const existingTypes = React.useMemo(
    () =>
      Array.from(
        new Set(
          existingServers
            .map((server) => getAuthServerType(server))
            .filter((type): type is ServerType => Boolean(type)),
        ),
      ),
    [existingServers],
  );
  const availableType =
    ([ServerType.OIDC, ServerType.AD, ServerType.LDAP] as const).find(
      (type) => !existingTypes.includes(type),
    ) ?? ServerType.OIDC;
  const defaultValues = useMemo<CreateThirdPartyAuthFormValues>(
    () => ({ ...createThirdPartyAuthDefaultValues(), type: availableType }),
    [availableType],
  );
  const formSchema = useMemo(() => createThirdPartyAuthSchema(intl), [intl]);
  const form = useForm<CreateThirdPartyAuthFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onChange",
  });

  React.useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
      setCurrent(0);
    }
  }, [defaultValues, form, visible]);

  const createOIDC = usePersistFn(
    (
      authentication: Extract<
        ReturnType<typeof transformCreateThirdPartyAuthValues>,
        { type: "OIDC" }
      >,
    ) => {
      doAction({
        mutation: addSSOThirdPartyAuth,
        payload: {
          ...authentication.authentication,
          grantType: "authorization_code",
        },
        name: intl.formatMessage({
          id: "create.account.third.party.auth",
          defaultMessage: "添加第三方认证服务器",
        }),
        total: 1,
        type: "SSOThirdPartyAuthVO",
      });
    },
  );

  const syncLdapServer = usePersistFn((resourceUuid: string) => {
    doAction({
      mutation: syncAccountsFromLdapServer,
      payload: {
        uuid: resourceUuid,
      },
      name: intl.formatMessage({
        id: "sync.3rdPartyAuthServer",
        defaultMessage: "Synchronize SSO Server",
      }),
      total: 1,
      type: "ThirdPartyAuthVO",
    });
  });

  const createLdapServer = usePersistFn(
    (
      payload: Extract<
        ReturnType<typeof transformCreateThirdPartyAuthValues>,
        { type: "WindowsAD" | "OpenLdap" }
      >["authentication"],
    ) => {
      doAction({
        mutation: addThirdPartyAuth,
        payload,
        name: intl.formatMessage({
          id: "add.3rdPartyAuthServer",
          defaultMessage: "添加第三方认证服务器",
        }),
        total: 1,
        onFinish: (addResult) => {
          if (addResult.fail || addResult.exception) {
            return;
          }

          const resourceUuid = addResult?.inventory?.uuid;

          if (resourceUuid) {
            syncLdapServer(resourceUuid);
          }
        },
      });
    },
  );

  const testConnectLdapServer = usePersistFn(
    (
      payload: Extract<
        ReturnType<typeof transformCreateThirdPartyAuthValues>,
        { type: "WindowsAD" | "OpenLdap" }
      >["authentication"],
    ) => {
      doAction({
        mutation: testConnectionThirdParty,
        payload,
        name: intl.formatMessage({
          id: "test.connection.3rdPartyAuthServer",
          defaultMessage: "测试连接第三方认证服务器",
        }),
        onFinish: (result) => {
          if (result.fail || result.exception) {
            return;
          }

          createLdapServer(payload);
        },
        total: 1,
      });
    },
  );

  const submitHandle = usePersistFn(
    async (values: CreateThirdPartyAuthFormValues) => {
      const transformedValues = transformCreateThirdPartyAuthValues(values);

      if (transformedValues.type === "OIDC") {
        createOIDC(transformedValues);
      } else {
        testConnectLdapServer(transformedValues.authentication);
      }
    },
  );

  const steps = React.useMemo<
    Array<{ key: string; title: string; content: React.ReactElement }>
  >(
    () => [
      {
        key: "authentication",
        title: intl.formatMessage({
          id: "account.thirdPartyAuth.create.authentication.config.title",
          defaultMessage: "Authentication Configuration",
        }),
        content: (
          <Authentication form={form} isCreate existingTypes={existingTypes} />
        ),
      },
    ],
    [existingTypes, form, intl],
  );

  const handleCancelClick = useCallback(() => {
    setVisible(false);
  }, [setVisible]);

  const handlePrevStepClick = useCallback(() => {
    setCurrent((prev) => prev - 1);
  }, [setCurrent]);

  const handleNextStepClick = useCallback(async () => {
    const isValid = await form.trigger();

    if (isValid) {
      setCurrent((prev) => prev + 1);
    }
  }, [form, setCurrent]);

  const handleSubmitClick = useCallback(async () => {
    const isValid = await form.trigger();

    if (!isValid) {
      return;
    }

    await submitHandle(form.getValues());
    setVisible(false);
  }, [form, submitHandle, setVisible]);

  const footerEle = React.useMemo<JSX.Element>(() => {
    return (
      <>
        <Button variant="subtle" key="cancel" onClick={handleCancelClick}>
          {intl.formatMessage({ id: "bottun.cancel", defaultMessage: "Cancel" })}
        </Button>

        {current > 0 && (
          <Button
            key="prevStep"
            onClick={handlePrevStepClick}
            icon={<Icon type="arrow-ios-left" />}
          >
            {intl.formatMessage({
              id: "prevStep",
              defaultMessage: "Back",
            })}
          </Button>
        )}

        {current < steps.length - 1 ? (
          <Button
            key="nextStep"
            variant="primary"
            onClick={handleNextStepClick}
          >
            {intl.formatMessage({
              id: "nextStep",
              defaultMessage: "Next",
            })}
            <Icon style={STYLE_MARGIN_LEFT_4} type="arrow-ios-right" />
          </Button>
        ) : (
          <Button key="ok" variant="primary" onClick={handleSubmitClick}>
            {intl.formatMessage({ id: "button.ok", defaultMessage: "OK" })}
          </Button>
        )}
      </>
    );
  }, [
    intl,
    current,
    steps.length,
    handleCancelClick,
    handlePrevStepClick,
    handleNextStepClick,
    handleSubmitClick,
  ]);

  const content = React.useMemo(
    () =>
      steps.map((step, index) => (
        <div
          key={step.key}
          style={{ display: index === current ? "block" : "none" }}
          className={style.content}
        >
          {step.content}
        </div>
      )),
    [current, steps],
  );

  return (
    <DialogBase
      title={intl.formatMessage({
        id: "virtualization.add.third.party.auth",
        defaultMessage: "Add SSO Server",
      })}
      widthClassName="w-[600px]"
      visible={visible}
      setVisible={setVisible}
      onCancel={handleCancelClick}
      footer={footerEle}
    >
      <Form {...form}>
        <div className={style["steps-container"]}>{content}</div>
      </Form>
    </DialogBase>
  );
};

export default CreatInstance;
