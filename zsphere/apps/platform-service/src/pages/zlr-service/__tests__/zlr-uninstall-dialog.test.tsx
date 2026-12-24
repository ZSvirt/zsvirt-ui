import { fireEvent, render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import { ZlrUninstallDialog } from "../zlr-uninstall-dialog";

describe("ZlrUninstallDialog", () => {
  const onClose = vi.fn();
  const onRetry = vi.fn();
  const onConfirm = vi.fn();

  function renderDialog(stage: "blocked" | "confirm") {
    render(
      <IntlProvider locale="zh-CN" messages={{}}>
        <ZlrUninstallDialog
          stage={stage}
          taskCount={3}
          onClose={onClose}
          onRetry={onRetry}
          onConfirm={onConfirm}
        />
      </IntlProvider>,
    );
  }

  it("blocks uninstall when replication tasks exist", () => {
    vi.clearAllMocks();
    renderDialog("blocked");

    expect(screen.getByText("无法卸载ZLR服务")).toBeTruthy();
    expect(screen.getByText(/当前存在3个复制任务无法卸载/)).toBeTruthy();
    expect(screen.queryByPlaceholderText("uninstall")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "知道了" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("requires the exact confirmation word before uninstall", () => {
    vi.clearAllMocks();
    renderDialog("confirm");

    expect(screen.getByRole("heading", { name: "卸载ZLR服务" })).toBeTruthy();
    expect(screen.getByText("确认卸载ZLR服务？")).toBeTruthy();
    expect(screen.getByText(/平台将删除创建的虚拟机资源/)).toBeTruthy();
    expect(screen.getByText("uninstall").className).toContain(
      "text-danger-500",
    );
    const confirm = screen.getByRole("button", { name: "确认" });
    expect(confirm.className).toContain("bg-danger-600");
    expect(confirm.hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("uninstall"), {
      target: { value: "Uninstall" },
    });
    expect(confirm.hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("uninstall"), {
      target: { value: "uninstall" },
    });
    expect(confirm.hasAttribute("disabled")).toBe(false);
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("closes the confirmation dialog from the title bar", () => {
    vi.clearAllMocks();
    renderDialog("confirm");

    fireEvent.click(screen.getByRole("button", { name: "关闭" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
