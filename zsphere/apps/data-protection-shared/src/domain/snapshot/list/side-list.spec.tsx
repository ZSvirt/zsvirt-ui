import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { VmInstance } from "@zstack/zsphere-types/graphql";
import type * as Ahooks from "ahooks";
import type { ChangeEvent, MouseEventHandler, ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  SnapshotGroupTreeViewNode,
  SnapshotVmTreeViewNode,
} from "../types";
import SideList from "./side-list";

const mocks = vi.hoisted(() => ({
  getSnapshotTree: vi.fn(),
  getVmList: vi.fn(),
  setSelectedItem: vi.fn(),
  subscriptionOnFinish: undefined as (() => void) | undefined,
  toggleSortBy: vi.fn(),
  transformSnapshotGroupVmList: vi.fn(),
}));

vi.mock("@zstack/design", () => ({
  Alert: ({ children }: { children?: ReactNode }) => children ?? null,
  Button: ({
    children,
    onClick,
  }: {
    children?: ReactNode;
    onClick?: MouseEventHandler<HTMLButtonElement>;
  }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  Tooltip: ({ children }: { children?: ReactNode }) => children ?? null,
}));

vi.mock("@zstack/icon", () => ({
  Icon: () => null,
}));

vi.mock("@zstack/zsphere-components", () => ({
  Action: () => null,
  Empty: () => <div data-testid="empty" />,
  Select: Object.assign(() => null, { Option: () => null }),
  Spin: () => <div data-testid="loading" />,
  useAuth: () => ({ hasAuth: () => true }),
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useSubscribeOrgTreeChange: ({ onFinish }: { onFinish: () => void }) => {
    mocks.subscriptionOnFinish = onFinish;
    return null;
  },
}));

vi.mock("ahooks", async () => {
  const actual = await vi.importActual<typeof Ahooks>("ahooks");

  return {
    ...actual,
    useControllableValue: () => [undefined, mocks.setSelectedItem],
    useToggle: () => ["count", { toggle: mocks.toggleSortBy }],
  };
});

vi.mock("antd", () => ({
  Input: ({
    value,
    onChange,
    placeholder,
  }: {
    value?: string;
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    placeholder?: string;
  }) => <input value={value} onChange={onChange} placeholder={placeholder} />,
}));

vi.mock("../action/create", () => ({
  default: () => null,
}));

vi.mock("../components/tree/tree", () => ({
  default: ({ expandedKeys }: { expandedKeys: string[] }) => (
    <div
      data-testid="directory-tree"
      data-expanded-keys={JSON.stringify(expandedKeys)}
    />
  ),
}));

vi.mock("../config", () => ({
  useActionConfig: () => ({ list: [], viewMap: {} }),
}));

vi.mock("../hooks", async () => {
  const { createContext } = await import("react");

  return {
    SnapshotContext: createContext({ store: {}, setStore: vi.fn() }),
    transformSnapshotGroupVmList: mocks.transformSnapshotGroupVmList,
    useGetData: () => ({
      getSnapshotTree: mocks.getSnapshotTree,
      getVmList: mocks.getVmList,
    }),
  };
});

const createSnapshotGroupNode = (
  uuid: string,
  children: SnapshotGroupTreeViewNode[] = [],
): SnapshotGroupTreeViewNode => ({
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
  children,
});

const createVmNode = (): SnapshotVmTreeViewNode => {
  const vmInstance = {
    uuid: "vm-1",
    name: "vm-1",
    allVolumes: [],
    attachedShareableVolumeUuidList: [],
  } as unknown as VmInstance;

  return {
    key: "vm-1",
    uuid: "vm-1",
    title: "vm-1",
    name: "vm-1",
    allVolumes: [],
    attachedShareableVolumeUuidList: [],
    vmInstance,
    attr: {},
    children: [],
    parentUuid: "-1",
    resourceType: "vm",
    isLeaf: false,
  };
};

const vmListResult = {
  data: {
    zsvSnapshotGroupList: {
      list: [{}],
    },
  },
};

const createDeferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve;
  });
  return { promise, resolve };
};

