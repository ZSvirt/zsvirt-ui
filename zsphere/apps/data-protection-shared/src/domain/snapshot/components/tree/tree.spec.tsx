import { fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import DirectoryTree from "./tree";

vi.mock("@zstack/icon", () => ({
  Icon: () => <svg data-testid="switcher-arrow" />,
}));

vi.mock("@zstack/zsphere-components", () => ({
  ActionWrapper: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("ahooks", () => ({
  useSize: () => ({ height: 400, width: 300 }),
}));

vi.mock("../../config", () => ({ useActionConfig: () => ({}) }));
vi.mock("../../config/useActionConfig-sub-vm", () => ({
  default: () => ({}),
}));
vi.mock("./tree-node", () => ({
  default: ({ title }: { title: string }) => <span>{title}</span>,
}));

describe("snapshot tree switcher", () => {
  it("uses the built-in collapsed arrow rotation and updates on expansion", () => {
    const onExpand = vi.fn();
    const props = {
      selectedKeys: [],
      onTreeNodeSelect: vi.fn(),
      onTreeNodeExpand: onExpand,
      treeData: [
        {
          key: "group-1",
          uuid: "group-1",
          title: "Snapshot group",
          parentUuid: "vm-1",
          resourceType: "snapshot" as const,
          snapshotType: "Group" as const,
          current: false,
          incomplete: false,
          snapshotGroupTreeRefs: [],
          group: { uuid: "group-1" },
          attr: {},
          children: [],
          isLeaf: false,
        },
      ],
    };
    const { container, rerender } = render(
      <DirectoryTree {...props} expandedKeys={[]} />,
    );

    // Ant Design rotates a descendant SVG, not the switcher-icon element itself.
    const collapsedArrow = container.querySelector(
      ".ant-tree-switcher_close .ant-tree-switcher-icon svg",
    );
    expect(collapsedArrow).not.toBeNull();
    fireEvent.click(collapsedArrow!);
    expect(onExpand).toHaveBeenCalledWith(["group-1"], expect.anything());

    rerender(<DirectoryTree {...props} expandedKeys={["group-1"]} />);
    expect(
      container.querySelector(
        ".ant-tree-switcher_open .ant-tree-switcher-icon svg",
      ),
    ).not.toBeNull();
    expect(container.querySelector(".ant-tree-switcher_close")).toBeNull();
  });
});
