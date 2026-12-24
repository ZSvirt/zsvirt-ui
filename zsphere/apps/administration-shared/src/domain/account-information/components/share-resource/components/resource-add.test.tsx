// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

const formState = vi.hoisted(() => ({
  resources: [] as { uuid: string; name: string }[],
}));

// Isolate the legacy form and remote resource tree; keep the real design Button
// and native form default actions so an omitted button type fails this test.
vi.mock("@zstack/zsphere-components", () => ({
  Form: {
    Item: ({
      children,
    }: {
      children:
        | React.ReactNode
        | ((form: {
            getFieldValue: (path: string | (string | number)[]) => unknown;
          }) => React.ReactNode);
    }) =>
      typeof children === "function"
        ? children({
            getFieldValue: (path) =>
              Array.isArray(path)
                ? formState.resources[Number(path[1])]?.name
                : formState.resources,
          })
        : children,
    List: ({
      children,
    }: {
      children: (
        fields: { key: number }[],
        operations: { add: () => void; remove: () => void },
      ) => React.ReactNode;
    }) =>
      children(
        formState.resources.map((_, key) => ({ key })),
        { add: vi.fn(), remove: vi.fn() },
      ),
  },
}));

vi.mock("./selectResource", () => ({
  default: ({ visible }: { visible: boolean }) =>
    visible ? <div role="dialog" aria-label="Resource selector" /> : null,
}));

import SelectImage from "./SelectImage";
import SelectL2Network from "./SelectL2Network";
import SelectL3Network from "./SelectL3Network";
import SelectVm from "./SelectVm";
import SelectVmTemplate from "./SelectVmTemplate";

afterEach(cleanup);

const selectors = [
  { name: "添加虚拟机", Component: SelectVm },
  { name: "添加镜像", Component: SelectImage },
  { name: "添加模版", Component: SelectVmTemplate },
  { name: "添加分布式交换机", Component: SelectL2Network },
  { name: "添加分布式端口组", Component: SelectL3Network },
];

describe.each([false, true])(
  "resource add with existing selection: %s",
  (selected) => {
    it.each(selectors)(
      "$name opens the selector without validating or submitting the parent form",
      ({ name, Component }) => {
        formState.resources = selected
          ? [{ uuid: "resource-1", name: "Selected resource" }]
          : [];
        const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) =>
          event.preventDefault(),
        );
        const onInvalid = vi.fn();
        const form = {
          getFieldValue: () => formState.resources,
          setFieldsValue: vi.fn(),
        };

        render(
          <IntlProvider locale="zh-CN" defaultLocale="zh-CN" messages={{
            "add.vm": "添加虚拟机",
            "add.image": "添加镜像",
            "add.template": "添加模版",
            "add.l2.network": "添加分布式交换机",
            "add.l3.network": "添加分布式端口组",
          }}>
            <form onSubmit={onSubmit}>
              <label>
                Name
                <input required onInvalid={onInvalid} />
              </label>
              <Component form={form} />
              <button type="submit">Confirm</button>
            </form>
          </IntlProvider>,
        );

        fireEvent.click(screen.getByRole("button", { name }));

        expect(
          screen.getByRole("dialog", { name: "Resource selector" }),
        ).toBeTruthy();
        expect(onInvalid).not.toHaveBeenCalled();
        expect(onSubmit).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
        expect(onInvalid).toHaveBeenCalledTimes(1);
        expect(onSubmit).not.toHaveBeenCalled();

        fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
          target: { value: "New account" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
        expect(onSubmit).toHaveBeenCalledTimes(1);
      },
    );
  },
);
