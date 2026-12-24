import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { DingTalkEndPoint as IDingTalkEndPoint } from "@zstack/zsphere-types/graphql";
import { cloneDeep } from "lodash-es";
import React, { useMemo, useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { AtPersonPhoneListField } from "../components/at-person-field-array";
import type { AreaCodePhoneNumber } from "../create/basic-config";
import {
  createModifyDingTalkPhoneNumbersSchema,
  type ModifyDingTalkPhoneNumbersFormValues,
} from "../sns-at-person-schema";

import style from "./style.module.less";

const ModifyAction: React.FC<IActionWrapperProps<IDingTalkEndPoint>> = ({
  visible,
  refetch,
  setVisible,
  selectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const initialValues = useMemo<ModifyDingTalkPhoneNumbersFormValues>(() => {
    const value: ModifyDingTalkPhoneNumbersFormValues = {
      addDingTalk: {
        atPersonPhoneNumbers: [] as AreaCodePhoneNumber[],
      },
    };
    if (selectedList?.[0]?.atPersonPhoneNumbers) {
      value.addDingTalk.atPersonPhoneNumbers = cloneDeep(
        selectedList?.[0]?.atPersonPhoneNumbers?.map((it) => {
          const phoneNumber = it?.split("-")?.[1];
          const areaCode = it?.split("-")?.[0]?.split("+")?.[1];
          return { areaCode, phoneNumber };
        }),
      );
    }
    return value;
  }, [selectedList]);
  const formSchema = useMemo(
    () => createModifyDingTalkPhoneNumbersSchema(intl),
    [intl],
  );
  const form = useForm<ModifyDingTalkPhoneNumbersFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "addDingTalk.atPersonPhoneNumbers",
  });

  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, initialValues, visible]);

  const addSNSDingTalkAtPerson = gql`
    mutation addSNSDingTalkAtPerson($input: AddSNSDingTalkAtPersonInput!) {
      addSNSDingTalkAtPerson(input: $input) {
        actionId
      }
    }
  `;

  const removeSNSDingTalkAtPerson = gql`
    mutation removeSNSDingTalkAtPerson(
      $input: RemoveSNSDingTalkAtPersonInput!
    ) {
      removeSNSDingTalkAtPerson(input: $input) {
        actionId
      }
    }
  `;

  const modifyDingTalkAtPerson = gql`
    mutation modifyDingTalkAtPerson($input: ModifyDingTalkAtPersonInput!) {
      modifyDingTalkAtPerson(input: $input) {
        actionId
      }
    }
  `;

  const onOk = async (values: ModifyDingTalkPhoneNumbersFormValues) => {
    let fn;
    let payload;
    if (initialValues?.addDingTalk?.atPersonPhoneNumbers?.length === 0) {
      fn = addSNSDingTalkAtPerson;
      payload = values?.addDingTalk?.atPersonPhoneNumbers?.map(
        (it: AreaCodePhoneNumber) => {
          return {
            phoneNumber: `+${it?.areaCode}-${it?.phoneNumber}`,
            endpointUuid: selectedList?.[0]?.uuid,
          };
        },
      );
    } else {
      fn = modifyDingTalkAtPerson;
      payload = {
        oldPhoneNumbers: initialValues?.addDingTalk?.atPersonPhoneNumbers?.map(
          (it: AreaCodePhoneNumber) => `+${it?.areaCode}-${it?.phoneNumber}`,
        ),
        phoneNumbers: values?.addDingTalk?.atPersonPhoneNumbers?.map(
          (it: AreaCodePhoneNumber) => `+${it?.areaCode}-${it?.phoneNumber}`,
        ),
        endpointUuid: selectedList?.[0]?.uuid,
      };
    }
    if (values?.addDingTalk?.atPersonPhoneNumbers?.length === 0) {
      fn = removeSNSDingTalkAtPerson;
      payload = initialValues?.addDingTalk?.atPersonPhoneNumbers?.map(
        (it: AreaCodePhoneNumber) => {
          return {
            phoneNumber: `+${it?.areaCode}-${it?.phoneNumber}`,
            endpointUuid: selectedList?.[0]?.uuid,
          };
        },
      );
    }

    doAction({
      mutation: fn,
      payload,
      name: intl.formatMessage({
        id: "change.specifyMemeber",
        defaultMessage: "Change Specified Contact",
      }),
      total: 1,
      type: "EndPoint",
      onFinish: () => {
        refetch?.();
      },
    });
  };
  return (
    <DialogForm
      visible={visible}
      setVisible={setVisible}
      title={intl.formatMessage({
        id: "change.specifyMemeber",
        defaultMessage: "Change Specified Contact",
      })}
      form={dialogForm}
      onOk={onOk}
      className={style.modifyDingTalkAtPersonModal}
    >
      <Form {...form}>
        <AtPersonPhoneListField
          form={form}
          name="addDingTalk.atPersonPhoneNumbers"
          fields={fields}
          onAdd={() => append({ areaCode: "86", phoneNumber: "" })}
          onRemove={remove}
          label={intl.formatMessage({
            id: "phoneNumber",
            defaultMessage: "Phone Number",
          })}
          addLabel={intl.formatMessage({
            id: "add.phoneNumber",
            defaultMessage: "Add Phone Number",
          })}
          phoneLabel={intl.formatMessage({
            id: "phoneNumber",
            defaultMessage: "Phone Number",
          })}
          required
        />
      </Form>
    </DialogForm>
  );
};

export default ModifyAction;
