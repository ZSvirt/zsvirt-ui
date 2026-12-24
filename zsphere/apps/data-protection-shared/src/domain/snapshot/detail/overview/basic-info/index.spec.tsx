import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import BasicInfo from ".";
import type { SnapshotGroupDetail } from "../../../types";

vi.mock("@zstack/design", () => ({
  Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));

vi.mock("@zstack/hooks", () => ({
  useTime: () => ({
    getServerTime: () => ({ format: () => "2026-08-21 00:00:00" }),
  }),
}));

vi.mock("@zstack/icon", () => ({
  IconAlertTriangleFill: ({ className }: { className?: string }) => (
    <svg data-testid="incomplete-icon" className={className} />
  ),
}));

vi.mock("@zstack/zsphere-components", () => ({
  DraggableCard: ({ children }: { children?: ReactNode }) => (
    <section>{children}</section>
  ),
  List: ({ list }: { list: Array<{ label: ReactNode; value: ReactNode }> }) => (
    <dl>
      {list.map((item, index) => (
        <div key={index}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  ),
  ResourceName: ({ value }: { value?: ReactNode }) => <span>{value}</span>,
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  CopyableText: ({ children }: { children?: ReactNode }) => (
    <span>{children}</span>
  ),
  LongText: ({ value }: { value?: ReactNode }) => <span>{value}</span>,
}));

vi.mock("@zstack/zsphere-types", () => ({
  LeftNavType: { ClusterHost: "ClusterHost" },
  VmInstanceState: { Destroyed: "Destroyed" },
}));

vi.mock("@zstack/zsphere-utils", () => ({
  formatStorage: () => "0 B",
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

const createGroupDetail = (incomplete: boolean): SnapshotGroupDetail => ({
  uuid: "group-uuid",
  snapshotType: "Group" as SnapshotGroupDetail["snapshotType"],
  createDate: "2026-08-21T00:00:00Z",
  volumeSnapshotRefs: [],
  incomplete,
});

describe("snapshot group integrity in basic information", () => {
  it("keeps hook order stable while the detail query resolves", () => {
    const { rerender } = render(<BasicInfo displayLocation="list" />);

    expect(screen.queryByText("快照状态")).toBeNull();

    expect(() => {
      rerender(
        <BasicInfo detail={createGroupDetail(false)} displayLocation="list" />,
      );
    }).not.toThrow();
    expect(screen.getByText("完整")).toBeTruthy();
  });

  it("renders Complete as the final status value without an icon", () => {
    render(
      <BasicInfo detail={createGroupDetail(false)} displayLocation="list" />,
    );

    expect(screen.getByText("快照状态")).toBeTruthy();
    expect(screen.getByText("完整")).toBeTruthy();
    expect(screen.queryByTestId("incomplete-icon")).toBeNull();
  });

  it("renders only the alert icon and Incomplete text for an incomplete group", () => {
    render(
      <BasicInfo detail={createGroupDetail(true)} displayLocation="list" />,
    );

    expect(screen.getByText("快照状态")).toBeTruthy();
    expect(screen.getByText("不完整")).toBeTruthy();
    expect(screen.getByTestId("incomplete-icon")).toBeTruthy();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
