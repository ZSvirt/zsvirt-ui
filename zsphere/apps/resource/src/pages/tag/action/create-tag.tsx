import { gql, useLazyQuery } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Sketch } from "@uiw/react-color";
import { Form, Tag } from "@zstack/design";
import {
  FieldStack,
  InputField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { Icon } from "@zstack/icon";
import { queryTagList } from "@zstack/virtualization-resource/src/gql/tag.gql";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { Tag as ITag, TagQueryResp } from "@zstack/zsphere-types/graphql";
import { getThemeColor } from "@zstack/zsphere-utils";
import { reduce } from "lodash-es";
import React, { useMemo, useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { createTagSchema, type CreateTagFormValues } from "./schema";

import style from "./style.module.less";

interface Iprops extends IActionWrapperProps<ITag> {
  showCreate: boolean;
}
const createTag = gql`
  mutation createTag($input: CreateTagInput!) {
    createTag(input: $input) {
      actionId
    }
  }
`;
const mode = "light";
const presetColors = [
  getThemeColor("blue", mode, 500),
  getThemeColor("purple", mode, 500),
  getThemeColor("violet", mode, 500),
  getThemeColor("teal", mode, 500),
  getThemeColor("green", mode, 500),
  getThemeColor("yellow-green", mode, 500),
  getThemeColor("yellow", mode, 500),
  getThemeColor("red", mode, 500),
];

interface DisplayFieldProps {
  label: React.ReactNode;
  children: React.ReactNode;
}

const DisplayField: React.FC<DisplayFieldProps> = ({ label, children }) => (
  <div className="flex min-h-8 flex-row gap-2">
    <div className="mt-[5px] box-border flex h-min w-40 min-w-40 items-center text-sm text-neutral-600">
      {label}
    </div>
    <div className="min-w-0">{children}</div>
  </div>
);

const CreateTags: React.FC<Iprops> = ({
  visible,
  setVisible,
  setSelectedList,
  showCreate,
}) => {
  const intl = useIntl();
  const [currColor, setCurrColor] = useState<string>(
    getThemeColor("blue", mode, 500),
  );
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const doAction = useAction();

  const [query, { data }] = useLazyQuery<{
    tagList: TagQueryResp;
  }>(queryTagList);

  const tagListMap = useMemo(() => {
    const tagList = data?.tagList?.list ?? [];

    return reduce(
      tagList,
      (obj, tag) => {
        const key = `${tag.name}${tag.color}`;

        if (!obj[key]) {
          obj[key] = tag;
        }

        return obj;
      },
      {} as Record<string, ITag>,
    );
  }, [data]);

  const defaultValues = useMemo<CreateTagFormValues>(
    () => ({
      name: intl.formatMessage({
        id: "new.tag",
        defaultMessage: "New Tag",
      }),
      description: undefined,
    }),
    [intl],
  );

  const formSchema = useMemo(
    () => createTagSchema(intl, tagListMap, currColor),
    [currColor, intl, tagListMap],
  );

  const form = useForm<CreateTagFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const tagName = form.watch("name");

  useEffect(() => {
    if (visible) {
      query();
      form.reset(defaultValues);
    }
  }, [defaultValues, form, query, visible]);

  useEffect(() => {
    if (form.getFieldState("name").isTouched) {
      void form.trigger("name");
    }
  }, [currColor, form]);

  const onOk = (value: CreateTagFormValues) => {
    const payload = {
      name: value.name?.trim(),
      color: currColor,
      value: value.name,
      description: value.description,
    };

    doAction({
      mutation: createTag,
      payload,
      name: intl.formatMessage({
        id: "tag.action.create.tag",
        defaultMessage: "New Tag",
      }),
      total: 1,
      type: "Tag",
      onFinish: () => {
        setSelectedList?.([]);
      },
    });
  };

  return (
    <>
      {showCreate && (
        <button
          type="button"
          onClick={() => setVisible(true)}
          className={`${style.createTag} border-0 p-0`}
        >
          <Icon type="plus" />
          {intl.formatMessage({
            id: "tag.modal.title.create",
            defaultMessage: "New Tag",
          })}
        </button>
      )}
      <DialogForm
        title={intl.formatMessage({
          id: "tag.modal.title.create",
          defaultMessage: "New Tag",
        })}
        form={dialogForm}
        visible={visible}
        setVisible={setVisible}
        onOk={onOk}
      >
        <Form {...form}>
          <FieldStack>
            <DisplayField
              label={intl.formatMessage({
                id: "tag.preview",
                defaultMessage: "Tag Preview",
              })}
            >
              {tagName && (
                <Tag color={currColor} className="max-w-80 truncate">
                  {tagName}
                </Tag>
              )}
            </DisplayField>
            <InputField
              form={form}
              name="name"
              label={intl.formatMessage({
                id: "name",
                defaultMessage: "Name",
              })}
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
              rows={3}
              limit={256}
              size="m"
            />
            <DisplayField
              label={intl.formatMessage({
                id: "tag.form.color",
                defaultMessage: "Color",
              })}
            >
              <div className={style.colorPickerWrapper}>
                <button
                  type="button"
                  className={style.colorPickerTrigger}
                  onClick={() => setColorPickerOpen(!colorPickerOpen)}
                >
                  <div
                    className={style.colorPreview}
                    style={{ background: currColor }}
                  />
                  <span className={style.colorHex}>{currColor}</span>
                  <Icon
                    type="arrow-down-fill"
                    className={`${style.colorArrow} ${colorPickerOpen ? style.colorArrowOpen : ""}`}
                  />
                </button>
                {colorPickerOpen && (
                  <div className={style.colorPickerPanel}>
                    <Sketch
                      color={currColor}
                      onChange={(color: { hex: string }) => {
                        setCurrColor(color.hex);
                      }}
                      presetColors={presetColors}
                      style={{
                        boxShadow: "none",
                      }}
                    />
                  </div>
                )}
              </div>
            </DisplayField>
          </FieldStack>
        </Form>
      </DialogForm>
    </>
  );
};
export default CreateTags;
