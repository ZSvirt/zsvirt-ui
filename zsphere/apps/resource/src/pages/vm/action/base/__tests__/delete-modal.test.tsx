import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import DeleteModal from "../delete-modal";

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => strings.join(""),
  useQuery: () => ({
    data: {
      globalConfigList: {
        list: [
          { category: "vm", name: "deletionPolicy", value: "Delay" },
          { category: "vm", name: "expungeInterval", value: "86400" },
          { category: "vm", name: "expungePeriod", value: "604800" },
        ],
      },
    },
  }),
}));

vi.mock("@zstack/design", () => ({
  Alert: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Button: ({
    children,
    onClick,
  }: {
    children?: ReactNode;
    onClick?: () => void;
  }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  Checkbox: ({
    checked,
    onCheckedChange,
  }: {
    checked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
  }) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onCheckedChange?.(event.target.checked)}
    />
  ),
  Tooltip: ({ children }: { children?: ReactNode }) => children,
}));

vi.mock("@zstack/zsphere-components", () => ({
  useSetTab: () => ({ setTabMultiple: vi.fn() }),
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogBase: ({
    children,
    footer,
    visible,
  }: {
    children?: ReactNode;
    footer?: ReactNode;
    visible: boolean;
  }) =>
    visible ? (
      <div>
        {children}
        {footer}
      </div>
    ) : null,
  DialogSelectedResource: () => null,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => vi.fn(),
}));

vi.mock("@zstack/zsphere-types", () => ({
  LeftNavType: { ClusterHost: "cluster-host" },
  NavView: { Resource: "resource" },
  VmInstanceState: { Destroying: "Destroying" },
}));

vi.mock("@zstack/zsphere-utils", () => ({
  formatSecToPeriod: () => "7 天",
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({
      defaultMessage,
      id,
    }: {
      defaultMessage?: string;
      id: string;
    }) => defaultMessage ?? id,
  }),
}));

vi.mock("react-markdown", () => ({
  default: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock("react-router", () => ({
  useLocation: () => ({ pathname: "/virtualization-resource/vm", search: "" }),
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));

describe("delete VM modal", () => {
  it("clears the delete-volume selection after the modal closes", () => {
    const props = {
      position: "toolbar" as const,
      selectedList: [{ name: "vm-1", uuid: "vm-1" }] as never[],
      setVisible: vi.fn(),
      view: {} as never,
    };
    const { rerender } = render(<DeleteModal {...props} visible />);

    const checkbox = screen.getByRole("checkbox");
    fireEvent.click(checkbox);
    expect((checkbox as HTMLInputElement).checked).toBe(true);

    rerender(<DeleteModal {...props} visible={false} />);
    rerender(<DeleteModal {...props} visible />);

    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
      false,
    );
  });
});
