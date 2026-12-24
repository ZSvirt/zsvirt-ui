import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import useOpenConsoleAction from "./open-console";

const { authMap, postMessage, session } = vi.hoisted(() => ({
  authMap: new Map([
    ["vm||action||virtualization.console.shortcut.command", "hidden"],
    ["vm||action||virtualization.console.shortcut.settings", "hidden"],
  ]),
  postMessage: vi.fn(),
  session: { id: "active-session" },
}));

vi.mock("@zstack/zsphere-platform-store", () => ({
  getTabSessionId: () => session.id,
  platformStore: { getState: () => ({ authMap }) },
}));
vi.mock("@zstack/zsphere-hooks", async () => ({
  ...(await vi.importActual(
    "../../../../../../shared/hooks/src/connect-novnc-session",
  )),
  useAction:
    () =>
    ({ onProgress }: { onProgress: (result: unknown) => void }) =>
      onProgress({
        inventory: { hostname: "localhost", port: 443, token: "console-token" },
      }),
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    locale: "en-US",
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("restores the launching session's shortcut permissions after noVNC refreshes", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const staleStorage = new Map([
    ["sessionId", "stale-session"],
    ["authList", "[]"],
  ]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => staleStorage.get(key) ?? null,
  });
  vi.spyOn(window, "postMessage").mockImplementation(postMessage);
  vi.spyOn(window, "open").mockReturnValue(window);

  const root = createRoot(document.createElement("div"));
  let launchConsole: ReturnType<typeof useOpenConsoleAction>;
  function ConsoleLauncher() {
    launchConsole = useOpenConsoleAction();
    return null;
  }

  await act(async () => {
    root.render(<ConsoleLauncher />);
  });
  const consoleReady = (source: Window | null) => {
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: window.location.origin,
        source,
        data: { type: "novnc-action-loaded" },
      }),
    );
  };
  await act(async () => launchConsole({ uuid: "vm-uuid" }));
  consoleReady(window);

  const initialPermissions = [...authMap];
  expect(postMessage).toHaveBeenCalledExactlyOnceWith(
    {
      type: "novnc-set-session-context",
      sessionId: "active-session",
      authList: initialPermissions,
    },
    window.location.origin,
  );

  authMap.delete("vm||action||virtualization.console.shortcut.command");
  consoleReady(null);
  expect(postMessage).toHaveBeenCalledTimes(1);
  consoleReady(window);
  expect(postMessage).toHaveBeenNthCalledWith(
    2,
    {
      type: "novnc-set-session-context",
      sessionId: "active-session",
      authList: [...authMap],
    },
    window.location.origin,
  );

  session.id = "subsequent-login";
  consoleReady(window);
  expect(postMessage).toHaveBeenCalledTimes(2);
  await act(async () => root.unmount());
});
