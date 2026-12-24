import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Form } from "@zstack/design";
import {
  FieldStack,
  RadioGroupField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { CertInfo } from "@zstack/zsphere-types/graphql";
import { usePersistFn } from "ahooks";
import React, { useCallback, useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useIntl } from "react-intl";

import { genNewCert, turnCert } from "../../gql/cert.gql";
import { buildImportCertificationPayload } from "./payload";
import {
  createImportCertificationSchema,
  type ImportCertificationFormValues,
} from "./schema";
import SelfSigned from "./self-signed";
import ThirdParty from "./third-party";

import style from "../style.module.less";

const initialValues: ImportCertificationFormValues = {
  importMode: "thirdParty",
  httpRedirect: true,
  validTime: 1095,
  commonName: "localhost",
  organization: "localhost",
  country: "CN",
};

export default function ImportCertification({
  visible,
  setVisible,
}: IActionWrapperProps<CertInfo>) {
  const intl = useIntl();
  const doAction = useAction();
  const schema = React.useMemo(
    () => createImportCertificationSchema(intl),
    [intl],
  );
  const form = useForm<ImportCertificationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues,
    mode: "onChange",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const importMode = useWatch({
    control: form.control,
    name: "importMode",
  });

  const handleModalVisible = usePersistFn(() => {
    form.reset(initialValues);
  });

  useEffect(() => {
    if (visible) {
      handleModalVisible();
    }
  }, [visible, handleModalVisible]);

  const submitHandle = useCallback(
    (data: ImportCertificationFormValues) => {
      const payload = buildImportCertificationPayload(data, initialValues);
      const mutation = data.importMode === "thirdParty" ? turnCert : genNewCert;
      doAction({
        mutation,
        payload,
        name: intl.formatMessage({
          id: "cert.import.actionName",
          defaultMessage: "Certificate of Entry",
        }),
        total: 1,
        type: "https.certificate",
        onFinish: (result) => {
          if (result.success === result.total) {
            setTimeout(() => {
              const url = new URL(window.location.href);
              const currentPath = url.pathname;
              url.protocol = "https:";
              const port =
                typeof result.inventory?.port === "number"
                  ? `${result.inventory.port}`
                  : "";
              url.port = port === "443" ? "" : port;
              url.pathname = "/login";
              url.search = "";
              url.searchParams.set("lang", intl.locale);
              url.searchParams.set("redirect", currentPath);
              window.location.replace(url);
            }, 1000);
          }
        },
      });
    },
    [intl, doAction],
  );

  return (
    <DialogForm
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      onOk={submitHandle}
      title={intl.formatMessage({
        id: "cert.import.title",
        defaultMessage: "Import Certificate",
      })}
    >
      <Form {...form}>
        <FieldStack>
          <Alert variant="warning">
            {intl.formatMessage({
              id: "cert.import.alert",
              defaultMessage: "配置证书后会重新建立会话，需重新登录UI界面。",
            })}
          </Alert>
          <div className={style.section}>
            <div className={style.sectionTitle}>
              {intl.formatMessage({
                id: "cert.importMode",
                defaultMessage: "导入模式",
              })}
            </div>
            <RadioGroupField
              form={form}
              required
              name="importMode"
              label={intl.formatMessage({
                id: "cert.importMode",
                defaultMessage: "导入模式",
              })}
              options={[
                {
                  value: "thirdParty",
                  label: intl.formatMessage({
                    id: "cert.importMode.thirdParty",
                    defaultMessage: "Third-Party Certificate",
                  }),
                },
                {
                  value: "selfSigned",
                  label: intl.formatMessage({
                    id: "cert.importMode.selfSigned",
                    defaultMessage: "System Self-Signed Certificate",
                  }),
                },
              ]}
            />
          </div>
          <div className={style.section}>
            <div className={style.sectionTitle}>
              {intl.formatMessage({
                id: "cert.import.info",
                defaultMessage: "证书信息",
              })}
            </div>
            {importMode === "thirdParty" ? (
              <ThirdParty form={form} />
            ) : (
              <SelfSigned form={form} />
            )}
          </div>
        </FieldStack>
      </Form>
    </DialogForm>
  );
}
