import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { VmInstance } from "@zstack/zsphere-types/graphql";
import type * as Ahooks from "ahooks";
import { useCallback, useState, type ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SnapshotGroupTreeViewNode, SnapshotTreeViewNode } from "../types";
import SideList from "./side-list";

const mocks = vi.hoisted(() => ({
  getSnapshotTree: vi.fn(),
  getVmList: vi.fn(),
  toggleSortBy: vi.fn(),
}));

vi.mock("@zstack/design", () => ({
  Alert: ({ children }: { children?: ReactNode }) => children ?? null,
  Button: ({ children }: { children?: ReactNode }) => (
    <button type="button">{children}</button>
  ),
  Tooltip: ({ children }: { children?: ReactNode }) => children ?? null,
}));

vi.mock("@zstack/icon", () => ({
  Icon: () => null,
}));

vi.mock("@zstack/zsphere-components", () => ({
  Action: () => null,
  Empty: () => null,
  Select: () => null,
  Spin: () => null,
  useAuth: () => ({ hasAuth: () => true }),
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useSubscribeOrgTreeChange: () => null,
}));

vi.mock("ahooks", async () => {
  const actual = await vi.importActual<typeof Ahooks>("ahooks");

  return {
    ...actual,
    useToggle: () => ["count", { toggle: mocks.toggleSortBy }],
  };
});

vi.mock("antd", () => ({
  Input: () => null,
}));

vi.mock("../action/create", () => ({
  default: () => null,
}));

vi.mock("../components/tree/tree", () => ({
  default: ({
    treeData,
    selectedKeys,
    onTreeNodeSelect,
  }: {
    treeData: SnapshotTreeViewNode[];
    selectedKeys: string[];
    onTreeNodeSelect?: (
      keys: Array<string | number>,
      info: {
        selected: boolean;
        node: SnapshotTreeViewNode;
        selectedNodes: SnapshotTreeViewNode[];
      },
    ) => void;
  }) => {
    const node = treeData[0];
    return (
      <div>
        <div data-testid="selected-tree-keys">
          {JSON.stringify(selectedKeys)}
        </div>
        <button
          type="button"
          disabled={!node}
          onClick={() => {
            if (node) {
              onTreeNodeSelect?.([], {
                selected: false,
                node,
                selectedNodes: [],
              });
            }
          }}
        >
          select current node again
        </button>
      </div>
    );
  },
}));

vi.mock("../config", () => ({
  useActionConfig: () => ({ list: [], viewMap: {} }),
}));

vi.mock("../hooks", async () => {
  const { createContext } = await import("react");

  return {
    SnapshotContext: createContext({ store: {}, setStore: vi.fn() }),
    transformSnapshotGroupVmList: vi.fn(),
    useGetData: () => ({
      getSnapshotTree: mocks.getSnapshotTree,
      getVmList: mocks.getVmList,
    }),
  };
});

const createSnapshotGroupNode = (uuid: string): SnapshotGroupTreeViewNode => ({
  key: uuid,
  uuid,
  title: uuid,
  name: uuid,
  parentUuid: "-1",
  current: false,
  incomplete: false,
  snapshotType: "Group",
  resourceType: "snapshot",
  snapshotGroupTreeRefs: [],
  group: { uuid },
  attr: {},
  children: [],
});

describe("VM snapshot tree selection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("publishes the default selection once when the parent re-renders", async () => {
    const source = {
      uuid: "vm-1",
      allVolumes: [],
      attachedShareableVolumeUuidList: [],
    } as unknown as VmInstance;
    const selectedNode = createSnapshotGroupNode("group-1");
    const onChange = vi.fn();
    mocks.getSnapshotTree.mockResolvedValue([selectedNode]);

    const SelectionHarness = () => {
      const [, setParentState] = useState<Record<string, SnapshotTreeViewNode>>(
        {},
      );
      const handleChange = useCallback((node?: SnapshotTreeViewNode) => {
        if (!node) {
          return;
        }
        onChange(node);
        setParentState({ selected: node });
      }, []);

      return (
        <IntlProvider locale="en">
          <SideList
            displayLocation="detail"
            source={source}
            onChange={handleChange}
          />
        </IntlProvider>
      );
    };

    render(<SelectionHarness />);

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledTimes(1);
    });
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("keeps the current node highlighted when it is selected again", async () => {
    const source = {
      uuid: "vm-1",
      allVolumes: [],
      attachedShareableVolumeUuidList: [],
    } as unknown as VmInstance;
    const selectedNode = createSnapshotGroupNode("group-1");
    const onChange = vi.fn();
    mocks.getSnapshotTree.mockResolvedValue([selectedNode]);

    render(
      <IntlProvider locale="en">
        <SideList
          displayLocation="detail"
          source={source}
          onChange={onChange}
        />
      </IntlProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("selected-tree-keys").textContent).toBe(
        '["group-1"]',
      );
    });

    fireEvent.click(
      screen.getByRole("button", { name: "select current node again" }),
    );

    expect(screen.getByTestId("selected-tree-keys").textContent).toBe(
      '["group-1"]',
    );
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
