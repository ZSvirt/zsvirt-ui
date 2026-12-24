"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { memo } from "react";

export interface InstallationSectionProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "title"
> {
  title: ReactNode;
  /** Optional action rendered on the right side of the section heading. */
  extra?: ReactNode;
  /** Optional class applied to the content container. */
  contentClassName?: string;
}

function InstallationSectionComponent({
  children,
  className,
  contentClassName,
  extra,
  title,
  ...rest
}: InstallationSectionProps) {
  return (
    <section className={className} {...rest}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3 text-base leading-6 font-semibold text-neutral-800">
          <span className="bg-theme-500 h-5 w-1 shrink-0" aria-hidden />
          <span className="min-w-0">{title}</span>
        </div>
        {extra ? <div className="shrink-0">{extra}</div> : null}
      </div>
      {children ? (
        <div className={`mt-4 ${contentClassName ?? ""}`}>{children}</div>
      ) : null}
    </section>
  );
}

export const InstallationSection = memo(InstallationSectionComponent);
InstallationSection.displayName = "InstallationSection";
