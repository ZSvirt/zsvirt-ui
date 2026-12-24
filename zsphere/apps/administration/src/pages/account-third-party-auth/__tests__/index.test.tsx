import { fireEvent, render, screen } from "@testing-library/react";
import type { MouseEventHandler, ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUseQuery = vi.fn();

vi.mock("@apollo/client", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

vi.mock("@zstack/design", () => ({
  Button: ({
    children,
    disabled,
    icon,
    onClick,
    "aria-label": ariaLabel,
  }: {
    children?: ReactNode;
    disabled?: boolean;
    icon?: ReactNode;
    onClick?: MouseEventHandler<HTMLButtonElement>;
    "aria-label"?: string;
  }) => (
    <button
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {icon}
      {children}
    </button>
  ),
  Tooltip: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@zstack/hooks", () => ({
  useTime: () => ({
    getServerTime: () => ({ format: () => "2026-07-17 10:00:00" }),
  }),
}));

vi.mock("@zstack/icon", () => ({
  Icon: ({ type }: { type: string }) => <span data-icon={type} />,
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  Empty: ({ description }: { description?: ReactNode }) => (
    <div>{description ?? "empty"}</div>
  ),
  HeaderList: ({ title }: { title: ReactNode }) => <header>{title}</header>,
  Spinner: () => <div>loading</div>,
}));

vi.mock("@zstack/zsphere-components", () => ({
  Auth: ({ children }: { children: ReactNode }) => children,
  Empty: ({ description }: { description?: ReactNode }) => (
    <div>{description ?? "empty"}</div>
  ),
  Header: {
    List: ({ title }: { title: ReactNode }) => <header>{title}</header>,
  },
  List: ({ list }: { list: Array<{ label: ReactNode; value: ReactNode }> }) => (
    <dl>
      {list.map((item, index) => (
        <div key={index}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  ),
  Spin: () => <div>loading</div>,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useActionSubscribe: () => null,
}));

vi.mock("../create", () => ({ default: () => null }));

vi.mock("../detail", () => ({
  default: ({ current }: { current: { name?: string } }) => (
    <div>{`detail:${current.name ?? "-"}`}</div>
  ),
}));

vi.mock("../../../gql/account-third-party-auth.gql", () => ({
  accountThirdPartyAuthList: "accountThirdPartyAuthList",
  thirdPartyAuthList: "thirdPartyAuthList",
}));

vi.mock("/src/gql/account-third-party-auth.gql", () => ({
  accountThirdPartyAuthList: "accountThirdPartyAuthList",
  thirdPartyAuthList: "thirdPartyAuthList",
}));

vi.mock("/src/gql/account-third-party-auth.gql?import", () => ({
  accountThirdPartyAuthList: "accountThirdPartyAuthList",
  thirdPartyAuthList: "thirdPartyAuthList",
}));

const renderPage = async (serverCount: number) => {
  const servers = Array.from({ length: serverCount }, (_, index) => ({
    uuid: `sso-${index + 1}`,
    name: `SSO ${index + 1}`,
    type: "OAuth2",
    createDate: "Jul 17, 2026 10:00:00 AM",
  }));

  mockUseQuery.mockImplementation((query: string) => ({
    loading: false,
    data:
      query === "accountThirdPartyAuthList"
        ? {
            accountThirdPartyAuthList: { list: servers, total: servers.length },
          }
        : { thirdPartyAuthList: { list: [], total: 0 } },
    refetch: vi.fn(),
  }));

  const { default: SSOConfiguration } = await import("../index");

  render(
    <MemoryRouter>
      <IntlProvider locale="zh-CN">
        <SSOConfiguration />
      </IntlProvider>
    </MemoryRouter>,
  );
};

describe("account third party auth server list", () => {
  beforeEach(() => {
    mockUseQuery.mockReset();
  });

  it("keeps the add action enabled when one server exists", async () => {
    await renderPage(1);

    expect(screen.getByText("SSO 1")).not.toBeNull();
    const addButtons = screen.getAllByRole("button", {
      name: "Add Unified Authentication SSO",
    }) as HTMLButtonElement[];

    expect(addButtons).toHaveLength(2);
    expect(addButtons.every((button) => !button.disabled)).toBe(true);
  });

  it("shows both servers and disables adding when the limit of two is reached", async () => {
    await renderPage(2);

    expect(screen.getByText("SSO 1")).not.toBeNull();
    expect(screen.getByText("SSO 2")).not.toBeNull();
    const addButton = screen.getByRole("button", {
      name: "Add Unified Authentication SSO",
    }) as HTMLButtonElement;

    expect(addButton.disabled).toBe(true);
  });

  it("opens the selected server detail from the right arrow", async () => {
    await renderPage(1);

    fireEvent.click(screen.getByRole("button", { name: "查看详情" }));

    expect(screen.getByText("detail:SSO 1")).not.toBeNull();
  });
});