describe("VM snapshot detail tree", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.subscriptionOnFinish = undefined;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("expands the first snapshot group tree after its initial load", async () => {
    const child = createSnapshotGroupNode("group-child");
    const root = createSnapshotGroupNode("group-root", [child]);
    const source = {
      uuid: "vm-1",
      allVolumes: [],
      attachedShareableVolumeUuidList: [],
    } as unknown as VmInstance;
    mocks.getSnapshotTree.mockResolvedValue([root]);

    render(
      <IntlProvider locale="en">
        <SideList displayLocation="detail" source={source} />
      </IntlProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByTestId("directory-tree").getAttribute("data-expanded-keys"),
      ).toBe(JSON.stringify(["group-root", "group-child"]));
    });
    expect(mocks.getSnapshotTree).toHaveBeenCalledWith("vm-1", source);
    expect(mocks.getVmList).not.toHaveBeenCalled();
  });

  it("does not reload the detail tree when source keeps the same UUID", async () => {
    const source = {
      uuid: "vm-1",
      name: "vm-before",
      allVolumes: [],
      attachedShareableVolumeUuidList: [],
    } as unknown as VmInstance;
    mocks.getSnapshotTree.mockResolvedValue([
      createSnapshotGroupNode("group-root"),
    ]);

    const { rerender } = render(
      <IntlProvider locale="en">
        <SideList displayLocation="detail" source={source} />
      </IntlProvider>,
    );

    await waitFor(() => {
      expect(mocks.getSnapshotTree).toHaveBeenCalledTimes(1);
    });

    const updatedSource = {
      ...source,
      name: "vm-after",
    } as VmInstance;
    rerender(
      <IntlProvider locale="en">
        <SideList displayLocation="detail" source={updatedSource} />
      </IntlProvider>,
    );

    expect(mocks.getSnapshotTree).toHaveBeenCalledTimes(1);

    act(() => {
      mocks.subscriptionOnFinish?.();
    });
    await waitFor(() => {
      expect(mocks.getSnapshotTree).toHaveBeenCalledTimes(2);
    });
    expect(mocks.getSnapshotTree).toHaveBeenLastCalledWith(
      "vm-1",
      updatedSource,
    );
  });

  it("debounces VM list searches by 800 ms", async () => {
    vi.useFakeTimers();
    mocks.getVmList.mockResolvedValue(vmListResult);
    mocks.transformSnapshotGroupVmList.mockReturnValue([]);

    render(
      <IntlProvider locale="en">
        <SideList displayLocation="list" />
      </IntlProvider>,
    );

    expect(mocks.getVmList).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "vm-new" },
    });
    act(() => {
      vi.advanceTimersByTime(799);
    });
    expect(mocks.getVmList).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(mocks.getVmList).toHaveBeenCalledTimes(2);
    expect(mocks.getVmList).toHaveBeenLastCalledWith({
      variables: {
        sortBy: "count",
        conditions: [{ key: "__search__", value: "vm-new" }],
      },
    });
  });

  it("reloads the selected VM tree only after the refreshed VM list resolves", async () => {
    const vmNode = createVmNode();
    const refreshedVmList = createDeferred<typeof vmListResult>();
    mocks.getVmList
      .mockResolvedValueOnce(vmListResult)
      .mockReturnValueOnce(refreshedVmList.promise);
    mocks.transformSnapshotGroupVmList.mockReturnValue([vmNode]);
    mocks.getSnapshotTree.mockResolvedValue([
      createSnapshotGroupNode("group-refreshed"),
    ]);

    render(
      <IntlProvider locale="en">
        <SideList displayLocation="list" />
      </IntlProvider>,
    );

    await waitFor(() => {
      expect(mocks.setSelectedItem).toHaveBeenCalledWith(vmNode);
    });
    act(() => {
      mocks.subscriptionOnFinish?.();
    });

    expect(mocks.getVmList).toHaveBeenCalledTimes(2);
    expect(mocks.getSnapshotTree).not.toHaveBeenCalled();

    await act(async () => {
      refreshedVmList.resolve(vmListResult);
      await refreshedVmList.promise;
    });

    await waitFor(() => {
      expect(mocks.getSnapshotTree).toHaveBeenCalledWith(
        "vm-1",
        vmNode.vmInstance,
      );
    });
  });

  it("clears the selected snapshot when deleting the last snapshot group", async () => {
    const source = {
      uuid: "vm-1",
      allVolumes: [],
      attachedShareableVolumeUuidList: [],
    } as unknown as VmInstance;
    const selectedNode = createSnapshotGroupNode("group-1");
    mocks.getSnapshotTree
      .mockResolvedValueOnce([selectedNode])
      .mockResolvedValueOnce([]);

    render(
      <IntlProvider locale="en">
        <SideList displayLocation="detail" source={source} />
      </IntlProvider>,
    );

    await waitFor(() => {
      expect(mocks.setSelectedItem).toHaveBeenCalledWith(selectedNode);
    });

    act(() => {
      mocks.subscriptionOnFinish?.();
    });

    await waitFor(() => {
      expect(mocks.setSelectedItem).toHaveBeenLastCalledWith(undefined);
    });
  });
});
