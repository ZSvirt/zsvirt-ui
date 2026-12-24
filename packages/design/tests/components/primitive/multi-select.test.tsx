import {
  cleanup,
  render,
  screen,
  fireEvent,
  within,
} from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { MultiSelect } from "../../../src/components/primitive/multi-select";

const options = [
  { label: "选项1", value: "option1" },
  { label: "选项2", value: "option2" },
  { label: "选项3", value: "option3" },
];

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function renderSelect(initialValues: typeof options = [], onChange = vi.fn()) {
  function ControlledSelect() {
    const [selectedValues, setSelectedValues] = React.useState(initialValues);
    return (
      <MultiSelect
        options={options}
        selectedValues={selectedValues}
        onSelectedValuesChange={(values) => {
          onChange(values);
          setSelectedValues(values);
        }}
        placeholder="选择资源"
      />
    );
  }
  render(
    <IntlProvider locale="en" messages={{}}>
      <ControlledSelect />
    </IntlProvider>,
  );
  return onChange;
}

function openDropdown() {
  fireEvent.click(screen.getByLabelText("toggle dropdown"));
  return screen.getByRole("dialog");
}

describe("MultiSelect 组件", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("打开真实弹层后可以选择和取消选项，并更新已选数量", () => {
    const onChange = renderSelect();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const dialog = openDropdown();
    fireEvent.click(within(dialog).getByText("选项1"));
    expect(onChange).toHaveBeenLastCalledWith([options[0]]);
    expect(within(dialog).getByText("已选(1)")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("checkbox")[0]).toBeChecked();
    fireEvent.click(within(dialog).getByText("选项1"));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(within(dialog).getAllByRole("checkbox")[0]).not.toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("直接点击复选框只发送一次选择通知，再次点击只发送一次取消通知", () => {
    const onChange = renderSelect();
    const dialog = openDropdown();
    const checkbox = within(dialog).getAllByRole("checkbox")[0];

    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith([options[0]]);
    expect(checkbox).toBeChecked();

    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(checkbox).not.toBeChecked();
  });

  it("表单内的复选框也只发送一次选择通知", () => {
    const onChange = vi.fn();
    function FormSelect() {
      const [selectedValues, setSelectedValues] = React.useState<
        typeof options
      >([]);
      return (
        <form>
          <MultiSelect
            options={options}
            selectedValues={selectedValues}
            onSelectedValuesChange={(values) => {
              onChange(values);
              setSelectedValues(values);
            }}
            placeholder="选择资源"
          />
        </form>
      );
    }
    render(
      <IntlProvider locale="en" messages={{}}>
        <FormSelect />
      </IntlProvider>,
    );
    const dialog = openDropdown();
    fireEvent.click(within(dialog).getAllByRole("checkbox")[0]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([options[0]]);
  });

  it("全选所有选项后可以一次清空", () => {
    const onChange = renderSelect();
    const dialog = openDropdown();
    fireEvent.click(within(dialog).getByRole("button", { name: "全选" }));
    expect(onChange).toHaveBeenLastCalledWith(options);
    expect(within(dialog).getByText("已选(3)")).toBeInTheDocument();
    within(dialog)
      .getAllByRole("checkbox")
      .forEach((checkbox) => expect(checkbox).toBeChecked());
    fireEvent.click(within(dialog).getByRole("button", { name: "清空" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(within(dialog).getByText("已选(0)")).toBeInTheDocument();
  });

  it("搜索过滤真实选项，未匹配时展示空状态", () => {
    renderSelect();
    const dialog = openDropdown();
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "选项1" } });
    expect(within(dialog).getByText("选项1")).toBeInTheDocument();
    expect(within(dialog).queryByText("选项2")).not.toBeInTheDocument();
    expect(within(dialog).queryByText("选项3")).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: "不存在的选项" } });
    expect(within(dialog).getByText("暂无数据")).toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("键盘选择过滤后的选项，选择后清空查询", () => {
    const onChange = renderSelect();
    openDropdown();
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "选项2" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith([options[1]]);
    expect(input).toHaveValue("");
    expect(
      within(screen.getByRole("dialog")).getByText("已选(1)"),
    ).toBeInTheDocument();
  });

  it("关闭标签只移除对应选项，不打开弹层", () => {
    const onChange = renderSelect([options[0], options[1]]);
    // 标签关闭图标目前没有可访问名称。
    const tag = screen.getByText("选项1").parentElement!;
    fireEvent.click(tag.querySelector("svg")!);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([options[1]]);
    expect(screen.queryByText("选项1")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("空查询按退格键移除最后一个已选值", () => {
    const onChange = renderSelect([options[0], options[1]]);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Backspace" });
    expect(onChange).toHaveBeenCalledWith([options[0]]);
    expect(screen.queryByText("选项2")).not.toBeInTheDocument();
    expect(screen.getByText("选项1")).toBeInTheDocument();
  });

  it("按 Escape 关闭真实弹层", () => {
    renderSelect();
    openDropdown();
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
