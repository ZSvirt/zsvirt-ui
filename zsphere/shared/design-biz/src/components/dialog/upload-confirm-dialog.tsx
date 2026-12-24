"use client";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  DialogDivider,
  AlertDialogFooter,
  AlertDialogTitle,
  Button,
} from "@zstack/design";
import { IconAlertTriangleFill } from "@zstack/icon";
import React from "react";
import { useIntl } from "react-intl";

type UploadConfirmDialogType = "warning";

export interface UploadConfirmDialogProps {
  title: React.ReactNode;
  content: React.ReactNode;
  type?: UploadConfirmDialogType;
  onOk?: () => void;
  onCancel?: () => void;
  cancelable?: boolean;
  zIndex?: number;
  destroy: () => void;
}

export function UploadConfirmDialog({
  title,
  content,
  type = "warning",
  onOk,
  onCancel,
  cancelable = true,
  zIndex,
  destroy,
}: UploadConfirmDialogProps) {
  const intl = useIntl();

  const handleOk = () => {
    onOk?.();
    destroy();
  };
  const handleCancel = () => {
    onCancel?.();
    destroy();
  };

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          destroy();
        }
      }}
    >
      <AlertDialogContent
        className="p-0"
        style={{
          top: "30%",
          transform: "translateX(-50%)",
          width: "min(416px, calc(100vw - 32px))",
        }}
        zIndex={zIndex}
      >
        <div
          data-testid="upload-confirm-modal"
          data-z-index={zIndex}
          className="pt-6"
        >
          <div className="px-6 pb-4">
            <AlertDialogTitle className="flex items-center gap-2">
              {type === "warning" ? (
                <IconAlertTriangleFill
                  className="text-alert-500 shrink-0"
                  size={20}
                />
              ) : null}
              <span className="min-w-0">{title}</span>
            </AlertDialogTitle>
          </div>
          <DialogDivider />
          <AlertDialogDescription className="px-6 pt-4 text-neutral-700">
            {content}
          </AlertDialogDescription>
        </div>
        <AlertDialogFooter>
          {cancelable ? (
            <Button variant="secondary" onClick={handleCancel} type="button">
              {intl.formatMessage({ id: "cancel", defaultMessage: "取消" })}
            </Button>
          ) : null}
          <Button
            data-testid="upload-confirm-ok"
            onClick={handleOk}
            type="button"
          >
            {intl.formatMessage({ id: "ok", defaultMessage: "确定" })}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
