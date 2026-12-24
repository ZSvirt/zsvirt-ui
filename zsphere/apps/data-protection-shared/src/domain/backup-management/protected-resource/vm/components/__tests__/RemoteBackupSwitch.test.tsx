import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { SyncSwitch } from "../RemoteBackupSwitch";

vi.stubGlobal(
  "ResizeObserver",
  class ResizeObserver {
    disconnect() {}

    observe() {}

    unobserve() {}
  },
);

vi.mock("@zstack/zsphere-components", () => ({
  Form: {
    Item: ({ children }: { children?: ReactNode }) => children,
  },
  Switch: ({ disabled }: { disabled?: boolean }) => (
    <button type="button" role="switch" disabled={disabled} />
  ),
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

describe("SyncSwitch", () => {
  it("shows the disabled reason when hovering the switch wrapper", async () => {
    render(
      <SyncSwitch
        remoteBackupStorage={{ uuid: "remote-storage-uuid" }}
        disabled
        disabledTooltip="Encrypted VMs cannot be synchronized to remote backup storage."
      />,
    );

    const switchElement = screen.getByRole("switch");
    const tooltipTrigger = switchElement.parentElement;

    expect(switchElement.hasAttribute("disabled")).toBe(true);
    expect(tooltipTrigger?.classList.contains("inline-flex")).toBe(true);

    fireEvent.pointerMove(tooltipTrigger as HTMLElement, {
      pointerType: "mouse",
    });

    expect((await screen.findByRole("tooltip")).textContent).toContain(
      "Encrypted VMs cannot be synchronized to remote backup storage.",
    );
  });
});
