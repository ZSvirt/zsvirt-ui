import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import "@testing-library/jest-dom";
import { AutoComplete } from "../../../src/components/primitive/auto-complete";
import type { AutoCompleteOption } from "../../../src/components/primitive/auto-complete";

describe("AutoComplete", () => {
  const mockOptions: AutoCompleteOption[] = [
    { value: "apple", label: "苹果" },
    { value: "banana", label: "香蕉" },
    { value: "orange", label: "橙子" },
    { value: "pear", label: "梨" },
    { value: "grape", label: "葡萄" },
  ];

  const setup = (props = {}) => {
    return render(
      <AutoComplete
        options={mockOptions}
        placeholder="请输入水果名称"
        {...props}
      />,
    );
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("应该正确渲染组件", () => {
    setup();
    const input = screen.getByPlaceholderText("请输入水果名称");
    expect(input).toBeInTheDocument();
    expect(screen.queryByText("苹果")).not.toBeInTheDocument();
  });

  it("应该在search模式下，用户输入时显示过滤后的选项", () => {
    setup();
    const input = screen.getByPlaceholderText("请输入水果名称");

    fireEvent.change(input, { target: { value: "苹" } });

    expect(screen.getByText("苹果")).toBeInTheDocument();
    expect(screen.queryByText("香蕉")).not.toBeInTheDocument();
  });

  it("应该在focus模式下，输入框获得焦点时显示所有选项", () => {
    setup({ triggerMode: "focus" });
    const input = screen.getByPlaceholderText("请输入水果名称");

    fireEvent.focus(input);

    mockOptions.forEach((option) => {
      expect(screen.getByText(option.label)).toBeInTheDocument();
    });
  });

  it("应该支持将下拉框渲染到body中", () => {
    render(
      <div data-testid="scroll-container">
        <AutoComplete
          dropdownPortal
          options={mockOptions}
          placeholder="请输入水果名称"
          triggerMode="focus"
        />
      </div>,
    );

    fireEvent.focus(screen.getByPlaceholderText("请输入水果名称"));

    const option = screen.getByText("苹果");
    expect(document.body).toContainElement(option);
    expect(screen.getByTestId("scroll-container")).not.toContainElement(option);
  });

  it("应该在portal模式下使用触发器视口位置，并在滚动和resize时更新", () => {
    let triggerRect = {
      bottom: 116,
      height: 32,
      left: 24,
      right: 264,
      top: 84,
      width: 240,
      x: 24,
      y: 84,
      toJSON: () => ({}),
    } as DOMRect;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => triggerRect,
    );

    setup({ dropdownPortal: true, triggerMode: "focus" });

    fireEvent.focus(screen.getByPlaceholderText("请输入水果名称"));

    const dropdown = screen.getByRole("listbox").parentElement as HTMLElement;
    expect(dropdown).toHaveStyle({
      left: "24px",
      top: "120px",
      width: "240px",
    });

    triggerRect = {
      ...triggerRect,
      bottom: 160,
      left: 48,
      width: 320,
      x: 48,
    } as DOMRect;
    fireEvent.scroll(window);

    expect(dropdown).toHaveStyle({
      left: "48px",
      top: "164px",
      width: "320px",
    });

    triggerRect = {
      ...triggerRect,
      bottom: 196,
      left: 72,
      width: 360,
      x: 72,
    } as DOMRect;
    fireEvent.resize(window);

    expect(dropdown).toHaveStyle({
      left: "72px",
      top: "200px",
      width: "360px",
    });
  });

  it("应该在portal下拉框关闭或卸载时清理滚动和resize监听", () => {
    const addEventListenerSpy = vi.spyOn(window, "addEventListener");
    const removeEventListenerSpy = vi.spyOn(window, "removeEventListener");
    const { unmount } = setup({ dropdownPortal: true, triggerMode: "focus" });

    fireEvent.focus(screen.getByPlaceholderText("请输入水果名称"));

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      "resize",
      expect.any(Function),
    );
    expect(addEventListenerSpy).toHaveBeenCalledWith(
      "scroll",
      expect.any(Function),
      true,
    );

    fireEvent.keyDown(screen.getByPlaceholderText("请输入水果名称"), {
      key: "Escape",
    });

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "resize",
      expect.any(Function),
    );
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "scroll",
      expect.any(Function),
      true,
    );

    removeEventListenerSpy.mockClear();
    fireEvent.focus(screen.getByPlaceholderText("请输入水果名称"));
    expect(addEventListenerSpy).toHaveBeenCalledWith(
      "scroll",
      expect.any(Function),
      true,
    );

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "resize",
      expect.any(Function),
    );
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "scroll",
      expect.any(Function),
      true,
    );
  });

  it("应该能通过点击选择一个选项", () => {
    const onChangeMock = vi.fn();
    const onSelectMock = vi.fn();

    setup({
      onChange: onChangeMock,
      onSelect: onSelectMock,
    });

    const input = screen.getByPlaceholderText("请输入水果名称");
    fireEvent.change(input, { target: { value: "苹" } });

    const option = screen.getByText("苹果");
    fireEvent.click(option);

    expect(input).toHaveValue("苹果");
    expect(onChangeMock).toHaveBeenCalledWith("苹果");
    expect(onSelectMock).toHaveBeenCalledWith(mockOptions[0]);
    expect(screen.queryByText("苹果")).not.toBeInTheDocument(); // 下拉框应该关闭
  });

  it("应该能通过Escape键关闭下拉框", () => {
    setup();
    const input = screen.getByPlaceholderText("请输入水果名称");

    fireEvent.change(input, { target: { value: "果" } });
    expect(screen.getByText("苹果")).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Escape" });

    expect(screen.queryByText("苹果")).not.toBeInTheDocument();
  });

  it("应该在清空输入时清除选中状态并关闭下拉框", () => {
    setup();
    const input = screen.getByPlaceholderText("请输入水果名称");

    // 先选中一个选项
    fireEvent.change(input, { target: { value: "苹" } });
    const option = screen.getByText("苹果");
    fireEvent.click(option);

    // 清空输入
    fireEvent.change(input, { target: { value: "" } });

    // 下拉框应该关闭
    expect(screen.queryByText("苹果")).not.toBeInTheDocument();
  });

  it("应该在点击外部区域时关闭下拉框", () => {
    // 因为组件中使用了document listener，所以需要创建一个外部元素
    render(
      <div>
        <div data-testid="outside-element">Outside</div>
        <AutoComplete options={mockOptions} placeholder="请输入水果名称" />
      </div>,
    );

    const input = screen.getByPlaceholderText("请输入水果名称");
    const outsideElement = screen.getByTestId("outside-element");

    fireEvent.change(input, { target: { value: "果" } });
    expect(screen.getByText("苹果")).toBeInTheDocument();

    // 点击外部元素
    fireEvent.mouseDown(outsideElement);

    // 下拉框应该关闭
    expect(screen.queryByText("苹果")).not.toBeInTheDocument();
  });

  it("应该在输入无匹配项时不显示下拉框", () => {
    setup();
    const input = screen.getByPlaceholderText("请输入水果名称");

    fireEvent.change(input, { target: { value: "西瓜" } });

    // 没有匹配项，不应该显示下拉框
    mockOptions.forEach((option) => {
      expect(screen.queryByText(option.label)).not.toBeInTheDocument();
    });
  });

  it("应该正确接收初始值", () => {
    setup({ value: "苹果" });
    const input = screen.getByPlaceholderText("请输入水果名称");

    expect(input).toHaveValue("苹果");
  });
});
