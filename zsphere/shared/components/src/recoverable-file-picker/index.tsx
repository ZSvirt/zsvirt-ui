import {
  isFileSystemAccessSupported,
  pickUploadFileHandle,
  type UploadFileHandle,
} from "@zstack/zsphere-hooks";
import React, { useCallback, useEffect, useState } from "react";

import Upload from "../upload";

export interface RecoverableFilePickerFile {
  uid: string;
  name: string;
  status: "done";
  errorMessage: string;
  originFileObj: File;
}

export interface RecoverableFilePickerValue {
  file?: RecoverableFilePickerFile;
  fileList: RecoverableFilePickerFile[];
}

export interface RecoverableFilePickerProps {
  accept: string;
  acceptExtensions: string[];
  fileList?: RecoverableFilePickerFile[];
  multipleSelect?: boolean;
  beforeUpload?: (file: File) => Promise<unknown> | unknown;
  onRemove?: () => void;
  value?: RecoverableFilePickerValue;
  onChange?: (value: RecoverableFilePickerValue) => void;
  onFileSelected?: (
    file: File,
    handle: UploadFileHandle,
  ) => Promise<void> | void;
  [key: string]: unknown;
}

const createPickerValue = (file: File): RecoverableFilePickerValue => {
  const uploadFile: RecoverableFilePickerFile = {
    uid: "1",
    name: file.name,
    status: "done",
    errorMessage: "",
    originFileObj: file,
  };

  return {
    file: uploadFile,
    fileList: [uploadFile],
  };
};

const RecoverableFilePicker: React.FC<RecoverableFilePickerProps> = ({
  accept,
  acceptExtensions,
  beforeUpload,
  fileList,
  value: _value,
  onChange,
  onFileSelected,
  ...uploadProps
}) => {
  const [supportsFileHandle, setSupportsFileHandle] = useState(false);
  const uploadBeforeUpload = beforeUpload as
    | React.ComponentProps<typeof Upload>["beforeUpload"]
    | undefined;
  const uploadOnChange = onChange as
    | React.ComponentProps<typeof Upload>["onChange"]
    | undefined;
  const uploadFileList = fileList as
    | React.ComponentProps<typeof Upload>["fileList"]
    | undefined;

  useEffect(() => {
    setSupportsFileHandle(isFileSystemAccessSupported());
  }, []);

  const handlePick = useCallback(async () => {
    try {
      const result = await pickUploadFileHandle(acceptExtensions);
      if (!result) {
        return;
      }

      onChange?.(createPickerValue(result.file));
      await Promise.resolve(beforeUpload?.(result.file)).catch(() => null);
      await onFileSelected?.(result.file, result.handle);
    } catch {
      // User cancellation keeps current value unchanged.
    }
  }, [acceptExtensions, beforeUpload, onChange, onFileSelected]);

  const handleClickCapture = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!supportsFileHandle) {
        return;
      }

      const target = event.target as HTMLElement;
      if (!target.closest(".ant-upload")) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      void handlePick();
    },
    [handlePick, supportsFileHandle],
  );

  return (
    <div onClickCapture={handleClickCapture}>
      <Upload
        {...uploadProps}
        accept={accept}
        beforeUpload={uploadBeforeUpload}
        fileList={uploadFileList}
        onChange={uploadOnChange}
        openFileDialogOnClick={!supportsFileHandle}
        multipleSelect={false}
      />
    </div>
  );
};

export default React.memo(RecoverableFilePicker);
