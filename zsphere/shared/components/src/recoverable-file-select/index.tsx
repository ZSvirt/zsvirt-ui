import {
  isFileSystemAccessSupported,
  pickUploadFileHandle,
  type UploadFileHandle,
} from "@zstack/zsphere-hooks";
import React, { useCallback, useEffect, useState } from "react";

import Upload from "../upload";
import type { IProps as UploadSelectProps } from "../upload/upload-select";

export interface RecoverableFileSelectProps extends Omit<
  UploadSelectProps,
  "onChange" | "useCustomPicker" | "onCustomPick"
> {
  acceptExtensions: string[];
  beforeUpload?: (file: File) => Promise<unknown> | unknown;
  onChange?: (file: File | null) => void;
  onFileSelected?: (
    file: File,
    handle: UploadFileHandle,
  ) => Promise<void> | void;
}

const RecoverableFileSelect: React.FC<RecoverableFileSelectProps> = ({
  acceptExtensions,
  beforeUpload,
  onChange,
  onFileSelected,
  ...selectProps
}) => {
  const [supportsFileHandle, setSupportsFileHandle] = useState(false);

  useEffect(() => {
    setSupportsFileHandle(isFileSystemAccessSupported());
  }, []);

  const handleFileChange = useCallback(
    async (file: File | null) => {
      onChange?.(file);
      if (!file) {
        return;
      }
      await Promise.resolve(beforeUpload?.(file)).catch(() => null);
    },
    [beforeUpload, onChange],
  );

  const handlePick = useCallback(async () => {
    try {
      const result = await pickUploadFileHandle(acceptExtensions);
      if (!result) {
        return;
      }

      onChange?.(result.file);
      await Promise.resolve(beforeUpload?.(result.file)).catch(() => null);
      await onFileSelected?.(result.file, result.handle);
    } catch {
      // User cancellation keeps current value unchanged.
    }
  }, [acceptExtensions, beforeUpload, onChange, onFileSelected]);

  return (
    <Upload.Select
      {...selectProps}
      onChange={handleFileChange}
      useCustomPicker={supportsFileHandle}
      onCustomPick={() => {
        void handlePick();
      }}
    />
  );
};

export default React.memo(RecoverableFileSelect);
