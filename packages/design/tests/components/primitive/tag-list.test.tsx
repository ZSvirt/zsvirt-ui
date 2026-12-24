import {
  cleanup,
  render,
  screen,
  fireEvent,
  act,
  within,
} from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { TagList } from "../../../src/components/primitive/tag-list";

const tags = [
  { id: "1", label: "标签1" },
  { id: "2", label: "标签2" },
  { id: "3", label: "标签3" },
  { id: "4", label: "标签4" },
  { id: "5", label: "标签5" },
];

const observers = new Map<Element, ResizeObserverMock>();
let measuredWidth = 300;
class ResizeObserverMock implements ResizeObserver {
  constructor(readonly callback: ResizeObserverCallback) {}
  observe(target: Element) {
    observers.set(target, this);
  }
  unobserve(target: Element) {
    observers.delete(target);
  }
  disconnect() {
    for (const [target, observer] of observers) {
      if (observer === this) observers.delete(target);
    }
  }
}

function finishLayout() {
  act(() => vi.advanceTimersByTime(32));
}

describe("TagList 组件", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);
    measuredWidth = 300;
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(
      () => measuredWidth,
    );
    vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockReturnValue(
      document.body,
    );
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) =>
      window.setTimeout(() => callback(performance.now()), 16),
    );
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) =>
      window.clearTimeout(id),
    );
  });

  afterEach(() => {
    cleanup();
    observers.clear();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("宽度足够时显示所有标签，不显示溢出数量", () => {
    render(<TagList tags={tags} />);
    finishLayout();
    tags.forEach((tag) => expect(screen.getByText(tag.label)).toBeVisible());
    expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument();
  });

  it("空标签列表不呈现内容", () => {
    const { container } = render(<TagList tags={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("指定窄宽度时保留首个标签并显示剩余数量", () => {
    render(<TagList tags={tags} containerWidth={100} />);
    finishLayout();
    expect(screen.getByText("标签1")).toBeVisible();
    expect(screen.queryByText("标签2")).not.toBeInTheDocument();
    expect(screen.getByText("+4")).toBeVisible();
  });

  it("容器扩宽后重新展示标签并移除溢出数量", () => {
    measuredWidth = 100;
    const { container } = render(<TagList tags={tags} />);
    finishLayout();
    expect(screen.getByText("+4")).toBeVisible();
    const target = container.firstElementChild!;
    const observer = observers.get(target)!;
    act(() => {
      observer.callback(
        [{ target, contentRect: { width: 300 } } as ResizeObserverEntry],
        observer,
      );
      vi.advanceTimersByTime(32);
    });
    tags.forEach((tag) => expect(screen.getByText(tag.label)).toBeVisible());
    expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument();
  });

  it("溢出提示展示全部标签，失焦后移除提示", () => {
    render(<TagList tags={tags} containerWidth={100} />);
    finishLayout();
    const trigger = screen.getByText("+4").parentElement!;
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    fireEvent.focus(trigger);
    finishLayout();
    const tooltip = screen.getByRole("tooltip");
    tags.forEach((tag) =>
      expect(within(tooltip).getByText(tag.label)).toBeInTheDocument(),
    );
    fireEvent.blur(trigger);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("点击标签通知消费者但不触发表格行操作", () => {
    const onTagClick = vi.fn();
    const onRowClick = vi.fn();
    render(
      <div onClick={onRowClick}>
        <TagList tags={[{ id: "1", label: "标签1", onClick: onTagClick }]} />
      </div>,
    );
    finishLayout();
    fireEvent.click(screen.getByText("标签1"));
    expect(onTagClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
