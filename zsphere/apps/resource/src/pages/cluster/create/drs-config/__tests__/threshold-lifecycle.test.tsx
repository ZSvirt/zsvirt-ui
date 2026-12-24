import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Form } from "@zstack/design";
import React from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import DrsConfig from "..";
import {
  createClusterConfigDefaultValues,
  cpuUsedPercentStr,
  memoryUsedPercentStr,
  type ClusterConfigFormValues,
} from "../../../action/schema";

vi.mock("@zstack/zsphere-hooks", () => ({
  useLazyGlobalConfigQuery: () => ({}),
}));
afterEach(cleanup);

function mount() {
  let form!: UseFormReturn<ClusterConfigFormValues>;
  const defaults = {
    ...createClusterConfigDefaultValues(),
    cpuUsedPercentThreshold: undefined,
    memoryUsedPercentThreshold: undefined,
  };
  function Harness() {
    form = useForm<ClusterConfigFormValues>({ defaultValues: defaults });
    return (
      <Form {...form}>
        <DrsConfig form={form} isCreate />
      </Form>
    );
  }
  render(
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <Harness />
    </IntlProvider>,
  );
  const enable = () =>
    fireEvent.click(screen.getByTestId("field-switch-enabledStatus"));
  const monitor = (value: string) =>
    act(() => form.setValue("monitorItem", value));
  return {
    get form() {
      return form;
    },
    defaults,
    enable,
    monitor,
  };
}

describe("create DRS mounted threshold lifecycle", () => {
  it("initializes only the first visible threshold and retains it after switching", () => {
    const h = mount();
    h.enable();
    expect(h.form.getValues("cpuUsedPercentThreshold")).toBe(60);
    expect(h.form.getValues("memoryUsedPercentThreshold")).toBeUndefined();
    h.monitor(memoryUsedPercentStr);
    expect(h.form.getValues("cpuUsedPercentThreshold")).toBe(60);
    expect(h.form.getValues("memoryUsedPercentThreshold")).toBe(60);
  });

  it("retains edited thresholds across monitor and enable switches", () => {
    const h = mount();
    h.enable();
    fireEvent.change(
      screen.getByTestId("field-input-number-cpuUsedPercentThreshold"),
      { target: { value: "74" } },
    );
    h.monitor(memoryUsedPercentStr);
    fireEvent.change(
      screen.getByTestId("field-input-number-memoryUsedPercentThreshold"),
      { target: { value: "70" } },
    );
    h.enable();
    h.enable();
    h.monitor(cpuUsedPercentStr);
    expect(h.form.getValues("cpuUsedPercentThreshold")).toBe(74);
    expect(h.form.getValues("memoryUsedPercentThreshold")).toBe(70);
  });

  it("does not replace a cleared threshold when it becomes visible again", () => {
    const h = mount();
    h.enable();
    fireEvent.change(
      screen.getByTestId("field-input-number-cpuUsedPercentThreshold"),
      { target: { value: "" } },
    );
    h.monitor(memoryUsedPercentStr);
    h.monitor(cpuUsedPercentStr);
    expect(h.form.getValues("cpuUsedPercentThreshold")).toBe("");
  });

  it("reset discards previously mounted thresholds before a new create", () => {
    const h = mount();
    h.enable();
    h.monitor(memoryUsedPercentStr);
    act(() => h.form.reset(h.defaults));
    h.enable();
    expect(h.form.getValues("cpuUsedPercentThreshold")).toBe(60);
    expect(h.form.getValues("memoryUsedPercentThreshold")).toBeUndefined();
  });
});
