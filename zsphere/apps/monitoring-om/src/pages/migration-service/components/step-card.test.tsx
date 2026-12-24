import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import StepCard from "./step-card";

const wrapper = ({ children }: { children: ReactNode }) => (
  <IntlProvider
    locale="en"
    messages={{
      "migration.step.upload.button": "action-upload",
      "migration.step.install.button": "action-install",
      "migration.step.reupload.button": "action-reupload",
    }}
  >
    {children}
  </IntlProvider>
);

describe("StepCard", () => {
  it("does not show the install action before the migration package is uploaded", () => {
    render(
      <StepCard
        currentStep="upload"
        taskStatus="upload-ready"
        onPrimaryClick={vi.fn()}
      />,
      { wrapper },
    );

    expect(screen.getByRole("button", { name: /action-upload/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /action-install/ })).toBeNull();
  });

  it("keeps the install and reupload actions after the package is uploaded", () => {
    render(
      <StepCard
        currentStep="install"
        taskStatus="install-ready"
        onPrimaryClick={vi.fn()}
        onSecondaryClick={vi.fn()}
      />,
      { wrapper },
    );

    expect(screen.getByRole("button", { name: /action-install/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "action-reupload" })).toBeTruthy();
  });
});
