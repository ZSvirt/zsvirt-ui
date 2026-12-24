import { fireEvent, render, screen } from "@testing-library/react";
import { SnapshotType } from "@zstack/zsphere-types";
import type { VolumeSnapshot } from "@zstack/zsphere-types/graphql";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DeleteAction from "./delete-modal";

const mocks = vi.hoisted(() => ({
  doAction: vi.fn(),
  getSize: vi.fn(),
}));

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => ({ source: strings.join("") }),
  useLazyQuery: () => [mocks.getSize],
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogP1: ({
    visible,
    onConfirm,
  }: {
    visible: boolean;
    onConfirm: () => void;
  }) =>
    visible ? (
      <button type="button" onClick={onConfirm}>
        confirm
      </button>
    ) : null,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => mocks.doAction,
}));

vi.mock("@zstack/zsphere-types", () => ({
  SnapshotType: { Group: "Group", Single: "Single" },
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

vi.mock("react-markdown", () => ({
  default: ({ children }: { children?: ReactNode }) => children ?? null,
}));

const snapshot = (values: Partial<VolumeSnapshot>): VolumeSnapshot =>
  values as VolumeSnapshot;

describe("snapshot deletion payload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps a single snapshot's own type and uuid", () => {
    render(
      <DeleteAction
        visible
        setVisible={vi.fn()}
        selectedList={[
          snapshot({
            uuid: "single-1",
            name: "single",
            snapshotType: SnapshotType.Single,
          }),
        ]}
        view="sub.volume"
        position="toolbar"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "confirm" }));

    expect(mocks.doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: { uuids: ["single-1"], type: "Single" },
      }),
    );
  });

  it("uses the group uuid when deleting a snapshot group", () => {
    render(
      <DeleteAction
        visible
        setVisible={vi.fn()}
        selectedList={[
          snapshot({
            uuid: "snapshot-1",
            groupUuid: "group-1",
            name: "group",
            snapshotType: SnapshotType.Group,
          }),
        ]}
        view="main"
        position="toolbar"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "confirm" }));

    expect(mocks.doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: { uuids: ["group-1"], type: "Group" },
      }),
    );
  });
});
