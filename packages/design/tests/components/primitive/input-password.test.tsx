import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi } from "vitest";

import { InputPassword } from "../../../src/components/primitive/input-password";

const iconRender = (visible: boolean) => (
  <span>{visible ? "隐藏密码" : "显示密码"}</span>
);

describe("InputPassword 组件", () => {
  it("默认隐藏密码，切换可见性不会改变输入值", () => {
    render(
      <InputPassword
        aria-label="密码"
        defaultValue="password123"
        iconRender={iconRender}
      />,
    );
    const input = screen.getByLabelText("密码");
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveValue("password123");

    fireEvent.click(screen.getByText("显示密码"));
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveValue("password123");

    fireEvent.click(screen.getByText("隐藏密码"));
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveValue("password123");
  });

  it("禁用时点击可见性控件不暴露密码", () => {
    render(
      <InputPassword
        aria-label="密码"
        disabled
        defaultValue="secret"
        iconRender={iconRender}
      />,
    );
    const input = screen.getByLabelText("密码");
    expect(input).toBeDisabled();
    fireEvent.click(screen.getByText("显示密码"));
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveValue("secret");
    expect(screen.queryByText("隐藏密码")).not.toBeInTheDocument();
  });

  it("关闭可见性切换后不呈现控件", () => {
    render(
      <InputPassword
        aria-label="密码"
        visibilityToggle={false}
        iconRender={iconRender}
      />,
    );
    expect(screen.queryByText("显示密码")).not.toBeInTheDocument();
    expect(screen.getByLabelText("密码")).toHaveAttribute("type", "password");
  });

  it("输入密码通知消费者并更新输入值", () => {
    const onChange = vi.fn();
    render(<InputPassword aria-label="密码" onChange={onChange} />);
    const input = screen.getByLabelText("密码");
    fireEvent.change(input, { target: { value: "newpassword" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue("newpassword");
  });
});
