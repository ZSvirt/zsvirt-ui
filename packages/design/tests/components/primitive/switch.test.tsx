import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi } from "vitest";

import { Switch } from "../../../src/components/primitive/switch";

const getSwitch = () => screen.getByRole("switch", { name: "启用服务" });

describe("Switch 组件", () => {
  it("非受控开关点击后切换状态并通知消费者", () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="启用服务" onCheckedChange={onCheckedChange} />);
    const toggle = getSwitch();
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    expect(onCheckedChange).toHaveBeenCalledTimes(2);
  });

  it("受控开关由父组件更新状态", () => {
    const onCheckedChange = vi.fn();
    const { rerender } = render(
      <Switch
        aria-label="启用服务"
        checked
        onCheckedChange={onCheckedChange}
      />,
    );
    const toggle = getSwitch();
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledWith(false);
    expect(toggle).toBeChecked();
    rerender(
      <Switch
        aria-label="启用服务"
        checked={false}
        onCheckedChange={onCheckedChange}
      />,
    );
    expect(toggle).not.toBeChecked();
  });

  it.each([false, true])("禁用的 %s 开关不切换状态", (checked) => {
    const onCheckedChange = vi.fn();
    render(
      <Switch
        aria-label="启用服务"
        checked={checked}
        disabled
        onCheckedChange={onCheckedChange}
      />,
    );
    const toggle = getSwitch();
    expect(toggle).toBeDisabled();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", String(checked));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
