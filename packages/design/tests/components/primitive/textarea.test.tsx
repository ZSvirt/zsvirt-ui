import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi } from "vitest";

import { Textarea } from "../../../src/components/primitive/textarea";

describe("Textarea 组件", () => {
  it.each([
    ["测试内容", "4/256"],
    ["这是一段长文本测试", "9/256"],
    [undefined, "0/256"],
    ["", "0/256"],
  ])("值 %s 呈现正确字符统计 %s", (value, count) => {
    render(<Textarea aria-label="描述" value={value} onChange={vi.fn()} />);
    expect(screen.getByRole("textbox", { name: "描述" })).toHaveValue(
      value ?? "",
    );
    expect(screen.getByText(count)).toBeVisible();
  });

  it("输入和清空内容同步更新消费者值及字符统计", () => {
    const onChange = vi.fn();
    function ControlledTextarea() {
      const [value, setValue] = React.useState("测试内容");
      return (
        <Textarea
          aria-label="描述"
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setValue(event.target.value);
          }}
        />
      );
    }
    render(<ControlledTextarea />);
    const textarea = screen.getByRole("textbox", { name: "描述" });
    fireEvent.change(textarea, { target: { value: "更新后的内容" } });
    expect(onChange).toHaveBeenLastCalledWith("更新后的内容");
    expect(textarea).toHaveValue("更新后的内容");
    expect(screen.getByText("6/256")).toBeVisible();
    fireEvent.change(textarea, { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith("");
    expect(screen.getByText("0/256")).toBeVisible();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("关闭字符统计不影响编辑内容", () => {
    const onChange = vi.fn();
    render(
      <Textarea
        aria-label="描述"
        value="测试内容"
        onChange={onChange}
        showCount={false}
      />,
    );
    expect(screen.queryByText(/\/256$/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "描述" }), {
      target: { value: "新内容" },
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("禁用状态保持当前值", () => {
    render(
      <Textarea
        aria-label="描述"
        value="测试内容"
        onChange={vi.fn()}
        disabled
      />,
    );
    const textarea = screen.getByRole("textbox", { name: "描述" });
    expect(textarea).toBeDisabled();
    expect(textarea).toHaveValue("测试内容");
  });
});
