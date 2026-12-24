import { cleanup, render, renderHook, screen } from "@testing-library/react";
import type { HostVO } from "@zstack/zsphere-types/graphql";
import React from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import useHostColumnConfig from "../useColumnConfig";

interface CpuColumn {
  key: string;
  gqlKey: string;
  render: (host: HostVO) => React.ReactNode;
  exportToCSVRender: (host: HostVO) => string;
}

vi.mock("@zstack/design", () => ({
  Text: ({ children }: React.PropsWithChildren) => children,
  Tooltip: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock("@zstack/hooks", () => ({
  useTime: () => ({ getCurrentServerTimeMillionSeconds: Date.now }),
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-components", () => ({
  Constant: () => null,
  Progress: {
    Bar: ({ percent }: { percent: number }) => (
      <output data-testid="cpu-usage">{Number(percent.toFixed(2))}%</output>
    ),
  },
  ResourceName: () => null,
  TagList: () => null,
  WebTerminalConfirmModal: () => null,
  Tag: () => null,
  useSearch: () => ({ searchId: "host-cpu-usage-test" }),
}));
vi.mock("@zstack/zsphere-constant", () => ({ ConstantType: {} }));
vi.mock("@zstack/zsphere-engine/src/host", () => ({
  useColumnConfig: (list: CpuColumn[]) => ({ list }),
}));
vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: () => ({ zopsSupportable: false }),
}));

const wrapper = ({ children }: React.PropsWithChildren) => (
  <IntlProvider locale="en-US" defaultLocale="en-US">
    <MemoryRouter>{children}</MemoryRouter>
  </IntlProvider>
);

afterEach(cleanup);

describe.each([
  "main",
  "select.vm.migration",
  "sub.virtualization.zone",
  "sub.virtualization.cluster",
  "sub.virtualization.primary.storage",
])("host CPU usage in %s", (view) => {
  const getCpuColumn = () => {
    const { result } = renderHook(() => useHostColumnConfig({ view }), {
      wrapper,
    });
    return result.current?.list?.find(
      (column) => column.key === "average.cpu.usage",
    ) as unknown as CpuColumn;
  };

  it.each([34.16, 32.25, 30.88, 34.169, 0, 100])(
    "renders and exports monitored usage %s despite different allocated capacity",
    (cpuUsed) => {
      const column = getCpuColumn();
      const host = {
        hostUsage: { cpuUsed },
        globalConifg: { totalCpu: 100, availableCpu: 12.77 },
      } as HostVO;
      render(<>{column.render(host)}</>);

      expect(column.exportToCSVRender(host)).toBe(
        screen.getByTestId("cpu-usage").textContent,
      );
      expect(column.exportToCSVRender(host)).toBe(
        `${Number(cpuUsed.toFixed(2))}%`,
      );
      expect(column.gqlKey).toBe("hostUsage");
    },
  );

  it("exports monitoring data without capacity data", () => {
    expect(
      getCpuColumn().exportToCSVRender({
        hostUsage: { cpuUsed: 34.16 },
      } as HostVO),
    ).toBe("34.16%");
  });

  it.each([{}, { hostUsage: null }, { hostUsage: { cpuUsed: null } }])(
    "leaves unavailable monitoring data empty instead of substituting capacity",
    (data) => {
      const column = getCpuColumn();
      const host = {
        ...data,
        globalConifg: { totalCpu: 100, availableCpu: 12.77 },
      } as HostVO;
      render(<>{column.render(host)}</>);

      expect(screen.getByText("No Data")).toBeTruthy();
      expect(column.exportToCSVRender(host)).toBe("");
    },
  );
});
