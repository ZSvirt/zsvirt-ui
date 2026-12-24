import { cleanup, render, screen } from "@testing-library/react";
import zhCN from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import type { ReactNode } from "react";
import React from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import L3NetworkDetail from "..";

const state = vi.hoisted(() => ({
  current: {
    uuid: "network",
    type: "portGroup",
    networkType: "flat",
    enableIPAM: false,
    shareType: "None",
    networkServices: [] as { networkServiceType: string }[],
  },
}));

vi.mock("../resource", () => ({
  default: ({
    children,
  }: {
    children: (current: typeof state.current, refetch: () => void) => ReactNode;
  }) => children(state.current, () => {}),
}));
vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: () => ({ currentUser: { currentIdentity: "Admin" } }),
  useVirtualizationResourceStore: () => ({ iconType: "d-portgroup" }),
}));
// Isolate page policy from tab content and session authorization.
vi.mock("@zstack/zsphere-design-biz", () => ({
  AuthTabs: ({
    tabsList,
  }: {
    tabsList: { value: string; label: ReactNode; condition?: boolean }[];
  }) => (
    <div role="tablist">
      {tabsList
        .filter((tab) => tab.condition !== false)
        .map((tab) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab.value === "overview"}
            key={tab.value}
          >
            {tab.label}
          </button>
        ))}
    </div>
  ),
}));
vi.mock("@zstack/virtualization-resource/src/pages/cluster/list", () => ({
  default: () => null,
}));
vi.mock("zsv_administration_shared/account-information/mf-index", () => ({
  SharingPermissions: () => null,
}));
vi.mock("zsv_auditing/auditing-sub-list", () => ({ default: () => null }));
vi.mock("zsv_shared/zwatch-alarm/alarm-tab", () => ({ default: () => null }));
vi.mock("../../../../components/no-permission-page/context", () => ({
  AuthCheck: () => null,
}));
vi.mock("../header", () => ({ default: () => null }));
vi.mock("../ip-range", () => ({ default: () => null }));
vi.mock("../monitoring", () => ({ default: () => null }));
vi.mock("../overview", () => ({ default: () => null }));

function CurrentRoute() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="Current route">{pathname + search + hash}</output>;
}

function detail(route = "/?uuid=network") {
  return (
    <MemoryRouter initialEntries={[route]}>
      <IntlProvider locale="zh-CN" defaultLocale="en" messages={zhCN}>
        <L3NetworkDetail />
        <CurrentRoute />
      </IntlProvider>
    </MemoryRouter>
  );
}

afterEach(cleanup);

it("keeps the direct port-group route", () => {
  const route = "/virtualization-resource/l3-network/detail?uuid=network&leftnav=virtualization.network&navView=notGroup&tab=overview#main-tab";
  render(detail(route));
  expect(screen.getByLabelText("Current route").textContent).toBe(route);
});

describe("port group tabs", () => {
  it.each([
    { enableIPAM: false, shareType: "None" },
    { enableIPAM: false, shareType: "Group" },
    { enableIPAM: false, shareType: "Public" },
    { enableIPAM: true, shareType: "None" },
    { enableIPAM: true, shareType: "Group" },
    { enableIPAM: true, shareType: "Public" },
  ])(
    "respects IPAM=$enableIPAM and sharing=$shareType",
    ({ enableIPAM, shareType }) => {
      state.current = {
        ...state.current,
        enableIPAM,
        shareType,
        networkServices: [],
      };
      render(detail());

      expect(!!screen.queryByRole("tab", { name: zhCN["ip.range"] })).toBe(
        enableIPAM,
      );
      expect(!!screen.queryByRole("tab", { name: zhCN.monitor })).toBe(
        enableIPAM,
      );
      expect(
        !!screen.queryByRole("tab", { name: zhCN["sharing.permissions"] }),
      ).toBe(shareType === "Group");
      for (const name of [
        zhCN.overview,
        "DNS",
        zhCN.zwatch,
        zhCN["ip.statistics"],
        zhCN.audit,
      ]) {
        expect(screen.getByRole("tab", { name })).toBeTruthy();
      }
    },
  );

  it("updates tabs after configuration changes without treating DHCP as IPAM", () => {
    state.current = {
      ...state.current,
      enableIPAM: true,
      shareType: "Group",
      networkServices: [],
    };
    const view = render(detail());
    for (const name of [
      zhCN["ip.range"],
      zhCN.monitor,
      zhCN["sharing.permissions"],
    ]) {
      expect(screen.getByRole("tab", { name })).toBeTruthy();
    }
    state.current = {
      ...state.current,
      enableIPAM: false,
      shareType: "None",
      networkServices: [{ networkServiceType: "DHCP" }],
    };
    view.rerender(detail());
    for (const name of [
      zhCN["ip.range"],
      zhCN.monitor,
      zhCN["sharing.permissions"],
    ]) {
      expect(screen.queryByRole("tab", { name })).toBeNull();
    }
  });
});
