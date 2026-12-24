import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  SNSDingTalkAtPerson,
  AddSNSDingTalkAtPersonPayload,
  DingTalkEndPoint,
} from "@zstack/zsphere-types/graphql";
import React, { useEffect, useMemo } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { AtPersonPhoneListField } from "../../components/at-person-field-array";
import {
  createAddDingTalkAtPersonSchema,
  type AddDingTalkAtPersonFormValues,
} from "../../sns-at-person-schema";

import style from "./style.module.less";

const initialValues = {
  addDingTalk: {
    atPersonList: [
      {
        remark: "",
        areaCode: "86",
        phoneNumber: "",
      },
    ],
  },
};

const addSNSDingTalkAtPerson = gql`
  mutation addSNSDingTalkAtPerson($input: AddSNSDingTalkAtPersonInput!) {
    addSNSDingTalkAtPerson(input: $input) {
      actionId
    }
  }
`;

const AddAtPersonAction: React.FC<
  IActionWrapperProps<SNSDingTalkAtPerson, DingTalkEndPoint>
> = ({ visible, setVisible, source }) => {
  const intl = useIntl();
  const doAction = useAction();

  const formSchema = useMemo(
    () => createAddDingTalkAtPersonSchema(intl),
    [intl],
  );
  const form = useForm<AddDingTalkAtPersonFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "addDingTalk.atPersonList",
  });

  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, visible]);

  const getPayloadList = React.useCallback(
    (values: AddDingTalkAtPersonFormValues) => {
      if (source?.uuid) {
        return values.addDingTalk!.atPersonList.map((item) => {
          return {
            remark: item.remark,
            phoneNumber: `+${item?.areaCode}-${item?.phoneNumber}`,
            endpointUuid: source.uuid,
          };
        });
      }

      return [];
    },
    [source],
  );

  const onOk = async (values: AddDingTalkAtPersonFormValues) => {
    const payloadList = getPayloadList(values);

    doAction<AddSNSDingTalkAtPersonPayload[]>({
      mutation: addSNSDingTalkAtPerson,
      payload: payloadList,
      name: intl.formatMessage({
        id: "zwtach.endpoint.add.atPersonPhoneNumber",
        defaultMessage: "Add designated member",
      }),
      total: payloadList.length,
      type: "SNSDingTalkAtPerson",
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
        <AtPersonPhoneListField
          form={form}
          name="addDingTalk.atPersonList"
          fields={fields}
          onAdd={() => append({ remark: "", areaCode: "86", phoneNumber: "" })}
          onRemove={remove}
          label={intl.formatMessage({
            id: "specifyMember",
            defaultMessage: "指定成员",
          })}
          addLabel={intl.formatMessage({
            id: "user.modal.title.confirm.add.member",
            defaultMessage: "添加成员",
          })}
          phoneLabel={intl.formatMessage({
            id: "phone.number",
            defaultMessage: "手机号码",
          })}
          withRemark
          required
        />
      </Form>
    </DialogForm>
  );
};

export default AddAtPersonAction;
