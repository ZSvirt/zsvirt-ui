import { Input } from "@zstack/design";
import { Form, ModalSelect, Radio, Upload } from "@zstack/zsphere-components";
import { DialogForm } from "@zstack/zsphere-design-biz";
import {
  BackupStorageState,
  BackupStorageStatus,
  Op,
} from "@zstack/zsphere-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import BackupStorageList from "zsv_resource/backup-storage/list";

import {
  buildServicePackageUploadPayload,
  type ServicePackageUploadMethod,
} from "../../shared/service-package-upload";
import {
  getUploadPackageName,
  PLATFORM_PACKAGE_ACCEPT,
  type ResourceSelection,
  type UploadPackageFormValues,
} from "../deployment-schema";
import type { PlatformServiceCardState } from "../types";

interface PlatformServicePackageUploadDialogProps {
  busy: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (
    values: UploadPackageFormValues,
    file?: File | null,
  ) => Promise<unknown>;
  service: PlatformServiceCardState;
  serviceName: string;
}

interface PlatformUploadFormValues extends UploadPackageFormValues {
  dragger?: File | null;
}

export function PlatformServicePackageUploadDialog({
  busy,
  open,
  onOpenChange,
  onSubmit,
  service,
  serviceName,
}: PlatformServicePackageUploadDialogProps) {
  const intl = useIntl();
  const [form] = Form.useForm<PlatformUploadFormValues>();
  const fileRef = useRef<File | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadMethod, setUploadMethod] =
    useState<ServicePackageUploadMethod>("url");
  const backupStorageDefaultQuery = useMemo(
    () => ({
      conditions: [
        { key: "state", op: Op.eq, value: BackupStorageState.Enabled },
        { key: "status", op: Op.eq, value: BackupStorageStatus.Connected },
      ],
    }),
    [],
  );

  useEffect(() => {
    if (open) {
      form.resetFields();
      fileRef.current = null;
      setSelectedFile(null);
      setUploadMethod("url");
    }
  }, [form, open]);

  const handleSubmit = async (values: PlatformUploadFormValues) => {
    const localFileName = fileRef.current?.name ?? values.dragger?.name;
    const backupStorageUuid =
      values.backupStorage?.[0]?.uuid ?? values.backupStorageUuid;
    const uploadPayload = buildServicePackageUploadPayload({
      uploadMethod: values.uploadMethod,
      url: values.url,
      localFileName,
    });

    await onSubmit(
      {
        packageName: getUploadPackageName(service, {
          ...values,
          localFileName: uploadPayload.localFileName,
        }),
        uploadMethod: uploadPayload.uploadMethod,
        backupStorage: values.backupStorage,
        backupStorageUuid,
        url: uploadPayload.url,
        localFileName: uploadPayload.localFileName,
      },
      fileRef.current,
    );
  };

  const handleCancel = () => {
    fileRef.current = null;
    setSelectedFile(null);
  };

  const requiredMessage = intl.formatMessage({
    id: "global.field.validator.input.required",
    defaultMessage: "输入内容不能为空。",
  });
  const packageSuffixInvalidMessage = intl.formatMessage({
    id: "platformService.validation.packageFile",
    defaultMessage: "请选择 .qcow2 安装包。",
  });

  return (
    <DialogForm
      visible={open}
      setVisible={onOpenChange}
      title={intl.formatMessage(
        {
          id: "platformService.uploadDialog.title",
          defaultMessage: "上传 {serviceName} 安装包",
        },
        { serviceName },
      )}
      form={form}
      alertType="info"
      alertMessage={intl.formatMessage(
        {
          id: "platformService.uploadDialog.alert",
          defaultMessage:
            "上传 {serviceName} 安装包前，请预留足够的主机和镜像存储空间。",
        },
        { serviceName },
      )}
      cancelText={intl.formatMessage({
        id: "common.cancel",
        defaultMessage: "取消",
      })}
      confirmText={intl.formatMessage({
        id: "platformService.action.upload",
        defaultMessage: "上传",
      })}
      confirmLoading={busy}
      onCancel={handleCancel}
      onOk={handleSubmit}
    >
      <Form
        form={form}
        initialValues={{
          uploadMethod: "url",
        }}
      >
        <Form.Item
          name="uploadMethod"
          label={intl.formatMessage({
            id: "upload.method",
            defaultMessage: "上传方式",
          })}
        >
          <Radio.Group
            value={uploadMethod}
            onChange={(event) => {
              const nextUploadMethod = event.target
                .value as ServicePackageUploadMethod;
              setUploadMethod(nextUploadMethod);
              form.setFieldsValue({ uploadMethod: nextUploadMethod });
              if (nextUploadMethod === "url") {
                fileRef.current = null;
                setSelectedFile(null);
                form.setFieldsValue({ dragger: null, localFileName: "" });
              }
            }}
            options={[
              {
                value: "url",
                label: intl.formatMessage({
                  id: "url",
                  defaultMessage: "URL",
                }),
              },
              {
                value: "local",
                label: intl.formatMessage({
                  id: "local.file.upload",
                  defaultMessage: "本地上传",
                }),
              },
            ]}
          />
        </Form.Item>
        <Form.Item
          shouldUpdate={(prev, curr) => prev.uploadMethod !== curr.uploadMethod}
          noStyle
        >
          {() =>
            uploadMethod === "url" ? (
              <Form.Item
                key="url-field"
                name="url"
                label={intl.formatMessage({
                  id: "platformService.form.packageUrl",
                  defaultMessage: "URL",
                })}
                validateTrigger={["onBlur", "onChange"]}
                rules={[
                  {
                    validator(_rule, value: string) {
                      if (!value) {
                        return Promise.reject(requiredMessage);
                      }

                      try {
                        const url = new URL(value);
                        if (
                          !["http:", "https:"].includes(url.protocol) ||
                          !url.pathname.toLowerCase().endsWith(".qcow2")
                        ) {
                          throw new Error("invalid package URL");
                        }
                      } catch {
                        return Promise.reject(packageSuffixInvalidMessage);
                      }

                      return Promise.resolve();
                    },
                  },
                ]}
                required
              >
                <Input className="width-320" />
              </Form.Item>
            ) : (
              <Form.Item
                key="dragger-field"
                name="dragger"
                label={intl.formatMessage({
                  id: "installation.package",
                  defaultMessage: "安装包",
                })}
                rules={[
                  {
                    required: true,
                    message: intl.formatMessage({
                      id: "upload.file.cannot.be.empty",
                      defaultMessage: "上传文件不能为空。",
                    }),
                  },
                  {
                    validator(_rule, value: File) {
                      if (!value?.name) {
                        return Promise.resolve();
                      }
                      if (!value.name.toLowerCase().endsWith(".qcow2")) {
                        return Promise.reject(packageSuffixInvalidMessage);
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
                required
              >
                <Upload.Select
                  className="width-320"
                  accept={PLATFORM_PACKAGE_ACCEPT}
                  value={selectedFile ?? undefined}
                  onChange={(file: File | null) => {
                    fileRef.current = file;
                    setSelectedFile(file);
                    form.setFieldsValue({
                      dragger: file,
                      localFileName: file?.name ?? "",
                    });
                  }}
                />
              </Form.Item>
            )
          }
        </Form.Item>
        <Form.Item
          name="backupStorage"
          label={intl.formatMessage({
            id: "platformService.form.backupStorageUuid",
            defaultMessage: "镜像存储",
          })}
        >
          <ModalSelect
            className="width-320"
            modalWidth={800}
            selectType="radio"
            title={intl.formatMessage({
              id: "select.backupStorage",
              defaultMessage: "选择镜像存储",
            })}
            onChange={(value: ResourceSelection[]) => {
              form.setFieldsValue({
                backupStorage: value,
                backupStorageUuid: value?.[0]?.uuid ?? "",
              });
            }}
          >
            <BackupStorageList
              view="select"
              defaultQuery={backupStorageDefaultQuery}
            />
          </ModalSelect>
        </Form.Item>
      </Form>
    </DialogForm>
  );
}
