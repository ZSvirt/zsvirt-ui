import { FieldStack, InputField, TextareaField } from "@zstack/form";
import { ZSVForm } from "@zstack/zsphere-components";
import React from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

import type { RoleConfigFormValues } from "../action/schema";

const { Card } = ZSVForm;

interface IProps {
  form: UseFormReturn<RoleConfigFormValues>;
}

const BasicConfig: React.FC<IProps> = ({ form }) => {
  const intl = useIntl();

  return (
    <Card
      title={intl.formatMessage({
        id: "basic.info",
        defaultMessage: "Basic Info",
      })}
    >
      <FieldStack>
        <InputField
          form={form}
          label={intl.formatMessage({ id: "name", defaultMessage: "名称" })}
          name="name"
          required
          size="m"
        />

        <TextareaField
          form={form}
          label={intl.formatMessage({
            id: "description",
            defaultMessage: "简介",
          })}
          name="description"
          rows={4}
          maxLength={256}
          showCount
          size="m"
        />
      </FieldStack>
    </Card>
  );
};

export default BasicConfig;
