import { cleanup, render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import NoVncContext, { ConnectState, getInitOptions } from "../context";
import UToolsTipBar from "./UToolsTipBar";

vi.mock("@zstack/design", () => ({
  Alert: ({ children }: PropsWithChildren) => <div role="alert">{children}</div>,
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) => defaultMessage,
  }),
}));

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
  sessionStorage.clear();
});

describe("console URL options", () => {
  it.each([true, false])("reads VM and gateway context (encoded: %s)", (encoded) => {
    const params = {
      vmType: "MevocoVm",
      isGatewayVm: "true",
      host: "127.0.0.1",
      port: "7034",
    };
    const search = encoded
      ? `q=${encodeURIComponent(window.btoa(JSON.stringify(params)))}&encryption=true`
      : new URLSearchParams(params).toString();
    window.history.replaceState({}, "", `/?${search}`);
    expect(getInitOptions().options).toMatchObject({
      vmType: "MevocoVm",
      isGatewayVm: true,
    });
  });
});

describe("UToolsTipBar connection feedback", () => {
  it.each([29, 30])("shows connection failure after 30 failed reconnects (%s)", (reconnectTimes) => {
    const store = {
      ...getInitOptions(),
      connectState: ConnectState.disconnect,
      reconnectTimes,
    };
    render(
      <NoVncContext.Provider value={{ store }}>
        <UToolsTipBar />
      </NoVncContext.Provider>,
    );
    expect(Boolean(screen.queryByRole("alert"))).toBe(reconnectTimes >= 30);
  });
});
