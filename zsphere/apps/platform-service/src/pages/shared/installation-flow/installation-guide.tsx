"use client";

import { Icon } from "@zstack/icon";
import type { HTMLAttributes, ReactNode } from "react";
import { memo } from "react";

import type { InstallationGuideStep, InstallationStepStatus } from "./types";

export interface InstallationGuideProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "title"
> {
  title: ReactNode;
  steps: readonly InstallationGuideStep[];
  prerequisiteTitle?: ReactNode;
  prerequisites?: readonly ReactNode[];
}

const stepIndicatorClassNames: Record<InstallationStepStatus, string> = {
  pending: "border-neutral-500 bg-transparent text-neutral-600",
  current: "border-theme-500 bg-theme-50 text-theme-600",
  done: "border-theme-500 bg-theme-500 text-neutral-0",
  error: "border-danger-500 bg-danger-50 text-danger-600",
};

const stepTextClassNames: Record<InstallationStepStatus, string> = {
  pending: "text-neutral-600",
  current: "text-theme-600",
  done: "text-theme-600",
  error: "text-danger-600",
};

function InstallationGuideComponent({
  className,
  prerequisiteTitle,
  prerequisites = [],
  steps,
  title,
  ...rest
}: InstallationGuideProps) {
  return (
    <div
      className={`rounded-sm bg-neutral-100 px-5 py-4 ${className ?? ""}`}
      {...rest}
    >
      <div className="text-base font-semibold text-neutral-700">{title}</div>
      <ol className="mt-5 flex min-w-max items-center">
        {steps.map((step, position) => {
          const status = step.status ?? "pending";
          const stepIndex = step.index ?? position + 1;

          return (
            <li
              className="flex flex-1 items-center"
              data-status={status}
              key={step.key ?? stepIndex}
              aria-current={status === "current" ? "step" : undefined}
            >
              <div
                className={`flex items-center gap-2 ${stepTextClassNames[status]}`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full border border-solid text-xs font-semibold ${stepIndicatorClassNames[status]}`}
                  aria-hidden
                >
                  {status === "done" ? (
                    <Icon type="checkmark" size={12} />
                  ) : (
                    stepIndex
                  )}
                </span>
                <span className="text-base font-medium whitespace-nowrap">
                  {step.title}
                </span>
              </div>
              {position < steps.length - 1 ? (
                <span
                  className="mx-10 h-px min-w-8 flex-1 border-t border-dashed border-neutral-300"
                  aria-hidden
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      {prerequisiteTitle || prerequisites.length > 0 ? (
        <div className="mt-6">
          {prerequisiteTitle ? (
            <div className="text-base leading-7 font-semibold text-neutral-700">
              {prerequisiteTitle}
            </div>
          ) : null}
          {prerequisites.length > 0 ? (
            <ol className="mt-3 list-inside list-decimal space-y-2 text-base leading-7 font-medium text-neutral-600">
              {prerequisites.map((prerequisite, index) => (
                <li key={index}>{prerequisite}</li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export const InstallationGuide = memo(InstallationGuideComponent);
InstallationGuide.displayName = "InstallationGuide";
