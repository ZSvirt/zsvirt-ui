import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import type { L2Network } from "@zstack/zsphere-types/graphql";
import L2Header from "../header";

vi.mock("@zstack/zsphere-components", () => ({
  Action: () => null,
  DetailBreadcrumb: () => null,
  Header: {
    Detail: ({ title, icon }: { title: ReactNode; icon: ReactNode }) => (
      <>
        {icon}
        <h1>{title}</h1>
      </>
    ),
  },
  Tag: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  useShare: () => ({ isShareResource: () => false }),
}));

vi.mock("../../config", () => ({
  useActionConfig: () => ({ list: [], viewMap: {} }),
}));


const renderHeader = (header: ReactNode) =>
  render(
    <IntlProvider
      locale="zh-CN"
      messages={{
        default: "默认",
      }}
    >
      {header}
    </IntlProvider>,
  );

describe("distributed switch header", () => {
  it("普通交换机仍按自身 isDefault 显示默认标识", () => {
    renderHeader(
      <L2Header
        current={
          {
            uuid: "flat-switch",
            name: "普通交换机",
            isDefault: true,
          } as L2Network
        }
      />,
    );
    expect(screen.getByText("默认")).toBeTruthy();
  });
});
