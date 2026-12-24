import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import DeleteAction from "./delete-modal";

const { doAction } = vi.hoisted(() => ({ doAction: vi.fn() }));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => doAction }));
vi.mock("@zstack/zsphere-components", () => ({
  useSetTab: () => ({ setTabMultiple: () => {} }),
}));
vi.mock("@zstack/zsphere-utils", () => ({
  formatSecToPeriod: (value: number) => `${value}s`,
}));
interface DialogProps {
  visible: boolean;
  title: string;
  bannerMessage: ReactNode;
  confirmDisabled: boolean;
  onConfirm: () => void;
}
vi.mock("@zstack/zsphere-design-biz", () => {
  const Dialog = ({
    visible,
    title,
    bannerMessage,
    confirmDisabled,
    onConfirm,
  }: DialogProps) =>
    visible ? (
      <section>
        <h1>{title}</h1>
        <div>{bannerMessage}</div>
        <button disabled={confirmDisabled} onClick={onConfirm}>
          确认删除
        </button>
      </section>
    ) : null;
  return { DialogP0: Dialog, DialogP3: Dialog };
});
interface PendingQuery {
  next: (result: {
    data: { globalConfig: Record<string, unknown> | null };
  }) => void;
  error: (error: Error) => void;
  complete: () => void;
}
const clients: ApolloClient<unknown>[] = [];
function mount() {
  const pending = new Map<string, PendingQuery>();
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      (operation) =>
        new Observable((observer) => {
          pending.set(operation.variables.name, observer);
        }),
    ),
  });
  clients.push(client);
  const props = {
    selectedList: [{ uuid: "image-test", name: "Image" }],
    setVisible: vi.fn(),
  };
  const ui = (visible: boolean) => (
    <ApolloProvider client={client}>
      <IntlProvider locale="zh-CN">
        <MemoryRouter>
          <DeleteAction {...props} visible={visible} />
        </MemoryRouter>
      </IntlProvider>
    </ApolloProvider>
  );
  const view = render(ui(true));
  const respond = async (name: string, value: string | null) => {
    await act(async () => {
      pending.get(name)!.next({
        data: {
          globalConfig:
            value === null
              ? null
              : {
                  __typename: "GlobalConfig",
                  category: "image",
                  defaultValue: value,
                  description: "",
                  name,
                  value,
                  uuid: name,
                  isValid: true,
                },
        },
      });
      pending.get(name)!.complete();
    });
  };
  const reject = async (name: string) => {
    await act(async () =>
      pending.get(name)!.error(new Error("configuration query failed")),
    );
  };
  return {
    respond,
    reject,
    reopen: () => {
      view.rerender(ui(false));
      view.rerender(ui(true));
    },
  };
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.stop());
  vi.clearAllMocks();
});
const confirm = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "确认删除" });

describe("image deletion prerequisites", () => {
  it("blocks deletion while the policy is loading and after it fails", async () => {
    const { reject } = mount();
    expect(confirm().disabled).toBe(true);
    fireEvent.click(confirm());
    await reject("deletionPolicy");
    expect(
      screen.getByText("无法读取镜像删除策略，请关闭弹窗后重试。"),
    ).toBeTruthy();
    expect(confirm().disabled).toBe(true);
    fireEvent.click(confirm());
    expect(doAction).not.toHaveBeenCalled();
  });

  it.each([null, "unsupported"])(
    "rejects a missing or unknown policy %s",
    async (value) => {
      const { respond } = mount();
      await respond("deletionPolicy", value);
      expect(confirm().disabled).toBe(true);
      fireEvent.click(confirm());
      expect(doAction).not.toHaveBeenCalled();
    },
  );

  it("requires both cleanup times for a delayed deletion", async () => {
    const { respond, reject } = mount();
    await respond("deletionPolicy", "Delay");
    await respond("expungeInterval", "3600");
    expect(confirm().disabled).toBe(true);
    await reject("expungePeriod");
    expect(confirm().disabled).toBe(true);
    fireEvent.click(confirm());
    expect(doAction).not.toHaveBeenCalled();
  });

  it("enables a known policy and blocks stale configuration when reopened", async () => {
    const { respond, reject, reopen } = mount();
    await respond("deletionPolicy", "Never");
    expect(confirm().disabled).toBe(false);
    reopen();
    expect(confirm().disabled).toBe(true);
    await reject("deletionPolicy");
    expect(confirm().disabled).toBe(true);
    expect(doAction).not.toHaveBeenCalled();
  });

  it("submits the selected image after a delayed policy is fully known", async () => {
    const { respond } = mount();
    await respond("deletionPolicy", "Delay");
    await respond("expungeInterval", "3600");
    await respond("expungePeriod", "7200");
    expect(confirm().disabled).toBe(false);
    fireEvent.click(confirm());
    expect(doAction).toHaveBeenCalledTimes(1);
    expect(doAction.mock.calls[0][0].payload).toEqual([{ uuid: "image-test" }]);
  });
});
