import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { IListProps } from "@zstack/zsphere-types";
import { Op } from "@zstack/zsphere-types";
import type { CandidateSharedBlock } from "@zstack/zsphere-types/graphql";
import { useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import SharedBlockList from "./index";

vi.stubGlobal(
  "ResizeObserver",
  class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
const unmanaged: CandidateSharedBlock = {
  uuid: "unmanaged-wwid",
  name: "unmanaged-wwid",
  wwid: "unmanaged-wwid",
  managementStatus: "unmanaged",
};

vi.mock("../../../../gql/shared-block.gql?import", () => ({
  candidateSharedBlockList: {},
}));
vi.mock("../config/index", () => ({
  useQueryConfig: () => ({}),
  useColumnConfig: () => ({}),
}));
vi.mock("@zstack/zsphere-components", () => ({
  TableList: ({ value, onChange }: IListProps<CandidateSharedBlock>) => {
    const [page, setPage] = useState(1);
    return (
      <div>
        <output data-testid="selection">{JSON.stringify(value)}</output>
        <output data-testid="page">{page}</output>
        <button onClick={() => setPage(2)}>next page</button>
        <button onClick={() => onChange?.([unmanaged])}>
          select unmanaged
        </button>
      </div>
    );
  },
}));

function Selector({
  initialValue = [],
}: {
  initialValue?: CandidateSharedBlock[];
}) {
  const [value, onChange] = useState(initialValue);
  return (
    <IntlProvider locale="zh-CN" messages={{}}>
      <SharedBlockList
        view="select"
        value={value}
        onChange={onChange}
        defaultQuery={{
          start: 100,
          limit: 20,
          conditions: [
            { key: "clusterUuid", op: Op.eq, value: "cluster" },
            { key: "__IscsiServerUuids__", op: Op.eq, value: "target" },
          ],
        }}
      />
    </IntlProvider>
  );
}

const switchTab = (name: string) =>
  fireEvent.mouseDown(screen.getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });

afterEach(cleanup);

describe("SAN candidate management tabs", () => {
  it("renders accessible management tabs with managed selected initially", () => {
    render(<Selector />);
    expect(screen.getByRole("tab", { name: "已纳管" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "未纳管" })).toBeTruthy();
    expect(
      screen.getByRole("tab", { name: "已纳管" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the warning on an empty unmanaged page and resets pagination and draft selection on tab changes", () => {
    render(<Selector />);
    fireEvent.click(screen.getByText("next page"));
    switchTab("未纳管");
    expect(screen.getByTestId("page").textContent).toBe("1");
    expect(screen.getByRole("alert").textContent).toContain(
      "平台无法保证该设备的生命周期管理",
    );
    fireEvent.click(screen.getByText("select unmanaged"));
    fireEvent.click(screen.getByText("next page"));
    switchTab("已纳管");
    expect(screen.getByTestId("selection").textContent).toBe("[]");
    expect(screen.getByTestId("page").textContent).toBe("1");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("defaults to managed when reopened and warns for previously confirmed unmanaged selections", () => {
    const first = render(<Selector />);
    switchTab("未纳管");
    first.unmount();
    render(<Selector initialValue={[unmanaged]} />);
    expect(
      screen.getByRole("tab", { name: "已纳管" }).getAttribute("data-state"),
    ).toBe("active");
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByTestId("selection").textContent).toContain(
      "unmanaged-wwid",
    );
  });
});
