import { MockedProvider } from "@apollo/client/testing";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import zhCN from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import { getVirtualizationZoneRelatedSummary } from "@zstack/virtualization-resource/src/gql/zone.gql";
import { GraphQLError } from "graphql";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, expect, it, vi } from "vitest";

import Topo from "./topo";

const chart = vi.hoisted(() => ({
  hover: undefined as (() => void) | undefined,
  refresh: undefined as (() => void) | undefined,
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

vi.mock("@ant-design/charts", () => ({
  G6: {
    Grid: class {},
    TreeGraph: class {
      private canvas = document.createElement("canvas");

      constructor(private options: { container: HTMLDivElement }) {}

      on(event: string, callback: (event: { item: object }) => void) {
        if (event === "node:mouseenter") {
          chart.hover = () =>
            callback({
              item: {
                get: () => ({
                  id: "zone",
                  value: { detail: "Long zone name" },
                }),
                getContainer: () => ({
                  findById: () => ({
                    getCanvasBBox: () => ({ x: 8, y: 8, width: 60 }),
                  }),
                }),
              },
            });
        }
      }

      render() {
        this.options.container.append(this.canvas);
      }

      destroy() {
        this.canvas.remove();
      }

      data() {}
      fitView() {}
      setItemState() {}
    },
    registerEdge() {},
    registerNode() {},
    Util: { getTextSize: () => [15], getLetterWidth: () => 10 },
  },
}));
vi.mock("@zstack/zsphere-components", () => ({
  DraggableCard: ({
    id,
    title,
    children,
  }: {
    id: string;
    title: string;
    children: ReactNode;
  }) => (
    <section id={id} aria-label={title}>
      {children}
    </section>
  ),
  useSetTab: () => ({}),
}));
vi.mock("@zstack/zsphere-hooks", () => ({
  useSubscribeOrgTreeChange: ({
    onFinish,
  }: {
    onFinish: (event: { state: string }) => void;
  }) => {
    chart.refresh = () => onFinish({ state: "success" });
  },
}));
vi.mock("@zstack/zsphere-illustration", () => ({ Illustrations: {} }));
vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: () => ({}),
}));
vi.mock("@zstack/zsphere-utils", () => ({ getThemeColor: () => "" }));
vi.mock("@zstack/virtualization-resource/src/gql/zone.gql", async () => {
  // The mock is hoisted; parse the actual operation without the Rsbuild loader.
  const { readFileSync } = await import("node:fs");
  const { parse, separateOperations } = await import("graphql");
  return separateOperations(parse(readFileSync("src/gql/zone.gql", "utf8")));
});

const detail = { uuid: "test-zone", name: "Test data center" };
const request = {
  query: getVirtualizationZoneRelatedSummary,
  variables: { uuid: detail.uuid },
};

it.each([
  {
    kind: "GraphQL",
    response: {
      result: { data: null, errors: [new GraphQLError("Summary unavailable")] },
    },
  },
  {
    kind: "network",
    response: { error: new Error("Connection unavailable") },
  },
])(
  "shows an error inside the topology card on a $kind failure",
  async ({ response }) => {
    render(
      <MockedProvider
        mocks={[{ request, ...response }]}
        defaultOptions={{ watchQuery: { errorPolicy: "all" } }}
      >
        <IntlProvider locale="zh-CN" messages={zhCN}>
          <Topo detail={detail} />
        </IntlProvider>
      </MockedProvider>,
    );

    const card = screen.getByRole("region", {
      name: zhCN["virtualization.dataCenter.overview.topo"],
    });
    expect(await within(card).findByRole("alert")).toHaveProperty(
      "textContent",
      zhCN["common.fetch.error"],
    );
  },
);

it("does not reopen the old node tooltip after a failed summary recovers", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const success = {
    request,
    result: {
      data: {
        getVirtualizationZoneRelatedSummary: {
          virInstanceCount: 0,
          virPrimaryStorageCount: 0,
          virClusterCount: 0,
          virHostCount: 0,
          virImageStoreCount: 0,
          virL2NetworkCount: 0,
          virL3NetworkCount: 0,
        },
      },
    },
  };
  render(
    <MockedProvider
      mocks={[
        success,
        {
          request,
          result: {
            data: null,
            errors: [new GraphQLError("Summary unavailable")],
          },
        },
        success,
      ]}
      defaultOptions={{ watchQuery: { errorPolicy: "all" } }}
    >
      <IntlProvider locale="zh-CN" messages={zhCN}>
        <Topo detail={detail} />
      </IntlProvider>
    </MockedProvider>,
  );

  const card = screen.getByRole("region", {
    name: zhCN["virtualization.dataCenter.overview.topo"],
  });
  await waitFor(() => expect(card.querySelector("canvas")).not.toBeNull());
  act(() => chart.hover?.());
  expect(await screen.findByRole("tooltip")).toHaveProperty(
    "textContent",
    "Long zone name",
  );

  act(() => chart.refresh?.());
  await within(card).findByRole("alert");
  expect(card.querySelector("canvas")).toBeNull();
  expect(screen.queryByRole("tooltip")).toBeNull();

  act(() => chart.refresh?.());
  await waitFor(() => expect(card.querySelector("canvas")).not.toBeNull());
  expect(within(card).queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("tooltip")).toBeNull();
});
