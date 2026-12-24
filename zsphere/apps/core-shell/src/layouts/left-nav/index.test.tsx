import { act, render, screen } from "@testing-library/react";
import { LeftNavType, VirRscTreeType } from "@zstack/zsphere-types";
import { MemoryRouter, useLocation } from "react-router";
import { vi } from "vitest";

import { LeftNav } from ".";

const { commands } = vi.hoisted(() => ({
  commands: new Map<string, (key: string) => void>(),
}));

vi.mock("@zstack/design", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-components", () => ({
  useRegisterCommand: (command: { id: string; fn: (key: string) => void }) => {
    commands.set(command.id, command.fn);
  },
  useSetTab: () => ({ setTab: vi.fn() }),
}));
vi.mock("@zstack/zsphere-design-biz", () => ({ ResizableLayout: () => null }));
vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: (select: (value: object) => unknown) => select({}),
}));
vi.mock("../../hooks/use-breakpoint", () => ({
  useBreakpoint: () => "compact",
}));
vi.mock("./components/menu-list", () => ({ default: () => null }));
vi.mock("./use-menu-tree", () => ({ useMenuTree: () => ({ menus: [] }) }));

function Route() {
  const { pathname, search } = useLocation();
  return <output data-testid="route">{pathname + search}</output>;
}

function pressNetworkShortcut(initialRoute: string) {
  render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <LeftNav />
      <Route />
    </MemoryRouter>,
  );
  const command = commands.get("navigate.virtualization.resource.submenu");
  if (!command) throw new Error("Resource navigation shortcut not registered");
  act(() => command(LeftNavType.Network));
  return screen.getByTestId("route").textContent;
}

const unresolvedNetwork = `/virtualization-resource/root-node/detail?uuid=-1&leftnav=${LeftNavType.Network}&navView=resource`;

describe("Network keyboard navigation", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.setItem(
      VirRscTreeType.Network,
      JSON.stringify({
        selectedKey: "old-flat-switch",
        selectedResource: "l2-network",
      }),
    );
  });

  afterEach(() => {
    commands.clear();
    localStorage.removeItem(VirRscTreeType.Network);
  });

  it("enters the network category without restoring a legacy Flat detail", () => {
    const host = `/virtualization-resource/host/detail?uuid=host-a&leftnav=${LeftNavType.ClusterHost}&navView=resource`;
    expect(pressNetworkShortcut(host)).toBe(unresolvedNetwork);
  });

  it.each(["&networkKind=ZNS", "&networkKind=FLAT", ""])(
    "keeps the current network deep link (%s)",
    (networkKind) => {
      const detail = `/virtualization-resource/l3-network/detail?uuid=port-group-a&leftnav=${LeftNavType.Network}&navView=resource${networkKind}`;
      expect(pressNetworkShortcut(detail)).toBe(detail);
    },
  );
});
