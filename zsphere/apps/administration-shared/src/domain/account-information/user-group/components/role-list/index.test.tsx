// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@zstack/design", () => ({
  Text: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@zstack/zsphere-components", () => ({
  ResourceName: ({
    value,
    link,
  }: {
    value: string;
    link?: { uuid: string; to: string; microAppName: string };
  }) =>
    link ? (
      <a
        data-testid="role-link"
        data-micro-app-name={link.microAppName}
        href={`${link.to}?uuid=${link.uuid}`}
      >
        {value}
      </a>
    ) : (
      <span>{value}</span>
    ),
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

import RoleList from ".";

afterEach(cleanup);

describe("user group RoleList", () => {
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["empty array", []],
  ])("renders None when role is %s", (_label, role) => {
    render(
      <RoleList
        current={{ role }}
        uuid="current-role"
        goToabstract={vi.fn()}
      />,
    );

    expect(screen.getByText("None").textContent).toBe("None");
  });

  it("preserves current-role navigation and other role links", () => {
    const goToabstract = vi.fn();

    render(
      <RoleList
        current={{
          role: [
            { uuid: "current-role", name: "Current Role" },
            { uuid: "other-role", name: "Other Role" },
          ],
        }}
        uuid="current-role"
        goToabstract={goToabstract}
      />,
    );

    fireEvent.click(screen.getByText("Current Role"));
    expect(goToabstract).toHaveBeenCalledTimes(1);

    const otherRoleLink = screen.getByTestId("role-link");
    expect(otherRoleLink.getAttribute("href")).toBe("/role?uuid=other-role");
    expect(otherRoleLink.getAttribute("data-micro-app-name")).toBe(
      "virtualization-administration",
    );
  });
});
