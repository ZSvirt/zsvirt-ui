import { render, screen } from "@testing-library/react";
import zhCN from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

vi.mock("@zstack/hooks", () => ({
  useTime: () => ({
    getServerTime: () => ({ format: () => "2026-09-02 10:00:00" }),
  }),
}));

vi.mock("@zstack/zsphere-components", () => ({
  DraggableCard: ({ children }: { children?: ReactNode }) => children,
  List: ({ list }: { list: Array<{ label: ReactNode }> }) => (
    <ol>
      {list.map((item, index) => (
        <li key={index}>{item.label}</li>
      ))}
    </ol>
  ),
  ShareType: () => null,
  useShare: () => ({ isShareResource: () => false }),
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  LongText: () => null,
}));

vi.mock("../../action/edit-config", () => ({ default: () => null }));

import BasicInfo from "./basic-info";

describe("Port Group overview basic information", () => {
  it("places used port count first", () => {
    render(
      <IntlProvider locale="zh-CN" defaultLocale="en" messages={zhCN}>
        <BasicInfo
          current={
            {
              uuid: "port-group-1",
              usedIpCount: 6,
              shareType: "Global",
              owner: { name: "admin" },
            } as never
          }
        />
      </IntlProvider>,
    );

    expect(screen.getAllByRole("listitem")[0]?.textContent).toBe("已用端口数");
  });
});
