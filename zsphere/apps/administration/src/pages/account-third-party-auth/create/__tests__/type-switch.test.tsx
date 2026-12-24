import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { OverlayProvider } from "@zstack/design";
import React, { useEffect, useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { AuthServer } from "../../uitls";

const mocks = vi.hoisted(() => ({ action: vi.fn() }));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => mocks.action }));
vi.mock("../../../../gql/account-third-party-auth.gql", () => ({
  addSSOThirdPartyAuth: "addSSOThirdPartyAuth",
  addThirdPartyAuth: "addThirdPartyAuth",
  syncAccountsFromLdapServer: "syncAccountsFromLdapServer",
  testConnectionThirdParty: "testConnectionThirdParty",
}));
vi.mock("/src/gql/account-third-party-auth.gql", () => ({
  addSSOThirdPartyAuth: "addSSOThirdPartyAuth",
  addThirdPartyAuth: "addThirdPartyAuth",
  syncAccountsFromLdapServer: "syncAccountsFromLdapServer",
  testConnectionThirdParty: "testConnectionThirdParty",
}));
vi.mock("/src/gql/account-third-party-auth.gql?import", () => ({
  addSSOThirdPartyAuth: "addSSOThirdPartyAuth",
  addThirdPartyAuth: "addThirdPartyAuth",
  syncAccountsFromLdapServer: "syncAccountsFromLdapServer",
  testConnectionThirdParty: "testConnectionThirdParty",
}));
// Keep the real create parent, memoized steps, RHF and controls; only replace the portal shell.
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogBase: ({
    visible,
    children,
    footer,
  }: React.PropsWithChildren<{
    visible: boolean;
    footer: React.ReactNode;
  }>) => {
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
      const timer = setTimeout(() => setMounted(visible), 0);
      return () => clearTimeout(timer);
    }, [visible]);
    return mounted ? (
      <div role="dialog">
        {children}
        {footer}
      </div>
    ) : null;
  },
}));

import { StaticFormRow } from "../authentication";
import Create from "../index";

const emptyServers: AuthServer[] = [];
const ldapServers = [
  { uuid: "ldap-fixture", serverType: "OpenLdap" },
] as AuthServer[];
function Harness({ servers = emptyServers }: { servers?: AuthServer[] }) {
  const [visible, setVisible] = useState(false);
  return (
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN" messages={{
      "button.ok": "确定",
      "bottun.cancel": "取消",
    }}>
      <OverlayProvider>
        <button onClick={() => setVisible(true)}>Open</button>
        <Create
          visible={visible}
          setVisible={setVisible}
          existingServers={servers}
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
  await screen.findByRole("dialog");
};
const select = (name: string) =>
  fireEvent.click(screen.getByRole("radio", { name, exact: true }));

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

it("truncates long static labels on one line and exposes their full text on hover", async () => {
  const title = "Primary Server IP/Domain";
  render(
    <OverlayProvider>
      <StaticFormRow label={title} required>
        <input />
      </StaticFormRow>
    </OverlayProvider>,
  );
  const label = screen.getByText(title);
  expect(label.className.split(" ")).toContain("truncate");
  Object.defineProperties(label, {
    scrollWidth: { configurable: true, value: 190 },
    offsetWidth: { configurable: true, value: 150 },
  });
  fireEvent.mouseEnter(label);
  expect(await screen.findByRole("tooltip", { name: title })).not.toBeNull();
});

it("updates conditional fields immediately when OIDC switches to AD with an existing LDAP server", async () => {
  render(<Harness servers={ldapServers} />);
  await open();
  expect(
    screen
      .getByRole("radio", { name: "LDAP", exact: true })
      .hasAttribute("disabled"),
  ).toBe(true);
  select("AD");
  await waitFor(() => expect(input("masterServerIp")).not.toBeNull());
  expect(input("clientId")).toBeNull();
  expect(input("masterServerPort")?.value).toBe("636");
  expect(mocks.action).not.toHaveBeenCalled();
});

it("switches all three types both ways without a submit and preserves their draft values", async () => {
  render(<Harness />);
  await open();
  change("name", "fixture-name");
  change("clientId", "oidc-draft");
  select("LDAP");
  await waitFor(() => expect(input("configInfo.base")).not.toBeNull());
  change("configInfo.base", "ou=People,dc=fixture");
  select("AD");
  expect(input("configInfo.base")?.value).toBe("ou=People,dc=fixture");
  select("OIDC");
  await waitFor(() => expect(input("clientId")?.value).toBe("oidc-draft"));
  expect(input("configInfo.base")).toBeNull();
  select("AD");
  await waitFor(() =>
    expect(input("configInfo.base")?.value).toBe("ou=People,dc=fixture"),
  );
  select("LDAP");
  expect(input("name")?.value).toBe("fixture-name");
  expect(mocks.action).not.toHaveBeenCalled();
});

it("keeps current branch errors visible and clears drafts and errors after cancel/reopen", async () => {
  render(<Harness />);
  await open();
  select("LDAP");
  await waitFor(() => expect(input("masterServerPort")).not.toBeNull());
  change("masterServerPort", "65536");
  fireEvent.click(screen.getByRole("button", { name: "确定", exact: true }));
  await waitFor(() =>
    expect(input("masterServerPort")?.getAttribute("aria-invalid")).toBe(
      "true",
    ),
  );
  select("OIDC");
  await waitFor(() => expect(input("masterServerPort")).toBeNull());
  expect(mocks.action).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "取消", exact: true }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await open();
  expect(input("clientId")?.value).toBe("");
  expect(input("clientId")?.getAttribute("aria-invalid")).not.toBe("true");
  select("LDAP");
  await waitFor(() => expect(input("masterServerPort")?.value).toBe("636"));
  expect(input("masterServerPort")?.getAttribute("aria-invalid")).not.toBe(
    "true",
  );
});
