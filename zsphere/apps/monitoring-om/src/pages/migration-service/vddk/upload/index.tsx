import { gql } from "@apollo/client";
import { Form, Upload } from "@zstack/zsphere-components";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useUploadPackage } from "@zstack/zsphere-hooks";
import type { UploadError } from "@zstack/zsphere-utils";
import { message } from "antd";
import type { UploadChangeParam, UploadFile } from "antd/lib/upload/interface";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";

import {
  createVddkTarGz,
  validateVddkFiles,
  VddkFileValidationError,
} from "./create-vddk-tar-gz";
import { useVddkUploadLifecycle } from "./lifecycle-store";

const ADD_VDDK_PACKAGE = gql`
  mutation addVddkPackage($input: AddVddkPackageInput!) {
    addVddkPackage(input: $input) {
      actionId
      jobResult
      transit
    }
  }
`;

const VDDK_ACCEPT = [".tar.gz", "application/gzip", "application/x-gzip"].join(
  ",",
);

interface UploadVddkDialogProps {
  visible: boolean;
  setVisible: (visible: boolean) => void;
}

interface ValidationRecord {
  files: readonly File[];
  promise: ReturnType<typeof validateVddkFiles>;
}

type UploadAttemptPhase = "idle" | "preparing" | "initializing" | "started";

