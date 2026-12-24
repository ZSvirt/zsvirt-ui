import { Icon } from "@zstack/icon";
import { useRef, type AriaAttributes } from "react";

import { Button } from "../button";

interface SingleFileUploadProps extends Pick<
  AriaAttributes,
  "aria-describedby" | "aria-invalid"
> {
  file: File | null;
  onChange: (file: File | null) => void;
  accept: string;
  chooseLabel: string;
  clearLabel: string;
  disabled?: boolean;
}

/** 适用于单文件上传、与表单配合的场景 */
export const FileUploadSingle = ({
  file,
  onChange,
  accept,
  chooseLabel,
  clearLabel,
  disabled,
  ...accessibilityProps
}: SingleFileUploadProps) => {
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          {...accessibilityProps}
          ref={choose}
          type="button"
          variant="outline"
          disabled={disabled}
          icon={<Icon type="cloud-upload" aria-hidden="true" />}
          onClick={() => input.current?.click()}
        >
          {chooseLabel}
        </Button>
        {file && (
          <Button
            type="button"
            variant="link"
            disabled={disabled}
            onClick={() => {
              onChange(null);
              choose.current?.focus();
            }}
          >
            {clearLabel}
          </Button>
        )}
      </div>
      {file && (
        <p className="m-0! text-sm break-all text-neutral-700" dir="auto">
          {file.name}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept={accept}
        disabled={disabled}
        hidden
        onChange={(event) => {
          const selected = event.currentTarget.files?.[0];
          if (selected) {
            event.currentTarget.value = "";
            onChange(selected);
          }
        }}
      />
    </div>
  );
};
