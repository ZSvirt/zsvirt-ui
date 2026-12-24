import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { Badge, BadgeDot } from "../src/components/primitive/badge";

describe("Badge", () => {
  describe("基础功能", () => {
    it("应该正确渲染数字", () => {
      render(<Badge count={5} />);
      expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("应该正确渲染字符串", () => {
      render(<Badge count="+188" />);
      expect(screen.getByText("+188")).toBeInTheDocument();
    });

    it("应该正确渲染 children", () => {
      render(<Badge>自定义内容</Badge>);
      expect(screen.getByText("自定义内容")).toBeInTheDocument();
    });

    it("children 优先级应该高于 count", () => {
      render(<Badge count={5}>自定义内容</Badge>);
      expect(screen.getByText("自定义内容")).toBeInTheDocument();
      expect(screen.queryByText("5")).not.toBeInTheDocument();
    });
  });

  describe("最大值限制", () => {
    it("应该在数字超过最大值时显示 max+", () => {
      render(<Badge count={100} max={99} />);
      expect(screen.getByText("99+")).toBeInTheDocument();
    });

    it("应该在数字等于最大值时显示原数字", () => {
      render(<Badge count={99} max={99} />);
      expect(screen.getByText("99")).toBeInTheDocument();
    });

    it("应该在数字小于最大值时显示原数字", () => {
      render(<Badge count={50} max={99} />);
      expect(screen.getByText("50")).toBeInTheDocument();
    });

    it("应该使用默认最大值 99", () => {
      render(<Badge count={100} />);
      expect(screen.getByText("99+")).toBeInTheDocument();
    });
  });

  describe("圆点模式", () => {
    it("应该在圆点模式下不显示内容", () => {
      const { container } = render(<Badge dot count={5} />);
      expect(container.textContent).toBe("");
    });
  });

  describe("空状态", () => {
    it("当没有 count 和 children 且不是圆点模式时不应该渲染", () => {
      const { container } = render(<Badge />);
      expect(container.firstChild).toBeNull();
    });

    it("当 count 为 0 时应该渲染", () => {
      render(<Badge count={0} />);
      expect(screen.getByText("0")).toBeInTheDocument();
    });
  });
});

describe("BadgeDot", () => {
  it("圆点不显示 children 内容", () => {
    render(<BadgeDot>不应显示的内容</BadgeDot>);
    expect(screen.queryByText("不应显示的内容")).not.toBeInTheDocument();
  });
});
