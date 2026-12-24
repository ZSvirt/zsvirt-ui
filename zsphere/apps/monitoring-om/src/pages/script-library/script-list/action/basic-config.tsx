import {
  FormControl,
  FormField,
  FormHint,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@zstack/design";
import {
  FieldStack,
  InputField,
  InputUnitField,
  RadioGroupField,
  SelectField,
  TextareaField,
} from "@zstack/form";
import { Icon } from "@zstack/icon";
import { CodeEditor } from "@zstack/unifie";
import { ImagePlatform, ScriptType } from "@zstack/zsphere-types";
import React, { useEffect, useMemo } from "react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import type { IntlShape } from "react-intl";
import ReactMarkdown from "react-markdown";

import { maxNumOfCustomParam, type CreateScriptFormValues } from "./schema";

import style from "../../../style.module.less";

export const useUnitList = (intl: IntlShape) => {
  return [
    {
      value: "second",
      displayName: intl.formatMessage({ id: "second", defaultMessage: " seconds" }),
    },
    {
      value: "minute",
      displayName: intl.formatMessage({
        id: "minute",
        defaultMessage: "minutes",
      }),
    },
    {
      value: "hour",
      displayName: intl.formatMessage({ id: "hour", defaultMessage: "hours" }),
    },
  ];
};

const platformOptions = [
  {
    value: ImagePlatform.Linux,
    label: (
      <span className="inline-flex items-center gap-1">
        <Icon type="linux" color="neutral" />
        Linux
      </span>
    ),
  },
  {
    value: ImagePlatform.Windows,
    label: (
      <span className="inline-flex items-center gap-1">
        <Icon type="windows" color="neutral" />
        Windows
      </span>
    ),
  },
];

interface IProps {
  form: UseFormReturn<CreateScriptFormValues>;
}

const getDefaultScriptContent = (type: ScriptType) => {
  switch (type) {
    case ScriptType.Shell:
      return "#!/bin/bash";
    case ScriptType.Python:
      return "#!/usr/bin/python";
    case ScriptType.Perl:
      return "#!/usr/bin/Perl";
    case ScriptType.Bat:
    case ScriptType.Powershell:
      return "";
  }
};

const BasicConfig: React.FC<IProps> = ({ form }) => {
  const intl = useIntl();
  const unitList = useUnitList(intl);
  const platform = form.watch("platform");
  const scriptType = form.watch("scriptType");
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "renderParams",
  });

  const scriptTypeList = useMemo(
    () =>
      platform === ImagePlatform.Windows
        ? [ScriptType.Bat, ScriptType.Powershell]
        : [ScriptType.Shell, ScriptType.Python, ScriptType.Perl],
    [platform],
  );

  useEffect(() => {
    if (scriptTypeList.includes(scriptType)) {
      return;
    }

    form.setValue("scriptType", scriptTypeList[0], {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  }, [form, scriptType, scriptTypeList]);

  useEffect(() => {
    form.setValue("scriptContent", getDefaultScriptContent(scriptType), {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  }, [form, scriptType]);

  const currentNum = fields.length;
  const canAddParam = currentNum < maxNumOfCustomParam;

  return (
    <>
      <div className={style.card}>
        <FieldStack>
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
              id: "description",
              defaultMessage: "Description",
            })}
            rows={3}
            limit={256}
            size="m"
          />
        </FieldStack>
      </div>
      <div className={style.card}>
        <FieldStack>
          <SelectField
            form={form}
            name="platform"
            label={intl.formatMessage({
              id: "platformType",
              defaultMessage: "Platform Type",
            })}
            options={platformOptions}
            className={style["width-160"]}
            required
          />
          <RadioGroupField
            form={form}
            name="scriptType"
            label={intl.formatMessage({
              id: "scriptType",
              defaultMessage: "Script Type",
            })}
            required
            variant="button"
            options={scriptTypeList.map((value) => ({
              value,
              label: value,
            }))}
            hint={
              scriptType === ScriptType.Powershell ? (
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "script.field.scriptType.Powershell.description",
                    defaultMessage: "If you fail to execute a Powershell script in a Windows 2008 VM instance, check the .NET runtime environment.",
                  })}
                </ReactMarkdown>
              ) : undefined
            }
          />
          <FormField
            control={form.control}
            name="scriptContent"
            render={({ field }) => (
              <FormItem className="flex flex-row gap-2">
                <FormLabel required className="mt-[5px] flex">
                  {intl.formatMessage({
                    id: "scriptContent",
                    defaultMessage: "Script Content",
                  })}
                </FormLabel>
                <div className="flex flex-col">
                  <FormControl>
                    <CodeEditor
                      className="h-[400px] w-[600px]"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                    >
                      <CodeEditor.Toolbar className="items-center justify-end px-[12px]">
                        <CodeEditor.FullscreenPreview
                          title={intl.formatMessage({
                            id: "scriptContent",
                            defaultMessage: "Script Content",
                          })}
                        />
                      </CodeEditor.Toolbar>
                    </CodeEditor>
                  </FormControl>
                  <FormHint className="mt-1">
                    <ReactMarkdown>
                      {intl.formatMessage({
                        id: "script.field.scriptContent.description",
                        defaultMessage: "If you want to pass custom parameters, ensure that your script content follows Jinja2 template syntax.",
                      })}
                    </ReactMarkdown>
                  </FormHint>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
          <InputUnitField
            form={form}
            name="scriptTimeout"
            label={intl.formatMessage({
              id: "scriptTimeout",
              defaultMessage: "Timeout Period",
            })}
            unitList={unitList}
          />
          <FormItem className={style.customParam}>
            <div className="flex flex-row gap-2">
              <div className="box-border flex h-min w-40 min-w-40 items-center gap-1 text-sm text-neutral-600">
                {intl.formatMessage({
                  id: "customParam",
                  defaultMessage: "Custom Parameters",
                })}
              </div>
              <div className="flex flex-1 flex-col">
                {currentNum > 0 && (
                  <div className="mb-2 grid w-[calc(100%-14px)] grid-cols-3 gap-5 px-5 pt-[5px] text-sm text-neutral-600">
                    <div>
                      {intl.formatMessage({
                        id: "customParam.name",
                        defaultMessage: "Parameter Name",
                      })}
                      <span className={style.required}>*</span>
                    </div>
                    <div>
                      {intl.formatMessage({
                        id: "customParam.value",
                        defaultMessage: "Parameter Value",
                      })}
                      <span className={style.required}>*</span>
                    </div>
                    <div>
                      {intl.formatMessage({
                        id: "customParam.desc",
                        defaultMessage: "Description",
                      })}
                    </div>
                  </div>
                )}
                {fields.map((field, index) => (
                  <div key={field.id} className={style.collectList}>
                    <div className={style.left}>
                      <div className="grid grid-cols-3 gap-5">
                        <FormField
                          control={form.control}
                          name={`renderParams.${index}.key` as const}
                          render={({ field: renderField }) => (
                            <FormItem>
                              <FormControl>
                                <Input {...renderField} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`renderParams.${index}.value` as const}
                          render={({ field: renderField }) => (
                            <FormItem>
                              <FormControl>
                                <Input {...renderField} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`renderParams.${index}.description` as const}
                          render={({ field: renderField }) => (
                            <FormItem>
                              <FormControl>
                                <Input
                                  {...renderField}
                                  value={renderField.value ?? ""}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`${style.right} border-0 bg-transparent p-0`}
                      onClick={() => remove(index)}
                    >
                      <Icon type="trash" />
                    </button>
                  </div>
                ))}
                <div className={style.buttonContainer}>
                  <button
                    type="button"
                    className={`${canAddParam ? style.addBtn : style.disabledAddBtn} border-0 bg-transparent p-0`}
                    disabled={!canAddParam}
                    onClick={() => {
                      if (canAddParam) {
                        append({ key: "", value: "", description: "" });
                      }
                    }}
                  >
                    <Icon type="plus" />
                    {intl.formatMessage({
                      id: "vmscript.create.params.add",
                      defaultMessage: "Add Custom Parameter",
                    })}
                    {` (${currentNum}/${maxNumOfCustomParam})`}
                  </button>
                </div>
              </div>
            </div>
          </FormItem>
        </FieldStack>
      </div>
    </>
  );
};

export default BasicConfig;
