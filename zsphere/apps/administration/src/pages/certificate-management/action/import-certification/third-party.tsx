import { SwitchField, TextareaField } from "@zstack/form";
import React from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import ImportButton from "./ImportButton";
import type { ImportCertificationFormValues } from "./schema";

export interface IProps {
  form: UseFormReturn<ImportCertificationFormValues>;
}

export default function ThirdParty({ form }: IProps) {
  const intl = useIntl();
  return (
    <>
      <TextareaField
        form={form}
        required
        name="certFile"
        label={intl.formatMessage({
          id: "cert.field.pubkey",
          defaultMessage: "Certificate File",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "cert.field.pubkey.tip",
              defaultMessage:
                '### Certificate File\n\n1. You can paste the certificate to import or upload the certificate file.\n2. Only CRT and PEM formats are supported.\n3. The certificate body should begin with ----BEGIN CERTIFICATE---- and end with ----END CERTIFICATE----.',
            })}
          </ReactMarkdown>
        }
        hint={
          <ImportButton
            accept=".crt,.pem"
            onload={(certFile) =>
              form.setValue("certFile", certFile, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          >
            {intl.formatMessage({
              id: "cert.field.pubkey.extra",
              defaultMessage: "Import File",
            })}
          </ImportButton>
        }
        className="width-320"
        placeholder={intl.formatMessage({
          id: "cert.field.pubkey.placeholder",
          defaultMessage:
            '证书格式以"----BEGIN CERTIFICATE----"开头，以"----END CERTIFICATE----"结尾。',
        })}
        showCount={false}
      />
      <TextareaField
        form={form}
        required
        name="certPrivatekey"
        label={intl.formatMessage({
          id: "cert.field.privatekey",
          defaultMessage: "Certificate Private Key",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "cert.field.privatekey.tip",
              defaultMessage:
                '### Certificate Private Key \n\n1. You can upload the private key content by copying and pasting, or by importing the private key document.\n2. Only KEY and PEM formats are supported.\n3. The private key should begin with ----BEGIN (RSAIEC) PRIVATE KEY---- and end with ----END (RSAIEC) PRIVATE KEY----.',
            })}
          </ReactMarkdown>
        }
        hint={
          <ImportButton
            accept=".key,.pem"
            onload={(certPrivatekey) =>
              form.setValue("certPrivatekey", certPrivatekey, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          >
            {intl.formatMessage({
              id: "cert.field.privatekey.extra",
              defaultMessage: "Import Private Key",
            })}
          </ImportButton>
        }
        className="width-320"
        placeholder={intl.formatMessage({
          id: "cert.field.privatekey.placeholder",
          defaultMessage:
            '证书私钥格式以"----BEGIN (RSAIEC) PRIVATE KEY----"开头，以"----END (RSAIEC) PRIVATE KEY----"结尾。',
        })}
        showCount={false}
      />
      <TextareaField
        form={form}
        name="certChain"
        label={intl.formatMessage({
          id: "cert.field.chain",
          defaultMessage: "Certificate Chain",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "cert.field.chain.tip",
              defaultMessage:
                '### Certificate Chain\n\n1. You can paste the certificate to import or upload the certificate file.\n2. Only CRT and PEM formats are supported.\n3. The certificate body should begin with ----BEGIN CERTIFICATE---- and end with ----END CERTIFICATE----.',
            })}
          </ReactMarkdown>
        }
        hint={
          <ImportButton
            accept=".crt,.pem"
            onload={(certChain) =>
              form.setValue("certChain", certChain, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          >
            {intl.formatMessage({
              id: "cert.field.chain.extra",
              defaultMessage: "Import Certificate Chain",
            })}
          </ImportButton>
        }
        className="width-320"
        placeholder={intl.formatMessage({
          id: "cert.field.chain.placeholder",
          defaultMessage:
            '证书格式以"----BEGIN CERTIFICATE----"开头，以"----END CERTIFICATE----"结尾。',
        })}
        showCount={false}
      />
      <SwitchField
        form={form}
        name="httpRedirect"
        label={intl.formatMessage({
          id: "cert.field.httpRedirect",
          defaultMessage: "HTTP Redirect",
        })}
        hint={intl.formatMessage({
          id: "cert.field.httpRedirect.description",
          defaultMessage:
            "When enabled, requests are redirected from HTTP address port 80 to HTTPS address port 443 by default.",
        })}
      />
    </>
  );
}
