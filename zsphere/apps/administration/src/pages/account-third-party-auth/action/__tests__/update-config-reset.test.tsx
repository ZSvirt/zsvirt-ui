import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { OverlayProvider } from "@zstack/design";
import type { ThirdPartyAuthVO } from "@zstack/zsphere-types/graphql";
import React, { useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ action: vi.fn(), refresh: () => {} }));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => mocks.action }));
const documents = vi.hoisted(() => ({
  editAccountThirdPartyAuthConfig: "editAccountThirdPartyAuthConfig",
  getOAuthClientSecret: "getOAuthClientSecret",
  testConnectionThirdParty: "testConnectionThirdParty",
  updateThirdPartyAuth: "updateThirdPartyAuth",
}));
vi.mock("../../../../gql/account-third-party-auth.gql", () => documents);
vi.mock("/src/gql/account-third-party-auth.gql", () => documents);
vi.mock("/src/gql/account-third-party-auth.gql?import", () => documents);
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    visible,
    setVisible,
    form,
    children,
  }: React.PropsWithChildren<{
    visible: boolean;
    setVisible: (value: boolean) => void;
    form: { resetFields: () => void };
  }>) =>
    visible ? (
      <div role="dialog">
        {children}
        <button
          onClick={() => {
            form.resetFields();
            setVisible(false);
          }}
        >
          Cancel
        </button>
      </div>
    ) : null,
}));

import UpdateConfig from "../update-config";

const original = {
  uuid: "ldap-reset-fixture",
  name: "fixture",
  serverType: "OpenLdap",
  base: "ou=People,dc=fixture",
  username: "cn=admin,dc=fixture",
  usernameProperty: "uid",
  filter: "(uid=fixture)",
  url: "ldap://192.0.2.1:389",
  encryption: "None",
} as ThirdPartyAuthVO;
function Harness() {
  const [current, setCurrent] = useState(original);
  const [visible, setVisible] = useState(true);
  mocks.refresh = () => setCurrent((value) => ({ ...value }));
  return (
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <OverlayProvider>
        <button onClick={() => setVisible(true)}>Open</button>
        <button onClick={() => mocks.refresh()}>Refresh</button>
        <button
          onClick={() =>
            setCurrent((value) => ({
              ...value,
              uuid: "same-values-other-fixture",
            }))
          }
        >
          Other identity
        </button>
        <button
          onClick={() =>
            setCurrent((value) => ({
              ...value,
              uuid: "other-fixture",
              filter: "(uid=other)",
            }))
          }
        >
          Other
        </button>
        <UpdateConfig
          visible={visible}
          setVisible={setVisible}
          selectedList={[current]}
        />
      </OverlayProvider>
    </IntlProvider>
  );
}
const field = (name: string) =>
  document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `[name="${name}"]`,
  )!;
const draft = "(&(objectClass=person)(uid=fixture))";
const fill = () => {
  fireEvent.change(field("filter"), { target: { value: draft } });
  fireEvent.change(field("configInfo.password"), {
    target: { value: "fixture-only-value" },
  });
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
  mocks.action.mockImplementation(() => mocks.refresh());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("preserves unsaved LDAP fields and credential after a connection test refresh with identical resource values", async () => {
  render(<Harness />);
  fill();
  fireEvent.click(screen.getByRole("button", { name: "测试连接" }));
  await waitFor(() => expect(mocks.action).toHaveBeenCalledTimes(1));
  expect(mocks.action.mock.calls[0][0].mutation).toBe(
    "testConnectionThirdParty",
  );
  expect(mocks.action.mock.calls[0][0].payload.filter).toBe(draft);
  expect(field("filter").value).toBe(draft);
  expect(field("configInfo.password").value).toBe("fixture-only-value");
});

it("keeps validation errors and drafts on an unrelated identical resource refresh", async () => {
  render(<Harness />);
  fireEvent.change(field("filter"), { target: { value: draft } });
  fireEvent.click(screen.getByRole("button", { name: "测试连接" }));
  await waitFor(() =>
    expect(field("configInfo.password").getAttribute("aria-invalid")).toBe(
      "true",
    ),
  );
  fireEvent.click(screen.getByText("Refresh"));
  expect(field("filter").value).toBe(draft);
  expect(field("configInfo.password").getAttribute("aria-invalid")).toBe(
    "true",
  );
  expect(mocks.action).not.toHaveBeenCalled();
});

it("still discards draft and credential on cancel/reopen and initializes a different resource", async () => {
  render(<Harness />);
  fill();
  fireEvent.click(screen.getByText("Cancel"));
  fireEvent.click(screen.getByText("Open"));
  expect(field("filter").value).toBe(original.filter);
  expect(field("configInfo.password").value).toBe("");
  fill();
  fireEvent.click(screen.getByText("Other"));
  await waitFor(() => expect(field("filter").value).toBe("(uid=other)"));
  expect(field("configInfo.password").value).toBe("");
});

it("clears the credential when switching resources even when all editable values are identical", () => {
  render(<Harness />);
  fill();
  fireEvent.click(screen.getByText("Other identity"));
  expect(field("filter").value).toBe(original.filter);
  expect(field("configInfo.password").value).toBe("");
});
