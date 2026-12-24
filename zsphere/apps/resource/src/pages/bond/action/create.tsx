import { Input } from "@zstack/design";
import { Form } from "@zstack/zsphere-components";
import { useValidator } from "@zstack/zsphere-hooks";
import React from "react";
import { useIntl } from "react-intl";

const { Item } = Form;

export const BondNameItem = ({
  required,
  width,
}: {
  required?: boolean;
  width?: number;
}) => {
  const intl = useIntl();
  const { isRequired } = useValidator(intl);

  return (
    <Item
      name="bondingName"
      noStyle
      rules={[
        required ? isRequired() : {},
        {
          validator: (_rules, value) => {
            if (value && !value.match("^(?![0-9])[a-zA-Z0-9_-]{1,10}$")) {
              return Promise.reject(
                new Error(
                  intl.formatMessage({
                    id: "nic.modal.field.bondingName.validator",
                    defaultMessage:
                      "The name must be 1-10 characters in length and contains only English letters, digits, hyphens (-), and underscores (_).",
                  }),
                ),
              );
            }
            return Promise.resolve();
          },
        },
      ]}
      validateFirst
    >
      <Input style={{ width: width ?? 160 }} />
    </Item>
  );
};
