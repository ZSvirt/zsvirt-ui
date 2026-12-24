import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi } from "vitest";

import { Checkbox } from "../../../src/components/primitive/checkbox";

const getCheckbox = () => screen.getByRole("checkbox", { name: "选择资源" });

describe("Checkbox 组件", () => {
  it("默认未选中，点击可选中并取消", () => {
    const onCheckedChange = vi.fn();
    render(
      <Checkbox aria-label="选择资源" onCheckedChange={onCheckedChange} />,
    );
    const checkbox = getCheckbox();
    expect(checkbox).not.toBeChecked();

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);

    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    expect(onCheckedChange).toHaveBeenCalledTimes(2);
  });

  it("支持初始选中状态", () => {
    render(<Checkbox aria-label="选择资源" defaultChecked />);
    expect(getCheckbox()).toBeChecked();
  });

  it.each([false, true, "indeterminate"] as const)(
    "禁用时保留 %s 状态且不触发变更",
    (checked) => {
      const onCheckedChange = vi.fn();
      render(
        <Checkbox
          aria-label="选择资源"
          checked={checked}
          disabled
          onCheckedChange={onCheckedChange}
        />,
      );
      const checkbox = getCheckbox();
      expect(checkbox).toBeDisabled();
      expect(checkbox).toHaveAttribute(
        "aria-checked",
        checked === "indeterminate" ? "mixed" : String(checked),
      );
      fireEvent.click(checkbox);
      expect(onCheckedChange).not.toHaveBeenCalled();
    },
  );

  it("不确定态对辅助技术呈现 mixed，点击后变为选中，再次点击取消", () => {
    const onCheckedChange = vi.fn();
    render(
      <Checkbox
        aria-label="选择资源"
        defaultChecked="indeterminate"
        onCheckedChange={onCheckedChange}
      />,
    );
    const checkbox = getCheckbox();
    expect(checkbox).toBePartiallyChecked();
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(checkbox).not.toBePartiallyChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
  });

  it("受控模式发出变更请求但由父组件决定 checked 和 mixed 状态", () => {
    const onCheckedChange = vi.fn();
    const { rerender } = render(
      <Checkbox
        aria-label="选择资源"
        checked="indeterminate"
        onCheckedChange={onCheckedChange}
      />,
    );
    const checkbox = getCheckbox();
    fireEvent.click(checkbox);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(checkbox).toBePartiallyChecked();

    rerender(
      <Checkbox
        aria-label="选择资源"
        checked
        onCheckedChange={onCheckedChange}
      />,
    );
    expect(checkbox).toBeChecked();
    expect(checkbox).not.toBePartiallyChecked();

    rerender(
      <Checkbox
        aria-label="选择资源"
        checked={false}
        onCheckedChange={onCheckedChange}
      />,
    );
    expect(checkbox).not.toBeChecked();
    expect(checkbox).not.toBePartiallyChecked();

    rerender(
      <Checkbox
        aria-label="选择资源"
        checked="indeterminate"
        onCheckedChange={onCheckedChange}
      />,
    );
    expect(checkbox).toBePartiallyChecked();
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
  });
});
