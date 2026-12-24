import { cleanup, render, screen } from "@testing-library/react";
import { TimeProvider } from "@zstack/hooks";
import type { HostVO } from "@zstack/zsphere-types/graphql";
import React from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import BasicInfo from "../basic-info";

interface RuntimeListProps {
  list: { label: React.ReactNode; value?: React.ReactNode }[];
}

vi.mock("@zstack/zsphere-components", () => ({
  DraggableCard: ({ children }: React.PropsWithChildren) => children,
  Constant: () => null,
  useIsCurrentTab: () => true,
  List: ({ list }: RuntimeListProps) => (
    <output data-testid="runtime">
      {list.find((item) => item.label === "运行时长")?.value}
    </output>
  ),
}));

vi.mock("@zstack/zsphere-constant", () => ({
  ConstantType: {},
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  LongText: () => null,
  CopyableText: () => null,
}));

const serverNow = Date.UTC(2026, 7, 3, 10, 0, 0);

const renderRuntime = (connectedTime?: string | null, clockGap = 0) => {
  vi.spyOn(Date, "now").mockReturnValue(serverNow + clockGap);
  const detail = {
    connectedTime,
    createDate: String(serverNow),
  } as HostVO;

  return render(
    <IntlProvider
      locale="zh-CN"
      defaultLocale="zh-CN"
      messages={{
        runtime: "运行时长",
        "{n}.day": "{n} 天",
        "{n}.hour": "{n} 小时",
        "{n}.minute": "{n} 分钟",
        "{n}.second": "{n} 秒",
      }}
    >
      <TimeProvider
        serverTime={{ millionSecondsGap: clockGap, timezone: "Asia/Shanghai" }}
      >
        <BasicInfo detail={detail} />
      </TimeProvider>
    </IntlProvider>,
  );
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("host basic info runtime", () => {
  it.each([undefined, null, "", "0", "invalid", "-1"])(
    "leaves runtime empty when the startup timestamp is %s",
    (connectedTime) => {
      renderRuntime(connectedTime);
      expect(screen.getByTestId("runtime").textContent).toBe("");
    },
  );

  it.each([0, 5 * 60 * 1000, -5 * 60 * 1000])(
    "uses server time when the browser clock differs by %i ms",
    (clockGap) => {
      renderRuntime(String(serverNow - 3661 * 1000), clockGap);
      expect(screen.getByTestId("runtime").textContent).toBe(
        "1 小时 1 分钟 1 秒",
      );
    },
  );

  it("shows zero seconds for a valid timestamp equal to the current time", () => {
    renderRuntime(String(serverNow));
    expect(screen.getByTestId("runtime").textContent).toBe("0 秒");
  });
});
