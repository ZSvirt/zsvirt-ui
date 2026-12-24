import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Form } from "antd";
import React, { useState, type ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import StepForm from "./StepForm";

vi.mock("@zstack/design", () => ({
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode;
    onClick: () => void;
  }) => <button onClick={onClick}>{children}</button>,
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-components", async () => {
  // Vitest hoists this factory before static imports initialize; load the real Form here.
  const { Form } = await import("antd");
  const Steps = Object.assign(
    ({ children }: { children: ReactNode }) => <div>{children}</div>,
    { Step: () => null },
  );
  return { Form, Steps };
});

describe("StepForm footer", () => {
  it("settles parent footer updates and invokes current callbacks after changing steps", async () => {
    const onOk = vi.fn();
    const onCancel = vi.fn();
    let renders = 0;
    function Parent({ revision }: { revision: number }) {
      const [form] = Form.useForm();
      const [footer, setFooter] = useState<ReactNode>(null);
      renders++;
      return (
        <>
          <StepForm
            form={form}
            onOk={() => onOk(revision)}
            onCancel={() => onCancel(revision)}
            onFooterChange={setFooter}
            steps={[
              { title: "first", content: <span>first content</span> },
              { title: "last", content: <span>last content</span> },
            ]}
          />
          {footer}
        </>
      );
    }
    const view = render(
      <IntlProvider locale="zh-CN">
        <Parent revision={1} />
      </IntlProvider>,
    );
    expect(renders).toBeLessThanOrEqual(3);
    fireEvent.click(screen.getByRole("button", { name: "下一步" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "确定" })).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole("button", { name: "上一步" }));
    expect(screen.getByRole("button", { name: "下一步" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "下一步" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "确定" })).toBeTruthy(),
    );
    const settledRenders = renders;
    view.rerender(
      <IntlProvider locale="zh-CN">
        <Parent revision={2} />
      </IntlProvider>,
    );
    expect(renders).toBe(settledRenders + 1);
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    expect(onCancel).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole("button", { name: "确定" }));
    await waitFor(() => expect(onOk).toHaveBeenCalledWith(2));
  });
});
