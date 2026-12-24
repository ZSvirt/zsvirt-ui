import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi } from "vitest";

import { InputNumber } from "../../../src/components/primitive/input-number";

function ControlledNumber({
  initialValue = 5,
  min = 1,
  max = 10,
  step = 1,
  controls = true,
}: {
  initialValue?: number | "";
  min?: number;
  max?: number;
  step?: number;
  controls?: boolean;
}) {
  const [value, setValue] = React.useState<number | "">(initialValue);
  return (
    <InputNumber
      aria-label="数量"
      value={value}
      onValueChange={setValue}
      min={min}
      max={max}
      step={step}
      controls={controls}
    />
  );
}

const getInput = () => screen.getByRole("textbox", { name: "数量" });

describe("InputNumber 组件", () => {
  it("输入数字后消费者收到新值", () => {
    const onValueChange = vi.fn();
    render(
      <InputNumber aria-label="数量" value={5} onValueChange={onValueChange} />,
    );
    expect(getInput()).toHaveValue("5");
    fireEvent.change(getInput(), { target: { value: "10" } });
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(10);
  });

  it.each(["abc", "", "Infinity"])("输入 %s 时通知消费者清空值", (text) => {
    const onValueChange = vi.fn();
    render(
      <InputNumber aria-label="数量" value={5} onValueChange={onValueChange} />,
    );
    fireEvent.change(getInput(), { target: { value: text } });
    expect(onValueChange).toHaveBeenCalledWith("");
  });

  it("保留输入中的小数点，完成小数后发送数值", () => {
    const onValueChange = vi.fn();
    render(
      <InputNumber aria-label="数量" value={5} onValueChange={onValueChange} />,
    );
    fireEvent.change(getInput(), { target: { value: "5." } });
    expect(onValueChange).toHaveBeenLastCalledWith("5.");
    fireEvent.change(getInput(), { target: { value: "5.5" } });
    expect(onValueChange).toHaveBeenLastCalledWith(5.5);
  });

  it("键盘上下箭头按步长增减并更新显示值", () => {
    render(<ControlledNumber step={0.5} />);
    fireEvent.keyDown(getInput(), { key: "ArrowUp" });
    expect(getInput()).toHaveValue("5.5");
    fireEvent.keyDown(getInput(), { key: "ArrowDown" });
    expect(getInput()).toHaveValue("5");
  });

  it("到达最大值后继续增加不超出边界", () => {
    render(<ControlledNumber initialValue={9} />);
    fireEvent.keyDown(getInput(), { key: "ArrowUp" });
    expect(getInput()).toHaveValue("10");
    fireEvent.keyDown(getInput(), { key: "ArrowUp" });
    expect(getInput()).toHaveValue("10");
  });

  it("到达最小值后继续减少不超出边界", () => {
    render(<ControlledNumber initialValue={2} />);
    fireEvent.keyDown(getInput(), { key: "ArrowDown" });
    expect(getInput()).toHaveValue("1");
    fireEvent.keyDown(getInput(), { key: "ArrowDown" });
    expect(getInput()).toHaveValue("1");
  });

  it("空值开始增量操作时使用最小值", () => {
    render(<ControlledNumber initialValue="" min={3} />);
    fireEvent.keyDown(getInput(), { key: "ArrowUp" });
    expect(getInput()).toHaveValue("3");
  });

  it("关闭鼠标控件时仍支持键盘调节", () => {
    render(<ControlledNumber controls={false} />);
    fireEvent.keyDown(getInput(), { key: "ArrowUp" });
    expect(getInput()).toHaveValue("6");
  });

  it("禁用的输入框不可编辑", () => {
    render(
      <InputNumber
        aria-label="数量"
        value={5}
        onValueChange={vi.fn()}
        disabled
      />,
    );
    expect(getInput()).toBeDisabled();
    expect(getInput()).toHaveValue("5");
  });
});
