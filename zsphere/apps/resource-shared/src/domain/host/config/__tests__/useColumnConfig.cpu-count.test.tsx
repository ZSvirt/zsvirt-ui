import { cleanup, render, renderHook, screen } from "@testing-library/react";
import type { HostVO } from "@zstack/zsphere-types/graphql";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import useHostColumnConfig from "../useColumnConfig";

vi.mock("@zstack/design", () => ({
  Text: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
  Tooltip: ({ children }: React.PropsWithChildren) => children,
  Constant: () => null,
}));
vi.mock("@zstack/hooks", () => ({
  useTime: () => ({ getCurrentServerTimeMillionSeconds: Date.now }),
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-components", () => ({
  Constant: () => null,
  Progress: () => null,
  ResourceName: () => null,
  TagList: () => null,
  WebTerminalConfirmModal: () => null,
  Tag: () => null,
  useSearch: () => ({ searchId: "host-cpu-count-test" }),
}));
vi.mock("@zstack/zsphere-constant", () => ({ ConstantType: {} }));
vi.mock("@zstack/zsphere-engine/src/host", async () => ({
  useColumnConfig: (
    await import("@zstack/zsphere-engine/src/host/useColumnConfig")
  ).default,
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

describe("host CPU core count", () => {
  const getCpuColumn = () => {
    const { result } = renderHook(
      () => useHostColumnConfig({ view: "sub.virtualization.cluster" }),
      { wrapper },
    );
    const column = result.current?.list?.find((item) => item.key === "cpuNum");
    if (!column?.render) {
      throw new Error("CPU column is unavailable");
    }
    return column;
  };

  it.each([1, 4, 8, 32, 128, 0])(
    "renders numeric core count %s and retains its text for export",
    (cpuNum) => {
      const column = getCpuColumn();
      const host = { uuid: "host-cpu-count", cpuNum } as HostVO;
      const content = column.render?.(host, host, 0);
      render(content);

      expect(screen.getByText(`${cpuNum} Cores`)).toBeTruthy();
      // The CSV exporter serializes the column render when no export override exists.
      expect(renderToStaticMarkup(content)).toContain(`${cpuNum} Cores`);
    },
  );

  it.each([null, undefined])("leaves missing core count %s empty", (cpuNum) => {
    const column = getCpuColumn();
    const host = { uuid: "host-cpu-count", cpuNum } as HostVO;
    expect(renderToStaticMarkup(column.render?.(host, host, 0))).toBe("");
  });
});
