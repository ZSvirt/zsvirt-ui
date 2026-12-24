import { cleanup, render, renderHook, screen, within } from "@testing-library/react";
import { BaremetalInstanceState } from "@zstack/zsphere-types";
import type { BaremetalInstance } from "@zstack/zsphere-types/graphql";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import useColumnConfig from "./config/useColumnConfig";
import ConfigInfo from "./detail/overview/config-info";

vi.mock("@zstack/design", () => ({}));
vi.mock("@zstack/icon", () => ({}));
vi.mock("./hooks/BaremetalConsole", () => ({}));
vi.mock("@zstack/zsphere-engine/src/baremetal-instance", () => ({
  useColumnConfig: (columns: unknown[]) => columns,
}));
vi.mock("@zstack/zsphere-components", () => ({
  DraggableCard: ({ children }: { children?: ReactNode }) => children,
  List: ({ list }: { list: Array<{ label: string; value?: ReactNode }> }) => (
    <dl>
      {list.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  ),
}));

const Wrapper = ({ children }: { children: ReactNode }) => (
  <IntlProvider locale="en">{children}</IntlProvider>
);

afterEach(cleanup);

describe("bare metal instance memory", () => {
  it.each([
    [{ memory: 67165454336 }, "62.55 GB"],
    [{ memory: 0 }, "0 B"],
    [{ memory: null }, "-"],
    [null, "-"],
  ])("shows %j as %s in details and both instance lists", (hardwareInfo, expected) => {
    const instance = { hardwareInfo, state: BaremetalInstanceState.Enabled } as BaremetalInstance;
    render(<ConfigInfo detail={instance} />, { wrapper: Wrapper });
    expect(within(screen.getByText("Memory").parentElement!).getByRole("definition").textContent)
      .toBe(expected);

    const { result } = renderHook(useColumnConfig, { wrapper: Wrapper });
    const columns = result.current as unknown as Array<{
      key: string;
      formatter?: (item: BaremetalInstance) => string;
    }>;
    const memoryColumn = columns.find(({ key }) => key === "memorySize");
    expect(memoryColumn?.formatter?.(instance)).toBe(expected);
    expect(memoryColumn?.formatter?.({ ...instance, state: BaremetalInstanceState.Destroyed }))
      .toBe(expected);
  });
});
