import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { AppearanceSnapshot } from "@zstack/zsphere-appearance";
import type { RefObject, ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { IData } from "./type";

const testState = vi.hoisted(() => ({
  canvasSize: {
    height: 600 as number | undefined,
    width: 800 as number | undefined,
  },
  flowAnalysisGraphRender: vi.fn(),
  titleAttr: vi.fn(),
  appearanceListeners: new Set<() => void>(),
  appearanceSnapshot: {
    preferences: {
      mode: "light",
      brightness: 100,
      contrast: 100,
      grayscale: 0,
      sepia: 0,
    },
    effective: {
      mode: "light",
      brightness: 100,
      contrast: 100,
      grayscale: 0,
      sepia: 0,
    },
    status: "off",
    previewing: false,
    theme: "blue",
  } as AppearanceSnapshot,
  graph: {
    changeSize: vi.fn(),
    on: vi.fn(),
    getNodes: () => [
      {
        getModel: () => ({ resourceType: "l2" }),
        getStates: () => [],
        getContainer: () => ({
          cfg: { name: "title" },
          attr: testState.titleAttr,
        }),
      },
    ],
    getEdges: () => [],
    setAutoPaint: vi.fn(),
    paint: vi.fn(),
    downloadFullImage: vi.fn(),
  },
  fullscreenTarget: undefined as RefObject<HTMLDivElement> | undefined,
}));

vi.mock("@ant-design/charts", () => ({
  FlowAnalysisGraph: (props: {
    onReady?: (graph: typeof testState.graph) => void;
  }) => {
    testState.flowAnalysisGraphRender(props);
    props.onReady?.(testState.graph);
    return <div data-testid="flow-analysis-graph" />;
  },
}));

vi.mock("@zstack/zsphere-utils", async () => ({
  ...(await vi.importActual("../../../../../../../../shared/utils/src/color")),
  formatTime: () => "",
}));

vi.mock("@zstack/zsphere-appearance", async () => ({
  ...(await vi.importActual(
    "../../../../../../../../shared/appearance/src/canvas-colors",
  )),
  appearance: {
    getSnapshot: () => testState.appearanceSnapshot,
    subscribe: (listener: () => void) => {
      testState.appearanceListeners.add(listener);
      return () => testState.appearanceListeners.delete(listener);
    },
  },
}));

vi.mock("ahooks", async () => {
  const actual = await vi.importActual<typeof import("ahooks")>("ahooks");

  return {
    useDebounceEffect: vi.fn(),
    useFullscreen: (target: RefObject<HTMLDivElement>) => {
      testState.fullscreenTarget = target;
      return [false, { toggleFull: vi.fn() }];
    },
    useSize: () => testState.canvasSize,
    useToggle: (initialValue = false) => [initialValue, { toggle: vi.fn() }],
    useUpdateEffect: actual.useUpdateEffect,
  };
});

vi.mock("./register", () => ({
  registerBehavior: vi.fn(),
  registerEdge: vi.fn(),
  registerNode: vi.fn(),
}));

import NetworkTopoGraph from "./index";

const topology = (dataSource: IData[], feedback?: ReactNode) => (
  <NetworkTopoGraph
    dataSource={dataSource}
    feedback={feedback}
    portGroupIdLabel="VLAN ID"
  />
);

const renderGraph = (feedback?: ReactNode) =>
  render(<IntlProvider locale="en">{topology([], feedback)}</IntlProvider>);

describe("NetworkTopoGraph feedback", () => {
  beforeEach(() => {
    testState.canvasSize = { height: 600, width: 800 };
    testState.flowAnalysisGraphRender.mockClear();
    testState.graph.changeSize.mockClear();
    testState.graph.on.mockClear();
    testState.fullscreenTarget = undefined;
    testState.titleAttr.mockClear();
    testState.graph.downloadFullImage.mockClear();
    testState.appearanceSnapshot = {
      ...testState.appearanceSnapshot,
      effective: { ...testState.appearanceSnapshot.effective, mode: "light" },
    };
  });

  it("renders after measurement without rebuilding the graph on resize", () => {
    const dataSource: IData[] = [];
    testState.canvasSize = { height: undefined, width: undefined };
    const { rerender } = render(topology(dataSource), {
      wrapper: ({ children }) => (
        <IntlProvider locale="en">{children}</IntlProvider>
      ),
    });

    expect(screen.queryByTestId("flow-analysis-graph")).toBeNull();

    testState.canvasSize = { height: 600, width: 800 };
    rerender(topology(dataSource));

    expect(screen.queryByTestId("flow-analysis-graph")).not.toBeNull();
    expect(testState.flowAnalysisGraphRender).toHaveBeenCalledTimes(1);
    expect(testState.graph.changeSize).toHaveBeenLastCalledWith(800, 600);

    testState.canvasSize = { height: 700, width: 900 };
    rerender(topology(dataSource));

    expect(testState.flowAnalysisGraphRender).toHaveBeenCalledTimes(1);
    expect(testState.graph.changeSize).toHaveBeenLastCalledWith(900, 700);
  });

  it("applies current appearance after measurement and updates colours without rebuilding", () => {
    const dataSource: IData[] = [];
    testState.canvasSize = { height: undefined, width: undefined };
    const { rerender } = render(topology(dataSource), {
      wrapper: ({ children }) => (
        <IntlProvider locale="en">{children}</IntlProvider>
      ),
    });

    act(() => {
      testState.appearanceSnapshot = {
        ...testState.appearanceSnapshot,
        effective: { ...testState.appearanceSnapshot.effective, mode: "dark" },
      };
      testState.appearanceListeners.forEach((listener) => listener());
    });
    expect(testState.titleAttr).not.toHaveBeenCalled();

    testState.canvasSize = { height: 600, width: 800 };
    rerender(topology(dataSource));
    expect(testState.titleAttr).toHaveBeenLastCalledWith({ fill: "#b8b8b8" });
    fireEvent.click(screen.getByText("Export"));
    expect(testState.graph.downloadFullImage).toHaveBeenLastCalledWith(
      expect.any(String),
      "image/png",
      { backgroundColor: "#121212", padding: 20 },
    );

    act(() => {
      testState.appearanceSnapshot = {
        ...testState.appearanceSnapshot,
        effective: { ...testState.appearanceSnapshot.effective, mode: "light" },
      };
      testState.appearanceListeners.forEach((listener) => listener());
    });
    expect(testState.titleAttr).toHaveBeenLastCalledWith({ fill: "#4A4C4F" });
    expect(testState.flowAnalysisGraphRender).toHaveBeenCalledTimes(1);
  });

  it("renders feedback inside the container targeted by fullscreen", () => {
    renderGraph(<div role="alert">Data query failed</div>);

    const container = document.querySelector<HTMLDivElement>(
      "#network-topo-container",
    );

    expect(container).not.toBeNull();
    expect(testState.fullscreenTarget?.current).toBe(container);
    expect(within(container!).getByRole("alert").textContent).toBe(
      "Data query failed",
    );
  });

  it("does not render feedback when it is not provided", () => {
    renderGraph();

    const container = document.querySelector<HTMLDivElement>(
      "#network-topo-container",
    );

    expect(container).not.toBeNull();
    expect(within(container!).queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Data query failed")).toBeNull();
  });
});
