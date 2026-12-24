import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi } from "vitest";

import { CheckboxGroup } from "../../../src/components/primitive/checkbox-group";

const items = [
  { label: "选项1", value: "option1" },
  { label: "选项2", value: "option2" },
  { label: "选项3", value: "option3" },
];

describe("CheckboxGroup 组件", () => {
  it("通过标签关联真实复选框并显示受控选中状态", () => {
    render(
      <CheckboxGroup
        items={items}
        value={["option1", "option3"]}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("checkbox", { name: "选项1" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "选项2" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "选项3" })).toBeChecked();
  });

  it("点击标签选中选项，回调保留已选值，父组件更新后反映选中状态", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <CheckboxGroup items={items} value={["option1"]} onChange={onChange} />,
    );
    fireEvent.click(screen.getByText("选项2"));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(["option1", "option2"]);
    expect(screen.getByRole("checkbox", { name: "选项2" })).not.toBeChecked();
    rerender(
      <CheckboxGroup
        items={items}
        value={["option1", "option2"]}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole("checkbox", { name: "选项2" })).toBeChecked();
  });

  it("取消选中时只移除对应值", () => {
    const onChange = vi.fn();
    render(
      <CheckboxGroup
        items={items}
        value={["option1", "option2"]}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "选项1" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(["option2"]);
  });

  it("空选择可添加首个值", () => {
    const onChange = vi.fn();
    render(<CheckboxGroup items={items} value={[]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "选项1" }));
    expect(onChange).toHaveBeenCalledWith(["option1"]);
  });

  it("空选项列表不呈现复选框", () => {
    render(<CheckboxGroup items={[]} value={[]} onChange={vi.fn()} />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("ReactNode 标签仍可命名和操作复选框", () => {
    const onChange = vi.fn();
    render(
      <CheckboxGroup
        items={[
          {
            label: (
              <span>
                自定义<strong>标签</strong>
              </span>
            ),
            value: "custom",
          },
        ]}
        value={[]}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /自定义\s*标签/ }));
    expect(onChange).toHaveBeenCalledWith(["custom"]);
  });
});
