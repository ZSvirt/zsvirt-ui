import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi } from "vitest";

import { Tag } from "../../../src/components/primitive/tag";

describe("Tag 组件", () => {
  it("点击关闭通知消费者，消费者移除标签", () => {
    const onClose = vi.fn();
    function ClosableTag() {
      const [visible, setVisible] = React.useState(true);
      return visible ? (
        <Tag
          closable
          data-testid="tag"
          onClose={() => {
            onClose();
            setVisible(false);
          }}
        >
          资源标签
        </Tag>
      ) : null;
    }
    render(<ClosableTag />);
    // 默认关闭图标目前没有可访问角色或名称。
    fireEvent.click(screen.getByTestId("tag").querySelector("svg")!);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("资源标签")).not.toBeInTheDocument();
  });

  it("点击可交互标签不会冒泡触发表格行操作", () => {
    const onTagClick = vi.fn();
    const onRowClick = vi.fn();
    render(
      <div onClick={onRowClick}>
        <Tag onClick={onTagClick}>资源标签</Tag>
      </div>,
    );
    fireEvent.click(screen.getByText("资源标签"));
    expect(onTagClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
