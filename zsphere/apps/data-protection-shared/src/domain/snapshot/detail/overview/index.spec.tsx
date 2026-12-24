import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import Overview from ".";

vi.mock("@zstack/zsphere-components", () => ({
  Action: () => <div data-testid="action" />,
  Empty: ({ description }: { description?: ReactNode }) => (
    <div data-testid="empty">{description}</div>
  ),
  Spin: () => <div data-testid="loading" />,
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

vi.mock("../../config", () => ({
  useActionConfig: () => ({ list: [], viewMap: {} }),
}));

vi.mock("./basic-info", () => ({
  default: () => <div data-testid="basic-info" />,
}));

vi.mock("./list", () => ({
  default: () => <div data-testid="snapshot-list" />,
}));

describe("snapshot overview query states", () => {
  it("shows a query error instead of an endless loading indicator", () => {
    render(
      <Overview
        displayLocation="list"
        loading={false}
        error={new Error("snapshot detail failed")}
      />,
    );

    expect(screen.getByText("snapshot detail failed")).toBeTruthy();
    expect(screen.queryByTestId("loading")).toBeNull();
  });

  it("shows an empty state when the query succeeds without detail data", () => {
    render(<Overview displayLocation="list" loading={false} />);

    expect(screen.getByText("No data")).toBeTruthy();
    expect(screen.queryByTestId("loading")).toBeNull();
  });
});
