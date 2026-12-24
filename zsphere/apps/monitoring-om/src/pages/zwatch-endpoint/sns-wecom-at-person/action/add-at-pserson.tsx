import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  SNSWeComAtPerson,
  AddSNSWeComAtPersonPayload,
  WeComEndPoint,
} from "@zstack/zsphere-types/graphql";
import React, { useEffect, useMemo } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { AtPersonUserListField } from "../../components/at-person-field-array";
import {
  createAddWeComAtPersonSchema,
  type AddWeComAtPersonFormValues,
} from "../../sns-at-person-schema";

import style from "./style.module.less";

const initialValues = {
  addWeCom: {
    atPersonList: [
      {
        remark: "",
        userId: "",
      },
    ],
  },
};

const addSNSWeComAtPerson = gql`
  mutation addSNSWeComAtPerson($input: AddSNSWeComAtPersonInput!) {
    addSNSWeComAtPerson(input: $input) {
      actionId
    }
  }
`;

const AddAtPersonAction: React.FC<
  IActionWrapperProps<SNSWeComAtPerson, WeComEndPoint>
> = ({ visible, refetch, setVisible, source }) => {
  const intl = useIntl();
  const doAction = useAction();

  const formSchema = useMemo(() => createAddWeComAtPersonSchema(intl), [intl]);
  const form = useForm<AddWeComAtPersonFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "addWeCom.atPersonList",
  });

  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, visible]);

  const getPayloadList = React.useCallback(
    (values: AddWeComAtPersonFormValues) => {
      if (source?.uuid) {
        return values.addWeCom!.atPersonList.map((item) => {
          return { ...item, endpointUuid: source.uuid };
        });
      }

      return [];
    },
    [source],
  );

  const onOk = async (values: AddWeComAtPersonFormValues) => {
    const payloadList = getPayloadList(values);

    doAction<AddSNSWeComAtPersonPayload[]>({
      mutation: addSNSWeComAtPerson,
      payload: payloadList,
      name: intl.formatMessage({
        id: "add.atPerson",
        defaultMessage: "Add Specific Members",
      }),
      total: payloadList.length,
      type: "SNSWeComAtPerson",
    });
  };
  return (
    <DialogForm
      widthClassName="w-200"
      visible={visible}
      setVisible={setVisible}
      title={intl.formatMessage({
        id: "add.atPerson",
        defaultMessage: "Add Specific Members",
      })}
      form={dialogForm}
      onOk={onOk}
      className={style.snsAtPersonModal}
      resourceName={source?.name}
    >
      <Form {...form}>
        <AtPersonUserListField
          form={form}
          name="addWeCom.atPersonList"
          fields={fields}
          onAdd={() => append({ remark: "", userId: "" })}
          onRemove={remove}
          label={intl.formatMessage({
            id: "specifyMember",
            defaultMessage: "指定成员",
          })}
          addLabel={intl.formatMessage({
            id: "user.modal.title.confirm.add.member",
            defaultMessage: "添加成员",
          })}
          required
        />
      </Form>
    </DialogForm>
  );
};

export default AddAtPersonAction;
