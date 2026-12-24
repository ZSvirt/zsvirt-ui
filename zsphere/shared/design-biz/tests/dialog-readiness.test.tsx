import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { afterEach, expect, it, vi } from "vitest";

import { DialogP0 } from "../src/components/dialog/dialog-p0";
import { DialogP3 } from "../src/components/dialog/dialog-p3";

afterEach(cleanup);

it("keeps a disabled resource confirmation open without calling its action", () => {
  const onConfirm = vi.fn();
  const setVisible = vi.fn();
  const renderDialog = (confirmDisabled: boolean) => (
    <IntlProvider locale="zh-CN">
      <DialogP3
        visible
        title="删除镜像"
        resourceNames={["Image"]}
        bannerMessage="等待查询"
        confirmDisabled={confirmDisabled}
        onConfirm={onConfirm}
        setVisible={setVisible}
      />
    </IntlProvider>
  );
  const view = render(renderDialog(true));
  fireEvent.click(screen.getByRole("button", { name: "确定" }));
  expect(onConfirm).not.toHaveBeenCalled();
  expect(setVisible).not.toHaveBeenCalled();
  view.rerender(renderDialog(false));
  fireEvent.click(screen.getByRole("button", { name: "确定" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(setVisible).toHaveBeenCalledWith(false);
});

it("blocks form submission when a valid deletion word is entered but prerequisites are unavailable", async () => {
  const onConfirm = vi.fn();
  const setVisible = vi.fn();
  render(
    <IntlProvider locale="zh-CN">
      <DialogP0
        visible
        title="删除镜像"
        resourceNames={["Image"]}
        bannerMessage="等待查询"
        confirmDisabled
        onConfirm={onConfirm}
        setVisible={setVisible}
      />
    </IntlProvider>,
  );
  fireEvent.change(screen.getByTestId("delete-input"), {
    target: { value: "delete" },
  });
  await act(async () => {
    fireEvent.submit(screen.getByTestId("delete-input").closest("form")!);
  });
  expect(onConfirm).not.toHaveBeenCalled();
  expect(setVisible).not.toHaveBeenCalled();
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "确定删除" })
      .disabled,
  ).toBe(true);
});
