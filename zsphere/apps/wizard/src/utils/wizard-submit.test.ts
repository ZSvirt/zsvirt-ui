import { describe, expect, it, vi } from "vitest";

import { submitAfterWizardValidation } from "./wizard-submit";

describe("submitAfterWizardValidation", () => {
  it("submits once after validation succeeds", async () => {
    const onValidationPassed = vi.fn();

    const submission = submitAfterWizardValidation({
      validateFields: () => Promise.resolve(),
      onValidationPassed,
    });
    expect(onValidationPassed).not.toHaveBeenCalled();

    await submission;

    expect(onValidationPassed).toHaveBeenCalledOnce();
  });

  it("preserves the original validation rejection", async () => {
    const rejection = new EventTarget();

    await expect(
      submitAfterWizardValidation({
        validateFields: () => Promise.reject(rejection),
        onValidationPassed: vi.fn(),
      }),
    ).rejects.toBe(rejection);
  });
});
