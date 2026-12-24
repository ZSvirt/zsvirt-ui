import { InputField, TextareaField } from "@zstack/form";
import type { FC } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

import type { ClusterConfigFormValues } from "../../action/schema";

export interface IProps {
  form: UseFormReturn<ClusterConfigFormValues>;
}

const BasicInfo: FC<IProps> = ({ form }) => {
  const intl = useIntl();

  return (
    <>
      <InputField
        form={form}
        name="name"
        label={intl.formatMessage({ id: "name", defaultMessage: "Name" })}
        required
        size="l"
      />
      <TextareaField
        form={form}
        name="description"
        label={intl.formatMessage({
          id: "description",
          defaultMessage: "Description",
        })}
        rows={3}
        limit={2000}
        size="l"
      />
    </>
  );
};

export default BasicInfo;
