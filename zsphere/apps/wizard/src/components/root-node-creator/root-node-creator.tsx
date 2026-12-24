import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { FieldStack, InputField, TextareaField } from "@zstack/form";
import { useAction } from "@zstack/zsphere-hooks";
import type { ForwardRefRenderFunction } from "react";
import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
} from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import type {
  IWizardFormHandler,
  IWizardFormProps,
} from "../../../src/components/interface";
import { createRootNodeSchema, type RootNodeFormValues } from "./schema";

const CREATE_ZONE = gql`
  mutation createZone($input: CreateZoneInput!) {
    createZone(input: $input) {
      actionId
    }
  }
`;

interface IRootNodeCreatorProps extends IWizardFormProps {}

const defaultValues: RootNodeFormValues = {
  name: "Datacenter-1",
};

const RootNodeCreator: ForwardRefRenderFunction<
  IWizardFormHandler,
  IRootNodeCreatorProps
> = (props, ref) => {
  const { handleTaskFinished } = props;
  const intl = useIntl();
  const schema = useMemo(() => createRootNodeSchema(intl), [intl]);
  const form = useForm<RootNodeFormValues>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onBlur",
  });
  const doAction = useAction();

  const handleFinish = useCallback(
    (values: RootNodeFormValues) => {
      doAction({
        mutation: CREATE_ZONE,
        payload: values,
        name: intl.formatMessage({
          id: "create.zone",
          defaultMessage: "New Data Center",
        }),
        total: 1,
        type: "Zone",
        onFinish: handleTaskFinished,
      });
    },
    [doAction, handleTaskFinished, intl],
  );

  const submit = useCallback(async () => {
    let hasError = false;

    await form.handleSubmit(handleFinish, () => {
      hasError = true;
    })();

    if (hasError) {
      throw new Error("Form validation failed");
    }
  }, [form, handleFinish]);

  useImperativeHandle(ref, () => ({
    submit,
  }));

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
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
              id: "description",
              defaultMessage: "Description",
            })}
            limit={256}
            size="m"
          />
        </FieldStack>
      </Form>
    </div>
  );
};

export default forwardRef(RootNodeCreator);
