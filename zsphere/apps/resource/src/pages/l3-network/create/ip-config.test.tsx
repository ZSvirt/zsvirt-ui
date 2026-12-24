import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Form as AntdForm, Input, Switch } from "antd";
import type { FormItemProps } from "antd";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@zstack/zsphere-components", () => ({
  Form: Object.assign(
    (props: React.ComponentProps<typeof AntdForm>) => <AntdForm {...props} />,
    AntdForm,
    {
      Item: ({
        auth: _auth,
        icon: _icon,
        iconTooltip: _iconTooltip,
        ...props
      }: FormItemProps & {
        auth?: unknown;
        icon?: unknown;
        iconTooltip?: unknown;
      }) => <AntdForm.Item {...props} />,
      Tooltip: ({ children }: { children: ReactNode }) => children,
    },
  ),
  Input,
  Switch,
}));
vi.mock(
  "@zstack/virtualization-resource/src/pages/l3-network/create/ip-range-form",
  () => ({
    useIpRangeFormForCreate: () => null,
    useDnsForm: () => null,
    validatorIP: () => Promise.resolve(),
  }),
);
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

import IpConfig from "./ip-config";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderConfig() {
  return render(
    <AntdForm initialValues={{ dhcpService: false, enableIPAM: false, ipVersion: 4 }}>
      <IpConfig />
    </AntdForm>,
  );
}

function expectServices(enabled: boolean) {
  expect(
    screen
      .getAllByRole("switch")
      .map((control) => control.getAttribute("aria-checked")),
  ).toEqual([String(enabled), String(enabled)]);
}

describe("datacenter port-group IP services", () => {
  it("enables and locks IPAM while DHCP is enabled", () => {
    renderConfig();
    expectServices(false);
    fireEvent.click(screen.getAllByRole("switch")[0]);
    expectServices(true);
    expect(screen.getAllByRole("switch")[1].hasAttribute("disabled")).toBe(
      true,
    );
    fireEvent.click(screen.getAllByRole("switch")[0]);
    expect(
      screen
        .getAllByRole("switch")
        .map((control) => control.getAttribute("aria-checked")),
    ).toEqual(["false", "true"]);
  });
});
