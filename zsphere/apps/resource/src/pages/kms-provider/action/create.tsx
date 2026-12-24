import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import {
  FieldStack,
  InputField,
  RadioGroupField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps, Item } from "@zstack/zsphere-types";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createCreateKmsProviderSchema,
  type CreateKmsProviderValues,
} from "./schema";

const createKmsProvider = gql`
  mutation createKmsProvider($input: CreateKmsProviderInput!) {
    createKmsProvider(input: $input) {
      actionId
    }
  }
`;

export default function Create({
  visible,
  setVisible,
}: IActionWrapperProps<Item>) {
  const intl = useIntl();
  const doAction = useAction();
  const defaultValues = useMemo<CreateKmsProviderValues>(
    () => ({
      name: "",
      description: "",
      type: "NKP",
    }),
    [],
  );
  const formSchema = useMemo(() => createCreateKmsProviderSchema(intl), [intl]);
  const form = useForm<CreateKmsProviderValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  const title = intl.formatMessage({
    id: "create.kmsProvider",
    defaultMessage: "Add Key Provider",
  });

  const onOk = (values: CreateKmsProviderValues) => {
    const payload = {
      name: values.name,
      description: values.description,
    };

    doAction({
      mutation: createKmsProvider,
      payload,
      total: 1,
      name: title,
      type: "KmsProvider",
    });
  };

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  return (
      <DialogForm
        visible={visible}
        setVisible={setVisible}
        title={title}
        form={dialogForm}
        onOk={onOk}
      >
        <Form {...form}>
          <FieldStack>
            <InputField
              form={form}
              name="name"
              label={intl.formatMessage({ id: "name", defaultMessage: "Name" })}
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
              limit={256}
              size="m"
            />
            <RadioGroupField
              form={form}
              name="type"
              label={intl.formatMessage({ id: "type", defaultMessage: "Type" })}
              options={[
                {
                  value: "NKP",
                  label: intl.formatMessage({
                    id: "kmsProvider.type.builtin",
                    defaultMessage: "Native Key Provider",
                  }),
                },
              ]}
            />

          </FieldStack>
        </Form>
      </DialogForm>
  );
}
