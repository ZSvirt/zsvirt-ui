import type { gql as apolloGql } from "@apollo/client";
import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { BrowserRouter, useLocation } from "react-router";
import { Subject } from "rxjs";
import { vi } from "vitest";

import ResourceTree from "..";
import SelectLeftNav from "../../select-left-nav";
import { getTreeStatus } from "../hooks/use-persist-tree-state";
import { LeftNavType, VirRscTreeType } from "../types";

vi.mock("@zstack/zsphere-hooks", () => ({
  useBaremetalLicenseCheck: () => false,
}));

vi.mock("@zstack/zsphere-config", () => ({
  getMenuTree: () => [
    {
      key: "virtualization.resource",
      i18nKey: "resource",
      name: "Resources",
      children: [
        { key: LeftNavType.Network, i18nKey: "networks", name: "Networks" },
        { key: LeftNavType.ClusterHost, i18nKey: "hosts", name: "Hosts" },
      ],
    },
  ],
}));

vi.mock("@zstack/design", () => ({
  Alert: ({ children, role }: HTMLAttributes<HTMLDivElement>) => (
    <div role={role}>{children}</div>
  ),
  Button: ({
    children,
    disabled,
    onClick,
  }: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
  Tooltip: ({ children }: { children?: ReactNode }) => children,
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-components", () => ({
  Input: (props: { placeholder?: string }) => (
    <input placeholder={props.placeholder} />
  ),
  Spin: ({ children }: { children?: ReactNode }) => children,
  useAuth: () => ({ hasAuth: () => false }),
  useCommandInfo: () => undefined,
  useRegisterCommand: () => [vi.fn()],
}));
vi.mock("@zstack/zsphere-platform-store", () => {
  const state = { resourceTreeSettings: {}, setCurrentResource: vi.fn() };
  return {
    toResourceTreeQueryVariables: () => ({}),
    useVirtualizationResourceStore: (select: (s: typeof state) => unknown) =>
      select(state),
  };
});
vi.mock("../components/tree", () => ({ default: { Tree: () => null } }));
vi.mock("../../../gql/tree.gql", async () => {
  const { gql } = await vi.importActual<{ gql: typeof apolloGql }>(
    "@apollo/client",
  );
  return {
    getClusterHostTree: gql`
      query ClusterHost {
        clusterHostTreeList {
          list
        }
      }
    `,
    getNetworkTree: gql`
      query Network {
        networkTreeList {
          list
        }
      }
    `,
  };
});

function Layout() {
  const { pathname, search } = useLocation();
  const activeKey = new URLSearchParams(search).get("leftnav") as LeftNavType;
  return (
    <>
      <SelectLeftNav activeKey={activeKey} parentResizing={false} />
      <ResourceTree activeKey={activeKey} />
      <output data-testid="route">
        {pathname}
        {search}
      </output>
    </>
  );
}

const networkSearch = `leftnav=${LeftNavType.Network}&navView=resource`;
const networkRoot = `/virtualization-resource/root-node/detail?uuid=-1&${networkSearch}`;
const flatNetworkUrl = `/virtualization-resource/l2-network/detail?uuid=flat-switch&${networkSearch}`;
const flatSwitch = {
  key: "flat-switch",
  name: "Flat switch",
  resourceType: "l2-network",
  isLeaf: true,
};

function openNetworkTree(url: string, failFirstRequest = false) {
  vi.stubGlobal("g_action_subscribe", new Subject());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  let networkRequests = 0;
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      ({ operationName }) =>
        new Observable((observer) => {
          void Promise.resolve().then(() => {
            if (operationName === "Network") {
              if (++networkRequests === 1 && failFirstRequest) {
                observer.error(new Error("network tree unavailable"));
                return;
              }
              observer.next({
                data: { networkTreeList: { list: [flatSwitch] } },
              });
            } else if (operationName === "ClusterHost") {
              observer.next({ data: { clusterHostTreeList: { list: [] } } });
            } else {
              observer.error(new Error(`Unexpected query: ${operationName}`));
              return;
            }
            observer.complete();
          });
        }),
    ),
  });
  window.history.replaceState(null, "", url);
  render(
    <ApolloProvider client={client}>
      <IntlProvider locale="en">
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      </IntlProvider>
    </ApolloProvider>,
  );
}

describe("network tree navigation", () => {
  let previousUrl: string;

  beforeEach(() => {
    previousUrl = window.location.href;
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    window.history.replaceState(null, "", previousUrl);
    vi.unstubAllGlobals();
  });

  it("returns a removed ZNS switch link to the ordinary network root", async () => {
    openNetworkTree(
      `/virtualization-resource/l2-network/detail?uuid=removed-switch&${networkSearch}&networkKind=ZNS`,
    );

    await waitFor(() => {
      expect(screen.getByTestId("route").textContent).toBe(networkRoot);
      expect(getTreeStatus({ key: VirRscTreeType.Network }).selectedKey).toBe(
        "-1",
      );
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("keeps a flat network deep link on query failure and restores it after retry and menu navigation", async () => {
    openNetworkTree(flatNetworkUrl, true);

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Data Query Failed",
    );
    expect(screen.getByTestId("route").textContent).toBe(flatNetworkUrl);
    expect(getTreeStatus({ key: VirRscTreeType.Network }).selectedKey).toBe(
      "-1",
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
      expect(getTreeStatus({ key: VirRscTreeType.Network }).selectedKey).toBe(
        "flat-switch",
      );
    });

    fireEvent.click(screen.getByRole("menuitem", { name: "Hosts" }));
    await screen.findByRole("tab", { name: "Host View" });
    fireEvent.click(screen.getByRole("menuitem", { name: "Networks" }));
    await waitFor(() => {
      expect(screen.getByTestId("route").textContent).toBe(flatNetworkUrl);
    });
  });
});
