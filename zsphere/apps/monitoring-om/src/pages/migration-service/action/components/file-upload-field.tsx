import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@zstack/design";
import { IconCloudUpload, IconCloseCircleFill } from "@zstack/icon";
import {
  isFileSystemAccessSupported,
  pickUploadFileHandle,
  type UploadFileHandle,
} from "@zstack/zsphere-hooks";
import React, { useRef } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

interface FileUploadFieldProps<TFieldValues extends FieldValues> {
  form: UseFormReturn<TFieldValues>;
  name: Path<TFieldValues>;
  label: React.ReactNode;
  required?: boolean;
  acceptExtensions: string[];
  onFileSelected: (file: File, handle: UploadFileHandle) => Promise<void>;
}

export const FileUploadField = <TFieldValues extends FieldValues>({
  form,
  name,
  label,
  required,
  acceptExtensions,
  onFileSelected,
}: FileUploadFieldProps<TFieldValues>) => {
  const intl = useIntl();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadLabel = intl.formatMessage({
    id: "upload.file",
    defaultMessage: "上传文件",
  });
  const clearLabel = intl.formatMessage({
    id: "clear",
    defaultMessage: "清除",
  });

  const pickFile = async (
    onChange: (file: File) => void,
    onBlur: () => void,
  ) => {
    if (!isFileSystemAccessSupported()) {
      fileInputRef.current?.click();
      return;
    }

    try {
      const selected = await pickUploadFileHandle(acceptExtensions);
      if (selected) {
        onChange(selected.file);
        onBlur();
        await onFileSelected(selected.file, selected.handle);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      console.error("[MigrationService] failed to select upload file", {
        errorName: error instanceof Error ? error.name : typeof error,
      });
    }
  };

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex flex-row gap-2">
          <FormLabel required={required} className="mt-[5px] flex">
            {label}
          </FormLabel>
          <div className="flex flex-col">
            <div className="group relative h-8 w-80">
              <FormControl>
                <Input
                  ref={field.ref}
                  name={field.name}
                  value={(field.value as File | undefined)?.name ?? ""}
                  readOnly
                  className="h-8 w-full cursor-pointer truncate pr-18"
                  onBlur={field.onBlur}
                  onClick={() => void pickFile(field.onChange, field.onBlur)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      void pickFile(field.onChange, field.onBlur);
                    }
                  }}
                />
              </FormControl>
              {field.value && (
                <button
                  type="button"
                  className="absolute top-0 right-10 flex h-8 w-8 items-center justify-center text-neutral-400 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                  aria-label={clearLabel}
                  title={clearLabel}
                  onClick={() => {
                    field.onChange();
                    field.onBlur();
                  }}
                >
                  <IconCloseCircleFill />
                </button>
              )}
              <button
                type="button"
                className="absolute top-px right-px flex h-7.5 w-10 items-center justify-center bg-neutral-200 text-neutral-700"
                aria-label={uploadLabel}
                title={uploadLabel}
                onClick={() => void pickFile(field.onChange, field.onBlur)}
              >
                <IconCloudUpload />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept={acceptExtensions.join(",")}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) {
                    field.onChange(file);
                    field.onBlur();
                  }
                  event.currentTarget.value = "";
                }}
              />
            </div>
            <FormMessage />
          </div>
        </FormItem>
      )}
    />
  );
};
