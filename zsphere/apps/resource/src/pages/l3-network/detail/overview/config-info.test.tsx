import { cleanup, render, screen, within } from "@testing-library/react";
import zhCN from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import type { L3Network } from "@zstack/zsphere-types/graphql";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import ConfigInfo from "./config-info";

// Isolate the configuration's field selection from drag-and-drop and session UI.
vi.mock("@zstack/zsphere-components", () => ({
  DraggableCard: ({ children }: { children?: ReactNode }) => children,
  List: ({
    list,
  }: {
    list: Array<{ label: ReactNode; value?: ReactNode; show?: boolean }>;
  }) => (
    <dl>
      {list
        .filter((item) => item.show !== false)
        .map((item, index) => (
          <div key={index}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
    </dl>
  ),
}));

afterEach(cleanup);

function renderIdentifier(current: Partial<L3Network>, label: string) {
  render(
    <IntlProvider locale="zh-CN" defaultLocale="en" messages={zhCN}>
      <ConfigInfo current={current as L3Network} />
    </IntlProvider>,
  );
  return within(screen.getByText(label).parentElement!).getByRole("definition");
}

describe("port group configuration network identifier", () => {
  it("shows the VLAN ID when the parent switch is hidden", () => {
    const field = renderIdentifier(
      {
        l2Network: null,
        vSwitch: null,
        portGroup: { uuid: "port-group-1", vlanId: "200" },
      },
      "VLAN ID",
    );
    expect(field.textContent).toBe("200");
  });

  it("keeps an untagged VLAN empty", () => {
    const field = renderIdentifier(
      { portGroup: { uuid: "port-group-1", vlanId: "0" } },
      "VLAN ID",
    );
    expect(field.textContent).toBe("");
  });
});
