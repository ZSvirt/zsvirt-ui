interface SubmitAfterWizardValidationOptions {
  validateFields: () => Promise<unknown>;
  onValidationPassed: () => void;
}

export const submitAfterWizardValidation = ({
  validateFields,
  onValidationPassed,
}: SubmitAfterWizardValidationOptions): Promise<void> =>
  validateFields().then(() => {
    onValidationPassed();
  });
