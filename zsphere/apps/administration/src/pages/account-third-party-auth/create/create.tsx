import { InputField, TextareaField } from "@zstack/form";
import React from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { EditAccountThirdPartyAuthConfigFormValues } from "../action/schema";
import { FormSection, OIDCConfig, StaticFormRow } from "./authentication";

const CreateAccount: React.FC<{
  form: UseFormReturn<EditAccountThirdPartyAuthConfigFormValues>;
}> = ({ form }) => {
  const intl = useIntl();

  return (
    <div>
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
          required
          size="m"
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
        <StaticFormRow
          label={intl.formatMessage({ id: "type", defaultMessage: "类型" })}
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
        >
          OIDC
        </StaticFormRow>
      </FormSection>

      <FormSection
        title={intl.formatMessage({
          id: "config.info",
          defaultMessage: "Configurations",
        })}
      >
        <OIDCConfig form={form} />
      </FormSection>
    </div>
  );
};

export default CreateAccount;
