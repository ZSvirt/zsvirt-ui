import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { describe, it, expect, vi, afterEach } from "vitest";

import { ImageReader } from "../../../src/components/primitive/image-reader";

function renderReader(onClose?: () => void, src = "test-image.jpg") {
  return render(
    <IntlProvider locale="en" messages={{}}>
      <ImageReader src={src} onClose={onClose} />
    </IntlProvider>,
  );
}

function getImage() {
  // 当前图片 alt 为空，没有可访问名称。
  const image = document.querySelector("img");
  expect(image).not.toBeNull();
  return image!;
}

describe("图片查看器组件", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("空 src 不呈现查看器", () => {
    const { container } = renderReader(undefined, "");
    expect(container).toBeEmptyDOMElement();
  });

  it("显示指定图片，放大和缩小更新缩放百分比", () => {
    renderReader();
    expect(getImage()).toHaveAttribute("src", "test-image.jpg");
    expect(screen.getByText("100%")).toBeVisible();
    fireEvent.click(screen.getByTestId("imageReader-zoomIn"));
    expect(screen.getByText("120%")).toBeVisible();
    fireEvent.click(screen.getByTestId("imageReader-zoomOut"));
    expect(screen.getByText("96%")).toBeVisible();
  });

  it("加载后的图片尺寸随缩放变化，适应窗口操作重置比例", () => {
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    renderReader();
    const image = getImage();
    Object.defineProperties(image, {
      offsetWidth: { configurable: true, value: 600 },
      offsetHeight: { configurable: true, value: 400 },
    });
    fireEvent.load(image);
    expect(image).toHaveStyle({ width: "600px", height: "400px" });
    fireEvent.click(screen.getByTestId("imageReader-zoomIn"));
    expect(image).toHaveStyle({ width: "720px", height: "480px" });
    fireEvent.click(screen.getByTestId("imageReader-adapt"));
    expect(screen.getByText("100%")).toBeVisible();
    expect(image).toHaveStyle({ width: "600px", height: "400px" });
  });

  it("达到最大和最小比例后禁用对应缩放按钮", () => {
    renderReader();
    const zoomIn = screen.getByTestId("imageReader-zoomIn");
    const zoomOut = screen.getByTestId("imageReader-zoomOut");
    for (let i = 0; i < 20; i++) fireEvent.click(zoomIn);
    expect(screen.getByText("1000%")).toBeVisible();
    expect(zoomIn).toBeDisabled();
    for (let i = 0; i < 30; i++) fireEvent.click(zoomOut);
    expect(screen.getByText("5%")).toBeVisible();
    expect(zoomOut).toBeDisabled();
  });

  it("关闭操作调用消费者回调", () => {
    const onClose = vi.fn();
    renderReader(onClose);
    // 关闭按钮尚无可访问名称，位于三个缩放按钮之后。
    fireEvent.click(screen.getAllByRole("button")[3]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("拖动改变图片滚动位置，松开后不再移动", () => {
    renderReader();
    const viewport = getImage().parentElement!;
    viewport.scrollLeft = 50;
    viewport.scrollTop = 60;
    fireEvent.mouseDown(viewport, { clientX: 100, clientY: 100 });
    fireEvent.mouseMove(viewport, { clientX: 120, clientY: 130 });
    expect(viewport.scrollLeft).toBe(30);
    expect(viewport.scrollTop).toBe(30);
    fireEvent.mouseUp(viewport);
    fireEvent.mouseMove(viewport, { clientX: 150, clientY: 150 });
    expect(viewport.scrollLeft).toBe(30);
    expect(viewport.scrollTop).toBe(30);
  });
});
