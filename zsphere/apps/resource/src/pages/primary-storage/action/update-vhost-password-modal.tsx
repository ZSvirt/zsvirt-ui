import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import {
  FieldStack,
  InputPasswordField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  PrimaryStorageVO as IPrimaryStorage,
  UpdateExternalPrimaryStoragePoolInput,
} from "@zstack/zsphere-types/graphql";
import { formatResourceName } from "@zstack/zsphere-utils";
import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { updateExternalPrimaryStoragePool } from "../../../gql/external-primary-storage-pool.gql";
import {
  buildVhostUrlWithPassword,
  createUpdateVhostPasswordSchema,
  type UpdateVhostPasswordFormValues,
} from "./schema";

const defaultValues: UpdateVhostPasswordFormValues = {
  password: "",
  confirmPassword: "",
};

const UpdateVhostPasswordModal: React.FC<
  IActionWrapperProps<IPrimaryStorage>
> = ({
  source,
  visible,
  refetch,
  selectedList,
  setSelectedList,
  setVisible,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const current = selectedList?.[0] ?? source;
  const formSchema = useMemo(
    () => createUpdateVhostPasswordSchema(intl),
    [intl],
  );
  const form = useForm<UpdateVhostPasswordFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [form, visible]);

  const onOk = (values: UpdateVhostPasswordFormValues) => {
    if (!current?.uuid) {
      return;
    }

    doAction<UpdateExternalPrimaryStoragePoolInput["payload"]>({
      mutation: updateExternalPrimaryStoragePool,
      payload: {
        uuid: current.uuid,
        url: buildVhostUrlWithPassword(current.url, values.password),
      },
      type: "PrimaryStorageVO",
      name: intl.formatMessage({
        id: "update.password",
        defaultMessage: "Update Password",
      }),
      total: 1,
      onFinish: () => {
        refetch?.();
        setSelectedList?.([]);
      },
    });
  };

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "update.password",
        defaultMessage: "Update Password",
      })}
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      onOk={onOk}
      resourceName={formatResourceName(selectedList, intl)}
      alertType="warning"
      alertMessage={intl.formatMessage({
        id: "primaryStorage.vhost.updatePassword.alert",
        defaultMessage:
          "Password update requires storage reconnection. Connection will fail if new password is invalid. Confirm accuracy before proceeding.",
      })}
    >
      <Form {...form}>
        <FieldStack>
          <InputPasswordField
            form={form}
            name="password"
            label={intl.formatMessage({
              id: "new.password",
              defaultMessage: "New Password",
            })}
            required
            size="m"
          />
          <InputPasswordField
            form={form}
            name="confirmPassword"
            label={intl.formatMessage({
              id: "confirm.password",
              defaultMessage: "Confirm Password",
            })}
            required
            size="m"
          />
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default UpdateVhostPasswordModal;
