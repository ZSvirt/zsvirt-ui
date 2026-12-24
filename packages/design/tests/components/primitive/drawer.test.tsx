import { render, screen, fireEvent, within } from "@testing-library/react";
import React from "react";
import { describe, it, expect, vi } from "vitest";

import {
  Drawer,
  DrawerTitle,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
} from "../../../src/components/primitive/drawer";

const content = (
  <>
    <DrawerHeader closeIcon={<button type="button">关闭抽屉</button>}>
      <DrawerTitle>资源详情</DrawerTitle>
    </DrawerHeader>
    <DrawerBody>
      <button type="button">内容操作</button>
    </DrawerBody>
    <DrawerFooter>
      <button type="button">底部操作</button>
    </DrawerFooter>
  </>
);

describe("Drawer 组件", () => {
  it("open 控制真实弹层及内容挂载", () => {
    const setOpen = vi.fn();
    const { rerender } = render(
      <Drawer open={false} setOpen={setOpen} aria-describedby={undefined}>
        {content}
      </Drawer>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    rerender(
      <Drawer open setOpen={setOpen} aria-describedby={undefined}>
        {content}
      </Drawer>,
    );
    const dialog = screen.getByRole("dialog", { name: "资源详情" });
    expect(
      within(dialog).getByRole("button", { name: "内容操作" }),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("button", { name: "底部操作" }),
    ).toBeVisible();
    rerender(
      <Drawer open={false} setOpen={setOpen} aria-describedby={undefined}>
        {content}
      </Drawer>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("点击遮罩请求关闭，点击内容和底部操作不会关闭", () => {
    const setOpen = vi.fn();
    render(
      <Drawer open setOpen={setOpen} aria-describedby={undefined}>
        {content}
      </Drawer>,
    );
    fireEvent.click(screen.getByRole("button", { name: "内容操作" }));
    fireEvent.click(screen.getByRole("button", { name: "底部操作" }));
    expect(setOpen).not.toHaveBeenCalled();

    const mask = document.querySelector("[data-overlay-mask]");
    expect(mask).not.toBeNull();
    fireEvent.click(mask!);
    expect(setOpen).toHaveBeenCalledTimes(1);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it("头部关闭操作同时通知消费者和请求关闭", () => {
    const setOpen = vi.fn();
    const onClose = vi.fn();
    render(
      <Drawer open setOpen={setOpen} aria-describedby={undefined}>
        <DrawerHeader
          onClose={onClose}
          closeIcon={<button type="button">关闭抽屉</button>}
        >
          <DrawerTitle>资源详情</DrawerTitle>
        </DrawerHeader>
      </Drawer>,
    );
    fireEvent.click(screen.getByRole("button", { name: "关闭抽屉" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(setOpen).toHaveBeenCalledTimes(1);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it("closable=false 不呈现自定义关闭操作", () => {
    render(
      <Drawer open setOpen={vi.fn()} aria-describedby={undefined}>
        <DrawerHeader
          closable={false}
          closeIcon={<button type="button">关闭抽屉</button>}
        >
          <DrawerTitle>资源详情</DrawerTitle>
        </DrawerHeader>
      </Drawer>,
    );
    expect(
      screen.queryByRole("button", { name: "关闭抽屉" }),
    ).not.toBeInTheDocument();
  });
});
