import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@zstack/design", () => ({
  Text: ({
    children,
    tooltipTitle,
  }: {
    children: React.ReactNode;
    tooltipTitle?: React.ReactNode;
  }) => (
    <div>
      <div data-testid="cell-content">{children}</div>
      <div data-testid="tooltip-title">{tooltipTitle}</div>
    </div>
  ),
}));

vi.mock("@zstack/zsphere-components", () => ({
  Link: {
    Detail: ({
      children,
      to,
      uuid,
    }: {
      children: React.ReactNode;
      to: string;
      uuid?: string;
    }) => (
      <a data-testid="resource-link" href={`${to}/detail?uuid=${uuid}`}>
        {children}
      </a>
    ),
  },
}));

import { AssociatedObjectNames } from "../associated-object-names";

describe("AssociatedObjectNames", () => {
  it("列表内展示多个关联对象，tooltip 内换行展示完整名称", () => {
    render(
      <AssociatedObjectNames
        items={[
          { uuid: "vm-1", name: "vm-share1" },
          { uuid: "vm-2", name: "vm-share2" },
        ]}
        getLink={(item) =>
          item.uuid
            ? {
                to: "/vm",
                microAppName: "virtualization-resource",
                uuid: item.uuid,
              }
            : undefined
        }
      />,
    );

    expect(screen.getByTestId("cell-content").textContent).toBe(
      "vm-share1, vm-share2",
    );
    expect(screen.getByTestId("tooltip-title").textContent).toBe(
      "vm-share1\nvm-share2",
    );

    const links = screen.getAllByTestId("resource-link");
    expect(links).toHaveLength(2);
    expect(links[0]?.getAttribute("href")).toBe("/vm/detail?uuid=vm-1");
    expect(links[1]?.getAttribute("href")).toBe("/vm/detail?uuid=vm-2");
  });
});
