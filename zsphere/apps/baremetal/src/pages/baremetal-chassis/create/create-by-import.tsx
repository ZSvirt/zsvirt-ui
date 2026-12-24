import { gql, useMutation } from "@apollo/client";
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
import { useDialogHookFormAdapter } from "@zstack/form";
import { Icon } from "@zstack/icon";
import { CloudUpload } from "@zstack/zsphere-components";
import { DialogBase, DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { BaremetalChassis } from "@zstack/zsphere-types/graphql";
import { downloadFile } from "@zstack/zsphere-utils";
import { message } from "antd";
import GBK from "gbk.js";
import React, { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import {
  createBaremetalChassisImportSchema,
  type BaremetalChassisImportFormValues,
} from "./schema";
const BATCH_CREATE_BAREMETAL_CHASSIS = gql`
  mutation batchCreateBaremetalChassis(
    $input: BatchCreateBaremetalChassisInput!
  ) {
    batchCreateBaremetalChassis(input: $input) {
      actionId
    }
  }
`;

const CHECK_BAREMETAL_CHASSIS_CONFIG_FILE = gql`
  mutation checkBaremetalChassisConfigFile($baremetalChassisInfo: String!) {
    checkBaremetalChassisConfigFile(
      baremetalChassisInfo: $baremetalChassisInfo
    ) {
      success
      error
    }
  }
`;

const downloadButtonStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
};
const downloadIconStyle: React.CSSProperties = { marginRight: 4 };

const contentParser = (file: File) => {
  return new Promise((resolve, reject) => {
    const reader = new window.FileReader();
    reader.onerror = () => {
      reject?.(reader?.error);
    };
    reader.onload = (e: ProgressEvent<FileReader>) => {
      const text = e?.target?.result as ArrayBuffer;

      const byteArray = GBK.decode(new Uint8Array(text) as unknown as number[]);

      const blob = new window.Blob([byteArray], {
        type: "text/plain",
      });
      const _reader = new window.FileReader();

      _reader.onerror = () => {
        reject?.(_reader?.error);
      };

      _reader.onload = (event: ProgressEvent<FileReader>) => {
        const fileInfo = event?.target?.result as string;
        const res = window.btoa(unescape(encodeURIComponent(fileInfo)));
        resolve(res);
      };

      _reader.readAsText(blob);
    };
    reader?.readAsArrayBuffer(file);
  });
};

const Action: React.FC<IActionWrapperProps<BaremetalChassis>> = ({
  visible,
  setVisible,
  selectedList: _selectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const [checkVisible, setCheckVisible] = useState(false);
  const [errorInfo, setErrorInfo] = useState("");
  const [fileList, setFileList] = useState<Array<any>>([]);

  const hostInfoRef = useRef<string | ArrayBuffer | null | undefined>("");

  const defaultValues = useMemo<BaremetalChassisImportFormValues>(
    () => ({
      dragger: undefined,
    }),
    [],
  );
  const formSchema = useMemo(
    () => createBaremetalChassisImportSchema(intl),
    [intl],
  );
  const form = useForm<BaremetalChassisImportFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  const [checkBaremetalChassisConfigFileAction] = useMutation(
    CHECK_BAREMETAL_CHASSIS_CONFIG_FILE,
  );

  const handleDownloadFile = () => {
    const file = {
      nameList: [
        `${intl.formatMessage({
          id: "name",
          defaultMessage: "Name",
        })}*(name)`,
        `${intl.formatMessage({
          id: "description",
          defaultMessage: "Description",
        })}(description)`,
        `${intl.formatMessage({
          id: "baremetalCluster",
          defaultMessage: "Bare Metal Cluster",
        })}*(clusterUuid)`,
        `${intl.formatMessage({
          id: "ipmiAddress",
          defaultMessage: "IPMI Address",
        })}*(ipmiAddress)`,
        `${intl.formatMessage({
          id: "ipmiPort",
          defaultMessage: "IPMI Port",
        })}*(ipmiPort)`,
        `${intl.formatMessage({
          id: "ipmiUsername",
          defaultMessage: "IPMI Username",
        })}*(ipmiUsername)`,
        `${intl.formatMessage({
          id: "ipmiPassword",
          defaultMessage: "IPMI Password",
        })}*(ipmiPassword)`,
        `${intl.formatMessage({
          id: "restart.baremetalChassis",
          defaultMessage: "Reboot Bare Metal Chassis",
        })}[Yes/No](reboot)`,
      ],
      valueList: [
        "baremetal-host-1",
        "",
        "d09347e964084c12a945a45cac384b87",
        "127.0.0.1",
        "623",
        "root",
        "password",
        "No",
      ],
    };

    downloadFile(
      `${intl.formatMessage({
        id: "add.baremetalChassisTemplate",
        defaultMessage: "Add Baremetal Chassis Template",
      })}.csv`,
      `${file?.nameList.join(",")}\r\n${file?.valueList.join(",")}`,
    );
  };

  const onOk = (_values: BaremetalChassisImportFormValues) => {
    const payload = {
      baremetalChassisInfo: hostInfoRef?.current,
    };

    doAction({
      mutation: BATCH_CREATE_BAREMETAL_CHASSIS,
      payload,
      name: intl.formatMessage({
        id: "import.baremetalChassis.from.template",
        defaultMessage: "Import baremetal chassis from templates",
      }),
      total: 1,
      type: "BaremetalChassis",
    });

    setVisible(false);
  };

  const uploadProps = {
    name: "hostUploadFile",
    accept: ".csv,.xlsx",
    onChange(data: any) {
      form.setValue("dragger", data, {
        shouldDirty: true,
        shouldValidate: true,
      });
      const {
        file: { status, name, originFileObj },
      } = data;
      if (status !== "removed") {
        setFileList([
          {
            uid: "1",
            name,
            status: "done",
            errorMessage: "",
          },
        ]);

        contentParser(originFileObj)
          .then((res) => {
            hostInfoRef.current = res as string;
          })
          .catch((err) => {
            console.error("err", err);
          });
      }
    },
    async onCheck() {
      const payload = {
        baremetalChassisInfo: hostInfoRef.current,
      };
      message.loading({
        content: intl.formatMessage({
          id: "checking.grammar",
          defaultMessage: "Checking syntax...",
        }),
        icon: <Icon type="loader" />,
        key: "check-grammar",
      });
      const result = await checkBaremetalChassisConfigFileAction({
        variables: payload,
      });
      if (result?.data?.checkBaremetalChassisConfigFile.error) {
        message.destroy("check-grammar");
        setErrorInfo(result?.data?.checkBaremetalChassisConfigFile.error);
        setVisible(true);
      } else {
        message.success({
          content: intl.formatMessage({
            id: "finish.checking.grammar.success",
            defaultMessage: "Syntax checks complete: Success",
          }),
          key: "check-grammar",
          duration: 1,
        });
      }
    },
    onRemove() {
      setFileList([]);
      form.setValue("dragger", undefined, {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
  };

  return (
    <>
      <DialogForm
        title={intl.formatMessage({
          id: "baremetalChassis.modal.title.add",
          defaultMessage: "Add Bare Metal Chassis",
        })}
        form={dialogForm}
        visible={visible}
        setVisible={setVisible}
        onOk={onOk}
      >
        <Form {...form}>
          <div className="flex flex-col gap-3">
            <FormItem className="flex flex-row gap-2">
              <FormLabel
                className="mt-[5px] flex"
                info={
                  <ReactMarkdown>
                    {intl.formatMessage({
                      id: "template.tooltip",
                      defaultMessage: "### Template\n\nDownload the template. Fill in the bare metal chassis configuration in the specified format. Then, upload the file.\n\n1. The template includes a header row and an example row. Delete or overwrite the example row when editing.\n2. Parameters marked with * are required.\n3. IPMI address format:\n    - Supports single IP address or IP range.\n    - For IP ranges, use commas to separate addresses and use ^ to exclude a range. Example: 127.0.0.1-127.0.0.10,^127.0.0.2-127.0.0.3\n4. Bare metal reboot option:\n    - Auto-reboot to obtain hardware information: Enter YES/Yes/yes/Y/y.\n    - Manual reboot: Enter NO/No/no/N/n or leave blank.",
                    })}
                  </ReactMarkdown>
                }
              >
                {intl.formatMessage({
                  id: "template",
                  defaultMessage: "Template",
                })}
              </FormLabel>
              <Button
                variant="link"
                onClick={handleDownloadFile}
                style={downloadButtonStyle}
                icon={<Icon type="download" style={downloadIconStyle} />}
              >
                {intl.formatMessage({
                  id: "downloadTemplate",
                  defaultMessage: "Download Template",
                })}
              </Button>
            </FormItem>

            <FormField
              control={form.control}
              name="dragger"
              render={() => (
                <FormItem className="flex flex-row gap-2">
                  <FormLabel required className="mt-[5px] flex">
                    {intl.formatMessage({
                      id: "upload.template.file",
                      defaultMessage: "Upload Template File",
                    })}
                  </FormLabel>
                  <div className="flex flex-col">
                    <FormControl>
                      <CloudUpload.Dragger
                        {...uploadProps}
                        text={intl.formatMessage({
                          id: "upload.file/drag.file",
                          defaultMessage: "Upload or drop your file here",
                        })}
                        fileList={fileList}
                      />
                    </FormControl>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
          </div>
        </Form>
      </DialogForm>

      <DialogBase
        visible={checkVisible}
        setVisible={setCheckVisible}
        title={String(
          intl.formatMessage({
            id: "checkSyntaxCompletionFailed",
            defaultMessage: "Syntax checks complete: Failed",
          }),
        )}
        hideCancelButton
      >
        {errorInfo}
      </DialogBase>
    </>
  );
};

export default Action;
