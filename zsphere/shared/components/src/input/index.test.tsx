import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Form } from "antd";
import type { FormInstance } from "antd";
import React from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import Input from ".";

function Harness({ formRef }: { formRef: { current?: FormInstance } }) {
  const [form] = Form.useForm();
  formRef.current = form;
  return (
    <Form form={form}>
      <Form.Item name="password" rules={[{ required: true }]}>
        <Input.Password aria-label="password" />
      </Form.Item>
    </Form>
  );
}

describe("Input.Password", () => {
  beforeAll(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    cleanup();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("updates the parent form on every password change", () => {
    const formRef: { current?: FormInstance } = {};
    render(<Harness formRef={formRef} />);
    const input = screen.getByLabelText("password");

    fireEvent.change(input, { target: { value: "s" } });
    expect(formRef.current?.getFieldValue("password")).toBe("s");

    fireEvent.change(input, { target: { value: "secret" } });
    expect(formRef.current?.getFieldValue("password")).toBe("secret");
  });

  it("validates the latest typed password without waiting for a timeout", async () => {
    const formRef: { current?: FormInstance } = {};
    render(<Harness formRef={formRef} />);
    const input = screen.getByLabelText("password");

    fireEvent.change(input, { target: { value: "secret" } });

    let values: { password: string } | undefined;
    await act(async () => {
      values = await formRef.current?.validateFields();
    });
    expect(values).toEqual({ password: "secret" });
  });
});
