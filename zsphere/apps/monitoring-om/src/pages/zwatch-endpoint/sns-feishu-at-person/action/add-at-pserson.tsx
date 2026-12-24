import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  SNSFeiShuAtPerson,
  AddSNSFeiShuAtPersonPayload,
  FeiShuEndPoint,
} from "@zstack/zsphere-types/graphql";
import React, { useEffect, useMemo } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { AtPersonUserListField } from "../../components/at-person-field-array";
import {
  createAddFeiShuAtPersonSchema,
  type AddFeiShuAtPersonFormValues,
} from "../../sns-at-person-schema";

import style from "./style.module.less";

const initialValues = {
  addFeiShu: {
    atPersonList: [
      {
        remark: "",
        userId: "",
      },
    ],
  },
};

const addSNSFeiShuAtPerson = gql`
  mutation addSNSFeiShuAtPerson($input: AddSNSFeiShuAtPersonInput!) {
    addSNSFeiShuAtPerson(input: $input) {
      actionId
    }
  }
`;

const AddAtPersonAction: React.FC<
  IActionWrapperProps<SNSFeiShuAtPerson, FeiShuEndPoint>
> = ({ visible, setVisible, source }) => {
  const intl = useIntl();
  const doAction = useAction();

  const formSchema = useMemo(() => createAddFeiShuAtPersonSchema(intl), [intl]);
  const form = useForm<AddFeiShuAtPersonFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "addFeiShu.atPersonList",
  });

  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, visible]);

  const getPayloadList = React.useCallback(
    (values: AddFeiShuAtPersonFormValues) => {
      if (source?.uuid) {
        return values.addFeiShu!.atPersonList.map((item) => {
          return { ...item, endpointUuid: source.uuid };
        });
      }

      return [];
    },
    [source],
  );

  const onOk = async (values: AddFeiShuAtPersonFormValues) => {
    const payloadList = getPayloadList(values);

    doAction<AddSNSFeiShuAtPersonPayload[]>({
      mutation: addSNSFeiShuAtPerson,
      payload: payloadList,
      name: intl.formatMessage({
        id: "add.atPerson",
        defaultMessage: "Add Specific Members",
      }),
      total: payloadList.length,
      type: "SNSFeiShuAtPerson",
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
          name="addFeiShu.atPersonList"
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
