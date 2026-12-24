import { fireEvent, render, screen } from "@testing-library/react";
import zhCN from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import TreeViewName from "../tree-view-name";
import { LeftNavType, NavView } from "../types";

vi.mock("@zstack/zsphere-components", () => ({
  useAuth: () => ({ hasAuth: () => true }),
}));

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal("ResizeObserver", ResizeObserverMock);

const renderTreeViewName = (
  leftNav: LeftNavType,
  onNavViewChange = vi.fn(),
) => {
  render(
    <IntlProvider locale="zh-CN" defaultLocale="en" messages={zhCN}>
      <TreeViewName
        leftNav={leftNav}
        navView={NavView.Resource}
        onNavViewChange={onNavViewChange}
      />
    </IntlProvider>,
  );

  return { onNavViewChange };
};

describe("TreeViewName", () => {
  it("switches the host view", () => {
    const { onNavViewChange } = renderTreeViewName(LeftNavType.ClusterHost);
    const groupTab = screen.getByRole("tab", { name: "分组视图" });

    fireEvent.click(groupTab);

    expect(onNavViewChange).toHaveBeenCalledWith(NavView.Group);
  });

  it("switches the template view", () => {
    const { onNavViewChange } = renderTreeViewName(LeftNavType.TemplateVm);
    const templateTab = screen.getByRole("tab", { name: "模板文件" });

    fireEvent.click(templateTab);

    expect(onNavViewChange).toHaveBeenCalledWith(NavView.Template);
  });

  it("shows the network title without network type tabs", () => {
    renderTreeViewName(LeftNavType.Network);
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByText("网络资源")).toBeTruthy();
  });
});
