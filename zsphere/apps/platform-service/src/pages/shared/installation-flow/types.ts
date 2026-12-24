import type { ButtonProps } from "@zstack/design";
import type { Key, ReactNode } from "react";

/** Installation steps share the same visual states across ZSV products. */
export type InstallationStepStatus = "pending" | "current" | "done" | "error";

export interface InstallationGuideStep {
  /** Stable identity used when the steps can change at runtime. */
  key?: Key;
  /** Displayed step number. Defaults to the item's one-based position. */
  index?: number;
  title: ReactNode;
  status?: InstallationStepStatus;
}

export interface InstallationStepAction extends Omit<ButtonProps, "children"> {
  label: ReactNode;
}
