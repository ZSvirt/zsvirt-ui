import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import {
  FieldStack,
  InputField,
  SelectField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { ImageMediaType } from "@zstack/zsphere-types";
import type { Image as IImage } from "@zstack/zsphere-types/graphql";
import { formatResourceName } from "@zstack/zsphere-utils";
import React, { useCallback, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createImageModifyConfigSchema,
  type ImageModifyConfigValues,
} from "./schema";

import style from "./style.module.less";

const imageModifyConfig = gql`
  mutation imageModifyConfig($input: ImageModifyConfigInput!) {
    imageModifyConfig(input: $input) {
      actionId
    }
  }
`;

interface DisplayFieldProps {
  label: React.ReactNode;
  value: React.ReactNode;
}

const DisplayField: React.FC<DisplayFieldProps> = ({ label, value }) => (
  <div className="flex min-h-8 flex-row gap-2">
    <div className="mt-[5px] box-border flex h-min w-40 min-w-40 items-center text-sm text-neutral-600">
      {label}
    </div>
    <div className="mt-[5px] text-sm text-neutral-700">{value}</div>
  </div>
);

const ModifyConfigModal: React.FC<
  Omit<IActionWrapperProps<IImage>, "view" | "position">
> = ({ visible, setVisible, selectedList = [], setSelectedList }) => {
  const intl = useIntl();
  const doAction = useAction();

  const defaultValues = useMemo<ImageModifyConfigValues>(() => {
    const { name, description, format = "qcow2" } = selectedList?.[0] || {};
    return {
      name: name ?? "",
      description: description ?? "",
      format,
    };
  }, [selectedList]);

  const formSchema = useMemo(
    () => createImageModifyConfigSchema(intl, selectedList?.[0]?.name),
    [intl, selectedList],
  );
  const form = useForm<ImageModifyConfigValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const submitHandle = useCallback(
    (data: ImageModifyConfigValues) => {
      doAction({
        mutation: imageModifyConfig,
        payload: {
          baseUpdate: {
            uuid: selectedList?.[0]?.uuid,
            ...data,
          },
        },
        name: intl.formatMessage({
          id: "modify.image.config",
          defaultMessage: "Modify Image Configuration",
        }),
        total: 1,
        type: "Image",
        onFinish: () => {
          setVisible(false);
          setSelectedList?.([]);
        },
      });
    },
    [doAction, intl, selectedList, setSelectedList, setVisible],
  );

  const imageType =
    ImageMediaType.DataVolumeTemplate === selectedList?.[0]?.mediaType
      ? intl.formatMessage({
          id: "volumeImage",
          defaultMessage: "Disk Image",
        })
      : intl.formatMessage({
          id: "systemImage",
          defaultMessage: "System Image",
        });

  const formatOptions = useMemo(
    () => [
      { value: "qcow2", label: "qcow2" },
      ...(ImageMediaType.DataVolumeTemplate !== selectedList?.[0]?.mediaType
        ? [{ value: "iso", label: "iso" }]
        : []),
      { value: "raw", label: "raw" },
      ...(selectedList?.[0]?.format === "vmdk"
        ? [{ value: "vmdk", label: "vmdk", disabled: true }]
        : []),
    ],
    [selectedList],
  );

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "modify.config",
        defaultMessage: "Modify Configuration",
      })}
      form={dialogForm}
      widthClassName="w-150"
      visible={visible}
      setVisible={setVisible}
      className=""
      onOk={submitHandle}
      onCancel={() => setVisible(false)}
      resourceName={formatResourceName(selectedList, intl)}
    >
      <Form {...form}>
        <FieldStack className={style.card}>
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
            rows={3}
            limit={2000}
            size="m"
          />
          <DisplayField
            label={intl.formatMessage({
              id: "imageType",
              defaultMessage: "Image Type",
            })}
            value={imageType}
          />
          <SelectField
            form={form}
            name="format"
            label={intl.formatMessage({
              id: "imageFormat",
              defaultMessage: "Image Format",
            })}
            options={formatOptions}
            size="s"
          />
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default ModifyConfigModal;
