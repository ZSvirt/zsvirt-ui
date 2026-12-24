import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  EndPointSmsAddress as IEndPointSmsAddress,
  AddSmsReceiverPayload,
} from "@zstack/zsphere-types/graphql";
import React, { useEffect, useMemo } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { AtPersonPhoneListField } from "@/pages/zwatch-endpoint/components/at-person-field-array";

import {
  createAddSmsReceiverSchema,
  type AddSmsReceiverFormValues,
} from "./schema";

export interface IProps {
  currentEndpointUuid: string;
}

const initialValues = {
  addAliyunSms: {
    atPersonList: [
      {
        remark: "",
        areaCode: "86",
        phoneNumber: "",
      },
    ],
  },
};

const AddSmsAddressAction: React.FC<
  IActionWrapperProps<IEndPointSmsAddress> & IProps
> = ({ visible, setVisible, currentEndpointUuid }) => {
  const intl = useIntl();
  const doAction = useAction();

  const formSchema = useMemo(() => createAddSmsReceiverSchema(intl), [intl]);
  const form = useForm<AddSmsReceiverFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "addAliyunSms.atPersonList",
  });

  const addSmsReceiver = gql`
    mutation addSmsReceiver($input: AddSmsReceiverInput!) {
      addSmsReceiver(input: $input) {
        actionId
      }
    }
  `;
  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, visible]);
  const onOk = async (values: AddSmsReceiverFormValues) => {
    const payload: AddSmsReceiverPayload[] = [];
    values?.addAliyunSms?.atPersonList?.forEach(
      (item: { areaCode: string; phoneNumber: string }) => {
        payload.push({
          phoneNumber: `+${item.areaCode}-${item.phoneNumber}`,
          endpointUuid: currentEndpointUuid,
        });
      },
    );
    doAction({
      mutation: addSmsReceiver,
      payload,
      name: intl.formatMessage({
        id: "add.sms.address",
        defaultMessage: "Add SMS Address",
      }),
      total: payload.length,
      type: "EndPointSmsAddress",
      onProgress: () => {},
      onFinish: () => {},
    });
  };
  return (
    <DialogForm
      visible={visible}
      setVisible={setVisible}
      title={intl.formatMessage({
        id: "add.sms.address",
        defaultMessage: "Add SMS Address",
      })}
      form={dialogForm}
      onOk={onOk}
    >
      <Form {...form}>
        <AtPersonPhoneListField
          form={form}
          name="addAliyunSms.atPersonList"
          fields={fields}
          onAdd={() => append({ remark: "", areaCode: "86", phoneNumber: "" })}
          onRemove={remove}
          label={intl.formatMessage({
            id: "smsAddress",
            defaultMessage: "短信地址",
          })}
          addLabel={intl.formatMessage(
            {
              id: "add.sms.{count}/200)",
              defaultMessage: "添加短信地址 ({count}/100)",
            },
            { count: fields.length },
          )}
          phoneLabel={intl.formatMessage({
            id: "sms.address",
            defaultMessage: "短信地址",
          })}
          addable={fields.length < 200}
          required
        />
      </Form>
    </DialogForm>
  );
};

export default AddSmsAddressAction;
