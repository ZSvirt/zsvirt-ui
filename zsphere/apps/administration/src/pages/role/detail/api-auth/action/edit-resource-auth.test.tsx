import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import EditResourceAuth from "./edit-resource-auth";

const { doAction } = vi.hoisted(() => ({ doAction: vi.fn() }));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => doAction }));
vi.mock("@zstack/form", () => ({ useDialogHookFormAdapter: () => ({}) }));
vi.mock("@zstack/design", () => ({
  Button: ({
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
  Form: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("../components/EditModal", () => ({ default: () => null }));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    children,
    onOk,
  }: {
    children: ReactNode;
    onOk: () => void;
  }) => (
    <div>
      {children}
      <button onClick={onOk}>提交权限</button>
    </div>
  ),
}));
interface Row {
  key: string;
  name: string;
  enabled: boolean;
}
interface Column {
  key: string;
  dataIndex?: keyof Row;
  render?: (value: unknown, row: Row) => ReactNode;
}
vi.mock("@zstack/zsphere-components", () => ({
  ZSVForm: {
    Card: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  },
  Switch: ({
    checked,
    onChange,
  }: {
    checked: boolean;
    onChange: (value: boolean) => void;
  }) => (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      切换权限
    </button>
  ),
  Table: ({
    dataSource,
    columns,
  }: {
    dataSource: Row[];
    columns: Column[];
  }) => (
    <div>
      {dataSource.map((row) => (
        <div key={row.key} data-testid={row.key}>
          {columns.map((column) => (
            <span key={column.key}>
              {column.render?.(
                column.dataIndex ? row[column.dataIndex] : undefined,
                row,
              )}
            </span>
          ))}
        </div>
      ))}
    </div>
  ),
}));
vi.mock("@zstack/zsphere-config", () => ({ getMenuTree: () => [] }));

const selectedList = [
  {
    key: "vm",
    name: "虚拟机",
    selectedAPINum: 1,
    api: {
      viewVm: {
        name: "viewVm",
        description: "查看虚拟机",
        api: "api.vm.view",
        selected: true,
      },
    },
  },
  {
    key: "ha",
    name: "高可用",
    selectedAPINum: 1,
    api: {
      viewHa: {
        name: "viewHa",
        description: "查看高可用",
        api: "api.ha.view",
        selected: true,
      },
    },
  },
];
function mount() {
  render(
    <IntlProvider locale="zh-CN">
      <EditResourceAuth
        visible
        setVisible={() => {}}
        selectedList={selectedList}
        source={{ uuid: "role-test", name: "Role" }}
      />
    </IntlProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("editing a filtered role permission draft", () => {
  it("keeps hidden existing permissions when a search is submitted without edits", async () => {
    mount();
    fireEvent.change(screen.getByPlaceholderText("搜索名称"), {
      target: { value: "高可用" },
    });
    await waitFor(() => expect(screen.queryByTestId("vm")).toBeNull());
    fireEvent.click(screen.getByText("提交权限"));
    expect(doAction.mock.calls[0][0].payload).toEqual({
      uuid: "role-test",
      deletePolicies: [],
      createPolicies: [],
    });
  });

  it("preserves edits across filtering and clearing while changing only the edited permission", async () => {
    mount();
    const search = screen.getByPlaceholderText("搜索名称");
    fireEvent.change(search, { target: { value: "高可用" } });
    await waitFor(() => expect(screen.queryByTestId("vm")).toBeNull());
    fireEvent.click(screen.getByRole("switch"));
    fireEvent.change(search, { target: { value: "" } });
    await waitFor(() => expect(screen.getByTestId("vm")).toBeTruthy());
    expect(
      screen
        .getByTestId("ha")
        .querySelector('[role="switch"]')
        ?.getAttribute("aria-checked"),
    ).toBe("false");
    fireEvent.click(screen.getByText("提交权限"));
    expect(doAction.mock.calls[0][0].payload).toEqual({
      uuid: "role-test",
      deletePolicies: ["api.ha.view"],
      createPolicies: [],
    });
  });
});
