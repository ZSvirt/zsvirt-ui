import { act, cleanup, render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { Spin } from "../../../src/components/primitive/spin";

describe("Spin 组件", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it("全屏加载结束后移除提示和指示器", () => {
    const indicator = <span>自定义加载指示器</span>;
    const { rerender } = render(
      <Spin indicator={indicator} tip="正在加载资源" />,
    );
    expect(screen.getByText("自定义加载指示器")).toBeVisible();
    expect(screen.getByText("正在加载资源")).toBeVisible();
    rerender(
      <Spin spinning={false} indicator={indicator} tip="正在加载资源" />,
    );
    expect(screen.queryByText("自定义加载指示器")).not.toBeInTheDocument();
    expect(screen.queryByText("正在加载资源")).not.toBeInTheDocument();
  });

  it("包裹内容在加载和结束后都可见，结束后移除加载提示", () => {
    const { rerender } = render(
      <Spin fullscreen={false} tip="正在加载资源">
        <button>查看资源</button>
      </Spin>,
    );
    expect(screen.getByRole("button", { name: "查看资源" })).toBeVisible();
    expect(screen.getByText("正在加载资源")).toBeVisible();
    rerender(
      <Spin spinning={false} fullscreen={false} tip="正在加载资源">
        <button>查看资源</button>
      </Spin>,
    );
    expect(screen.getByRole("button", { name: "查看资源" })).toBeVisible();
    expect(screen.queryByText("正在加载资源")).not.toBeInTheDocument();
  });

  it("达到延迟后才显示加载提示", () => {
    render(<Spin delay={500} fullscreen={false} tip="正在加载资源" />);
    expect(screen.queryByText("正在加载资源")).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(499));
    expect(screen.queryByText("正在加载资源")).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText("正在加载资源")).toBeVisible();
  });

  it("延迟期间结束加载不会在之后显示旧提示", () => {
    const { rerender } = render(<Spin delay={500} tip="正在加载资源" />);
    act(() => vi.advanceTimersByTime(250));
    rerender(<Spin spinning={false} delay={500} tip="正在加载资源" />);
    act(() => vi.advanceTimersByTime(500));
    expect(screen.queryByText("正在加载资源")).not.toBeInTheDocument();
  });
});
