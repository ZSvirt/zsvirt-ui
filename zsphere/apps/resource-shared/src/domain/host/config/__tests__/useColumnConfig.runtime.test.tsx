import { cleanup, render, screen } from "@testing-library/react";
import { TimeProvider } from "@zstack/hooks";
import type { HostVO } from "@zstack/zsphere-types/graphql";
import React from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import useHostColumnConfig from "../useColumnConfig";

interface RuntimeColumn {
  key: string;
  render: (host: HostVO) => React.ReactNode;
  exportToCSVRender: (host: HostVO) => string;
}

vi.mock("@zstack/design", () => ({
  Text: ({ children }: React.PropsWithChildren) => children,
  Tooltip: ({ children }: React.PropsWithChildren) => children,
}));

vi.mock("@zstack/icon", () => ({ Icon: () => null }));

vi.mock("@zstack/zsphere-components", () => ({
  Constant: () => null,
  Progress: () => null,
  ResourceName: () => null,
  TagList: () => null,
  WebTerminalConfirmModal: () => null,
  Tag: () => null,
  useSearch: () => ({ searchId: "host-runtime-test" }),
}));

vi.mock("@zstack/zsphere-constant", () => ({ ConstantType: {} }));

vi.mock("@zstack/zsphere-engine/src/host", () => ({
  useColumnConfig: (list: RuntimeColumn[]) => ({ list }),
}));

vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: () => ({ zopsSupportable: false }),
}));

interface RuntimeProbeProps {
  connectedTime?: string | null;
}

const RuntimeProbe = ({ connectedTime }: RuntimeProbeProps) => {
  const config = useHostColumnConfig({ view: "sub.virtualization.cluster" });
  const column = config?.list?.find((item) => item.key === "runtime");
  if (!column) {
    throw new Error("Host runtime column is missing");
  }
  const runtimeColumn = column as unknown as RuntimeColumn;
  const host = { connectedTime } as HostVO;

  return (
    <>
      <output data-testid="runtime">{runtimeColumn.render(host)}</output>
      <output data-testid="csv-runtime">
        {runtimeColumn.exportToCSVRender(host)}
      </output>
    </>
  );
};

interface RuntimeHarnessProps extends RuntimeProbeProps {
  clockGap?: number;
}

const RuntimeHarness = ({ clockGap = 0, ...props }: RuntimeHarnessProps) => (
  <IntlProvider
    locale="zh-CN"
    defaultLocale="zh-CN"
    messages={{
      "{n}.day": "{n} 天",
      "{n}.hour": "{n} 小时",
      "{n}.minute": "{n} 分钟",
      "{n}.second": "{n} 秒",
    }}
  >
    <TimeProvider
      serverTime={{ millionSecondsGap: clockGap, timezone: "Asia/Shanghai" }}
    >
      <MemoryRouter>
        <RuntimeProbe {...props} />
      </MemoryRouter>
    </TimeProvider>
  </IntlProvider>
);

const serverNow = Date.UTC(2026, 9, 13, 7, 0, 0);

const expectRuntime = (value: string) => {
  expect(screen.getByTestId("runtime").textContent).toBe(value);
  expect(screen.getByTestId("csv-runtime").textContent).toBe(value);
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("host table runtime", () => {
  it.each([0, 5 * 60 * 1000, -5 * 60 * 1000])(
    "renders and exports server-based uptime with a browser clock gap of %i ms",
    (clockGap) => {
      vi.spyOn(Date, "now").mockReturnValue(serverNow + clockGap);
      render(
        <RuntimeHarness
          connectedTime={String(serverNow - 3661 * 1000)}
          clockGap={clockGap}
        />,
      );

      expectRuntime("1 小时 1 分钟 1 秒");
    },
  );

  it("updates table and export values when server clock calibration changes", () => {
    const clockGap = 5 * 60 * 1000;
    vi.spyOn(Date, "now").mockReturnValue(serverNow + clockGap);
    const connectedTime = String(serverNow - 3661 * 1000);
    const { rerender } = render(
      <RuntimeHarness connectedTime={connectedTime} />,
    );
    expectRuntime("1 小时 6 分钟 1 秒");

    rerender(
      <RuntimeHarness connectedTime={connectedTime} clockGap={clockGap} />,
    );
    expectRuntime("1 小时 1 分钟 1 秒");
  });

  it.each([undefined, "0", "invalid"])(
    "leaves table and export values empty for unavailable startup time %s",
    (connectedTime) => {
      vi.spyOn(Date, "now").mockReturnValue(serverNow);
      render(<RuntimeHarness connectedTime={connectedTime} />);

      expectRuntime("");
    },
  );

  it("shows zero seconds when startup time equals server time", () => {
    vi.spyOn(Date, "now").mockReturnValue(serverNow);
    render(<RuntimeHarness connectedTime={String(serverNow)} />);

    expectRuntime("0 秒");
  });
});
