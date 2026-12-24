import type * as ApolloClient from "@apollo/client";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import type { PlatformServiceCardState } from "../../all-services/types";
import { PlatformServiceOverviewLayout } from "../../components/platform-service-overview-layout";

vi.mock("@apollo/client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApolloClient>();

  return {
    ...actual,
    useQuery: vi.fn(),
  };
});

vi.mock("@zstack/zsphere-components", () => {
  function renderNode(
    node: (props: { collapsed?: boolean }) => ReactNode,
    key: string,
  ) {
    return <div key={key}>{node({ collapsed: false })}</div>;
  }

  return {
    DraggableCard: ({
      children,
      title,
    }: {
      children?: ReactNode;
      title: ReactNode;
    }) => (
      <section>
        <h2>{title}</h2>
        {children}
      </section>
    ),
    Header: {
      List: () => null,
    },
    List: ({
      list,
    }: {
      list: Array<{ label: ReactNode; value: ReactNode }>;
    }) => (
      <dl>
        {list.map((item, index) => (
          <div key={index}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    ),
    ResponsiveDndCardsLayout: ({
      dataSet,
    }: {
      dataSet: Record<
        string,
        { node: (props: { collapsed?: boolean }) => ReactNode }
      >;
    }) => (
      <div>
        {Object.entries(dataSet).map(([key, item]) =>
          renderNode(item.node, key),
        )}
      </div>
    ),
    State: ({ name }: { name: string }) => <span>{name}</span>,
  };
});

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogWeakP1: () => null,
  DialogWeak: () => null,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => vi.fn(),
}));

vi.mock("zsv_resource_shared/vm/mf-index", () => {
  throw new Error("VM remote unavailable");
});

describe("ZCenterServicePage", () => {
  it("does not require the VM remote while loading the overview module", async () => {
    const module = await import("../index");

    expect(module.default).toBeTruthy();
  });

  it("binds overview go-to and shutdown actions and formats deploy time", () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const onCheckHealth = vi.fn();
    const onRefresh = vi.fn();
    const onShutdown = vi.fn();
    const onUndeploy = vi.fn();
    const service: PlatformServiceCardState = {
      serviceType: "ZCenter",
      name: "ZCenter Service",
      description: "ZCenter service",
      status: "deployed",
      healthStatus: "Healthy",
      entryPath:
        "/virtualization-platform-service/all-services?service=ZCenter",
      overviewPath: "/virtualization-platform-service/zcenter-service",
      updatedAt: "Jul 16, 2026 2:53:34 PM",
    };

    render(
      <IntlProvider
        locale="zh-CN"
        messages={{
          "platformService.action.goTo": "前往",
          "platformService.action.checkHealth": "检查健康",
          "platformService.action.shutdown": "关机",
          refresh: "刷新",
          "platformService.overview.configInfo": "配置信息",
          "platformService.overview.field.deployTime": "部署时间",
          "platformService.overview.serviceInfo": "服务信息",
          "platformService.overview.zcenter.banner":
            "当前平台已由 ZCenter 管理平台统一纳管。",
        }}
      >
        <PlatformServiceOverviewLayout
          service={service}
          serviceType="ZCenter"
          vmConfig={{ ipAddress: "172.26.56.74", state: "Running" }}
          onCheckHealth={onCheckHealth}
          onRefresh={onRefresh}
          onShutdown={onShutdown}
          onUndeploy={onUndeploy}
        />
      </IntlProvider>,
    );

    expect(screen.getByText("2026-07-16 14:53:34")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "刷新" }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onCheckHealth).not.toHaveBeenCalled();

    expect(screen.queryByRole("button", { name: "检查健康" })).toBeNull();
    expect(onCheckHealth).not.toHaveBeenCalled();
    expect(onRefresh).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "前往" }));
    expect(openSpy).toHaveBeenCalledWith(
      "http://172.26.56.74:8100",
      "_blank",
      "noopener,noreferrer",
    );

    fireEvent.click(screen.getByRole("button", { name: "关机" }));
    expect(onShutdown).toHaveBeenCalledTimes(1);
    expect(onUndeploy).not.toHaveBeenCalled();

    openSpy.mockRestore();
  });

  it("shows the start action when the platform service VM is stopped", () => {
    const onCheckHealth = vi.fn();
    const onRefresh = vi.fn();
    const onStart = vi.fn();
    const onUndeploy = vi.fn();
    const service: PlatformServiceCardState = {
      serviceType: "ZCenter",
      name: "ZCenter Service",
      description: "ZCenter service",
      status: "deployed",
      healthStatus: "Healthy",
      entryPath:
        "/virtualization-platform-service/all-services?service=ZCenter",
      overviewPath: "/virtualization-platform-service/zcenter-service",
    };

    render(
      <IntlProvider
        locale="zh-CN"
        messages={{
          disabled: "停用",
          "power.on": "开机",
          "platformService.overview.configInfo": "配置信息",
          "platformService.overview.serviceInfo": "服务信息",
          "platformService.overview.zcenter.banner":
            "当前平台已由 ZCenter 管理平台统一纳管。",
        }}
      >
        <PlatformServiceOverviewLayout
          service={service}
          serviceType="ZCenter"
          vmConfig={{ state: "Stopped" }}
          onCheckHealth={onCheckHealth}
          onRefresh={onRefresh}
          onStart={onStart}
          onUndeploy={onUndeploy}
        />
      </IntlProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "开机" }));

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "关机" })).toBeNull();
  });
});
