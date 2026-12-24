import { fireEvent, render, screen } from "@testing-library/react";
import type {
  SchedulerJobGroup,
  VmInstance,
} from "@zstack/zsphere-types/graphql";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DetachVm from "../detach-vm";

const { doActionMock, refreshVmCountMock } = vi.hoisted(() => ({
  doActionMock: vi.fn(),
  refreshVmCountMock: vi.fn(),
}));

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => strings.join(""),
  useLazyQuery: () => [refreshVmCountMock],
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogP3: ({ onConfirm }: { onConfirm: () => void }) => (
    <button type="button" onClick={onConfirm}>
      confirm
    </button>
  ),
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => doActionMock,
}));

vi.mock("@zstack/zsphere-types", () => ({
  Op: { eq: "eq" },
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

describe("DetachVm", () => {
  beforeEach(() => {
    doActionMock.mockReset();
    refreshVmCountMock.mockReset();
  });

  it("submits both VM and root-volume UUIDs when detaching a VM", () => {
    render(
      <DetachVm
        visible
        view="sub.virtualization.backup.policy"
        position="row"
        setVisible={vi.fn()}
        selectedList={[
          {
            uuid: "vm-uuid",
            rootVolumeUuid: "root-volume-uuid",
            name: "vm-1",
          } as VmInstance,
        ]}
        source={
          {
            uuid: "backup-policy-uuid",
            name: "backup-policy",
          } as SchedulerJobGroup
        }
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "confirm" }));

    expect(doActionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: {
          resourceUuids: ["root-volume-uuid", "vm-uuid"],
          uuid: "backup-policy-uuid",
        },
      }),
    );
  });
});
