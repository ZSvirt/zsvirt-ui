import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { OverlayProvider } from "@zstack/design";
import type { SnmpAgent } from "@zstack/zsphere-types/graphql";
import React, { useEffect, useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ action: vi.fn(), invalid: vi.fn() }));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => mocks.action }));
vi.mock("@zstack/zsphere-components", () => ({
  ZSVForm: {
    Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  },
}));
// A portal can mount its controls after the parent's reset effect has finished.
// Keep the real RHF adapter, Config, and design controls in this delayed shell.
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    visible,
    setVisible,
    children,
    form,
    onOk,
  }: React.PropsWithChildren<{
    visible: boolean;
    setVisible: (value: boolean) => void;
    form: { validateFields: () => Promise<unknown>; resetFields: () => void };
    onOk: (values: unknown) => void;
  }>) => {
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
      const timer = setTimeout(() => setMounted(visible), 0);
      return () => clearTimeout(timer);
    }, [visible]);
    if (!mounted) return null;
    return (
      <div>
        {children}
        <button
          onClick={() => {
            form.resetFields();
            setVisible(false);
          }}
        >
          Cancel
        </button>
        <button
          onClick={() => {
            void form.validateFields().then((values) => {
              onOk(values);
              form.resetFields();
              setVisible(false);
            }, mocks.invalid);
          }}
        >
          Submit
        </button>
      </div>
    );
  },
}));

import Action from "../edit-config";

const v2 = {
  uuid: "fixture",
  port: 1161,
  version: "v2c",
  readCommunity: "fixture-community",
  userName: null,
  authAlgorithm: null,
  privacyAlgorithm: null,
} as SnmpAgent;
const v3 = {
  ...v2,
  version: "v3",
  userName: "fixture-user",
  authAlgorithm: "MD5",
  privacyAlgorithm: "DES",
} as SnmpAgent;

function Harness({ initial }: { initial: SnmpAgent }) {
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState(initial);
  return (
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <OverlayProvider>
        <button onClick={() => setVisible(true)}>Open</button>
        <button onClick={() => setCurrent(v2)}>Record v2</button>
        <button onClick={() => setCurrent(v3)}>Record v3</button>
        <Action
          visible={visible}
          setVisible={setVisible}
          selectedList={[current]}
        />
      </OverlayProvider>
    </IntlProvider>
  );
}
const input = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
const change = (name: string, value: string) => {
  expect(input(name)).not.toBeNull();
  fireEvent.change(input(name)!, { target: { value } });
};
const open = async () => {
  fireEvent.click(screen.getByText("Open"));
  await screen.findByText("Submit");
};
const cancel = async () => {
  fireEvent.click(screen.getByText("Cancel"));
  await waitFor(() => expect(screen.queryByText("Submit")).toBeNull());
};
const submit = async () => {
  fireEvent.click(screen.getByText("Submit"));
  await waitFor(() => expect(mocks.action).toHaveBeenCalledOnce());
  return mocks.action.mock.calls[0][0].payload;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("delayed v2 mount and cancel/reopen keep the community branch and initial value", async () => {
  render(<Harness initial={v2} />);
  await open();
  expect(
    screen.getByRole("radio", { name: "v2c" }).getAttribute("aria-checked"),
  ).toBe("true");
  expect(input("readCommunity")?.value).toBe(v2.readCommunity);
  change("readCommunity", "unsaved");
  await cancel();
  await open();
  expect(input("readCommunity")?.value).toBe(v2.readCommunity);
  expect(input("userName")).toBeNull();
});

it("delayed v3 mount and reopen show both checked switches and their password fields", async () => {
  render(<Harness initial={v3} />);
  await open();
  for (const control of screen.getAllByRole("switch"))
    expect(control.getAttribute("aria-checked")).toBe("true");
  expect(input("authPassword")?.value).toBe("");
  expect(input("privacyPassword")?.value).toBe("");
  await cancel();
  await open();
  expect(input("authPassword")?.value).toBe("");
  expect(input("privacyPassword")?.value).toBe("");
});

it("switching selected records while closed resets both version and conditional fields", async () => {
  render(<Harness initial={v2} />);
  await open();
  await cancel();
  fireEvent.click(screen.getByText("Record v3"));
  await open();
  expect(input("userName")?.value).toBe(v3.userName);
  expect(input("authPassword")).not.toBeNull();
  await cancel();
  fireEvent.click(screen.getByText("Record v2"));
  await open();
  expect(input("readCommunity")?.value).toBe(v2.readCommunity);
  expect(input("userName")).toBeNull();
});

it("v3 to v2 projects only v2 fields and excludes hidden credentials", async () => {
  render(<Harness initial={v3} />);
  await open();
  fireEvent.click(screen.getByRole("radio", { name: "v2c" }));
  change("readCommunity", "fixture-community");
  expect(await submit()).toEqual({
    uuid: "fixture",
    port: 1161,
    version: "v2c",
    readCommunity: "fixture-community",
  });
});

it("existing v3 rejects blank active passwords like the native editor", async () => {
  render(<Harness initial={v3} />);
  await open();
  fireEvent.click(screen.getByText("Submit"));
  await waitFor(() => expect(mocks.invalid).toHaveBeenCalled());
  expect(mocks.action).not.toHaveBeenCalled();
});

it("turning authentication off also turns encryption off and excludes hidden values", async () => {
  render(<Harness initial={v3} />);
  await open();
  for (const name of [
    "authPassword",
    "confirmAuthPassword",
    "privacyPassword",
    "confirmPrivacyPassword",
  ])
    change(name, "fixture-password");
  fireEvent.click(screen.getAllByRole("switch")[0]);
  await waitFor(() =>
    expect(screen.getAllByRole("switch")[1].getAttribute("aria-checked")).toBe(
      "false",
    ),
  );
  expect(screen.getAllByRole("switch")[1].hasAttribute("disabled")).toBe(true);
  expect(input("privacyPassword")).toBeNull();
  expect(await submit()).toEqual({
    uuid: "fixture",
    port: 1161,
    version: "v3",
    userName: "fixture-user",
  });
});

it("turning encryption off retains only enabled authentication fields", async () => {
  render(<Harness initial={v3} />);
  await open();
  change("authPassword", "fixture-password");
  change("confirmAuthPassword", "fixture-password");
  fireEvent.click(screen.getAllByRole("switch")[1]);
  expect(await submit()).toEqual({
    uuid: "fixture",
    port: 1161,
    version: "v3",
    userName: "fixture-user",
    authAlgorithm: "MD5",
    authPassword: "fixture-password",
  });
});

it("v2 to v3 excludes the hidden community and default algorithms with switches off", async () => {
  render(<Harness initial={v2} />);
  await open();
  fireEvent.click(screen.getByRole("radio", { name: "v3" }));
  change("userName", "fixture-user");
  expect(await submit()).toEqual({
    uuid: "fixture",
    port: 1161,
    version: "v3",
    userName: "fixture-user",
  });
});

it("mismatched active passwords block submission and cancel clears them", async () => {
  render(<Harness initial={v3} />);
  await open();
  change("authPassword", "fixture-password");
  change("confirmAuthPassword", "different-password");
  fireEvent.click(screen.getByText("Submit"));
  await waitFor(() => expect(mocks.invalid).toHaveBeenCalled());
  expect(mocks.action).not.toHaveBeenCalled();
  await cancel();
  await open();
  expect(input("authPassword")?.value).toBe("");
});
