import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { BaremetalChassis } from "@zstack/zsphere-types/graphql";
import { describe, expect, it, vi } from "vitest";

import Action from "../get-hardware-info";

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => strings,
  useLazyQuery: (
    _query: unknown,
    options: {
      onCompleted: (data: {
        baremetalPxeServerList: { total: number };
      }) => void;
    },
  ) => {
    const data = {
      baremetalPxeServerList: {
        total: 1,
      },
    };

    return [vi.fn(() => options.onCompleted(data)), { data }];
  },
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogBase: () => null,
  DialogP1: ({
    visible,
    setVisible,
  }: {
    visible: boolean;
    setVisible: (visible: boolean) => void;
  }) =>
    visible ? (
      <div role="dialog">
        <button type="button" onClick={() => setVisible(false)}>
          关闭
        </button>
        <button type="button" onClick={() => setVisible(false)}>
          取消
        </button>
      </div>
    ) : null,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => vi.fn(),
}));

vi.mock("@zstack/zsphere-types", () => ({
  BaremetalChassisPowerStatusType: {
    Rebooting: "Rebooting",
  },
  Op: {
    eq: "eq",
  },
}));

vi.mock("ahooks", () => ({
  usePersistFn: (fn: unknown) => fn,
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

describe.each(["取消", "关闭"])("获取硬件信息弹窗", (buttonName) => {
  it(`点击“${buttonName}”时关闭弹窗`, async () => {
    const setVisible = vi.fn();

    render(
      <Action
        visible
        setVisible={setVisible}
        view="main"
        position="toolbar"
        selectedList={
          [
            {
              uuid: "chassis-1",
              name: "sb1",
              clusterUuid: "cluster-1",
            },
          ] as BaremetalChassis[]
        }
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: buttonName }));

    expect(setVisible).toHaveBeenCalledWith(false);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
