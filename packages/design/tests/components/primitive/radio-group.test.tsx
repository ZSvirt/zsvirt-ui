import {
  cleanup,
  render,
  screen,
  fireEvent,
  within,
} from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { RadioGroup } from "../../../src/components/primitive/radio-group";

const options = [
  { value: "option1", label: "选项1" },
  { value: "option2", label: "选项2" },
  { value: "option3", label: "选项3", disabled: true },
];

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("RadioGroup 组件", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each(["basic", "button", "outline"] as const)(
    "%s 样式选择选项后只选中当前项，禁用项不可选择",
    (variant) => {
      const onValueChange = vi.fn();
      render(
        <RadioGroup
          options={options}
          variant={variant}
          onValueChange={onValueChange}
        />,
      );
      const first = screen.getByRole("radio", { name: "选项1" });
      const second = screen.getByRole("radio", { name: "选项2" });
      const disabled = screen.getByRole("radio", { name: "选项3" });
      expect(disabled).toBeDisabled();
      fireEvent.click(first);
      expect(first).toBeChecked();
      fireEvent.click(second);
      expect(second).toBeChecked();
      expect(first).not.toBeChecked();
      expect(onValueChange).toHaveBeenLastCalledWith("option2");
      fireEvent.click(disabled);
      expect(second).toBeChecked();
      expect(disabled).not.toBeChecked();
      expect(onValueChange).toHaveBeenCalledTimes(2);
    },
  );

  it("basic 样式点击关联标签也能选择选项", () => {
    const onValueChange = vi.fn();
    render(<RadioGroup options={options} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByText("选项2"));
    expect(screen.getByRole("radio", { name: "选项2" })).toBeChecked();
    expect(onValueChange).toHaveBeenCalledWith("option2");
  });

  it("支持初始选中值", () => {
    render(<RadioGroup options={options} defaultValue="option2" />);
    expect(screen.getByRole("radio", { name: "选项2" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "选项1" })).not.toBeChecked();
  });

  it("受控模式请求变更，父组件更新后才改变选中项", () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <RadioGroup
        options={options}
        value="option1"
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: "选项2" }));
    expect(onValueChange).toHaveBeenCalledWith("option2");
    expect(screen.getByRole("radio", { name: "选项1" })).toBeChecked();
    rerender(
      <RadioGroup
        options={options}
        value="option2"
        onValueChange={onValueChange}
      />,
    );
    expect(screen.getByRole("radio", { name: "选项2" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "选项1" })).not.toBeChecked();
  });

  it("聚焦带提示的选项展示真实 tooltip，失焦后关闭", () => {
    render(
      <RadioGroup
        options={[{ value: "option1", label: "选项1", tooltip: "资源提示" }]}
      />,
    );
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    const radio = screen.getByRole("radio", { name: "选项1" });
    fireEvent.focus(radio);
    expect(
      within(screen.getByRole("tooltip")).getByText("资源提示"),
    ).toBeInTheDocument();
    fireEvent.blur(radio);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });
});
