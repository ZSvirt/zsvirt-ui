import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import React, { type ReactNode, useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WebTerminalConfirmModal } from "..";
import type { WebTerminalConfirmFormValues } from "../schema";

interface TerminalResponse {
  data: { getHostWebTerminalUrl: { url: string } };
}

interface DialogFormMockProps {
  visible: boolean;
  setVisible: (visible: boolean) => void;
  title: string;
  children: ReactNode;
  form: {
    validateFields: () => Promise<WebTerminalConfirmFormValues>;
    resetFields?: () => void;
  };
  onOk: (values: WebTerminalConfirmFormValues) => void | Promise<void>;
  confirmLoading?: boolean;
  needResetFields?: boolean;
}

const mocks = vi.hoisted(() => ({
  query: vi.fn<() => Promise<TerminalResponse>>(),
  encrypt: vi.fn((password: string) => `encrypted:${password}`),
  objToUrl: vi.fn(),
  dialog: {
    props: undefined as DialogFormMockProps | undefined,
    errors: [] as unknown[],
    submissions: [] as (void | Promise<void>)[],
  },
}));

vi.mock("@zstack/zsphere-utils", () => ({
  Encrypt: mocks.encrypt,
  objToUrl: mocks.objToUrl,
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: (props: DialogFormMockProps) => {
    const {
      visible,
      setVisible,
      title,
      children,
      form,
      onOk,
      confirmLoading,
      needResetFields = true,
    } = props;
    const [submitting, setSubmitting] = useState(false);
    mocks.dialog.props = props;

    const confirm = async () => {
      setSubmitting(true);
      try {
        const values = await form.validateFields();
        const submission = onOk(values);
        mocks.dialog.submissions.push(submission);
        await submission;
        if (needResetFields) {
          form.resetFields?.();
        }
        setVisible(false);
      } catch (error) {
        mocks.dialog.errors.push(error);
      } finally {
        setSubmitting(false);
      }
    };

    if (!visible) {
      return null;
    }

    return (
      <div role="dialog" aria-label={title}>
        {children}
        <button
          type="button"
          disabled={submitting || confirmLoading}
          onClick={confirm}
        >
          Confirm
        </button>
        <button
          type="button"
          onClick={() => {
            if (needResetFields) {
              form.resetFields?.();
            }
            setVisible(false);
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          aria-label="Close"
          onClick={() => setVisible(false)}
        >
          X
        </button>
      </div>
    );
  },
}));

const host = {
  uuid: "host-1",
  name: "Host One",
  managementIp: "192.0.2.10",
  hostSystemInfo: { systemSerialNumber: "serial-1" },
};

const response = (url: string): TerminalResponse => ({
  data: { getHostWebTerminalUrl: { url } },
});

const createPendingQuery = () => {
  let resolve!: (value: TerminalResponse) => void;
  const promise = new Promise<TerminalResponse>((resolvePromise) => {
    resolve = resolvePromise;
  });
  mocks.query.mockReturnValueOnce(promise);
  return resolve;
};

const Harness = () => {
  const [visible, setVisible] = useState(true);
  return (
    <IntlProvider locale="zh-CN" messages={{
      username: "用户名",
      password: "密码",
      "enter.web.terminal": "进入终端",
      "host.web.terminal.confirm.info": "请输入主机凭据",
      "host.web.terminal.confirm.field.username": "请输入用户名",
      "host.web.terminal.confirm.field.password": "请输入密码",
      "host.web.terminal.confirm.failed": "用户名或密码错误，请重新输入。",
    }}>
      <button type="button" onClick={() => setVisible(true)}>
        Reopen
      </button>
      <WebTerminalConfirmModal
        visible={visible}
        setVisible={setVisible}
        host={host}
      />
    </IntlProvider>
  );
};

const usernameInput = () => screen.getByLabelText(/用户名/) as HTMLInputElement;
const passwordInput = () => screen.getByLabelText(/密码/) as HTMLInputElement;

const enterCredentials = (
  username = "root",
  password = "terminal-password",
) => {
  fireEvent.change(usernameInput(), { target: { value: username } });
  fireEvent.change(passwordInput(), { target: { value: password } });
};

const expectCredentialsRetained = () => {
  expect(screen.queryByRole("dialog")).not.toBeNull();
  expect(usernameInput().value).toBe("root");
  expect(passwordInput().value).toBe("terminal-password");
};

describe("WebTerminalConfirmModal", () => {
  beforeEach(() => {
    mocks.query.mockReset();
    mocks.encrypt.mockClear();
    mocks.objToUrl.mockClear();
    mocks.dialog.props = undefined;
    mocks.dialog.errors = [];
    mocks.dialog.submissions = [];
    vi.stubGlobal("g_main", { apolloClient: { query: mocks.query } });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    { username: "", password: "", errors: ["请输入用户名", "请输入密码"] },
    { username: "", password: "terminal-password", errors: ["请输入用户名"] },
    { username: "root", password: "", errors: ["请输入密码"] },
  ])(
    "requires credentials without calling the API: $username / $errors",
    async ({ username, password, errors }) => {
      render(<Harness />);
      enterCredentials(username, password);
      fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

      for (const error of errors) {
        expect(await screen.findByText(error)).toBeTruthy();
      }
      await waitFor(() => expect(mocks.dialog.errors).toHaveLength(1));
      expect(mocks.query).not.toHaveBeenCalled();
      expect(mocks.encrypt).not.toHaveBeenCalled();
      expect(mocks.dialog.submissions).toHaveLength(0);
      expect(screen.queryByRole("dialog")).not.toBeNull();
    },
  );

  it("closes and clears credentials after receiving a terminal URL", async () => {
    mocks.query.mockResolvedValueOnce(
      response("ws://terminal.example:4200/?id=session-1"),
    );
    render(<Harness />);
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(mocks.encrypt).toHaveBeenCalledWith("terminal-password");
    expect(mocks.query).toHaveBeenCalledExactlyOnceWith({
      query: expect.any(Object),
      variables: {
        uuid: "host-1",
        username: "root",
        password: "encrypted:terminal-password",
        https: window.location.protocol === "https:",
      },
    });
    expect(mocks.dialog.errors).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Reopen" }));
    expect(usernameInput().value).toBe("");
    expect(passwordInput().value).toBe("");

    await waitFor(() =>
      expect(mocks.objToUrl).toHaveBeenCalledExactlyOnceWith({
        baseUrl: window.location.origin,
        paths: ["web-ssh/web-ssh"],
        querys: {
          sn: "serial-1",
          uuid: "host-1",
          ip: "192.0.2.10",
          title: "Host One",
          wsId: "session-1",
          wsPort: "4200",
        },
        openBrowser: true,
      }),
    );
  });

  it("keeps the dialog and inputs when the URL is empty and shows a field error", async () => {
    mocks.query.mockResolvedValueOnce(response(""));
    render(<Harness />);
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(
      await screen.findByText("用户名或密码错误，请重新输入。"),
    ).toBeTruthy();
    await waitFor(() => expect(mocks.dialog.errors).toHaveLength(1));
    expectCredentialsRetained();
    expect(mocks.dialog.errors[0]).toEqual(
      new Error("Host web terminal URL is empty"),
    );
    expect(mocks.objToUrl).not.toHaveBeenCalled();

    fireEvent.change(passwordInput(), {
      target: { value: "updated-password" },
    });
    await waitFor(() =>
      expect(screen.queryByText("用户名或密码错误，请重新输入。")).toBeNull(),
    );
    expect(passwordInput().value).toBe("updated-password");
    expect(mocks.query).toHaveBeenCalledOnce();
  });

  it("preserves credentials and the dialog when the network request rejects", async () => {
    const error = new Error("Network unavailable");
    mocks.query.mockRejectedValueOnce(error);
    render(<Harness />);
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(mocks.dialog.errors).toEqual([error]));
    expectCredentialsRetained();
    expect(screen.queryByText("用户名或密码错误，请重新输入。")).toBeNull();
    expect(mocks.objToUrl).not.toHaveBeenCalled();
    expect(mocks.dialog.props?.confirmLoading).toBe(false);
  });

  it.each(["Cancel", "Close"])(
    "does not clear fields when %s is clicked during submission",
    async (button) => {
      const resolveQuery = createPendingQuery();
      render(<Harness />);
      enterCredentials();
      fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

      await waitFor(() => expect(mocks.query).toHaveBeenCalledOnce());
      expect(mocks.dialog.props?.confirmLoading).toBe(true);
      expect(mocks.dialog.props?.needResetFields).toBe(false);
      fireEvent.click(screen.getByRole("button", { name: button }));
      expectCredentialsRetained();

      await act(async () => resolveQuery(response("")));
      await waitFor(() => expect(mocks.dialog.errors).toHaveLength(1));
      expectCredentialsRetained();
    },
  );

  it("returns a pending Promise from onOk so the dialog cannot close early", async () => {
    const resolveQuery = createPendingQuery();
    render(<Harness />);
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(mocks.dialog.submissions).toHaveLength(1));
    const submission = mocks.dialog.submissions[0];
    expect(submission).toBeInstanceOf(Promise);
    let settled = false;
    Promise.resolve(submission).then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(settled).toBe(false);
    expectCredentialsRetained();

    await act(async () => resolveQuery(response("")));
    await waitFor(() => expect(settled).toBe(true));
    expectCredentialsRetained();
  });
});
