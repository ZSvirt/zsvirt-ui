import { render, screen, within } from "@testing-library/react";
import zhCN from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import type { L2Network } from "@zstack/zsphere-types/graphql";
import BasicInfo from "./basic-info";

vi.mock("@zstack/hooks", () => ({
  useTime: () => ({ getServerTime: vi.fn() }),
}));

vi.mock("@zstack/zsphere-components", () => ({
  DraggableCard: ({ children }: { children?: ReactNode }) => children,
  List: ({
    list,
  }: {
    list: Array<{ label: ReactNode; value?: ReactNode; canModify?: boolean }>;
  }) => (
    <dl>
      {list.map((item, index) => (
        <div key={index}>
          <dt>{item.label}</dt>
          <dd>
            {item.value ?? "-"}
            {item.canModify && <button>Edit</button>}
          </dd>
        </div>
      ))}
    </dl>
  ),
  ResourceName: () => null,
  ShareType: () => null,
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  LongText: ({ value }: { value?: string }) => value ?? "-",
}));

const renderDescription = (current: Partial<L2Network>) => {
  render(
    <IntlProvider locale="zh-CN" messages={zhCN}>
      <BasicInfo current={{ uuid: "switch-1", ...current } as L2Network} />
    </IntlProvider>,
  );
  return within(screen.getByText(zhCN.description).parentElement!);
};

describe("distributed switch description", () => {
  it("preserves an ordinary switch description and editability", () => {
    const row = renderDescription({
      description: "user description",
    });
    expect(row.getByText("user description")).toBeTruthy();
    expect(row.getByRole("button", { name: "Edit" })).toBeTruthy();
  });

});
