import { Button } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { Steps, Form } from "@zstack/zsphere-components";
import { usePersistFn } from "ahooks";
import type { FormInstance } from "antd";
import React, { useState } from "react";
import { useIntl } from "react-intl";

import style from "./style.module.less";

const { Step } = Steps;

export interface IStepFormProps {
  form: FormInstance;
  onOk: () => void;
  onCancel: () => void;
  initialValues?: any;
  onValuesChange?: (changedValues: any, values: any) => void;
  steps: Array<{ title: string; content: React.ReactNode }>;
  onError?: (err: any) => void;
  onFooterChange?: (footer: React.ReactNode) => void;
}

export default function StepForm({
  form,
  onOk,
  onCancel,
  initialValues,
  onValuesChange,
  steps,
  onError,
  onFooterChange,
}: IStepFormProps) {
  const intl = useIntl();
  const [currentStep, setCurrentStep] = useState(0);
  const handleCancel = usePersistFn(onCancel);
  const handleNext = usePersistFn(() => {
    form
      .validateFields()
      .then(() => setCurrentStep(currentStep + 1))
      .catch((err) => onError?.(err));
  });
  const handleOk = usePersistFn(() => {
    form
      .validateFields()
      .then(() => onOk())
      .catch((err) => onError?.(err));
  });

  const footerContent = React.useMemo(
    () => (
      <>
        <Button variant="subtle" onClick={handleCancel}>
          {intl.formatMessage({ id: "cancel", defaultMessage: "取消" })}
        </Button>
        {currentStep > 0 && (
          <Button
            variant="secondary"
            icon={<Icon type="arrow-ios-left" />}
            onClick={() => setCurrentStep(currentStep - 1)}
          >
            {intl.formatMessage({ id: "previous", defaultMessage: "上一步" })}
          </Button>
        )}
        {currentStep < steps.length - 1 ? (
          <Button key="next" variant="primary" onClick={handleNext}>
            {intl.formatMessage({ id: "next", defaultMessage: "下一步" })}
            <Icon type="arrow-ios-right" style={{ marginLeft: 4 }} />
          </Button>
        ) : (
          <Button key="ok" variant="primary" onClick={handleOk}>
            {intl.formatMessage({ id: "ok", defaultMessage: "确定" })}
          </Button>
        )}
      </>
    ),
    [currentStep, steps.length, intl, handleCancel, handleNext, handleOk],
  );

  React.useEffect(() => {
    onFooterChange?.(footerContent);
  }, [onFooterChange, footerContent]);

  return (
    <div>
      <div className={style.stepsWrapper}>
        <Steps direction="horizontal" current={currentStep}>
          {steps.map(({ title }) => (
            <Step key={title} title={title} />
          ))}
        </Steps>
      </div>
      <Form
        form={form}
        initialValues={initialValues}
        preserve={false}
        onValuesChange={onValuesChange}
      >
        {steps.slice(0, currentStep + 1).map(({ title, content }, index) => {
          return (
            <div
              key={title}
              style={{ display: currentStep === index ? "block" : "none" }}
            >
              {content}
            </div>
          );
        })}
      </Form>
    </div>
  );
}
