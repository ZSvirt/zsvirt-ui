"use client";

import { Button, Card } from "@zstack/design";
import { Icon } from "@zstack/icon";
import type { HTMLAttributes, ReactNode } from "react";
import { memo } from "react";

import type { InstallationStepAction, InstallationStepStatus } from "./types";

export interface InstallationStepCardProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "title"
> {
  index: number;
  total: number;
  title: ReactNode;
  description: ReactNode;
  status?: InstallationStepStatus;
  /** Replaces the normal action row while an asynchronous task is running. */
  busyContent?: ReactNode;
  primaryAction: InstallationStepAction;
  secondaryAction?: InstallationStepAction;
  /** Replaces the default `index / total` counter. */
  counter?: ReactNode;
}

const cardStatusClassNames: Record<InstallationStepStatus, string> = {
  pending: "border-neutral-300 bg-neutral-0",
  current: "border-neutral-300 bg-neutral-0",
  done: "border-neutral-300 bg-neutral-0",
  error: "border-danger-200 bg-danger-50/40",
};

const stepIndicatorClassNames: Record<InstallationStepStatus, string> = {
  pending: "border-neutral-500 text-neutral-600",
  current: "border-theme-500 text-theme-600",
  done: "border-theme-500 bg-theme-500 text-neutral-0",
  error: "border-danger-500 text-danger-600",
};

function InstallationActionButton({
  action,
  primary,
}: {
  action: InstallationStepAction;
  primary?: boolean;
}) {
  const {
    icon = primary ? <Icon type="arrow-right" size={12} /> : undefined,
    label,
    variant = primary ? "primary" : "link",
    ...buttonProps
  } = action;

  return (
    <Button icon={icon} variant={variant} {...buttonProps}>
      {label}
    </Button>
  );
}

function InstallationStepCardComponent({
  busyContent,
  className,
  counter,
  description,
  index,
  primaryAction,
  secondaryAction,
  status = "pending",
  title,
  total,
  ...rest
}: InstallationStepCardProps) {
  return (
    <Card
      className={`rounded-sm p-4 ${cardStatusClassNames[status]} ${className ?? ""}`}
      data-status={status}
      {...rest}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-sm ${
            status === "error" ? "bg-danger-50" : "bg-neutral-200"
          }`}
          aria-hidden
        >
          <span
            className={`flex size-7 items-center justify-center rounded-full border-2 border-solid text-base font-semibold ${stepIndicatorClassNames[status]}`}
          >
            {status === "done" ? <Icon type="checkmark" size={14} /> : index}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div
            className={`text-base leading-6 font-normal ${
              status === "error" ? "text-danger-600" : "text-neutral-700"
            }`}
          >
            {title}
          </div>
          <div className="mt-2 text-sm leading-[22px] font-normal text-neutral-600">
            {description}
          </div>
          {busyContent ? (
            <div className="mt-4">{busyContent}</div>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <InstallationActionButton action={primaryAction} primary />
              {secondaryAction ? (
                <InstallationActionButton action={secondaryAction} />
              ) : null}
            </div>
          )}
        </div>
        <div className="shrink-0 text-sm font-normal text-neutral-500">
          {counter ?? (
            <>
              {index} / {total}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

export const InstallationStepCard = memo(InstallationStepCardComponent);
InstallationStepCard.displayName = "InstallationStepCard";
