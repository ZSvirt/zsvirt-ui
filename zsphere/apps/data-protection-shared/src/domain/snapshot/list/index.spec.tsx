import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import type * as React from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import type { SnapshotTreeViewNode } from "../types";
import Main from "./index";

vi.mock("@apollo/client", () => ({
  gql: () => "",
  useLazyQuery: () => [vi.fn(), {}],
}));

vi.mock("@zstack/design", () => ({
  Alert: ({ children }: { children?: ReactNode }) => children,
}));

vi.mock("@zstack/zsphere-components", () => ({
  Empty: ({ description }: { description: ReactNode }) => (
    <div data-testid="snapshot-empty">{description}</div>
  ),
  TableList: () => <div>Snapshot table</div>,
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  ResizableLayout: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useActionSubscribe: () => undefined,
}));

vi.mock("@zstack/zsphere-types", () => ({ Op: { eq: "eq" } }));

vi.mock("../config", () => ({
  useActionConfig: () => ({}),
  useColumnConfig: () => ({}),
  useQueryConfig: () => ({}),
}));

vi.mock("../hooks", async () => {
  const { createContext } = await vi.importActual<typeof React>("react");
  return { SnapshotContext: createContext({}) };
});

vi.mock("../detail", () => ({ default: () => <div>Snapshot detail</div> }));

vi.mock("./side-list", () => ({
  default: ({
    onChange,
  }: {
    onChange: (node?: SnapshotTreeViewNode) => void;
  }) => (
    <>
      <button
        onClick={() =>
          onChange({
            resourceType: "vm",
            volumeUuid: "volume-1",
          } as SnapshotTreeViewNode)
        }
      >
        Select VM
      </button>
      <button onClick={() => onChange(undefined)}>Clear selection</button>
    </>
  ),
}));

describe("snapshot right pane empty state", () => {
  it.each(["list", "detail"] as const)(
    "shows no data without a selected node in %s view",
    (displayLocation) => {
      render(
        <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
          <Main displayLocation={displayLocation} />
        </IntlProvider>,
      );
      expect(screen.queryByTestId("snapshot-empty")).not.toBeNull();
      expect(screen.queryByText("Snapshot detail")).toBeNull();
    },
  );

  it("restores the empty state when the selected resource disappears", () => {
    render(
      <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
        <Main />
      </IntlProvider>,
    );
    fireEvent.click(screen.getByText("Select VM"));
    expect(screen.queryByText("Snapshot table")).not.toBeNull();
    expect(screen.queryByTestId("snapshot-empty")).toBeNull();

    fireEvent.click(screen.getByText("Clear selection"));
    expect(screen.queryByTestId("snapshot-empty")).not.toBeNull();
    expect(screen.queryByText("Snapshot table")).toBeNull();
  });
});
