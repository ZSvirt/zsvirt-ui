import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import ModalTreeSelect from ".";

const cluster = {
  name: "cluster-a",
  state: "Enabled",
  uuid: "cluster-a",
};
const host = {
  cluster,
  name: "host-a",
  state: "Enabled",
  uuid: "host-a",
};
const treeData = [
  {
    attr: cluster,
    children: [
      {
        attr: host,
        icon: "disk-2",
        key: host.uuid,
        name: host.name,
        title: host.name,
        type: "host" as const,
      },
    ],
    icon: "server-1",
    key: cluster.uuid,
    name: cluster.name,
    selectable: false,
    title: cluster.name,
    type: "cluster" as const,
  },
];

function wrapper({ children }: { children: ReactNode }) {
  return (
    <IntlProvider locale="en" messages={{ cancel: "Cancel", ok: "OK" }}>
      {children}
    </IntlProvider>
  );
}

describe("ModalTreeSelect", () => {
  beforeAll(() => {
    const getComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((element) =>
      getComputedStyle(element),
    );
    globalThis.ResizeObserver ??= class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    window.matchMedia ??= vi.fn().mockReturnValue({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      matches: false,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    });
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("renders the migration-service tree UI and confirms the selected host", async () => {
    const onChange = vi.fn();

    render(
      <ModalTreeSelect
        modalWidth={600}
        title="Select run location"
        treeData={treeData}
        value={[]}
        onChange={onChange}
      />,
      { wrapper },
    );

    const trigger = screen.getByRole("combobox", {
      name: "Select run location",
    });
    expect(trigger.style.width).toBe("320px");
    fireEvent.click(trigger);

    expect(await screen.findByText("Select run location")).toBeTruthy();
    expect(document.querySelector('[data-type="cluster"]')).toBeTruthy();
    expect(document.querySelector('[data-type="host"]')).toBeTruthy();

    fireEvent.click(screen.getByText("host-a"));
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith([host]);
    });
  });

  it("keeps the embedded checkbox contract used by existing shared consumers", () => {
    const onChange = vi.fn();
    const onCheck = vi.fn((items) => items);

    render(
      <ModalTreeSelect
        selectType="checkbox"
        treeData={treeData}
        value={[]}
        onChange={onChange}
        onCheck={onCheck}
      />,
      { wrapper },
    );

    const hostNode = document
      .querySelector('[data-type="host"]')
      ?.closest(".ant-tree-treenode");
    const checkbox = hostNode?.querySelector<HTMLElement>(".ant-tree-checkbox");
    expect(checkbox).toBeTruthy();
    fireEvent.click(checkbox!);

    expect(onCheck).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith(expect.arrayContaining([host]));
  });

  it("supports resource selector trees that omit explicit node types", () => {
    const nic = {
      hostUuid: "host-a",
      interfaceName: "eth0",
      uuid: "nic-a",
    };
    const onChange = vi.fn();
    const onCheck = vi.fn((items) => items);

    const { container } = render(
      <ModalTreeSelect
        selectType="checkbox"
        treeData={[
          {
            attr: host,
            children: [
              {
                attr: nic,
                icon: "network-port-unfill",
                key: nic.uuid,
                title: <span>{nic.interfaceName}</span>,
              },
            ],
            icon: "disk-2",
            key: host.uuid,
            title: host.name,
          },
        ]}
        value={[]}
        onChange={onChange}
        onCheck={onCheck}
      />,
      { wrapper },
    );

    expect(
      container
        .querySelector(`[data-key="${host.uuid}"]`)
        ?.getAttribute("data-type"),
    ).toBeNull();
    expect(
      container
        .querySelector(`[data-key="${nic.uuid}"]`)
        ?.getAttribute("data-type"),
    ).toBeNull();
    const nicNode = screen
      .getByText(nic.interfaceName)
      .closest(".ant-tree-treenode");
    const checkbox = nicNode?.querySelector<HTMLElement>(".ant-tree-checkbox");

    expect(checkbox).toBeTruthy();
    fireEvent.click(checkbox!);

    expect(onCheck).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith(expect.arrayContaining([nic]));
  });
});
