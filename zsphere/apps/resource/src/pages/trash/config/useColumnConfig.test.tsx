import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import useColumnConfig from "./useColumnConfig";

vi.stubGlobal(
  "ResizeObserver",
  class ResizeObserver {
    disconnect() {}

    observe() {}

    unobserve() {}
  },
);

vi.mock("@zstack/hooks", () => ({
  useTime: () => ({
    getServerTime: vi.fn(),
  }),
}));

vi.mock("@zstack/zsphere-components", () => ({
  useLinkAuth: () => ({
    hasAuth: vi.fn(() => true),
  }),
}));

vi.mock("@zstack/zsphere-utils", () => ({
  formatStorage: (value: number) => String(value),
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

interface TrashRecord {
  trashType: string;
}

const TrashTypeCell = ({ trashType }: TrashRecord) => {
  const columnConfig = useColumnConfig();
  const trashTypeColumn = columnConfig.list.find(
    (column) => column.key === "trashType",
  );
  const renderCell = trashTypeColumn?.render as
    | ((value: TrashRecord) => React.ReactNode)
    | undefined;

  return (
    (renderCell?.({ trashType }) as React.ReactElement | null | undefined) ??
    null
  );
};

describe("trash useColumnConfig", () => {
  it("ellipsizes an overflowing trash type and shows its tooltip", async () => {
    const trashType = "ConvertVolumeSnapshot";
    const { container } = render(<TrashTypeCell trashType={trashType} />);
    const text = container.firstElementChild as HTMLElement | null;

    expect(text).not.toBeNull();
    expect(text?.textContent).toBe(trashType);
    expect(text?.classList.contains("truncate")).toBe(true);
    expect(text?.classList.contains("inline-flex")).toBe(false);
    expect(text?.childElementCount).toBe(0);

    Object.defineProperties(text, {
      clientHeight: { configurable: true, value: 20 },
      offsetWidth: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 20 },
      scrollWidth: { configurable: true, value: 200 },
    });

    fireEvent.mouseEnter(text as HTMLElement);

    expect((await screen.findByRole("tooltip")).textContent).toContain(
      trashType,
    );
  });
});
