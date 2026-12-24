import { InMemoryCache } from "@apollo/client";
import { MockedProvider } from "@apollo/client/testing";
import type { MockedResponse } from "@apollo/client/testing";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import zhCN from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import { l3Network } from "@zstack/virtualization-resource/src/gql/l3-network.gql";
import { GraphQLError } from "graphql";
import React, { Suspense, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { IntlProvider } from "react-intl";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import L3NetworkResource from "./resource";

const state = vi.hoisted(() => ({
  cachedL3Networks: [] as {
    data: { uuid: string; name: string };
    count: number;
  }[],
  onFinish: undefined as (() => void) | undefined,
}));

vi.mock("@zstack/zsphere-platform-store", () => ({
  useVirtualizationResourceStore: {
    getState: () => ({
      cachedL3Networks: state.cachedL3Networks,
      setCachedL3Networks: (entries: typeof state.cachedL3Networks) => {
        state.cachedL3Networks = entries;
      },
    }),
  },
}));
vi.mock("@zstack/zsphere-hooks", () => ({
  useActionSubscribe: ({ onFinish }: { onFinish: () => void }) => {
    state.onFinish = onFinish;
  },
}));
// The existing Vitest alias replaces this application module; parse the production
// operation here because the Rspack GraphQL loader is not part of this test runner.
vi.mock("@zstack/virtualization-resource/src/gql/l3-network.gql", async () => {
  // Imports must stay inside this hoisted factory, before module initialization.
  const { parse, separateOperations } = await import("graphql");
  const { readFileSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  const source = readFileSync(
    resolve(process.cwd(), "src/gql/l3-network.gql"),
    "utf8",
  );
  return { l3Network: separateOperations(parse(source)).l3Network };
});

const network = {
  __typename: "L3Network",
  category: "Private",
  createDate: "",
  description: null,
  enableIPAM: true,
  dhcpIp: null,
  dns: [],
  enableSRIOV: false,
  ipVersion: 4,
  hypervisorType: "KVM",
  ipCapacity: null,
  ipRanges: [],
  lastOpDate: "",
  l2NetworkUuid: "port-group",
  ipAllocateStrategy: null,
  l2Network: null,
  vSwitchUuid: "switch",
  vSwitch: null,
  networkTypeName: "flat",
  networkType: "flat",
  networkServices: [],
  name: "Shared port group",
  mtu: 1500,
  owner: {
    name: "owner",
    uuid: "owner",
    type: "account",
    linkedAccountUuid: "owner",
  },
  type: "L3BasicNetwork",
  uuid: "network",
  shareType: "All",
  isDefault: false,
  hasDefaultKernel: false,
  portGroup: null,
  usedIpCount: 0,
};
const request = { query: l3Network, variables: { uuid: "network" } };
const detailPath = "/virtualization-resource/l3-network/detail";
const detailUrl = `${detailPath}?uuid=network`;

function DraftInput() {
  const [draft, setDraft] = useState("");
  return (
    <input
      aria-label="Network draft"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
    />
  );
}

function renderResource(
  mocks: MockedResponse[],
  cache = new InMemoryCache({ addTypename: false }),
) {
  return render(
    <MockedProvider
      mocks={mocks}
      cache={cache}
      addTypename={false}
      defaultOptions={{
        watchQuery: {
          errorPolicy: "all",
          fetchPolicy: "network-only",
          nextFetchPolicy: (policy) =>
            policy === "network-only" ? "cache-first" : policy,
        },
      }}
    >
      <MemoryRouter initialEntries={[detailUrl]}>
        <IntlProvider locale="zh-CN" defaultLocale="en" messages={zhCN}>
          <nav>
            <Link to="/virtualization-resource">Leave detail</Link>
            <Link to={detailUrl}>Open network</Link>
            <Link to={`${detailPath}?uuid=other-network`}>
              Open other network
            </Link>
          </nav>
          <Routes>
            <Route
              path="/virtualization-resource"
              element={<p>Resource list</p>}
            />
            <Route
              path={detailPath}
              element={
                <ErrorBoundary fallback={<p role="alert">Query failed</p>}>
                  <Suspense fallback={null}>
                    <L3NetworkResource>
                      {(current, refetch) => (
                        <section aria-label="Network details">
                          <DraftInput />
                          <p>{current.name}</p>
                          <p>Share: {current.shareType}</p>
                          <p>MTU: {current.mtu}</p>
                          <p>Owner: {current.owner?.name}</p>
                          <button onClick={() => void refetch()}>
                            Refresh
                          </button>
                        </section>
                      )}
                    </L3NetworkResource>
                  </Suspense>
                </ErrorBoundary>
              }
            />
          </Routes>
        </IntlProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
}

beforeEach(() => {
  state.cachedL3Networks = [
    { data: { uuid: "network", name: "Old shared name" }, count: 1 },
    { data: { uuid: "other-network", name: "Other network" }, count: 1 },
  ];
  state.onFinish = undefined;
});
afterEach(cleanup);

describe("L3 network detail access", () => {
  it("renders only the authoritative network and clears it when a refresh returns null", async () => {
    renderResource([
      { request, result: { data: { l3Network: network } } },
      { request, result: { data: { l3Network: null } } },
    ]);
    expect(await screen.findByText("Shared port group")).toBeTruthy();
    expect(screen.getByText("Share: All")).toBeTruthy();
    expect(screen.getByText("MTU: 1500")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(await screen.findByText("暂无权限")).toBeTruthy();
    expect(
      screen.queryByRole("region", { name: "Network details" }),
    ).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    await waitFor(() =>
      expect(state.cachedL3Networks.map(({ data }) => data.uuid)).toEqual([
        "other-network",
      ]),
    );
  });

  it("does not restore Apollo or page cache data for a fresh denied direct link", async () => {
    const cache = new InMemoryCache({ addTypename: false });
    cache.writeQuery({ ...request, data: { l3Network: network } });
    renderResource(
      [{ request, result: { data: { l3Network: null } }, delay: 20 }],
      cache,
    );
    expect(screen.getByRole("status").textContent).toBe(zhCN.loading);
    expect(screen.queryByText("暂无权限")).toBeNull();
    expect(screen.queryByText("Shared port group")).toBeNull();
    expect(await screen.findByText("暂无权限")).toBeTruthy();
    expect(
      screen.queryByRole("region", { name: "Network details" }),
    ).toBeNull();
    expect(screen.queryByText("MTU: 0")).toBeNull();
    expect(screen.queryByText("Owner: admin")).toBeNull();
  });

  it("revalidates a different UUID on the same detail route without rendering cached access", async () => {
    const otherRequest = {
      query: l3Network,
      variables: { uuid: "other-network" },
    };
    const cache = new InMemoryCache({ addTypename: false });
    cache.writeQuery({
      ...otherRequest,
      data: {
        l3Network: {
          ...network,
          uuid: "other-network",
          name: "Cached other network",
        },
      },
    });
    renderResource(
      [
        { request, result: { data: { l3Network: network } } },
        {
          request: otherRequest,
          result: { data: { l3Network: null } },
          delay: 20,
        },
        {
          request,
          result: {
            data: { l3Network: { ...network, name: "Fresh port group" } },
          },
        },
      ],
      cache,
    );
    expect(await screen.findByText("Shared port group")).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "Open other network" }));
    expect(screen.getByRole("status").textContent).toBe(zhCN.loading);
    expect(screen.queryByText("Shared port group")).toBeNull();
    expect(screen.queryByText("Cached other network")).toBeNull();
    expect(await screen.findByText("暂无权限")).toBeTruthy();
    expect(state.cachedL3Networks.map(({ data }) => data.uuid)).toEqual([
      "network",
    ]);

    fireEvent.click(screen.getByRole("link", { name: "Open network" }));
    expect(await screen.findByText("Fresh port group")).toBeTruthy();
  });

  it("revalidates access after the existing action subscription finishes", async () => {
    renderResource([
      { request, result: { data: { l3Network: network } } },
      { request, result: { data: { l3Network: null } } },
    ]);
    await screen.findByText("Shared port group");
    act(() => state.onFinish?.());
    expect(await screen.findByText("暂无权限")).toBeTruthy();
    expect(screen.queryByText("Share: All")).toBeNull();
  });

  it("preserves the child draft on same-UUID action refresh but clears it when the UUID changes", async () => {
    renderResource([
      { request, result: { data: { l3Network: network } } },
      {
        request,
        result: {
          data: { l3Network: { ...network, name: "Refreshed port group" } },
        },
        delay: 20,
      },
      {
        request: { query: l3Network, variables: { uuid: "other-network" } },
        result: {
          data: {
            l3Network: {
              ...network,
              uuid: "other-network",
              name: "Other port group",
            },
          },
        },
        delay: 20,
      },
    ]);
    await screen.findByText("Shared port group");
    const draft = screen.getByRole("textbox", { name: "Network draft" });
    fireEvent.change(draft, { target: { value: "Unsaved draft" } });

    await act(async () => state.onFinish?.());
    expect(screen.queryByRole("textbox", { name: "Network draft" })).toBe(
      draft,
    );
    await screen.findByText("Refreshed port group");
    expect(screen.getByRole("textbox", { name: "Network draft" })).toBe(draft);
    expect(draft).toHaveProperty("value", "Unsaved draft");

    fireEvent.click(screen.getByRole("link", { name: "Open other network" }));
    expect(screen.getByRole("status").textContent).toBe(zhCN.loading);
    expect(screen.queryByRole("textbox", { name: "Network draft" })).toBeNull();

    await screen.findByText("Other port group");
    expect(
      screen.getByRole("textbox", { name: "Network draft" }),
    ).toHaveProperty("value", "");
  });

  it.each([
    {
      problem: "a transport error",
      response: { error: new Error("Network unavailable during refresh") },
    },
    {
      problem: "a mismatched UUID",
      response: {
        result: { data: { l3Network: { ...network, uuid: "unexpected" } } },
      },
    },
  ])(
    "reports $problem from an action refresh through the query error boundary",
    async ({ response }) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      try {
        renderResource([
          { request, result: { data: { l3Network: network } } },
          { request, ...response },
        ]);
        await screen.findByText("Shared port group");
        act(() => state.onFinish?.());
        expect(await screen.findByRole("alert")).toHaveProperty(
          "textContent",
          "Query failed",
        );
        expect(screen.queryByText("暂无权限")).toBeNull();
        expect(state.cachedL3Networks).toHaveLength(2);
      } finally {
        consoleError.mockRestore();
      }
    },
  );

  it("fetches again when returning to the same UUID after a failed query", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      renderResource([
        {
          request,
          result: { errors: [new GraphQLError("Upstream L3 query failed")] },
        },
        {
          request,
          result: {
            data: { l3Network: { ...network, name: "Recovered network" } },
          },
        },
        {
          request,
          result: {
            data: { l3Network: { ...network, name: "Updated network" } },
          },
        },
      ]);
      expect(await screen.findByRole("alert")).toHaveProperty(
        "textContent",
        "Query failed",
      );

      for (const name of ["Recovered network", "Updated network"]) {
        fireEvent.click(screen.getByRole("link", { name: "Leave detail" }));
        expect(screen.getByText("Resource list")).toBeTruthy();
        expect(screen.queryByRole("alert")).toBeNull();

        fireEvent.click(screen.getByRole("link", { name: "Open network" }));
        expect(await screen.findByText(name)).toBeTruthy();
        expect(screen.queryByRole("alert")).toBeNull();
      }
    } finally {
      consoleError.mockRestore();
    }
  });

  it.each([
    { error: new Error("Network unavailable") },
    {
      result: {
        data: { l3Network: null },
        errors: [new GraphQLError("Upstream L3 query failed")],
      },
    },
  ])(
    "preserves request failures rather than treating them as denied access",
    async (response) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      try {
        renderResource([{ request, ...response }]);
        expect(await screen.findByRole("alert")).toHaveProperty(
          "textContent",
          "Query failed",
        );
        expect(screen.queryByText("暂无权限")).toBeNull();
        expect(state.cachedL3Networks).toHaveLength(2);
      } finally {
        consoleError.mockRestore();
      }
    },
  );
});