const UploadVddkDialog: React.FC<UploadVddkDialogProps> = ({
  visible,
  setVisible,
}) => {
  const [form] = Form.useForm();
  const intl = useIntl();
  const filesRef = useRef<readonly File[]>([]);
  const validationRef = useRef<ValidationRecord | null>(null);
  const submissionInProgressRef = useRef(false);
  const attemptIdRef = useRef(0);
  const lifecycleAttemptIdRef = useRef(0);
  const attemptPhaseRef = useRef<UploadAttemptPhase>("idle");
  const mountedRef = useRef(true);
  const [isValidating, setIsValidating] = useState(false);
  const [isPreparingArchive, setIsPreparingArchive] = useState(false);
  const [uploadFileList, setUploadFileList] = useState<UploadFile[]>([]);
  const beginUploadAttempt = useVddkUploadLifecycle(
    (state) => state.beginAttempt,
  );
  const markUploadInitializing = useVddkUploadLifecycle(
    (state) => state.markInitializing,
  );
  const markUploadInitialized = useVddkUploadLifecycle(
    (state) => state.markInitialized,
  );
  const markUploadActionFinished = useVddkUploadLifecycle(
    (state) => state.markAttemptActionFinished,
  );
  const markUploadTransferFailed = useVddkUploadLifecycle(
    (state) => state.markTransferFailed,
  );
  const clearUploadAttempt = useVddkUploadLifecycle(
    (state) => state.clearAttempt,
  );

  const getValidationMessage = useCallback(
    (error: unknown): string => {
      if (!(error instanceof VddkFileValidationError)) {
        return intl.formatMessage({
          id: "migration.vddk.package.validation.failed",
          defaultMessage: "无法校验所选 VDDK 文件。",
        });
      }

      switch (error.code) {
        case "COUNT":
          return intl.formatMessage({
            id: "migration.vddk.package.count.invalid",
            defaultMessage: "请选择两个 VDDK 安装包文件。",
          });
        case "SUFFIX":
          return intl.formatMessage({
            id: "migration.vddk.package.suffix.invalid",
            defaultMessage: "The VDDK package file must end with .tar.gz.",
          });
      }
    },
    [intl],
  );

  const validateSelection = useCallback((files: readonly File[]) => {
    if (validationRef.current?.files === files) {
      return validationRef.current.promise;
    }
    const promise = validateVddkFiles(files);
    validationRef.current = { files, promise };
    return promise;
  }, []);

  const resetSelection = useCallback(() => {
    filesRef.current = [];
    validationRef.current = null;
    setIsValidating(false);
    setUploadFileList([]);
    form.resetFields?.();
  }, [form]);

  const cancelPendingPreparation = useCallback(() => {
    if (attemptPhaseRef.current !== "preparing") {
      return;
    }
    attemptIdRef.current += 1;
    attemptPhaseRef.current = "idle";
    submissionInProgressRef.current = false;
    if (mountedRef.current) {
      setIsPreparingArchive(false);
    }
    clearUploadAttempt(lifecycleAttemptIdRef.current);
  }, [clearUploadAttempt]);

  const handleVisibleChange = useCallback(
    (nextVisible: boolean) => {
      if (!mountedRef.current) {
        return;
      }
      if (nextVisible) {
        setVisible(true);
        return;
      }
      if (attemptPhaseRef.current === "initializing") {
        return;
      }
      cancelPendingPreparation();
      resetSelection();
      setVisible(false);
    },
    [cancelPendingPreparation, resetSelection, setVisible],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelPendingPreparation();
    };
  }, [cancelPendingPreparation]);

  const handleFilesChange = useCallback(
    (files: File[]) => {
      filesRef.current = files;
      setIsValidating(files.length > 0);
      const validation = validateSelection(files);
      void validation.then(
        () => {
          if (filesRef.current === files) {
            setIsValidating(false);
          }
        },
        () => {
          if (filesRef.current === files) {
            setIsValidating(false);
          }
        },
      );
    },
    [validateSelection],
  );

  const getOriginalFiles = useCallback((fileList: UploadFile[]): File[] => {
    return fileList.map((file) => {
      if (!file.originFileObj) {
        throw new Error(`Missing original file for ${file.name}`);
      }
      return file.originFileObj;
    });
  }, []);

  const getFilesFromUploadEvent = useCallback(
    (info: UploadChangeParam<UploadFile>): File[] => {
      try {
        return getOriginalFiles(info.fileList);
      } catch {
        return [];
      }
    },
    [getOriginalFiles],
  );

  const handleUploadChange = useCallback(
    (info: UploadChangeParam<UploadFile>) => {
      try {
        const files = getOriginalFiles(info.fileList);
        setUploadFileList(info.fileList);
        handleFilesChange(files);
      } catch (error) {
        resetSelection();
        message.error(getValidationMessage(error));
      }
    },
    [getOriginalFiles, getValidationMessage, handleFilesChange, resetSelection],
  );

  const handleRemove = useCallback(
    (removedFile: UploadFile) => {
      const nextFileList = uploadFileList.filter(
        (file) => file.uid !== removedFile.uid,
      );
      const nextFiles = getOriginalFiles(nextFileList);
      setUploadFileList(nextFileList);
      form.setFieldsValue({ vddkFiles: nextFiles });
      handleFilesChange(nextFiles);
      return false;
    },
    [form, getOriginalFiles, handleFilesChange, uploadFileList],
  );

  const handlePackageActionFinish = useCallback(
    (result: { actionId?: string }) => {
      markUploadActionFinished(lifecycleAttemptIdRef.current, result.actionId);
    },
    [markUploadActionFinished],
  );

  const handleUploadWorkerError = useCallback(
    ({ error }: { error: UploadError }) => {
      if (!markUploadTransferFailed(lifecycleAttemptIdRef.current)) {
        return;
      }
      if (error.status === 0 && !error.localFileUnavailable) {
        message.error(
          intl.formatMessage({
            id: "migration.vddk.upload.transfer.network.failed",
            defaultMessage:
              "VDDK upload failed because the network connection was interrupted.",
          }),
        );
      } else if (error.status) {
        message.error(
          intl.formatMessage(
            {
              id: "migration.vddk.upload.transfer.http.failed",
              defaultMessage:
                "The server returned HTTP {status} while uploading VDDK.",
            },
            { status: error.status },
          ),
        );
      } else {
        message.error(
          intl.formatMessage({
            id: "migration.vddk.upload.transfer.failed",
            defaultMessage: "VDDK file transfer failed. Try again.",
          }),
        );
      }
    },
    [intl, markUploadTransferFailed],
  );

  const { submitHandle: submitVddkPackage } = useUploadPackage({
    uploadType: "migrationServicePackage",
    mutation: ADD_VDDK_PACKAGE,
    mutationResponseKey: "addVddkPackage",
    actionName: intl.formatMessage({
      id: "migration.vddk.upload.action",
      defaultMessage: "Upload VDDK",
    }),
    jobName: "APIUploadSoftwarePackageToVmMsg",
    resourceType: "MigrationService",
    recovery: { mode: "memory" },
    buildPayload: (_formData, fileName) => ({
      url: `upload://${fileName}`,
    }),
    onStart: ({ actionId }) =>
      markUploadInitialized(lifecycleAttemptIdRef.current, actionId),
    onUploadError: handleUploadWorkerError,
    onActionFinish: handlePackageActionFinish,
  });

  const handleSubmit = useCallback(
    async (data: Record<string, unknown>) => {
      if (submissionInProgressRef.current) {
        return;
      }
      submissionInProgressRef.current = true;
      const attemptId = ++attemptIdRef.current;
      const lifecycleAttemptId = beginUploadAttempt();
      lifecycleAttemptIdRef.current = lifecycleAttemptId;
      attemptPhaseRef.current = "preparing";
      setIsPreparingArchive(true);

      try {
        const tarGzFile = await createVddkTarGz(filesRef.current);
        if (
          !mountedRef.current ||
          attemptIdRef.current !== attemptId ||
          attemptPhaseRef.current !== "preparing"
        ) {
          return;
        }
        attemptPhaseRef.current = "initializing";
        markUploadInitializing(lifecycleAttemptId);
        const uploadData: Record<string, unknown> = {
          ...data,
          dragger: tarGzFile,
        };
        delete uploadData.vddkFiles;
        await submitVddkPackage(uploadData, tarGzFile);
        attemptPhaseRef.current = "started";
      } catch (error) {
        clearUploadAttempt(lifecycleAttemptId);
        if (!mountedRef.current || attemptIdRef.current !== attemptId) {
          return;
        }
        const failedToStart = attemptPhaseRef.current === "initializing";
        attemptPhaseRef.current = "idle";
        if (error instanceof VddkFileValidationError) {
          message.error(getValidationMessage(error));
        } else if (failedToStart) {
          message.error(
            intl.formatMessage({
              id: "migration.vddk.upload.start.failed",
              defaultMessage: "Unable to start the VDDK upload. Try again.",
            }),
          );
        } else {
          message.error(
            intl.formatMessage({
              id: "migration.vddk.upload.archive.failed",
              defaultMessage: "Unable to prepare the VDDK archive for upload.",
            }),
          );
        }
        throw error;
      } finally {
        if (attemptIdRef.current === attemptId) {
          submissionInProgressRef.current = false;
          if (mountedRef.current) {
            setIsPreparingArchive(false);
          }
        }
      }
    },
    [
      beginUploadAttempt,
      clearUploadAttempt,
      getValidationMessage,
      intl,
      markUploadInitializing,
      submitVddkPackage,
    ],
  );

  const alertMessage = (
    <span>
      {intl.formatMessage({
        id: "migration.vddk.upload.alert",
        defaultMessage: "VDDK 6.7.3 (Linux) and 8.0.3 (Linux) are required.",
      })}
    </span>
  );

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "migration.vddk.upload.title",
        defaultMessage: "Upload VDDK",
      })}
      visible={visible}
      setVisible={handleVisibleChange}
      form={form}
      onOk={handleSubmit}
      alertType="info"
      alertMessage={alertMessage}
      confirmLoading={isValidating || isPreparingArchive}
      needResetFields={false}
    >
      <Form form={form} initialValues={{ uploadMethod: "local" }}>
        <Form.Item name="uploadMethod" hidden />
        <Form.Item
          name="vddkFiles"
          label={intl.formatMessage({
            id: "migration.vddk.package",
            defaultMessage: "VDDK Package",
          })}
          validateTrigger="onChange"
          valuePropName="fileList"
          getValueProps={() => ({ fileList: uploadFileList })}
          getValueFromEvent={getFilesFromUploadEvent}
          rules={[
            {
              async validator(_rule, value: File[] | undefined) {
                try {
                  await validateSelection(value ?? []);
                } catch (error) {
                  throw new Error(getValidationMessage(error));
                }
              },
            },
          ]}
          required
        >
          <Upload
            multiple
            multipleSelect
            className="width-320"
            accept={VDDK_ACCEPT}
            fileList={uploadFileList}
            openFileDialogOnClick={uploadFileList.length < 2}
            beforeUpload={() => false}
            onChange={handleUploadChange}
            onRemove={handleRemove}
          />
        </Form.Item>
      </Form>
    </DialogForm>
  );
};

export default UploadVddkDialog;
