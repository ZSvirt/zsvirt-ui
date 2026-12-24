import { act, fireEvent, render, screen, within } from "@testing-library/react";
import {
  createElement,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { L2Network } from "@zstack/zsphere-types/graphql";
import type { INetworkTopoProps } from "./graph/type";

const testState = vi.hoisted(() => {
  const resourceRelationsDocument = Symbol("resourceRelations");

  return {
    queryResult: {
      data: {} as Record<string, unknown>,
      error: undefined as Error | undefined,
      loading: false,
      refetch: vi.fn(),
    },
    virtualizationResourceModule: {
      default: () => null,
      resourceRelations: resourceRelationsDocument,
      useDetailStore: () => ({ setDetail: vi.fn(), setVisible: vi.fn() }),
    },
  };
});

vi.mock("@apollo/client", () => ({
  useQuery: () => testState.queryResult,
}));

vi.mock("@zstack/design", () => ({
  Button: ({
    children,
    type,
    variant: _variant,
    ...props
  }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) => {
    const buttonTagName = "button";

    return createElement(buttonTagName, { ...props, type }, children);
  },
}));

vi.mock(
  "@zstack/virtualization-resource/src/pages/physical-nic/detail",
  () => testState.virtualizationResourceModule,
);

vi.mock(
  "@zstack/virtualization-resource/src/pages/physical-nic/hooks",
  // Vitest 会把 virtualization-resource 子路径统一映射到同一 stub，两个边界需共享兼容导出。
  () => testState.virtualizationResourceModule,
);

vi.mock("@zstack/zsphere-components", () => ({
  Constant: () => null,
  Link: { Detail: ({ children }: { children?: ReactNode }) => children },
  useAuth: () => ({ hasAuth: () => false }),
  WebTerminalConfirmModal: () => null,
}));

vi.mock("@zstack/zsphere-constant", () => ({
  ConstantEnum: { DOWN: "Down", UP: "Up" },
  ConstantType: {
    HostState: "HostState",
    HostStatus: "HostStatus",
    NicState: "NicState",
  },
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  Alert: ({
    children,
    extraAction,
    role,
  }: {
    children?: ReactNode;
    extraAction?: ReactNode;
    role?: string;
  }) => (
    <div role={role}>
      {children}
      {extraAction}
    </div>
  ),
  Empty: ({ description }: { description?: ReactNode }) => description,
  Spinner: () => <div>Loading</div>,
}));

vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: () => ({ zopsSupportable: false }),
}));

vi.mock("@zstack/zsphere-types", () => ({
  HostStatus: { Connected: "Connected" },
  LeftNavType: {
    BareMetal: "BareMetal",
    ClusterHost: "ClusterHost",
    Network: "Network",
  },
}));

vi.mock("antd", () => ({
  Space: ({ children }: { children?: ReactNode }) => children,
}));

vi.mock("./graph", () => ({
  default: ({
    feedback,
    dataSource,
    customTooltipContent,
  }: INetworkTopoProps) => (
    <div data-testid="network-topology-graph">
      <div data-testid="network-topo-container">{feedback}</div>
      {dataSource
        ?.filter((node) => node.resourceType === "l3")
        .map((node) => (
          <div key={node.id}>{customTooltipContent?.(node)}</div>
        ))}
    </div>
  ),
}));

import NetworkTopo from "./index";

describe("NetworkTopo query feedback", () => {
  beforeEach(() => {
    testState.queryResult = {
      data: {},
      error: undefined,
      loading: false,
      refetch: vi.fn(),
    };
  });

  it("renders a focusable Retry button and consumes a rejected refetch", async () => {
    const refetch = vi.fn().mockRejectedValue(new Error("refetch failed"));
    testState.queryResult = {
      data: {},
      error: new Error("query failed"),
      loading: false,
      refetch,
    };

    render(
      <IntlProvider locale="en">
        <NetworkTopo current={{ uuid: "l2-1" } as never} />
      </IntlProvider>,
    );

    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry.getAttribute("type")).toBe("button");
    retry.focus();
    expect(document.activeElement).toBe(retry);

    fireEvent.click(retry);
    await act(async () => {
      await Promise.resolve();
    });

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("keeps the same graph mounted and exposes retry when refetch fails", async () => {
    const data = {
      resourceRelations: {
        nodes: [{ id: "l2-1", resourceType: "l2" }],
      },
    };
    const refetch = vi.fn().mockResolvedValue({ data });
    testState.queryResult = {
      data,
      error: undefined,
      loading: false,
      refetch,
    };

    const { rerender } = render(
      <NetworkTopo current={{ uuid: "l2-1" } as never} />,
      {
        wrapper: ({ children }) => (
          <IntlProvider locale="en">{children}</IntlProvider>
        ),
      },
    );
    const graph = screen.getByTestId("network-topology-graph");

    testState.queryResult = {
      data,
      error: new Error("refetch failed"),
      loading: false,
      refetch,
    };
    rerender(<NetworkTopo current={{ uuid: "l2-1" } as never} />);

    expect(screen.getByTestId("network-topology-graph")).toBe(graph);
    const graphContainer = within(graph).getByTestId("network-topo-container");
    expect(within(graphContainer).getByRole("alert")).toBeTruthy();

    fireEvent.click(
      within(graphContainer).getByRole("button", { name: "Retry" }),
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

it.each([
  [200, "200"],
  [0, "None"],
] as const)(
  "shows the VLAN ID %s in the port-group tooltip",
  (vlanId, value) => {
    testState.queryResult = {
      loading: false,
      error: undefined,
      refetch: vi.fn(),
      data: {
        resourceRelations: {
          nodes: [
            {
              id: "port-group",
              resourceType: "l3",
              detail: {
                uuid: "port-group",
                name: "Test port group",
                vlanId,
                vmCount: 1,
              },
            },
          ],
        },
      },
    };
    const current = { uuid: "switch" } as L2Network;

    render(
      <IntlProvider locale="en">
        <NetworkTopo current={current} />
      </IntlProvider>,
    );

    const identifier = screen.getByText("VLAN ID:").parentElement;
    expect(identifier?.textContent).toBe(`VLAN ID:${value}`);
  },
);
