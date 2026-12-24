import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, Spin } from "@zstack/design";
import {
  FieldStack,
  InputField,
  InputPasswordField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { objToUrl, Encrypt } from "@zstack/zsphere-utils";
import React, {
  type SetStateAction,
  useState,
  type Dispatch,
  type FC,
  useMemo,
  useEffect,
  useRef,
} from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createWebTerminalConfirmSchema,
  type WebTerminalConfirmFormValues,
} from "./schema";

import "./style.less";

const HostWebTerminalUrl = gql`
  query HostWebTerminalUrl(
    $uuid: String!
    $username: String!
    $password: String!
    $https: Boolean!
  ) {
    getHostWebTerminalUrl(
      uuid: $uuid
      username: $username
      password: $password
      https: $https
    ) {
      url
    }
  }
`;

interface IProps {
  visible: boolean;
  setVisible: Dispatch<SetStateAction<boolean>>;
  host: any;
  getContainer?: string | HTMLElement | (() => HTMLElement) | false;
}

export const WebTerminalConfirmModal: FC<IProps> = ({
  visible,
  setVisible,
  host,
  ...restProps
}) => {
  const intl = useIntl();
  const [processing, setProcessing] = useState(false);
  const defaultValues = useMemo<WebTerminalConfirmFormValues>(
    () => ({
      username: "",
      password: "",
    }),
    [],
  );
  const form = useForm<WebTerminalConfirmFormValues>({
    defaultValues,
    mode: "onBlur",
    resolver: zodResolver(createWebTerminalConfirmSchema(intl)),
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const password = form.watch("password");

  useEffect(() => {
    if (form.getFieldState("password").error?.type === "server") {
      form.clearErrors("password");
    }
  }, [form, password]);

  const processingRef = useRef(false);

  const setProcessingState = (nextProcessing: boolean) => {
    processingRef.current = nextProcessing;
    setProcessing(nextProcessing);
  };

  const closeModal = () => {
    if (processingRef.current) {
      return;
    }
    form.reset(defaultValues);
    setVisible(false);
    setProcessingState(false);
  };

  const handleVisibleChange = (nextVisible: boolean) => {
    if (nextVisible) {
      setVisible(true);
      return;
    }
    closeModal();
  };

  const onOk = async (values: WebTerminalConfirmFormValues) => {
    setProcessingState(true);
    const { apolloClient } = window.g_main;
    try {
      const res: { data: { getHostWebTerminalUrl: { url: string } } } =
        await apolloClient.query({
          query: HostWebTerminalUrl,
          variables: {
            uuid: host.uuid,
            username: values.username,
            password: Encrypt(values.password),
            https: window.location.protocol === "https:",
          },
        });
      const url = res?.data?.getHostWebTerminalUrl?.url;
      if (!url) {
        form.setError("password", {
          type: "server",
          message: intl.formatMessage({
            id: "host.web.terminal.confirm.failed",
            defaultMessage: "Wrong username or password. Try again.",
          }),
        });
        throw new Error("Host web terminal URL is empty");
      }

      form.clearErrors("password");
      const id = url.split("id=")[1] as string;
      // DialogForm closes after onOk resolves. Delay opening the web terminal so
      // users do not see the closing animation when returning to this tab.
      setTimeout(() => {
        objToUrl({
          baseUrl: window.location.origin,
          paths: ["web-ssh/web-ssh"],
          querys: {
            sn: host?.hostSystemInfo?.systemSerialNumber ?? "-",
            uuid: host.uuid,
            ip: host?.managementIp ?? "-",
            title: host?.name ?? "-",
            wsId: id,
            wsPort: new URL(url).port,
          },
          openBrowser: true,
        });
      }, 500);
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== "Host web terminal URL is empty"
      ) {
        form.clearErrors("password");
      }
      throw error;
    } finally {
      setProcessingState(false);
    }
  };

  return (
    <DialogForm
      form={dialogForm}
      visible={visible}
      setVisible={handleVisibleChange}
      onOk={onOk}
      confirmLoading={processing}
      needResetFields={!processing}
      title={intl.formatMessage({
        id: "enter.web.terminal",
        defaultMessage: "Enter Web Terminal",
      })}
      alertType="info"
      alertMessage={intl.formatMessage({
        id: "host.web.terminal.confirm.info",
        defaultMessage: "To ensure resource security, enter the host username and password to continue this operation.",
      })}
      {...restProps}
    >
      <Spin indicator={<div />} spinning={processing} fullscreen={false}>
        <Form {...form}>
          <FieldStack>
            <InputField
              form={form}
              name="username"
              size="m"
              required
              label={intl.formatMessage({
                id: "username",
                defaultMessage: "Username",
              })}
            />
            <InputPasswordField
              form={form}
              name="password"
              size="m"
              required
              label={intl.formatMessage({
                id: "password",
                defaultMessage: "Password",
              })}
            />
          </FieldStack>
        </Form>
      </Spin>
    </DialogForm>
  );
};
