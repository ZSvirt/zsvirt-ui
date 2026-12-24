import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@zstack/design";
import {
  FieldStack,
  InputField,
  SelectField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { CodeMirrorEditor, Upload } from "@zstack/zsphere-components";
import { DialogBase, DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { PreconfigurationTemplate as IPreconfigurationTemplate } from "@zstack/zsphere-types/graphql";
import { isEmpty } from "lodash-es";
import React, { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import {
  createPreConfigTemplateCreateSchema,
  type PreConfigTemplateCreateFormValues,
} from "./schema";

import styles from "./style.module.less";

export interface CreatePreConfigTemplateModalRef {
  form?: any;
  open: () => void;
  close: () => void;
}

const ADD_PRECONFIGURATION_TEMPLATE = gql`
  mutation addPreconfigurationTemplate(
    $input: AddPreconfigurationTemplateInput!
  ) {
    addPreconfigurationTemplate(input: $input) {
      actionId
    }
  }
`;

const CreatePreConfigTemplateModal: React.FC<
  IActionWrapperProps<IPreconfigurationTemplate>
> = ({ visible, setVisible, refetch }) => {
  const intl = useIntl();
  const doAction = useAction();
  const [fileList, setFileList] = useState<any>([]);
  const [templateContent, setTemplateContent] = useState("");
  const [previewVisible, setPreviewVisible] = useState(false);

  const defaultValues = useMemo<PreConfigTemplateCreateFormValues>(
    () => ({
      name: "",
      description: undefined,
      distribution: "centos-x86_64",
      type: "kickstart",
      dragger: undefined,
    }),
    [],
  );
  const formSchema = useMemo(
    () => createPreConfigTemplateCreateSchema(intl),
    [intl],
  );
  const form = useForm<PreConfigTemplateCreateFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  const typeList = [
    { label: "kickstart", value: "kickstart" },
    { label: "preseed", value: "preseed" },
    { label: "autoyast", value: "autoyast" },
    { label: "autoinstall", value: "autoinstall" },
  ];

  const distributionList = [
    "centos-x86_64",
    "zstack-x86_64",
    "ubuntu-x86_64",
    "opensuse-x86_64",
    "others",
  ].map((t) => ({ label: t.replace("zstack", "cloud"), value: t }));

  const onOk = (values: PreConfigTemplateCreateFormValues) => {
    const { name, description, distribution, type } = values;

    const payload = {
      name,
      description,
      distribution,
      type,
      content: templateContent,
    };

    doAction({
      mutation: ADD_PRECONFIGURATION_TEMPLATE,
      payload,
      name: intl.formatMessage({
        id: "add.preConfigurationTemplate",
        defaultMessage: "Add Bare Metal Template",
      }),
      type: "PreconfigurationTemplate",
      total: 1,
      onFinish: () => {
        setVisible(false);
        refetch?.();
      },
    });
  };

  useEffect(() => {
    if (!visible) {
      form.reset(defaultValues);
      setFileList([]);
    }
  }, [defaultValues, form, visible]);

  return (
    <>
      <DialogForm
        form={dialogForm}
        visible={visible}
        setVisible={setVisible}
        onOk={onOk}
        title={intl.formatMessage({
          id: "preConfigurationTemplate.create",
          defaultMessage: "Add Bare Metal Template",
        })}
        widthClassName="w-150"
      >
        <Form {...form}>
          <FieldStack>
            <InputField
              form={form}
              label={intl.formatMessage({ id: "name", defaultMessage: "Name" })}
              name="name"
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
              rows={4}
              limit={256}
              size="m"
            />
            <SelectField
              form={form}
              label={intl.formatMessage({
                id: "operating.system",
                defaultMessage: "Operating System",
              })}
              name="distribution"
              required
              size="m"
              labelTooltip={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "preConfigurationTemplate.field.operating.system.tooltip",
                    defaultMessage: `### Operating System

Select a template OS for unattended deployment.

- Supports custom platform-optimized OS.
- Supports major Linux distributions, such as RHEL/CentOS series, Debian/Ubuntu series, and SUSE/openSUSE series.`,
                  })}
                </ReactMarkdown>
              }
              options={distributionList}
            />
            <SelectField
              form={form}
              label={intl.formatMessage({
                id: "template.type",
                defaultMessage: "Template Type",
              })}
              name="type"
              required
              size="m"
              labelTooltip={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "preConfigurationTemplate.field.template.type.tooltip",
                    defaultMessage: `### Template Type

The template type must match the selected operating system.

- Custom platform-optimized OS: Select kickstart.
- RHEL/CentOS series: Select kickstart.
- Debian/Ubuntu series: Select preseed.
- Ubuntu Live: Select autoinstall.
- SUSE/openSUSE series: Select autoyast.`,
                  })}
                </ReactMarkdown>
              }
              options={typeList}
            />
            <FormField
              control={form.control}
              name="dragger"
              render={() => (
                <FormItem className={styles.upload}>
                  <div className="flex flex-row gap-2">
                    <FormLabel
                      required
                      className="mt-[5px] flex"
                      info={
                        <ReactMarkdown>
                          {intl.formatMessage({
                            id: "preConfigurationTemplate.field.content.tooltip",
                            defaultMessage: `### Template Import

1. File format:
    - Supports uploading custom template files encoded in UTF-8.
    - Recommended file size: less than or equal to 50 KB.

2. Variable definitions:
   - System variables (All uppercase, underscore-separated): REPO_URL, USERNAME, PASSWORD, NETWORK_CFGS, FORCE_INSTALL, PRE_SCRIPTS, POST_SCRIPTS
   - Custom variables (All lowercase, underscore-separated): hostname, keyboard, timezone

3. Template syntax rules:
    - kickstart: Refer to Red Hat official documentation.
    - preseed/autoinstall: Refer to Ubuntu official documentation.
    - autoyast: Refer to SUSE official documentation.

Note: Custom bare metal templates must strictly follow the syntax rules of the corresponding selected template type.`,
                          })}
                        </ReactMarkdown>
                      }
                    >
                      {intl.formatMessage({
                        id: "template.import",
                        defaultMessage: "Template Import",
                      })}
                    </FormLabel>
                    <div className="flex flex-col">
                      <FormControl>
                        <Upload.Dragger
                          name="preconfigurationTemplateUploadContent"
                          onChange={(data: any) => {
                            form.setValue("dragger", data, {
                              shouldDirty: true,
                              shouldValidate: true,
                            });
                            const {
                              file: { status, name, originFileObj },
                            } = data;
                            if (status !== "removed") {
                              const reader = new window.FileReader();
                              reader.onload = (e) => {
                                const text = e?.target?.result as string;
                                if (!isEmpty(text)) {
                                  setTemplateContent(text);
                                }
                              };
                              reader.readAsBinaryString(originFileObj);
                            }
                            if (data.fileList.length !== 0) {
                              setFileList([
                                {
                                  uid: "1",
                                  name,
                                  status: "done",
                                },
                              ]);
                            }
                          }}
                          fileList={fileList}
                          className={styles["width-320"]}
                          onRemove={() => {
                            setFileList([]);
                            form.setValue("dragger", undefined, {
                              shouldDirty: true,
                              shouldValidate: true,
                            });
                          }}
                          onCheck={() => setPreviewVisible(true)}
                          checkText={intl.formatMessage({
                            id: "preConfigurationTemplate.modal.title.see.content",
                            defaultMessage: "View Baremetal Preconfigured Template Content",
                          })}
                        />
                      </FormControl>
                      <FormMessage />
                    </div>
                  </div>
                </FormItem>
              )}
            />
          </FieldStack>
        </Form>
      </DialogForm>
      <DialogBase
        title={intl.formatMessage({
          id: "preConfigurationTemplate.modal.title.see.content",
          defaultMessage: "View Baremetal Preconfigured Template Content",
        })}
        setVisible={setPreviewVisible}
        visible={previewVisible}
        style={{ width: 1000 }}
        onCancel={() => setPreviewVisible(false)}
        footer={
          <Button
            key="submit"
            variant="primary"
            onClick={() => setPreviewVisible(false)}
          >
            {intl.formatMessage({ id: "ok", defaultMessage: "OK" })}
          </Button>
        }
      >
        <CodeMirrorEditor
          height="60vh"
          value={templateContent}
          readonly
          minimap
        />
      </DialogBase>
    </>
  );
};

export default CreatePreConfigTemplateModal;
