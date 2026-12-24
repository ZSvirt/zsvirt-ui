import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { PhysicalNic } from "@zstack/zsphere-types/graphql";
import React from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SriovGenerateAction from "../sriov-generate-modal";

const boundary = vi.hoisted(() => ({ action: vi.fn() }));
vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => boundary.action,
}));

const requiredMessage = "输入内容不能为空";
const rangeMessage = "输入内容应该为整数数字，设置数值范围为[1, 8]";

function mount() {
  const close = vi.fn();
  const setSelectedList = vi.fn();
  const refetch = vi.fn();
  const selectedList = [
    {
      uuid: "test-physical-nic",
      pciDevice: {
        uuid: "test-pci-device",
        physicalNicDeviceMaxPartNum: 8,
      },
    } as PhysicalNic,
  ];
  render(
    <IntlProvider
      locale="zh-CN"
      defaultLocale="zh-CN"
      messages={{ ok: "Confirm", cancel: "Cancel" }}
    >
      <SriovGenerateAction
        visible
        setVisible={close}
        selectedList={selectedList}
        setSelectedList={setSelectedList}
        refetch={refetch}
      />
    </IntlProvider>,
  );
  return { close, setSelectedList, refetch };
}

const input = () => screen.getByRole<HTMLInputElement>("textbox");
const confirm = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Confirm" });

async function expectVisibleError(message: string) {
  const error = await screen.findByText(message);
  expect(error.closest('[hidden], [aria-hidden="true"]')).toBeNull();
  expect(getComputedStyle(error).display).not.toBe("none");
  expect(getComputedStyle(error).visibility).not.toBe("hidden");
  expect(input().getAttribute("aria-invalid")).toBe("true");
  expect(input().getAttribute("aria-describedby")?.split(" ")).toContain(
    error.id,
  );
  expect(error.getAttribute("role")).toBe("alert");
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw new Error("Unexpected network request in SR-IOV test");
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SR-IOV generate validation feedback", () => {
  it("shows the cleared-input error, blocks submit, and clears it after a valid edit", async () => {
    const { close, setSelectedList, refetch } = mount();
    expect(input().value).toBe("8");
    expect(screen.getByRole("slider").getAttribute("aria-valuenow")).toBe("8");

    fireEvent.change(input(), { target: { value: "" } });
    fireEvent.click(confirm());
    await waitFor(() => expect(confirm().disabled).toBe(false));
    expect(boundary.action).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    expect(input().value).toBe("");
    expect(screen.getByRole("slider").getAttribute("aria-valuenow")).toBe("1");
    await expectVisibleError(requiredMessage);

    fireEvent.change(input(), { target: { value: "8" } });
    await waitFor(() => expect(screen.queryByText(requiredMessage)).toBeNull());
    expect(input().getAttribute("aria-invalid")).toBe("false");
    fireEvent.click(confirm());
    await waitFor(() => expect(boundary.action).toHaveBeenCalledTimes(1));
    expect(boundary.action.mock.calls[0][0]).toMatchObject({
      payload: { virtPartNum: 8, pciDeviceUuid: "test-pci-device" },
      total: 1,
      type: "physicalNic",
    });
    expect(close).toHaveBeenCalledWith(false);
    expect(setSelectedList).toHaveBeenCalledWith([]);
    boundary.action.mock.calls[0][0].onFinish();
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["0", "9", "1.5"])(
    "keeps the existing integer/range rule visible for %s",
    async (value) => {
      const { close } = mount();
      fireEvent.change(input(), { target: { value } });
      fireEvent.click(confirm());
      await waitFor(() => expect(confirm().disabled).toBe(false));
      expect(boundary.action).not.toHaveBeenCalled();
      expect(close).not.toHaveBeenCalled();
      await expectVisibleError(rangeMessage);
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("clears an error through the real slider and keeps the old control layout", async () => {
    mount();
    const slider = screen.getByRole("slider");
    const sliderColumn = slider.closest(".w-1\\/2");
    const inputColumn = input().closest(".w-\\[16\\.67\\%\\]");
    expect(sliderColumn).not.toBeNull();
    expect(inputColumn).not.toBeNull();
    expect(sliderColumn?.parentElement).toBe(inputColumn?.parentElement);
    expect(
      sliderColumn?.parentElement?.classList.contains("justify-center"),
    ).toBe(true);
    expect(input().closest(".mx-4")).not.toBeNull();
    fireEvent.change(input(), { target: { value: "" } });
    await expectVisibleError(requiredMessage);
    fireEvent.keyDown(slider, { key: "ArrowRight", keyCode: 39, which: 39 });
    await waitFor(() => expect(input().value).toBe("2"));
    await waitFor(() => expect(screen.queryByText(requiredMessage)).toBeNull());
    fireEvent.click(confirm());
    await waitFor(() => expect(boundary.action).toHaveBeenCalledTimes(1));
    expect(boundary.action.mock.calls[0][0].payload.virtPartNum).toBe(2);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["1", "8"])(
    "submits the unchanged boundary value %s",
    async (value) => {
      mount();
      fireEvent.change(input(), { target: { value } });
      fireEvent.click(confirm());
      await waitFor(() => expect(boundary.action).toHaveBeenCalledTimes(1));
      expect(boundary.action.mock.calls[0][0].payload).toEqual({
        virtPartNum: Number(value),
        pciDeviceUuid: "test-pci-device",
      });
      expect(screen.queryByText(requiredMessage)).toBeNull();
      expect(screen.queryByText(rangeMessage)).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
    },
  );
});
