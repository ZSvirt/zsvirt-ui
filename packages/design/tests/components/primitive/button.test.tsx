import { fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, it, expect, vi } from "vitest";
import "@testing-library/jest-dom";
import { Button } from "../../../src/components/primitive/button";

describe("Button", () => {
  it("原生按钮禁用时不执行操作，恢复后可以执行", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button disabled onClick={onClick}>
        提交
      </Button>,
    );
    fireEvent.click(screen.getByRole("button", { name: "提交" }));
    expect(onClick).not.toHaveBeenCalled();

    rerender(<Button onClick={onClick}>提交</Button>);
    fireEvent.click(screen.getByRole("button", { name: "提交" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("使用asChild属性时应该正确渲染子元素", () => {
    render(
      <Button asChild>
        <a href="https://example.com">链接按钮</a>
      </Button>,
    );

    const link = screen.getByRole("link", { name: "链接按钮" });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "https://example.com");
  });

  it("asChild 带图标时保留子链接并合并事件和两个引用", () => {
    const events: string[] = [];
    const buttonRef = React.createRef<HTMLButtonElement>();
    const linkRef = React.createRef<HTMLAnchorElement>();
    render(
      <Button
        asChild
        ref={buttonRef}
        icon={<span aria-hidden="true">I</span>}
        className="button-custom"
        onClick={() => events.push("button")}
      >
        <a
          href="#details"
          ref={linkRef}
          className="link-custom"
          onClick={() => events.push("link")}
        >
          详情
        </a>
      </Button>,
    );

    const link = screen.getByRole("link", { name: "详情" });
    expect(link).toHaveAttribute("href", "#details");
    expect(link).toHaveClass("button-custom", "link-custom");
    expect(buttonRef.current).toBe(link);
    expect(linkRef.current).toBe(link);
    fireEvent.click(link);
    expect(events).toEqual(["link", "button"]);
  });

  it("asChild loading 时禁用实际子按钮，结束 loading 后恢复操作", () => {
    const onClick = vi.fn();
    const ref = React.createRef<HTMLButtonElement>();
    const { rerender } = render(
      <Button asChild loading ref={ref}>
        <button onClick={onClick}>提交</button>
      </Button>,
    );

    const button = screen.getByRole("button", { name: "提交" });
    expect(ref.current).toBe(button);
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();

    rerender(
      <Button asChild ref={ref}>
        <button onClick={onClick}>提交</button>
      </Button>,
    );
    expect(screen.getByRole("button", { name: "提交" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "提交" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
